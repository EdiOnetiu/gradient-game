import { readSwaps, writeSwaps, type Game } from './attempts';
import type { Puzzle } from '../engine/puzzleId';

// The fingerprint of a friend, which comes with a link to a gradient they solved. The game that
// begins from the link carries it, and shows it only once the player has solved it too.
export const friendParam = 'swaps';
// Links stay short.
const longest = 200;

export const canTravel = ({ length }: Game['history']) => length > 0 && length <= longest;
export const addFriend = (url: URL, history: Game['history']) =>
  url.searchParams.set(friendParam, writeSwaps(history));

// Anything that does not solve the gradient is ignored.
export const friendOf = (swaps: string | null | undefined, puzzle: Puzzle) =>
  swaps && swaps.length <= 2 * longest ? readSwaps(swaps, puzzle) : null;

export function friendFromUrl(url: URL, puzzle: Puzzle) {
  const swaps = url.searchParams.get(friendParam);
  return friendOf(swaps, puzzle) ? swaps! : undefined;
}
