import { describe, expect, it } from 'vitest';
import { findNextCharacterLine, isLineDue } from '~/utils/learning';
import type { Character, Line } from '~/types/scenes.type';

const DUE = '2020-01-01T00:00:00Z';
const NOT_DUE = '2099-01-01T00:00:00Z';
const ME: Character = 'Erzähler';

function line(character: Character, dueTime: string): Line {
  return { character, line: `${character} speaks`, dueTime };
}

describe('isLineDue', () => {
  it('treats a card scheduled in the past as due', () => {
    expect(isLineDue(line(ME, DUE))).toBe(true);
  });

  it('treats the zero card of a never learned line as due', () => {
    expect(isLineDue(line(ME, '0001-01-01T00:00:00Z'))).toBe(true);
  });

  it('treats a card scheduled in the future as not due', () => {
    expect(isLineDue(line(ME, NOT_DUE))).toBe(false);
  });
});

describe('findNextCharacterLine', () => {
  it('finds the first due line of the character', () => {
    const lines = [line('Nick', DUE), line(ME, DUE), line(ME, DUE)];
    expect(findNextCharacterLine(lines, ME)).toBe(1);
  });

  it('skips own lines that are not due', () => {
    const lines = [line(ME, NOT_DUE), line('Nick', DUE), line(ME, DUE)];
    expect(findNextCharacterLine(lines, ME)).toBe(2);
  });

  it('returns undefined when no line is due instead of an index one line early', () => {
    const lines = [line(ME, NOT_DUE), line('Nick', DUE)];
    expect(findNextCharacterLine(lines, ME)).toBeUndefined();
    // regression: findIndex reports -1, which used to surface as -1 + startFrom
    expect(findNextCharacterLine(lines, ME, 5)).toBeUndefined();
  });

  it('returns undefined when the character has no line at all', () => {
    const lines = [line('Nick', DUE), line('Tom', DUE)];
    expect(findNextCharacterLine(lines, ME)).toBeUndefined();
  });

  it('returns undefined while the scene is still loading', () => {
    expect(findNextCharacterLine(undefined, ME)).toBeUndefined();
  });

  it('searches from startFrom and reports an absolute index', () => {
    const lines = [line(ME, DUE), line('Nick', DUE), line(ME, DUE)];
    expect(findNextCharacterLine(lines, ME, 1)).toBe(2);
  });

  it('returns undefined when startFrom is past the last line', () => {
    const lines = [line(ME, DUE)];
    expect(findNextCharacterLine(lines, ME, 1)).toBeUndefined();
    expect(findNextCharacterLine(lines, ME, 99)).toBeUndefined();
  });

  it('clamps a negative startFrom instead of searching the tail', () => {
    const lines = [line(ME, DUE), line('Nick', DUE), line('Tom', DUE)];
    // a negative slice would only look at the last line and miss index 0
    expect(findNextCharacterLine(lines, ME, -5)).toBe(0);
  });
});
