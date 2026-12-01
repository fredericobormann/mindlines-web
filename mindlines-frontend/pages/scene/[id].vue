<script setup lang="ts">
import { type Answer, answers, type Character, type SceneContent } from "~/types/scenes.type";
import { useSceneLearning } from "~/composables/useSceneLearning";

  const MY_CHARACTER: Character = 'Erzähler';

  const route = useRoute();
  const queryClient = useQueryClient();
  const backendUrl = useRuntimeConfig().public.backendUrl;
  const { data: scene, error } = useQuery<SceneContent>({
    queryFn: async () => (await fetch(`${backendUrl}/scenes/${route.params.id}`)).json(),
    queryKey: ['scene', route.params.id],
  });

  const {
    learningState,
    visibleLines,
    reviewedLine,
    currentReviewTimes,
    couldJumpBack,
    reveal,
    advance,
    jumpToEarliestDueLine,
  } = useSceneLearning(scene, MY_CHARACTER);

  const { mutate: saveCardRating, isPending: isSaveCardRatingPending } = useMutation({
    mutationKey: ['scene', route.params.id, 'learn'],
    mutationFn: async (vars : {lineIndex: number, rating: Answer}) => (await fetch(`${backendUrl}/scenes/${route.params.id}?lineIndex=${vars.lineIndex}&rating=${answers[vars.rating]}`, {
      method: 'POST',
    })).json(),
    onSuccess(data) {
        queryClient.setQueryData(['scene', route.params.id], data);
        advance();
    },
  })

  watch(visibleLines, async _ => {
    await nextTick();
    window.scrollTo(0, document.body.scrollHeight);
  })

  function saveAnswer(answer: Answer) {
    if (reviewedLine.value == undefined) return;
    saveCardRating({lineIndex: reviewedLine.value, rating: answer })
  }
</script>

<template>
  <div>
    <TechnicalError v-if="error">{{ error.message }}</TechnicalError>
    <div class="flex flex-row justify-center">
      <UButton
          v-if="couldJumpBack"
          color="red"
          class="fixed top-8 rounded-2xl"
          @click="jumpToEarliestDueLine"
      >
        Jump to due line
      </UButton>
    </div>
    <h1 class="text-4xl font-extrabold font-serif">{{ scene?.name }}</h1>
    <div v-if="scene" class="flex-col flex gap-y-4 items-start py-20">
      <p v-for="line of visibleLines" class="font-serif">
        <mark v-if="line.character === MY_CHARACTER" class="mark-teal mark-rounded">{{ line.character }}: {{ line.line }}</mark>
        <template v-else>
          {{ line.character }}: {{ line.line }}
        </template>
      </p>
    </div>
    <div class="justify-center flex flex-row">
      <div v-if="learningState === 'finished'" class="fixed bottom-8 flex flex-col items-center gap-y-2">
        <p class="text-gray-500">Nothing due in this scene.</p>
        <UButton to="/" color="white" variant="solid" size="xl">Back to scenes</UButton>
      </div>
      <UButton v-else-if="learningState === 'asking'" class="fixed bottom-8" @click="reveal" size="xl">Continue</UButton>
      <UButtonGroup v-else-if="learningState === 'checking' && !isSaveCardRatingPending" class="fixed bottom-8" size="xl">
        <UButton @click="saveAnswer('again')" color="red">Again<br />{{ currentReviewTimes?.again }}</UButton>
        <UButton @click="saveAnswer('hard')" color="gray">Hard<br />{{ currentReviewTimes?.hard }}</UButton>
        <UButton @click="saveAnswer('good')">Good<br />{{ currentReviewTimes?.good }}</UButton>
        <UButton @click="saveAnswer('easy')" color="blue">Easy<br />{{ currentReviewTimes?.easy }}</UButton>
      </UButtonGroup>
      <NuxtLoadingIndicator v-if="isSaveCardRatingPending" />
    </div>
  </div>
</template>

<style lang="postcss">
mark {
  @apply pr-1 pl-1 py-0;
  margin-top: 0.15rem;
  margin-bottom: 0.15rem;
}

.mark-rounded {
  @apply inline-block rounded-md;
}

.mark-teal {
  @apply bg-yellow-300 bg-opacity-40;
}
</style>
