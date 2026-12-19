import { expect, test } from 'vitest';
import { home, isLocked, isSolved, swap } from './puzzle';

test('only the four corners are locked', () => {
  expect(home.filter(isLocked)).toEqual([0, 5, 30, 35]);
});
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
