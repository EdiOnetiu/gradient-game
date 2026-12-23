import { expect, test } from 'vitest';
import fixture from './fixtures/streak.json';
import { streakOf } from './streak';

test.each(fixture)('streak: $title', ({ today, solves, expected }) => {
  const before = structuredClone(solves);
  expect(streakOf(solves, today)).toEqual(expected);
  expect(streakOf([...solves].reverse(), today)).toEqual(expected);
  expect(solves).toEqual(before);
});

test('a day after today is ignored until it arrives', () => {
  const solves = [{ day: '2026-12-11', at: Date.parse('2026-12-10'), late: false }];
  expect(streakOf(solves, '2026-12-10')).toEqual({ current: 0, best: 0, repair: null });
  expect(streakOf(solves, '2026-12-11').current).toBe(1);
});
