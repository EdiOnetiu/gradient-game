import { expect, test } from 'vitest';
import { createAfterglow } from './afterglow';
import { beginAttempt, gameReducer, initialState } from './game';
import { swap } from './puzzle';
import { openingOf, parsePuzzle, solutionOf } from './puzzleId';

const home = solutionOf(createAfterglow(4, 0));
const start = (seed: number, size: 4 | 5 | 6 = 4) =>
  beginAttempt('Classic', createAfterglow(size, seed));
test('a swap moves IDs while locked clicks preserve selection', () => {
  const playing = start(0);
  const selected = gameReducer(playing, { type: 'select', position: 1 });
  expect(gameReducer(selected, { type: 'select', position: 0 })).toBe(selected);
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  expect(moved.board.slice(0, 3)).toEqual([0, 13, 11]);
  expect(moved.history.length).toBe(1);
  expect(moved.selected).toBeNull();
  expect(playing.board.slice(0, 3)).toEqual([0, 11, 13]);
});

test('preview ignores selection and shuffle', () => {
  expect(gameReducer(initialState, { type: 'select', position: 1 })).toBe(initialState);
  expect(gameReducer(initialState, { type: 'shuffle', seed: 0 })).toBe(initialState);
});
test('only completed swaps count and each attempt starts clean', () => {
  const board = openingOf(createAfterglow(4, 0));
  const playing = start(0);
  expect(playing).toMatchObject({ history: [], selected: null, board });
  const selected = gameReducer(playing, { type: 'select', position: 1 });
  expect(gameReducer(selected, { type: 'select', position: 1 })).toEqual(playing);
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  const pending = gameReducer(moved, { type: 'select', position: 5 });
  expect(pending.history.length).toBe(1);
  expect(gameReducer(pending, { type: 'continue', attempt: start(1) })).toBe(pending);
  expect(gameReducer(pending, { type: 'shuffle', seed: 0 })).toEqual(playing);
  expect(gameReducer(pending, { type: 'reset' })).toEqual(initialState);
});

test('the winning swap counts once and freezes play until reset', () => {
  const playing = {
    ...start(0),
    board: swap(home, 1, 2),
  };
  const selected = gameReducer(playing, { type: 'select', position: 1 });
  const won = gameReducer(selected, { type: 'select', position: 2 });
  expect(won).toMatchObject({ phase: 'won', history: [[1, 2]], board: home, selected: null });
  expect(gameReducer(won, { type: 'select', position: 5 })).toBe(won);
  expect(gameReducer(won, { type: 'shuffle', seed: 0 })).toEqual(start(1));
  expect(gameReducer(won, { type: 'continue', attempt: start(1) })).toBe(won);
  expect(gameReducer(won, { type: 'reset' })).toEqual(initialState);
});

test('a seed replays the same puzzle after a move', () => {
  const opened = start(0);
  expect(opened.puzzle).toEqual(createAfterglow(4, 0));
  const selected = gameReducer(opened, { type: 'select', position: 1 });
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  expect(gameReducer(moved, { type: 'shuffle', seed: 0 })).toEqual(opened);
});

test('restart restores the latest opening after reshuffling and clears selection', () => {
  expect(gameReducer(initialState, { type: 'restart' })).toBe(initialState);
  const first = start(0);
  const second = gameReducer(first, { type: 'shuffle', seed: 42 });
  const selected = gameReducer(second, { type: 'select', position: 1 });
  const moved = gameReducer(selected, { type: 'select', position: 2 });
  const pending = gameReducer(moved, { type: 'select', position: 5 });
  expect(gameReducer(pending, { type: 'restart' })).toEqual(second);
});

