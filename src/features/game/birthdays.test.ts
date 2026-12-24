import { expect, test } from 'vitest';
import { birthdayName, birthdayOf, birthdayPuzzle, daysIn } from './birthdays';
import { isClean } from './engine/generate';
import { chapters } from './levels';

test('all 366 days have a readable gradient of their own', () => {
  const days = Array.from({ length: 12 }, (_, month) =>
    Array.from({ length: daysIn(month) }, (_, i) => [month, i + 1] as const),
  ).flat();
  expect(days).toHaveLength(366);
  expect(days.filter(([month, day]) => !isClean(birthdayPuzzle(month, day)))).toEqual([]);
  expect(new Set(days.map((date) => birthdayPuzzle(...date).id.split('-')[2])).size).toBe(366);
  for (const date of days)
    expect(birthdayOf(birthdayPuzzle(...date).id)?.name).toBe(birthdayName(...date));
  expect(birthdayName(1, 29)).toBe('29 February');
});

test('a birthday keeps its name after a shuffle, and other puzzles have none', () => {
  const { id } = birthdayPuzzle(2, 3);
  expect(birthdayOf(id.replace(/-303$/, '-77'))?.name).toBe('3 March');
  for (const other of [chapters[0]!.levels[0]!.puzzle.id, id.replace('5x5', '6x6')])
    expect(birthdayOf(other), other).toBeUndefined();
});
