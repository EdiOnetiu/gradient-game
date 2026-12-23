import { parsePuzzle } from './puzzleId';

export type Size = 4 | 5 | 6;

export function createAfterglow(size: Size, seed: number) {
  const puzzle = parsePuzzle(`v3-${size}x${size}-35236fda346627c1c9ffd572-c-${seed}`);
  if (!puzzle) throw new RangeError('Expected an unsigned 32-bit seed');
  return puzzle;
}
