import { expect, test } from 'vitest';
import { parsePuzzle } from './engine/puzzleId';
import { statsOf, type StatSolve } from './stats';

const solve = (size: string, news: Partial<StatSolve> = {}): StatSolve => ({
  mode: 'Classic',
  puzzle: parsePuzzle(`v3-${size}-35236fda346627c1c9ffd572-c-42`)!,
  score: 1000,
  hints: 0,
  home: 10,
  ...news,
});
const counts = (solves: StatSolve[]) => statsOf(solves).scores.map(({ count }) => count);

test('without solves there is nothing to average', () => {
  expect(statsOf([])).toMatchObject({ solved: 0, perfect: 0, average: null, withoutHints: null });
  expect(statsOf([]).favorite).toBeUndefined();
});

test('one solve', () => {
  expect(statsOf([solve('4x4')])).toMatchObject({
    solved: 1,
    perfect: 1,
    average: 1000,
    withoutHints: 1,
    favorite: '4×4',
    tiles: 10,
  });
});

test('Zen counts toward gradients and tiles, never toward scores', () => {
  const zen = [solve('7x7', { mode: 'Zen' }), solve('7x7', { mode: 'Zen', hints: 3 })];
  expect(statsOf(zen)).toMatchObject({
    solved: 2,
    scored: 0,
    perfect: 0,
    average: null,
    tiles: 20,
  });
  expect(counts(zen)).toEqual([0, 0, 0, 0]);
});

test('a mix, calculated by hand', () => {
  const mix = [
    solve('4x4'),
    solve('6x6', { mode: 'Daily', score: 999, home: 32 }),
    solve('6x6', { mode: 'Shared', score: 900 }),
    solve('4x4', { score: 899, hints: 1 }),
    solve('5x5', { score: 800 }),
    solve('5x5', { score: 799, hints: 2 }),
    solve('5x5', { score: 0 }),
    solve('4x4', { mode: 'Zen', score: 1000 }),
  ];
  const { average, withoutHints, ...rest } = statsOf(mix);
  expect(average).toBeCloseTo(5397 / 7);
  expect(withoutHints).toBeCloseTo(5 / 7);
  // 4×4 and 5×5 tie: the larger one wins.
  expect(rest).toMatchObject({ solved: 8, scored: 7, perfect: 1, favorite: '5×5', tiles: 102 });
  expect(counts(mix)).toEqual([1, 2, 2, 2]);
  expect(statsOf([...mix].reverse())).toMatchObject(rest);
});

test('5,000 solves take under 200 ms', () => {
  const many = Array.from({ length: 5000 }, (_, i) => solve('6x6', { score: i % 1001 }));
  const start = performance.now();
  statsOf(many);
  expect(performance.now() - start).toBeLessThan(200);
});
