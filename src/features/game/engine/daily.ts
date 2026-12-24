import { randomDraws } from './puzzle';
import type { Puzzle } from './puzzleId';

// Entries are scrambled so that nobody reads future days by accident. See ADR 0007.
export interface DailyList {
  start: string;
  days: readonly string[];
  special: Readonly<Record<string, string>>;
}

interface DailyEntry {
  name: string;
  corners: string;
  // The source stays in the data so that every fact can be checked.
  fact?: { text: string; source: string };
}

export function unscramble(text: string, salt: number): DailyEntry {
  const draw = randomDraws(salt);
  const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0) ^ ((draw() * 2 ** 32) & 255));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function validDay(day: unknown): day is string {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const time = Date.parse(day);
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(day);
}

export const isSunday = (day: string) => new Date(day).getUTCDay() === 0;

export const addDays = (day: string, days: number) =>
  new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);

// The seven days of the week around a date, Monday first.
export function weekOf(day: string) {
  const monday = addDays(day, -((new Date(day).getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

// Whole weeks that cover a month such as 2028-02.
export function weeksOf(month: string) {
  const weeks = [weekOf(month + '-01')];
  for (;;) {
    const next = addDays(weeks.at(-1)![0]!, 7);
    if (!next.startsWith(month)) return weeks;
    weeks.push(weekOf(next));
  }
}

export const daySeed = (day: string) => Number(day.replaceAll('-', ''));

export function isDailyPuzzle({ width, height, seed }: Puzzle, day: string) {
  return width === 6 && height === 6 && seed === daySeed(day);
}

// Decodes the entry for one day only. The list repeats, and special dates replace it.
export function dailyFor(day: string, { start, days, special }: DailyList) {
  const index = (Date.parse(day) - Date.parse(start)) / 86_400_000;
  if (index < 0) return null;
  const date = day.slice(5);
  const position = index % days.length;
  const entry =
    special[date] !== undefined
      ? unscramble(special[date], 10_000 + daySeed(date))
      : unscramble(days[position]!, position);
  return {
    number: index + 1,
    name: entry.name,
    fact: entry.fact?.text,
    id: `v3-6x6-${entry.corners}-c-${daySeed(day)}`,
    cornersOnly: isSunday(day),
  };
}
