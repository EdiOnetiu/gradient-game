import { createAfterglow, type Size } from './afterglow';
import { hintFor } from './classic';
import { isSolved, swap } from './puzzle';
import { isLocked, openingOf, reseed, solutionOf, type Puzzle } from './puzzleId';

// Modes offered on the start screen. Shared puzzles arrive through a link.
export const modes = ['Classic', 'Zen', 'Daily'] as const;
interface GameState {
  mode: (typeof modes)[number] | 'Shared';
  puzzle: Puzzle & { day?: string };
  history: readonly (readonly [number, number])[];
  hint: readonly [number, number] | null;
  hints: number;
  undos: number;
  board: readonly number[];
  selected: number | null;
  phase: 'preview' | 'playing' | 'won';
  // Began after the UTC day of its Daily had ended.
  late: boolean;
}

function preview(mode: GameState['mode'], puzzle: Puzzle): GameState {
  return {
    mode,
    puzzle: reseed(puzzle, 0),
    history: [],
    hint: null,
    hints: 0,
    undos: 0,
    board: solutionOf(puzzle),
    selected: null,
    phase: 'preview',
    late: false,
  };
}

export const initialState = preview('Classic', createAfterglow(4, 0));

type Action =
  | { type: 'continue'; attempt: GameState }
  | { type: 'mode'; mode: (typeof modes)[number] }
  | { type: 'difficulty'; size: Size }
  | { type: 'undo' }
  | { type: 'hint' }
  | { type: 'restart'; today?: string }
  | { type: 'reset' }
  | { type: 'start'; seed: number }
  | { type: 'daily'; day: string }
  | { type: 'shuffle'; seed: number }
  | { type: 'drag'; from: number; position: number }
  | { type: 'select'; position: number };

// Pass today when a player begins, so that an old Daily is marked late.
export function beginAttempt(
  mode: GameState['mode'],
  puzzle: GameState['puzzle'],
  today?: string,
): GameState {
  const late = !!puzzle.day && !!today && puzzle.day < today;
  return { ...preview(mode, puzzle), puzzle, board: openingOf(puzzle), phase: 'playing', late };
}

export const daySeed = (day: string) => Number(day.replaceAll('-', ''));

export function dailyPuzzle(day: string): GameState['puzzle'] {
  return { ...createAfterglow(5, daySeed(day)), day };
}

export function gameReducer(state: GameState, action: Action): GameState {
  const { mode, puzzle } = state;
  if (action.type === 'continue') return state.phase === 'preview' ? action.attempt : state;
  if (action.type === 'mode') {
    if (state.phase !== 'preview') return state;
    return preview(action.mode, action.mode === 'Daily' ? createAfterglow(5, 0) : puzzle);
  }
  if (action.type === 'difficulty') {
    if (state.phase !== 'preview' || mode === 'Daily') return state;
    return preview(mode, createAfterglow(action.size, 0));
  }
  // The start screen has no shared mode, so a shared puzzle resets to the default game.
  if (action.type === 'reset') return mode === 'Shared' ? initialState : preview(mode, puzzle);
  if (action.type === 'restart')
    return state.phase === 'preview' ? state : beginAttempt(mode, puzzle, action.today);
  if (action.type === 'daily') {
    if (mode !== 'Daily' || state.phase !== 'preview') return state;
    return beginAttempt(mode, dailyPuzzle(action.day));
  }
  if (action.type === 'start' || action.type === 'shuffle') {
    if (mode === 'Daily') return state;
    if (action.type === 'start' ? state.phase !== 'preview' : state.phase === 'preview')
      return state;
    const repeated = state.phase === 'won' && action.seed === puzzle.seed;
    return beginAttempt(mode, reseed(puzzle, repeated ? (action.seed + 1) >>> 0 : action.seed));
  }
  if (state.phase !== 'playing') return state;
  if (action.type === 'hint') {
    if (state.hint) return state;
    return { ...state, hint: hintFor(state.board), hints: state.hints + 1, selected: null };
  }
  if (action.type === 'undo') {
    const last = state.history.at(-1);
    if (!last) return state;
    return {
      ...state,
      board: swap(state.board, ...last),
      selected: null,
      history: state.history.slice(0, -1),
      hint: null,
      undos: state.undos + 1,
    };
  }
  const { position } = action;
  if (isLocked(puzzle, position) || state.board[position] === undefined) return state;
  const from = action.type === 'drag' ? action.from : state.selected;
  if (from === null) return { ...state, selected: position };
  if (from === position) return action.type === 'drag' ? state : { ...state, selected: null };
  if (isLocked(puzzle, from) || state.board[from] === undefined) return state;
  const board = swap(state.board, from, position);
  return {
    ...state,
    history: [...state.history, [from, position]],
    hint: null,
    board,
    phase: isSolved(board) ? 'won' : 'playing',
    selected: null,
  };
}
