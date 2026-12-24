import { expect, test, vi } from 'vitest';
import { badgesOf, type BadgeSummary } from './badgeRules';
import { dailyOn, firstDay, specialDays } from './daily';
import { addDays } from './engine/daily';
import { parsePuzzle } from './engine/puzzleId';
import { chapters } from './levels';
import { rewards } from './rewards';

// Tests use a made-up list of Dailies. The special dates are the published ones.
vi.mock('./daily', async (original) => {
  const { default: published } = await import('./daily.json?raw');
  const specialDays = new Set(Object.keys(JSON.parse(published).special));
  return { ...(await original<object>()), specialDays };
});

type Solve = BadgeSummary['solves'][number];

let clock = 0;
const solve = (news: Partial<Solve> = {}): Solve => ({
  mode: 'Classic',
  puzzle: parsePuzzle(`v3-4x4-35236fda346627c1c9ffd572-c-${clock++}`)!,
  day: undefined,
  at: clock,
  late: false,
  score: 1000,
  history: [[0, 1]],
  minimum: 1,
  hints: 0,
  undos: 0,
  patterns: false,
  home: 2,
  ...news,
});
const shape = (size: string) => parsePuzzle(`v3-${size}-35236fda346627c1c9ffd572-c-${clock++}`)!;
const daily = (day: string, late = false) =>
  solve({ mode: 'Daily', day, late, puzzle: shape('6x6') });
const many = <T>(count: number, make: (i: number) => T): T[] =>
  Array.from({ length: count }, (_, i) => make(i));
const nth = (n: number) => addDays(firstDay, n);
const stepOf = (id: string, solves: Solve[], news: Partial<BadgeSummary> = {}) =>
  badgesOf({ solves, best: {}, longest: 0, repaired: 0, ...news }).find((one) => one.id === id)!
    .step;

const sundays = many(500, (i) => daily(nth(i))).filter(
  ({ day }) => new Date(day!).getUTCDay() === 0,
);
const monthEnds = many(800, (i) => nth(i)).filter((day) => addDays(day, 1).endsWith('-01'));
const special = many(365, (i) => nth(i)).filter((day) => specialDays.has(day.slice(5)));
const sizes = ['4x4', '4x6', '5x5', '6x6', '7x7'];

const shapeOnce = shape('4x4');

// For each badge, solves that count exactly n, checked just below and at every step.
const cases: Record<string, [steps: number[], make: (n: number) => Solve[]]> = {
  'perfect-match': [[1, 10, 50], (n) => [...many(n, () => solve()), solve({ score: 999 })]],
  'big-picture': [[1, 5, 25], (n) => [...many(n, () => solve({ puzzle: shape('7x7') })), solve()]],
  'own-eyes': [[5, 25, 100], (n) => [...many(n, () => solve()), solve({ hints: 1 })]],
  'no-second-thoughts': [[5, 25, 100], (n) => [...many(n, () => solve()), solve({ undos: 1 })]],
  'corner-reader': [[1, 10, 30], (n) => [...sundays.slice(0, n), { ...sundays[40]!, late: true }]],
  'clean-run': [[2, 5, 10], (n) => [...many(n, () => solve()), solve({ score: 1 }), solve()]],
  collector: [
    [10, 100, 365],
    (n) => [...many(n - 1, () => solve()), ...many(2, () => solve({ puzzle: shapeOnce }))],
  ],
  regular: [[4, 12, 52], (n) => many(n, (i) => daily(nth(7 * i + 3)))],
  'every-shape': [
    [3, 4, 5],
    (n) => sizes.slice(0, n).map((size) => solve({ puzzle: shape(size) })),
  ],
  'time-traveler': [[1, 10, 50], (n) => [...many(n, (i) => daily(nth(i), true)), daily(nth(99))]],
  'quiet-mind': [[5, 25, 100], (n) => [...many(n, () => solve({ mode: 'Zen' })), solve()]],
  'pattern-reader': [[1, 10, 50], (n) => [...many(n, () => solve({ patterns: true })), solve()]],
  'special-day': [
    [1, 4, 8],
    (n) => [...special.slice(0, n).map((day) => daily(day)), daily(nth(1))],
  ],
  'old-friend': [[5], (n) => [...many(n, () => solve({ puzzle: shapeOnce })), solve()]],
  'same-time-next-year': [[2], (n) => many(n, (i) => daily(`${2027 + i}-03-04`))],
  'the-long-way': [
    [3],
    (n) => [solve({ minimum: 2, history: many(2 * n, (): [number, number] => [0, 1]) })],
  ],
};

