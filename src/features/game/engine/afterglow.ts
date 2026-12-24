import { parsePuzzle } from './puzzleId';
import type { Size } from './generate';

export function createAfterglow(size: Size | 4 | 5 | 6, seed: number) {
  const board = typeof size === 'string' ? size : size + 'x' + size;
  const puzzle = parsePuzzle(`v3-${board}-35236fda346627c1c9ffd572-c-${seed}`);
  if (!puzzle) throw new RangeError('Expected an unsigned 32-bit seed');
  return puzzle;
}
