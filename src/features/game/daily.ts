import { today } from './saved/clock';
import list from './daily.json';
import { dailyFor, validDay } from './engine/daily';
import { parsePuzzle, type Puzzle } from './engine/puzzleId';

export const firstDay = list.start;
// Such as 02-14.
export const specialDays: ReadonlySet<string> = new Set(Object.keys(list.special));

// Null for a day that has not begun or lies before the first Daily.
export function dailyOn(day: string) {
  const entry = day > today() ? null : dailyFor(day, list);
  const puzzle = entry && parsePuzzle(entry.id);
  return puzzle && { ...entry, puzzle: { ...puzzle, day } };
}

// The date and name for a file, such as 2026-12-23-some-name. Only for solved puzzles.
export function dailyTitle({ id, seed }: Puzzle) {
  const day = String(seed).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3');
  const daily = validDay(day) ? dailyOn(day) : null;
  if (daily?.puzzle.id !== id) return null;
  return day + '-' + daily.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');
}
