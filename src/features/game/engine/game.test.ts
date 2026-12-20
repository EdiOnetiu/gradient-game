import { expect, test } from 'vitest';
import { initialState, gameReducer } from './game';
import { createPuzzle, swap, solution } from './puzzle';

const home = solution(4);
test('a swap moves IDs while locked clicks preserve selection', () => {
  const playing = gameReducer(initialState, { type: 'start', seed: 0 });
  const selected = gameReducer(playing, { type: 'select', position: 1 });
  expect(gameReducer(selected, { type: 'select', position: 0 })).toBe(selected);
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  expect(moved.board.slice(0, 3)).toEqual([0, 13, 11]);
  expect(moved.moves).toBe(1);
  expect(moved.selected).toBeNull();
  expect(initialState.board.slice(0, 3)).toEqual([0, 1, 2]);
});

test('preview ignores selection and shuffle', () => {
  expect(gameReducer(initialState, { type: 'select', position: 1 })).toBe(initialState);
  expect(gameReducer(initialState, { type: 'shuffle', seed: 0 })).toBe(initialState);
});
test('only completed swaps count and each attempt starts clean', () => {
  const board = createPuzzle(0, 4).opening;
  const playing = gameReducer(initialState, { type: 'start', seed: 0 });
  expect(playing).toMatchObject({ moves: 0, selected: null, board });
  const selected = gameReducer(playing, { type: 'select', position: 1 });
  expect(gameReducer(selected, { type: 'select', position: 1 })).toEqual(playing);
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  const pending = gameReducer(moved, { type: 'select', position: 5 });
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
  expect(gameReducer(won, { type: 'select', position: 5 })).toBe(won);
  expect(gameReducer(won, { type: 'shuffle', seed: 0 })).toBe(won);
  expect(gameReducer(won, { type: 'start', seed: 0 })).toBe(won);
  expect(gameReducer(won, { type: 'reset' })).toEqual(initialState);
});

test('a seed replays the same puzzle after a move', () => {
  const start = gameReducer(initialState, { type: 'start', seed: 0 });
  expect(start.puzzle).toEqual(createPuzzle(0, 4));
  const selected = gameReducer(start, { type: 'select', position: 1 });
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  expect(gameReducer(moved, { type: 'shuffle', seed: 0 })).toEqual(start);
});

test('restart restores the latest opening after reshuffling and clears selection', () => {
  expect(gameReducer(initialState, { type: 'restart' })).toBe(initialState);
  const first = gameReducer(initialState, { type: 'start', seed: 0 });
  const second = gameReducer(first, { type: 'shuffle', seed: 42 });
  const selected = gameReducer(second, { type: 'select', position: 1 });
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  const pending = gameReducer(moved, { type: 'select', position: 5 });
  expect(gameReducer(pending, { type: 'restart' })).toEqual(second);
});

test('undo consumes only the last move and clears a pending selection', () => {
  const start = gameReducer(initialState, { type: 'start', seed: 0 });
  expect(gameReducer(start, { type: 'undo' })).toBe(start);
  const first = gameReducer(gameReducer(start, { type: 'select', position: 1 }), {
    type: 'select',
    position: 2,
  });
  const second = gameReducer(gameReducer(first, { type: 'select', position: 5 }), {
    type: 'select',
    position: 4,
  });
  const pending = gameReducer(second, { type: 'select', position: 6 });
  const undone = gameReducer(pending, { type: 'undo' });
  expect(undone.board).toEqual(first.board);
  expect(undone.moves).toBe(1);
  expect(undone.selected).toBeNull();
  expect(gameReducer(undone, { type: 'undo' })).toBe(undone);
  expect(gameReducer(first, { type: 'shuffle', seed: 0 })).toEqual(start);
});

test('winning blocks undo and restart permits another win', () => {
  const start = gameReducer(initialState, { type: 'start', seed: 42 });
  let state = start;
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const position of home) {
      const match = state.board.indexOf(position);
      if (match === position) continue;
      state = gameReducer(state, { type: 'select', position });
      state = gameReducer(state, { type: 'select', position: match });
    }
    expect(state.phase).toBe('won');
    expect(gameReducer(state, { type: 'undo' })).toBe(state);
    state = gameReducer(state, { type: 'restart' });
    expect(state).toEqual(start);
  }
});

test.each([4, 5, 6] as const)('difficulty %i persists through attempts and reset', (size) => {
  const preview = gameReducer(initialState, { type: 'difficulty', size });
  expect(preview.board).toEqual(solution(size));
  const playing = gameReducer(preview, { type: 'start', seed: 42 });
  expect(gameReducer(playing, { type: 'difficulty', size: 5 })).toBe(playing);
  const shuffled = gameReducer(playing, { type: 'shuffle', seed: 0 });
  expect(shuffled.puzzle).toEqual(createPuzzle(0, size));
  expect(gameReducer(shuffled, { type: 'reset' })).toEqual(preview);
});
