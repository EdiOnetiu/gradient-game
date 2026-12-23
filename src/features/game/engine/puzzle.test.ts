import { expect, test } from 'vitest';
import { createAfterglow } from './afterglow';
import { isSolved, shuffle, swap } from './puzzle';
import { isLocked, openingOf, solutionOf } from './puzzleId';

const hard = createAfterglow(6, 0);
const home = solutionOf(hard);
const movable = home.filter((i) => !isLocked(hard, i));

test('swapping twice restores the solution without mutating the input', () => {
  const changed = swap(home, 1, 2);
  expect(changed.slice(1, 3)).toEqual([home[2], home[1]]);
  expect(isSolved(home)).toBe(true);
  expect(isSolved(changed)).toBe(false);
  expect(isSolved(swap(changed, 1, 2))).toBe(true);
  expect(isSolved([])).toBe(false);
});
test.each([
  [-1, 1],
  [1, 36],
  [1.5, 2],
])('rejects missing positions %i and %i', (a, b) => {
  expect(() => swap(home, a, b)).toThrow(RangeError);
});

test('a solved shuffle retries with fresh draws then swaps the first movable pair', () => {
  let draws = 0;
  const result = shuffle(home, movable, () => {
    draws++;
    return 1 - Number.EPSILON;
  });
  expect(draws).toBe(62);
  expect(result.slice(0, 6)).toEqual([0, 2, 1, 3, 4, 5]);
  expect(result.slice(6)).toEqual(home.slice(6));
});

test('a retry can produce a nontrivial opening', () => {
  let draws = 0;
  const result = shuffle(home, movable, () => (++draws === 32 ? 0 : 1 - Number.EPSILON));
  expect(result[1]).toBe(34);
  expect(result[34]).toBe(1);
});
test('rejects draws outside the unit interval', () => {
  expect(() => shuffle(home, movable, () => 1)).toThrow(RangeError);
});
test.each([-1, 1.5, NaN, Infinity, 2 ** 32])('rejects seed %s', (seed) => {
  expect(() => createAfterglow(4, seed)).toThrow(RangeError);
});

test('the shuffle keeps its draw order at both seed extremes', () => {
  expect(openingOf(hard)).toEqual([
    0, 31, 23, 25, 27, 5, 26, 28, 24, 32, 33, 4, 34, 22, 2, 21, 11, 19, 13, 14, 9, 20, 3, 7, 29, 12,
    18, 17, 16, 15, 30, 6, 8, 1, 10, 35,
  ]);
  expect(openingOf(createAfterglow(6, 0xffffffff))).toEqual([
    0, 18, 15, 32, 6, 5, 17, 22, 27, 1, 11, 9, 12, 26, 33, 3, 2, 20, 14, 10, 28, 8, 34, 21, 24, 4,
    13, 19, 16, 25, 30, 29, 23, 7, 31, 35,
  ]);
});
