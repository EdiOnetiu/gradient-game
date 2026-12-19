import { expect, test } from 'vitest';
import { initialState, gameReducer } from './game';
import { swap, home } from './puzzle';

test('a swap moves IDs while locked clicks preserve selection', () => {
  const playing = gameReducer(initialState, { type: 'start', board: swap(home, 3, 4) });
  const selected = gameReducer(playing, { type: 'select', position: 1 });
  expect(gameReducer(selected, { type: 'select', position: 0 })).toBe(selected);
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  expect(moved.board.slice(0, 3)).toEqual([0, 2, 1]);
  expect(moved.moves).toBe(1);
  expect(moved.selected).toBeNull();
  expect(initialState.board.slice(0, 3)).toEqual([0, 1, 2]);
});

test('preview ignores selection and shuffle', () => {
  expect(gameReducer(initialState, { type: 'select', position: 1 })).toBe(initialState);
  expect(gameReducer(initialState, { type: 'shuffle', board: swap(home, 1, 2) })).toBe(
    initialState,
  );
});
test('only completed swaps count and each attempt starts clean', () => {
  const board = swap(home, 3, 4);
  const playing = gameReducer(initialState, { type: 'start', board });
  expect(playing).toMatchObject({ moves: 0, selected: null, board });
  const selected = gameReducer(playing, { type: 'select', position: 1 });
  expect(gameReducer(selected, { type: 'select', position: 1 })).toEqual(playing);
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  const pending = gameReducer(moved, { type: 'select', position: 3 });
  expect(pending.moves).toBe(1);
  expect(gameReducer(pending, { type: 'start', board })).toBe(pending);
  expect(gameReducer(pending, { type: 'shuffle', board })).toEqual(playing);
  expect(gameReducer(pending, { type: 'reset' })).toEqual(initialState);
});
