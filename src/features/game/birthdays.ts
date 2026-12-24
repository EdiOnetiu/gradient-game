import months from './birthdays.json';
import { parsePuzzle } from './engine/puzzleId';

const dayAndMonth = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});
// Any leap year has all days.
export const birthdayName = (month: number, day: number) =>
  dayAndMonth.format(Date.UTC(2024, month, day));

// One gradient for each day of a leap year, by month. Both numbers belong to a real date,
// the month from 0. It plays as a shared puzzle.
export const birthdayPuzzle = (month: number, day: number) =>
  parsePuzzle(`v3-5x5-${months[month]![day - 1]}-c-${(month + 1) * 100 + day}`)!;
export const daysIn = (month: number) => months[month]!.length;

const names = new Map(
  months.flatMap((days, month) =>
    days.map((corners, i) => [corners, { name: birthdayName(month, i + 1) }]),
  ),
);
// Known by its colors, so it keeps its name after a shuffle.
export const birthdayOf = (id: string) =>
  id.startsWith('v3-5x5-') ? names.get(id.split('-')[2]!) : undefined;
