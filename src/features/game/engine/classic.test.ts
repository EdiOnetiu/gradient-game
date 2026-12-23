import { expect, test } from 'vitest';
import { minimumMoves, hintFor, classicScore } from './classic';
import { createAfterglow } from './afterglow';
import { swap } from './puzzle';
import { isLocked, openingOf } from './puzzleId';

test('a three-cycle and a pair need three swaps', () => {
  expect(minimumMoves([0, 2, 3, 1, 5, 4])).toBe(3);
  expect(minimumMoves([0, 1, 2])).toBe(0);
  expect(classicScore(3, 3, 0, 0)).toBe(1000);
  expect(classicScore(3, 5, 1, 1)).toBe(375);
});

test.each([4, 5, 6] as const)('hints solve size %i optimally without touching corners', (size) => {
  const puzzle = createAfterglow(size, 42);
  let board = openingOf(puzzle);
  const target = minimumMoves(board);
  for (let left = target; left > 0; left--) {
    const [a, b] = hintFor(board)!;
    expect(isLocked(puzzle, a) || isLocked(puzzle, b)).toBe(false);
    board = swap(board, a, b);
    expect(minimumMoves(board)).toBe(left - 1);
  }
  expect(hintFor(board)).toBeNull();
});
