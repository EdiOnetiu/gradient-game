import { expect, test } from 'vitest';
import { parsePuzzle } from '../engine/puzzleId';
import { colorsFound, newColors } from './found';

const solve = (corners: string, at: number) => ({
  puzzle: parsePuzzle(`v3-4x4-${corners}-c-${at}`)!,
  at,
  score: 0,
});
const first = solve('35236fda346627c1c9ffd572', 1);
const second = solve('35236fda346627c1c9ff9d84', 2);

test('each color leads to the first gradient that had it', () => {
  const found = colorsFound([second, first]);
  expect(found.size).toBe(5);
  expect([...found.values()].filter((one) => one === first)).toHaveLength(4);
  expect([...found.values()].at(-1)).toBe(second);
});

test('a win names only the colors that are new', () => {
  expect(newColors(first.puzzle, [], [first])).toHaveLength(4);
  expect(newColors(second.puzzle, [first], [first, second])).toHaveLength(1);
  // A replay finds nothing.
  expect(newColors(first.puzzle, [second, first], [second, first])).toEqual([]);
  // Neither does a solve that could not be stored.
  expect(newColors(second.puzzle, [first], [first])).toEqual([]);
});
