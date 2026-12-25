import { expect, test } from 'vitest';
import { parsePuzzle } from './engine/puzzleId';
import { statsOf, type StatSolve } from './stats';

const now = new Date(2026, 5, 20, 12);
const solve = (size: string, news: Partial<StatSolve> = {}): StatSolve => ({
  mode: 'Classic',
  puzzle: parsePuzzle(`v3-${size}-35236fda346627c1c9ffd572-c-42`)!,
  score: 1000,
  hints: 0,
  home: 10,
  at: now.getTime(),
  ...news,
});
const counts = (solves: StatSolve[]) => statsOf(solves, now).scores.map(({ count }) => count);

test('without solves there is nothing to average', () => {
  expect(statsOf([], now)).toMatchObject({
    solved: 0,
    perfect: 0,
    average: null,
    withoutHints: null,
  });
  expect(statsOf([], now).favorite).toBeUndefined();
});

test('one solve', () => {
  expect(statsOf([solve('4x4')], now)).toMatchObject({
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
  expect(statsOf(zen, now)).toMatchObject({
    solved: 2,
    scored: 0,
    perfect: 0,
    average: null,
    tiles: 20,
  });
  expect(counts(zen)).toEqual([0, 0, 0, 0, 0]);
});

test('a mix, calculated by hand', () => {
  const mix = [
    solve('4x4'),
    solve('6x6', { mode: 'Daily', score: 999, home: 32 }),
    solve('6x6', { mode: 'Shared', score: 750 }),
    solve('4x4', { score: 749, hints: 1 }),
    solve('5x5', { score: 500 }),
    solve('5x5', { score: 250, hints: 2 }),
    solve('5x5', { score: 249 }),
    solve('4x4', { mode: 'Zen', score: 1000 }),
  ];
  const { average, withoutHints, ...rest } = statsOf(mix, now);
  expect(average).toBeCloseTo(4497 / 7);
  expect(withoutHints).toBeCloseTo(5 / 7);
  // 4×4 and 5×5 tie: the larger one wins.
  expect(rest).toMatchObject({ solved: 8, scored: 7, perfect: 1, favorite: '5×5', tiles: 102 });
  expect(counts(mix)).toEqual([1, 2, 2, 1, 1]);
  expect(statsOf([...mix].reverse(), now)).toMatchObject(rest);
});

test('5,000 solves take under 200 ms', () => {
  const many = Array.from({ length: 5000 }, (_, i) => solve('6x6', { score: i % 1001 }));
  // The fastest of three, because other tests run beside this one.
  const times = [0, 1, 2].map(() => {
    const start = performance.now();
    statsOf(many, now);
    return performance.now() - start;
  });
  expect(Math.min(...times)).toBeLessThan(200);
});

test('days, months, the largest board and the color solved most', () => {
  const at = (month: number, day: number) => new Date(2026, month, day, 9).getTime();
  const solves = [
    solve('4x4', { at: at(5, 2) }),
    solve('7x7', { at: at(5, 2), mode: 'Zen' }),
    solve('5x5', { at: at(4, 30), score: 700 }),
    solve('4x4', { at: at(3, 30) }),
  ];
  const { months, days, largest, families, latest, recent } = statsOf(solves, now);
  expect(months).toEqual([2, 1]);
  expect(days).toBe(3);
  expect(largest.size).toBe('7×7');
  expect(families[0]!.count).toBe(4);
  expect(latest).toHaveLength(4);
  // Oldest first, without Zen.
  expect(recent).toEqual([1000, 700, 1000]);
  expect(
    statsOf([solve('4x4', { at: new Date(2025, 11, 31).getTime() })], new Date(2026, 0, 1)).months,
  ).toEqual([0, 1]);
});
