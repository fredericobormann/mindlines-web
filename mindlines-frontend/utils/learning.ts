import type { Character, Line } from "~/types/scenes.type";

export function isLineDue(line: Line, now: Date = new Date()): boolean {
  return new Date(line.dueTime).getTime() < now.getTime();
}

/**
 * Index of the first line of `character` that is due for review, searching
 * from `startFrom` onwards. Returns undefined when there is none.
 *
 * Returning undefined rather than -1 is the point of this helper: findIndex
 * reports -1, and passing that on as `-1 + startFrom` yields an index one line
 * too early, which reads as a perfectly valid line.
 */
export function findNextCharacterLine(
  lines: Line[] | undefined,
  character: Character,
  startFrom: number = 0,
  now: Date = new Date(),
): number | undefined {
  if (lines == undefined) {
    return undefined;
  }
  const offset = Math.min(Math.max(0, startFrom), lines.length);
  const lineIx = lines.slice(offset).findIndex(l => l.character === character && isLineDue(l, now));
  if (lineIx === -1) {
    return undefined;
  }
  return lineIx + offset;
}
