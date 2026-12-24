import { expect, test } from 'vitest';
import fixture from './fixtures/streak.json';
import { streakOf } from './streak';

test.each(fixture)('streak: $title', ({ today, solves, expected }) => {
  const before = structuredClone(solves);
  const result = streakOf(solves, today);
  expect(result).toMatchObject(expected);
  expect(streakOf([...solves].reverse(), today)).toEqual(result);
  // The latest run is the streak, or one that ended before yesterday.
  const yesterday = new Date(Date.parse(today) - 86_400_000).toISOString().slice(0, 10);
  if (result.current) expect(result.run).toHaveLength(result.current);
  else expect((result.run.at(-1)?.day ?? '') < yesterday).toBe(true);
  expect(solves).toEqual(before);
});

test('a day after today is ignored until it arrives', () => {
  const solves = [{ day: '2026-12-11', at: Date.parse('2026-12-10'), late: false }];
  expect(streakOf(solves, '2026-12-10')).toEqual({
    current: 0,
    best: 0,
    repair: null,
    run: [],
    ended: null,
    repaired: 0,
  });
  expect(streakOf(solves, '2026-12-11').current).toBe(1);
});
