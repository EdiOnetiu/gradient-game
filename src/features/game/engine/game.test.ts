import { expect, test } from 'vitest';
import { initialState, gameReducer } from './game';
import { swap, home } from './puzzle';

test('a swap moves IDs while locked clicks preserve selection', () => {
  const selected = gameReducer(initialState, { type: 'select', position: 1 });
  expect(gameReducer(selected, { type: 'select', position: 0 })).toBe(selected);
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  expect(moved.board.slice(0, 3)).toEqual([0, 2, 1]);
  expect(moved.moves).toBe(1);
  expect(moved.selected).toBeNull();
  expect(initialState.board.slice(0, 3)).toEqual([0, 1, 2]);
});

test('replaying start, shuffle and reset preserves the legacy selection', () => {
  const board = swap(home, 1, 2);
  const selected = gameReducer(initialState, { type: 'select', position: 3 });
  const start = { type: 'start', board } as const;
  const playing = gameReducer(selected, start);
  expect(playing).toEqual({ board, selected: 3, moves: 0, started: true });
  expect(gameReducer(selected, start)).toEqual(playing);
  const shuffled = gameReducer(playing, { type: 'shuffle', board: home });
  expect(shuffled).toEqual({ ...playing, board: home });
  expect(gameReducer(shuffled, { type: 'reset' })).toEqual(selected);
});