test('undo walks back to the opening and clears a pending selection', () => {
  const opened = start(0);
  expect(gameReducer(opened, { type: 'undo' })).toBe(opened);
  const first = gameReducer(gameReducer(opened, { type: 'select', position: 1 }), {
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
  expect(undone.history.length).toBe(1);
  expect(undone.selected).toBeNull();
  const restored = gameReducer(undone, { type: 'undo' });
  expect(restored).toMatchObject({ board: opened.board, history: [], undos: 2 });
  expect(gameReducer(restored, { type: 'undo' })).toBe(restored);
  expect(gameReducer(restored, { type: 'restart' })).toEqual(opened);
  expect(gameReducer(first, { type: 'shuffle', seed: 0 })).toEqual(opened);
});

test('winning blocks undo and restart permits another win', () => {
  const opened = start(42);
  let state = opened;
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
    expect(state).toEqual(opened);
  }
});

test.each([4, 5, 6] as const)('size %i persists through a shuffle', (size) => {
  const playing = gameReducer(initialState, { type: 'continue', attempt: start(42, size) });
  expect(playing.board).toEqual(openingOf(createAfterglow(size, 42)));
  const shuffled = gameReducer(playing, { type: 'shuffle', seed: 0 });
  expect(shuffled.puzzle).toEqual(createAfterglow(size, 0));
});

test('a hint is charged once until the board changes and clears on undo or restart', () => {
  const hint = { type: 'hint' } as const;
  expect(gameReducer(initialState, hint)).toBe(initialState);
  const opened = start(0);
  const help = gameReducer(gameReducer(opened, { type: 'select', position: 2 }), hint);
  expect(help).toMatchObject({
    hint: [1, 13],
    hints: 1,
    board: opened.board,
    selected: null,
    history: [],
  });
  expect(gameReducer(help, hint)).toBe(help);
  const moved = gameReducer(gameReducer(help, { type: 'select', position: 1 }), {
    type: 'select',
    position: 13,
  });
  expect(moved.hint).toBeNull();
  const undone = gameReducer(gameReducer(moved, hint), { type: 'undo' });
  expect(undone).toMatchObject({ hint: null, hints: 2, undos: 1, board: opened.board });
  expect(gameReducer(undone, { type: 'restart' })).toEqual(opened);
  expect(gameReducer(undone, { type: 'shuffle', seed: 0 })).toEqual(opened);
});

test('Daily keeps its opening until reset and marks a later restart', () => {
  expect(initialState).toMatchObject({ mode: 'Daily', phase: 'preview', puzzle: { width: 6 } });
  const puzzle = { ...createAfterglow(6, 20261220), day: '2026-12-20' };
  const game = beginAttempt('Daily', puzzle, '2026-12-20');
  expect(game.puzzle).toEqual(puzzle);
  expect(gameReducer(game, { type: 'shuffle', seed: 1 })).toBe(game);
  expect(gameReducer(game, { type: 'restart', today: '2026-12-20' })).toEqual(game);
  expect(gameReducer(game, { type: 'restart', today: '2026-12-21' })).toEqual({
    ...game,
    late: true,
  });
  expect(gameReducer(game, { type: 'reset' })).toEqual(initialState);
});
test('Zen keeps its size and mode on shuffle', () => {
  const zen = beginAttempt('Zen', createAfterglow(6, 42));
  const shuffled = gameReducer(zen, { type: 'shuffle', seed: 1 });
  expect(shuffled).toMatchObject({ mode: 'Zen', puzzle: createAfterglow(6, 1) });
});

test('drag replaces a prior selection and counts exactly one reversible swap', () => {
  const game = start(0);
  const selected = gameReducer(game, { type: 'select', position: 4 });
  for (const [from, position] of [
    [0, 2],
    [2, 15],
    [2, 2],
    [16, 2],
    [1, -1],
  ] as const)
    expect(gameReducer(selected, { type: 'drag', from, position })).toBe(selected);
  const moved = gameReducer(selected, { type: 'drag', from: 1, position: 2 });
  expect(moved.history).toEqual([[1, 2]]);
  expect(moved.selected).toBeNull();
  expect(gameReducer(moved, { type: 'undo' }).board).toEqual(game.board);
});

test('a shared puzzle keeps its gradient on shuffle and resets to the start screen', () => {
  const puzzle = parsePuzzle('v3-5x5-35236fda346627c1c9ffd572-e-107')!;
  const game = beginAttempt('Shared', puzzle);
  expect(gameReducer(game, { type: 'select', position: 5 })).toBe(game);
  const shuffled = gameReducer(game, { type: 'shuffle', seed: 3 });
  expect(shuffled).toMatchObject({
    mode: 'Shared',
    puzzle: { id: 'v3-5x5-35236fda346627c1c9ffd572-e-3', colors: puzzle.colors, locks: 'edge' },
  });
  expect(gameReducer(shuffled, { type: 'restart' })).toEqual(shuffled);
  expect(gameReducer(shuffled, { type: 'reset' })).toEqual(initialState);
});
