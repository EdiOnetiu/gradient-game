import { expect, test } from 'vitest';
import fixture from './fixtures/daily.json';
import published from '../daily.json?raw';
import { dailyFor, unscramble } from './daily';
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

test('decodes an entry with its own salt', () => {
  for (const { entry, salt, text } of fixture.scrambled) {
    expect(unscramble(text, salt)).toEqual(entry);
    expect(() => unscramble(text, salt + 1)).toThrow();
  }
});
