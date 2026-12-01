import { computed, ref, watch, type Ref } from "vue";
import type { Character, SceneContent } from "~/types/scenes.type";
import { findNextCharacterLine } from "~/utils/learning";

export type LearningState = 'asking' | 'checking' | 'finished';

/**
 * Drives one scene: which lines are visible, which line is under review and
 * when the scene is done.
 *
 * `currentLine` is the line to be recited while asking. reveal() moves it one
 * past that line so the answer becomes visible, which is why the line under
 * review sits at `currentLine - 1` from then on. "Nothing left to review" is
 * the explicit 'finished' state instead of an out-of-band index value.
 */
export function useSceneLearning(scene: Ref<SceneContent | undefined>, character: Character) {
  const currentLine = ref<number | undefined>();
  const learningState = ref<LearningState>('asking');

  // The query can already be resolved when the page mounts, so look at the
  // data immediately and again once it arrives.
  watch(scene, s => {
    if (s == undefined || currentLine.value != undefined || learningState.value === 'finished') {
      return;
    }
    const next = findNextCharacterLine(s.content, character);
    currentLine.value = next;
    learningState.value = next == undefined ? 'finished' : 'asking';
  }, { immediate: true });

  const visibleLines = computed(() => {
    if (scene.value == undefined) {
      return undefined;
    }
    // Nothing left to review, so the whole scene can be read through.
    if (learningState.value === 'finished') {
      return scene.value.content;
    }
    return scene.value.content.slice(0, currentLine.value ?? 0);
  });

  /** Index of the line being rated, i.e. the one just revealed. */
  const reviewedLine = computed(() => {
    if (learningState.value !== 'checking' || currentLine.value == undefined) {
      return undefined;
    }
    return currentLine.value - 1;
  });

  const currentReviewTimes = computed(() => {
    if (scene.value == undefined || reviewedLine.value == undefined) {
      return undefined;
    }
    return scene.value.content[reviewedLine.value]?.reviewTimes;
  });

  const earliestDueLine = computed(() => findNextCharacterLine(scene.value?.content, character));

  const couldJumpBack = computed(() =>
    earliestDueLine.value != undefined
    && currentLine.value != undefined
    && earliestDueLine.value + 1 < currentLine.value);

  function reveal() {
    if (currentLine.value == undefined || learningState.value !== 'asking') {
      return;
    }
    currentLine.value += 1;
    learningState.value = 'checking';
  }

  /** Move on once a rating was stored, or finish the scene. */
  function advance() {
    const next = findNextCharacterLine(scene.value?.content, character, currentLine.value ?? 0);
    currentLine.value = next;
    learningState.value = next == undefined ? 'finished' : 'asking';
  }

  function jumpToEarliestDueLine() {
    if (earliestDueLine.value == undefined) {
      return;
    }
    currentLine.value = earliestDueLine.value;
    learningState.value = 'asking';
  }

  return {
    currentLine,
    learningState,
    visibleLines,
    reviewedLine,
    currentReviewTimes,
    earliestDueLine,
    couldJumpBack,
    reveal,
    advance,
    jumpToEarliestDueLine,
  };
}
