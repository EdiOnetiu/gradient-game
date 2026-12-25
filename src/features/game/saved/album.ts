import { localDay } from './clock';
import { seasonIn, type Season } from '../engine/season';
import type { Piece } from './progress';
import { inOrder } from './stats';

// A third of a season.
export const places = 30;

// Each day played hangs one gradient in the page of its season: its Daily, or else the first one
// solved. All years count together, and after a full page the next day starts
// a new one.
export function albumOf(solves: readonly Piece[], south: boolean) {
  const days = new Map<string, Piece>();
  for (const solve of inOrder(solves)) {
    const date = solve.on ?? localDay(solve.at);
    const hung = days.get(date);
    if (!hung || (solve.day === date && hung.day !== date)) days.set(date, solve);
  }
  const album: Record<Season, Piece[][]> = {
    spring: [[]],
    summer: [[]],
    autumn: [[]],
    winter: [[]],
  };
  for (const [date, solve] of [...days].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const pages = album[seasonIn(Number(date.slice(5, 7)) - 1, south)];
    if (pages.at(-1)!.length < places) pages.at(-1)!.push(solve);
    else pages.push([solve]);
  }
  return album;
}
