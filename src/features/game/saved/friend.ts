import { readSwaps, writeSwaps, type Game } from './attempts';
import type { Puzzle } from '../engine/puzzleId';
import { read, write } from './local';

// The fingerprint of a friend, which comes with a link to a gradient they solved. It is shown
// only once the player has solved the same gradient.
const param = 'swaps';
const key = 'gradient-game.friends.v1';
// Links stay short, and only the last few friends are remembered.
const longest = 200;
const most = 10;

export const canTravel = ({ length }: Game['history']) => length > 0 && length <= longest;
export const addFriend = (url: URL, history: Game['history']) =>
  url.searchParams.set(param, writeSwaps(history));

const check = (swaps: unknown, puzzle: Puzzle) =>
  typeof swaps === 'string' && swaps.length <= 2 * longest ? readSwaps(swaps, puzzle) : null;

// Anything that does not solve the gradient is ignored.
export const friendFromUrl = (url: URL, puzzle: Puzzle) =>
  check(url.searchParams.get(param), puzzle);

// Friends that could not be stored stay available while the tab is open.
let unsaved: string[][] | null = null;
const saved = () => {
  const friends: unknown = unsaved ?? read(key);
  return Array.isArray(friends) ? friends.filter(Array.isArray) : [];
};

// Takes the fingerprint out of the link and remembers it by the ID of its gradient.
export function keepFriend(url: URL, puzzle: Puzzle) {
  const history = friendFromUrl(url, puzzle);
  url.searchParams.delete(param);
  if (!history) return;
  const others = saved().filter(([id]) => id !== puzzle.id);
  const friends = [[puzzle.id, writeSwaps(history)], ...others].slice(0, most);
  unsaved = write(key, friends) ? null : friends;
}

export const friendOf = (puzzle: Puzzle) =>
  check(saved().find(([id]) => id === puzzle.id)?.[1], puzzle);
