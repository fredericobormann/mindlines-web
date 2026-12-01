import { describe, expect, it } from 'vitest';
import { nextTick, ref } from 'vue';
import { useSceneLearning } from '~/composables/useSceneLearning';
import type { Character, Line, SceneContent } from '~/types/scenes.type';

const DUE = '2020-01-01T00:00:00Z';
const NOT_DUE = '2099-01-01T00:00:00Z';
const ME: Character = 'Erzähler';

function line(character: Character, index: number, dueTime: string = DUE): Line {
  return {
    character,
    line: `${character} line ${index}`,
    dueTime,
    // distinct values so a test can tell which line's intervals are shown
    reviewTimes: { again: `again-${index}`, hard: `hard-${index}`, good: `good-${index}`, easy: `easy-${index}` },
  };
}

/** Scene shaped like Szene 1: own lines interleaved with other characters. */
function scene(characters: Character[], notDue: number[] = []): SceneContent {
  return {
    name: 'Test scene',
    identifier: 'test',
    index: 1,
    content: characters.map((c, i) => line(c, i, notDue.includes(i) ? NOT_DUE : DUE)),
  };
}

/** Stands in for the backend: a stored rating schedules the card ahead. */
function rate(sceneRef: { value: SceneContent | undefined }, index: number) {
  const content = sceneRef.value!.content.map((l, i) => i === index ? { ...l, dueTime: NOT_DUE } : l);
  sceneRef.value = { ...sceneRef.value!, content };
}

describe('useSceneLearning', () => {
  it('starts on the first due own line when the scene is already loaded', () => {
    const s = ref<SceneContent | undefined>(scene(['Nick', ME, 'Tom', ME]));
    const { currentLine, learningState } = useSceneLearning(s, ME);
    expect(currentLine.value).toBe(1);
    expect(learningState.value).toBe('asking');
  });

  it('starts once the scene arrives later', async () => {
    const s = ref<SceneContent | undefined>(undefined);
    const { currentLine, learningState, visibleLines } = useSceneLearning(s, ME);
    expect(currentLine.value).toBeUndefined();
    expect(visibleLines.value).toBeUndefined();

    s.value = scene(['Nick', ME]);
    await nextTick();
    expect(currentLine.value).toBe(1);
    expect(learningState.value).toBe('asking');
  });

  it('shows the lines before the one to recite, then reveals it', () => {
    const s = ref<SceneContent | undefined>(scene(['Nick', ME, 'Tom']));
    const { learningState, visibleLines, reveal } = useSceneLearning(s, ME);
    expect(visibleLines.value).toHaveLength(1);

    reveal();
    expect(learningState.value).toBe('checking');
    expect(visibleLines.value).toHaveLength(2);
    expect(visibleLines.value?.at(-1)?.character).toBe(ME);
  });

  it('offers the intervals of the revealed line, not of the next one', () => {
    const s = ref<SceneContent | undefined>(scene(['Nick', ME, 'Tom']));
    const { reviewedLine, currentReviewTimes, reveal } = useSceneLearning(s, ME);
    reveal();
    // regression: used to read content[currentLine], i.e. the Tom line at 2
    expect(reviewedLine.value).toBe(1);
    expect(currentReviewTimes.value?.good).toBe('good-1');
  });

  it('keeps working when the scene ends on an own line', () => {
    const s = ref<SceneContent | undefined>(scene(['Nick', ME]));
    const { reviewedLine, currentReviewTimes, reveal } = useSceneLearning(s, ME);
    reveal();
    // regression: content[2] of a two line scene is undefined and threw
    expect(reviewedLine.value).toBe(1);
    expect(currentReviewTimes.value?.good).toBe('good-1');
  });

  it('moves on to the next due own line after a rating', async () => {
    const s = ref<SceneContent | undefined>(scene(['Nick', ME, 'Tom', ME]));
    const { currentLine, learningState, reveal, advance } = useSceneLearning(s, ME);
    reveal();
    rate(s, 1);
    await nextTick();
    advance();
    expect(currentLine.value).toBe(3);
    expect(learningState.value).toBe('asking');
  });

  it('finishes instead of jumping back when the last own line is done', async () => {
    const s = ref<SceneContent | undefined>(scene(['Nick', ME, 'Tom']));
    const { currentLine, learningState, visibleLines, reveal, advance } = useSceneLearning(s, ME);
    reveal();
    rate(s, 1);
    await nextTick();
    advance();

    // regression: currentLine used to drop from 2 back to 1, which re-asked
    // the line that had just been rated, forever
    expect(learningState.value).toBe('finished');
    expect(currentLine.value).toBeUndefined();
    expect(visibleLines.value).toHaveLength(3);
  });

  it('rates every own line exactly once over a full scene', async () => {
    const s = ref<SceneContent | undefined>(scene(['Nick', ME, 'Tom', ME, 'REGIE', ME, 'Tom']));
    const { learningState, reviewedLine, reveal, advance } = useSceneLearning(s, ME);

    const rated: number[] = [];
    for (let guard = 0; guard < 50 && learningState.value !== 'finished'; guard++) {
      reveal();
      expect(reviewedLine.value).not.toBeUndefined();
      rated.push(reviewedLine.value!);
      rate(s, reviewedLine.value!);
      await nextTick();
      advance();
    }

    expect(learningState.value).toBe('finished');
    expect(rated).toEqual([1, 3, 5]);
    expect(new Set(rated).size).toBe(rated.length);
  });

  it('finishes right away in a scene without a single own line', () => {
    const s = ref<SceneContent | undefined>(scene(['Nick', 'Tom', 'REGIE']));
    const { currentLine, learningState, visibleLines } = useSceneLearning(s, ME);

    // regression: currentLine used to become -1, so slice(0, -1) showed the
    // whole scene minus its last line and nothing was ever asked
    expect(learningState.value).toBe('finished');
    expect(currentLine.value).toBeUndefined();
    expect(visibleLines.value).toHaveLength(3);
  });

  it('does not offer a jump back while nothing is due', async () => {
    const s = ref<SceneContent | undefined>(scene(['Nick', ME, 'Tom']));
    const { couldJumpBack, reveal, advance } = useSceneLearning(s, ME);
    expect(couldJumpBack.value).toBe(false);

    reveal();
    rate(s, 1);
    await nextTick();
    advance();
    // regression: earliestDueLine was -1, so -1 + 1 < currentLine held and the
    // button appeared, setting currentLine to -1 on click
    expect(couldJumpBack.value).toBe(false);
  });

  it('offers a jump back to a line that fell due earlier in the scene', () => {
    const s = ref<SceneContent | undefined>(scene(['Nick', ME, 'Tom', ME, 'Tom', ME]));
    const { currentLine, couldJumpBack, jumpToEarliestDueLine, learningState } = useSceneLearning(s, ME);
    currentLine.value = 5;
    expect(couldJumpBack.value).toBe(true);

    jumpToEarliestDueLine();
    expect(currentLine.value).toBe(1);
    expect(learningState.value).toBe('asking');
  });
});