test.each(Object.entries(cases))('%s: just below and at each step', (id, [steps, make]) => {
  steps.forEach((needed, i) => {
    expect(stepOf(id, make(needed - 1))).toBe(i);
    expect(stepOf(id, make(needed))).toBe(i + 1);
    expect(
      stepOf(
        id,
        make(needed)
          .reverse()
          .map((one, at) => (id === 'clean-run' ? one : { ...one, at })),
      ),
    ).toBe(i + 1);
  });
});

test.each([
  ['day-by-day', 'longest', [7, 30, 100]],
  ['mended', 'repaired', [1, 5, 15]],
] as const)('%s follows the streak', (id, key, steps) => {
  steps.forEach((needed, i) => {
    expect(stepOf(id, [], { [key]: needed - 1 })).toBe(i);
    expect(stepOf(id, [], { [key]: needed })).toBe(i + 1);
  });
});

test('full months count every Daily of a month, the first one from the first Daily', () => {
  [1, 3, 12].forEach((months, i) => {
    const count = many(800, nth).indexOf(monthEnds[months - 1]!) + 1;
    const days = many(count, (n) => daily(nth(n), n % 2 === 0));
    expect(stepOf('full-month', days)).toBe(i + 1);
    expect(stepOf('full-month', days.slice(1))).toBe(i);
  });
});

test('chapters count once their last level is solved', () => {
  // Steps come with the first, the third and the last chapter.
  [1, 3, 6].forEach((needed, i) => {
    const ids = chapters
      .slice(0, needed)
      .flatMap(({ levels }) => levels.map((one) => one.puzzle.id));
    const best = Object.fromEntries(ids.map((id) => [id, 500]));
    expect(stepOf('storyteller', [], { best })).toBe(i + 1);
    delete best[ids.at(-1)!];
    expect(stepOf('storyteller', [], { best })).toBe(i);
  });
});

test('hues count from the corners, and the game has all twelve', () => {
  const reached = (solves: Solve[]) =>
    badgesOf({ solves, best: {}, longest: 0, repaired: 0 }).find(
      ({ id }) => id === 'around-the-wheel',
    )!;
  expect(reached([]).count).toBe(0);
  const all = [
    ...chapters.flatMap(({ levels }) => levels.map(({ puzzle }) => puzzle)),
    ...rewards.map(({ puzzle }) => puzzle),
    dailyOn(firstDay)?.puzzle ?? [],
  ].flat();
  expect(reached(all.map((puzzle) => solve({ puzzle }))).count).toBe(12);
  // Adding gradients one by one passes each step at its number.
  const steps = all.map((_, i) => reached(all.slice(0, i + 1).map((puzzle) => solve({ puzzle }))));
  for (const { count, step } of steps)
    expect(step).toBe([6, 9, 12].filter((needed) => count >= needed).length);
});

test('there are 21 badges, three of them secret, and Zen never counts as scored', () => {
  const badges = badgesOf({ solves: [solve({ mode: 'Zen' })], best: {}, longest: 0, repaired: 0 });
  expect(badges).toHaveLength(21);
  expect(badges.filter(({ secret }) => secret)).toHaveLength(3);
  expect(badges.filter(({ step }) => step)).toEqual([]);
  expect(new Set(badges.map(({ corners }) => corners)).size).toBe(21);
});
