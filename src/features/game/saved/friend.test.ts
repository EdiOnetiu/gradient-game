import { expect, test } from 'vitest';
import { hintFor } from '../engine/classic';
import { beginAttempt, gameReducer } from '../engine/game';
import { parsePuzzle, type Puzzle } from '../engine/puzzleId';
import { loadAttempts, saveAttempt } from './attempts';
import { addFriend, canTravel, friendFromUrl, friendOf } from './friend';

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

test('a fingerprint travels in a link for its gradient only', () => {
  const [puzzle, other] = [puzzleOf(1), puzzleOf(2)];
  const history = solve(puzzle);
  const url = link();
  addFriend(url, history);
  const swaps = friendFromUrl(new URL(url.href), puzzle);
  expect(friendOf(swaps, puzzle)).toEqual(history);
  expect(friendFromUrl(url, other)).toBeUndefined();
  expect(friendOf(swaps, other)).toBeNull();
});

test('a link that does not solve the gradient is ignored', () => {
  const puzzle = puzzleOf(1);
  const url = link();
  addFriend(url, solve(puzzle));
  const good = url.searchParams.get('swaps')!;
  const bad = ['', '1', good.slice(2), good.slice(0, -2), good + good, '01', '__', '<b>', '%00'];
  for (const swaps of [...bad, '12'.repeat(100_000)])
    expect(friendFromUrl(link(swaps), puzzle), swaps.slice(0, 40)).toBeUndefined();
});

test('a saved game keeps the friend it began with, also after a restart', () => {
  const puzzle = puzzleOf(1);
  const url = link();
  addFriend(url, solve(puzzle));
  const friend = friendFromUrl(url, puzzle);
  const game = { ...beginAttempt('Shared', puzzle), friend };
  saveAttempt(game);
  const { Shared } = loadAttempts();
  expect(Shared).toEqual(game);
  expect(gameReducer(Shared!, { type: 'restart' }).friend).toBe(friend);
  expect(gameReducer(Shared!, { type: 'shuffle', seed: 5 }).friend).toBeUndefined();
  // Anything else in its place does no harm.
  const key = 'gradient-game.attempt.v3.Shared';
  localStorage.setItem(
    key,
    JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), friend: 7 }),
  );
  expect(loadAttempts().Shared).toEqual({ ...game, friend: undefined });
});

test('long ways stay out of links', () => {
  expect(canTravel([])).toBe(false);
  expect(canTravel(Array(201).fill([1, 2]))).toBe(false);
});
