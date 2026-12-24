import { expect, test } from 'vitest';
import fixture from './fixtures/daily.json';
import published from '../daily.json?raw';
import { dailyFor, unscramble, weekOf, weeksOf } from './daily';
import { parsePuzzle } from './puzzleId';

test.each(fixture.cases)('Daily for $day', ({ day, expected }) => {
  expect(dailyFor(day, fixture.list)).toEqual(expected);
});

test('the published list has whole weeks from a Monday and a valid first day', () => {
  const list = JSON.parse(published);
  expect(new Date(list.start).getUTCDay()).toBe(1);
  expect(list.days.length % 7).toBe(0);
  expect(parsePuzzle(dailyFor(list.start, list)!.id)).not.toBeNull();
  const day = (n: number) => new Date(Date.parse(list.start) + n * 86_400_000).toISOString();
  expect(dailyFor(day(-1).slice(0, 10), list)).toBeNull();
});

test('a week runs from Monday to Sunday, also across a year', () => {
  const week = weekOf('2026-12-31');
  expect(week).toHaveLength(7);
  expect([week[0], week[4], week[6]]).toEqual(['2026-12-28', '2027-01-01', '2027-01-03']);
  expect(weekOf('2026-12-28')).toEqual(week);
  expect(weekOf('2027-01-03')).toEqual(week);
});

test('a month is whole weeks, also in a leap year and at the turn of a year', () => {
  const february = weeksOf('2028-02');
  expect(february).toHaveLength(5);
  expect(february.flat()).toContain('2028-02-29');
  expect(weeksOf('2027-02')).toHaveLength(4);
  expect(weeksOf('2026-12').at(-1)!.at(-1)).toBe('2027-01-03');
  expect(weeksOf('2027-01')[0]![0]).toBe('2026-12-28');
});

test('decodes an entry with its own salt', () => {
  for (const { entry, salt, text } of fixture.scrambled) {
    expect(unscramble(text, salt)).toEqual(entry);
    expect(() => unscramble(text, salt + 1)).toThrow();
  }
});
