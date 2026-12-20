import { expect, test } from 'vitest';
import { tileColor, createPuzzle, shuffleOpening, home, isLocked, isSolved, swap } from './puzzle';

test('only the four corners are locked', () => {
  expect(home.filter((i) => isLocked(i, 6))).toEqual([0, 5, 30, 35]);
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

test('a solved shuffle retries with fresh draws then swaps the first movable pair', () => {
  let draws = 0;
  const result = shuffleOpening(() => {
    draws++;
    return 1 - Number.EPSILON;
  });
  expect(draws).toBe(62);
  expect(result.slice(0, 6)).toEqual([0, 2, 1, 3, 4, 5]);
  expect(result.slice(6)).toEqual(home.slice(6));
});

test('a retry can produce a nontrivial opening', () => {
  let draws = 0;
  const result = shuffleOpening(() => (++draws === 32 ? 0 : 1 - Number.EPSILON));
  expect(result[1]).toBe(34);
  expect(result[34]).toBe(1);
});
test('rejects draws outside the unit interval', () => {
  expect(() => shuffleOpening(() => 1)).toThrow(RangeError);
});
test.each([-1, 1.5, NaN, Infinity, 2 ** 32])('rejects seed %s', (seed) => {
  expect(() => createPuzzle(seed)).toThrow(RangeError);
});

test('version 1 reproduces the unsigned seed extremes', () => {
  expect(tileColor(0)).toBe('rgb(50, 50, 50)');
  expect(tileColor(35)).toBe('rgb(250, 150, 250)');
  expect(createPuzzle(0)).toEqual({
    id: 'v1-0',
    opening: [
      0, 31, 23, 25, 27, 5, 26, 28, 24, 32, 33, 4, 34, 22, 2, 21, 11, 19, 13, 14, 9, 20, 3, 7, 29,
      12, 18, 17, 16, 15, 30, 6, 8, 1, 10, 35,
    ],
  });
  expect(createPuzzle(0xffffffff)).toEqual({
    id: 'v1-4294967295',
    opening: [
      0, 18, 15, 32, 6, 5, 17, 22, 27, 1, 11, 9, 12, 26, 33, 3, 2, 20, 14, 10, 28, 8, 34, 21, 24, 4,
      13, 19, 16, 25, 30, 29, 23, 7, 31, 35,
    ],
  });
});

test('seeded openings are reproducible unsolved permutations with fixed corners', () => {
  for (let seed = 0; seed < 128; seed++) {
    const { opening } = createPuzzle(seed);
    expect(createPuzzle(seed).opening).toEqual(opening);
    expect([...opening].sort((a, b) => a - b)).toEqual(home);
    expect(isSolved(opening)).toBe(false);
    for (const i of [0, 5, 30, 35]) expect(opening[i]).toBe(i);
  }
});

test.each([4, 5, 6] as const)('v2 reproduces %i-wide openings and locks only corners', (size) => {
  const corners = [0, size - 1, size * (size - 1), size * size - 1];
  const solved = Array.from({ length: size * size }, (_, i) => i);
  expect(solved.filter((i) => isLocked(i, size))).toEqual(corners);
  for (const seed of [0, 42, 0xffffffff]) {
    const puzzle = createPuzzle(seed, size);
    expect(puzzle.id).toBe(`v2-${size}-${seed}`);
    expect(createPuzzle(seed, size)).toEqual(puzzle);
    expect([...puzzle.opening].sort((a, b) => a - b)).toEqual(solved);
    expect(isSolved(puzzle.opening)).toBe(false);
    for (const i of corners) expect(puzzle.opening[i]).toBe(i);
  }
});
