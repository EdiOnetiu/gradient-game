import { beforeEach, expect, test, vi } from 'vitest';
import { hintFor } from '../engine/classic';
import { beginAttempt, gameReducer } from '../engine/game';
import { parsePuzzle, type Puzzle } from '../engine/puzzleId';
import { addFriend, canTravel, friendFromUrl, friendOf, keepFriend } from './friend';

const puzzleOf = (seed: number) => parsePuzzle('v3-4x4-35236fda346627c1c9ffd572-c-' + seed)!;
function solve(puzzle: Puzzle) {
  let game = beginAttempt('Shared', puzzle);
  while (game.phase === 'playing') {
    const [from, position] = hintFor(game.board)!;
    game = gameReducer(game, { type: 'drag', from, position });
  }
  return game.history;
}
const link = (swaps?: string) =>
  new URL('https://example.org/' + (swaps === undefined ? '' : '?swaps=' + swaps));

beforeEach(() => localStorage.clear());

test('a fingerprint travels in a link and is kept for its gradient only', () => {
  const [puzzle, other] = [puzzleOf(1), puzzleOf(2)];
  const history = solve(puzzle);
  const url = link();
  addFriend(url, history);
  expect(friendFromUrl(new URL(url.href), puzzle)).toEqual(history);
  expect(friendFromUrl(url, other)).toBeNull();
  keepFriend(url, puzzle);
  expect(url.search).toBe('');
  expect(friendOf(puzzle)).toEqual(history);
  expect(friendOf(other)).toBeNull();
});

test('a link that does not solve the gradient is ignored', () => {
  const puzzle = puzzleOf(1);
  const url = link();
  addFriend(url, solve(puzzle));
  const good = url.searchParams.get('swaps')!;
  const bad = ['', '1', good.slice(2), good.slice(0, -2), good + good, '01', '__', '<b>', '%00'];
  for (const swaps of [...bad, '12'.repeat(100_000)]) {
    const broken = link(swaps);
    expect(friendFromUrl(broken, puzzle), swaps.slice(0, 40)).toBeNull();
    keepFriend(broken, puzzle);
  }
  expect(friendOf(puzzle)).toBeNull();
  for (const damaged of ['{}', '[1]', '[["' + puzzle.id + '"]]', 'x']) {
    localStorage.setItem('gradient-game.friends.v1', damaged);
    expect(friendOf(puzzle)).toBeNull();
  }
});

test('a fingerprint that cannot be stored stays while the tab is open', () => {
  const url = link();
  const history = solve(puzzleOf(1));
  addFriend(url, history);
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full');
  });
  keepFriend(url, puzzleOf(1));
  full.mockRestore();
  expect(friendOf(puzzleOf(1))).toEqual(history);
});

test('long ways stay out of links, and only the last ten friends are kept', () => {
  expect(canTravel([])).toBe(false);
  expect(canTravel(Array(201).fill([1, 2]))).toBe(false);
  for (let seed = 1; seed <= 12; seed++) {
    const url = link();
    addFriend(url, solve(puzzleOf(seed)));
    keepFriend(url, puzzleOf(seed));
  }
  expect(friendOf(puzzleOf(2))).toBeNull();
  expect(friendOf(puzzleOf(3))).not.toBeNull();
  expect(friendOf(puzzleOf(12))).not.toBeNull();
});
