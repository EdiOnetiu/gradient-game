import { randomDraws } from './puzzle';
import type { Puzzle } from './puzzleId';

// Entries are scrambled so that nobody reads future days by accident. See ADR 0007.
export interface DailyList {
  start: string;
  days: readonly string[];
  special: Readonly<Record<string, string>>;
}

export function unscramble(text: string, salt: number): { name: string; corners: string } {
  const draw = randomDraws(salt);
  const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0) ^ ((draw() * 2 ** 32) & 255));
  return JSON.parse(new TextDecoder().decode(bytes));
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
    id: `v3-6x6-${entry.corners}-c-${daySeed(day)}`,
    cornersOnly: new Date(day).getUTCDay() === 0,
  };
}
