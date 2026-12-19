import { expect, test } from 'vitest';
import { initialState, gameReducer } from './game';
import { createPuzzle, swap, home } from './puzzle';

test('a swap moves IDs while locked clicks preserve selection', () => {
  const playing = gameReducer(initialState, { type: 'start', seed: 0 });
  const selected = gameReducer(playing, { type: 'select', position: 1 });
  expect(gameReducer(selected, { type: 'select', position: 0 })).toBe(selected);
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  expect(moved.board.slice(0, 3)).toEqual([0, 23, 31]);
  expect(moved.moves).toBe(1);
  expect(moved.selected).toBeNull();
  expect(initialState.board.slice(0, 3)).toEqual([0, 1, 2]);
});

test('preview ignores selection and shuffle', () => {
  expect(gameReducer(initialState, { type: 'select', position: 1 })).toBe(initialState);
  expect(gameReducer(initialState, { type: 'shuffle', seed: 0 })).toBe(initialState);
});
test('only completed swaps count and each attempt starts clean', () => {
  const board = createPuzzle(0).opening;
  const playing = gameReducer(initialState, { type: 'start', seed: 0 });
  expect(playing).toMatchObject({ moves: 0, selected: null, board });
  const selected = gameReducer(playing, { type: 'select', position: 1 });
  expect(gameReducer(selected, { type: 'select', position: 1 })).toEqual(playing);
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  const pending = gameReducer(moved, { type: 'select', position: 3 });
  expect(pending.moves).toBe(1);
  expect(gameReducer(pending, { type: 'start', seed: 0 })).toBe(pending);
  expect(gameReducer(pending, { type: 'shuffle', seed: 0 })).toEqual(playing);
  expect(gameReducer(pending, { type: 'reset' })).toEqual(initialState);
});

test('the winning swap counts once and freezes play until reset', () => {
  const playing = {
    ...gameReducer(initialState, { type: 'start', seed: 0 }),
    board: swap(home, 1, 2),
  };
  const selected = gameReducer(playing, { type: 'select', position: 1 });
  const won = gameReducer(selected, { type: 'select', position: 2 });
  expect(won).toMatchObject({ phase: 'won', moves: 1, board: home, selected: null });
  expect(gameReducer(won, { type: 'select', position: 3 })).toBe(won);
  expect(gameReducer(won, { type: 'shuffle', seed: 0 })).toBe(won);
  expect(gameReducer(won, { type: 'start', seed: 0 })).toBe(won);
  expect(gameReducer(won, { type: 'reset' })).toBe(initialState);
});

test('a seed replays the same puzzle after a move', () => {
  const start = gameReducer(initialState, { type: 'start', seed: 0 });
  expect(start.puzzle).toEqual(createPuzzle(0));
  const selected = gameReducer(start, { type: 'select', position: 1 });
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  expect(gameReducer(moved, { type: 'shuffle', seed: 0 })).toEqual(start);
});
