import { today } from './clock';
import list from './daily.json';
import { dailyFor } from './engine/daily';
import { parsePuzzle } from './engine/puzzleId';

// Null for a day that has not begun or lies before the first Daily.
export function dailyOn(day: string) {
  const entry = day > today() ? null : dailyFor(day, list);
  const puzzle = entry && parsePuzzle(entry.id);
  return puzzle && { ...entry, puzzle: { ...puzzle, day } };
}
