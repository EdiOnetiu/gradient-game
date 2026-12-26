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

// A date as it is stored, such as 02-29.
export const birthdayDate = (month: number, day: number) =>
  [month + 1, day].map((part) => String(part).padStart(2, '0')).join('-');
export function birthdayParts(date: unknown) {
  if (typeof date !== 'string') return null;
  const [month, day] = [Number(date.slice(0, 2)) - 1, Number(date.slice(3))];
  return months[month]?.[day - 1] && birthdayDate(month, day) === date ? { month, day } : null;
}

const named = (month: number, day: number) => ({
  name: birthdayName(month, day),
  date: birthdayDate(month, day),
});
const names = new Map([
  ...months.flatMap((days, month) =>
    days.map((corners, i) => [corners, named(month, i + 1)] as const),
  ),
  // The first colors of two dates. Solves of them keep their name.
  ['69914bfff4282488fc1ee6a6', named(3, 24)],
  ['c68226fdd2a65e1d96d23a83', named(7, 18)],
]);
// Whether these corners would tell a date.
export const isBirthday = (corners = '') => names.has(corners);
// Known by its colors, so it keeps its name after a shuffle.
export const birthdayOf = (id: string) =>
  id.startsWith('v3-5x5-') ? names.get(id.split('-')[2]!) : undefined;
