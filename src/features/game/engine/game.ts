import { createAfterglow } from './afterglow';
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
  // Swaps taken back since the last new one, latest last. Lives only while the page is open.
  undone: readonly (readonly [number, number])[];
  board: readonly number[];
  selected: number | null;
  phase: 'preview' | 'playing' | 'won';
  // Began after the day of its Daily had ended.
  late: boolean;
  // The swaps of the friend whose link began it.
  friend: string | undefined;
}

function preview(mode: GameState['mode'], puzzle: Puzzle): GameState {
  return {
    mode,
    puzzle: reseed(puzzle, 0),
    history: [],
    hint: null,
    hints: 0,
    undos: 0,
    undone: [],
    board: solutionOf(puzzle),
    selected: null,
    phase: 'preview',
    late: false,
    friend: undefined,
  };
}

// The start screen puts the day's own gradient in place of this one.
export const initialState = preview('Daily', createAfterglow(6, 0));

type Action =
  | { type: 'continue'; attempt: GameState }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'hint' }
  | { type: 'restart'; today?: string }
  | { type: 'reset' }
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

export function gameReducer(state: GameState, action: Action): GameState {
  const { mode, puzzle } = state;
  if (action.type === 'continue') return state.phase === 'preview' ? action.attempt : state;
  if (action.type === 'reset') return initialState;
  if (action.type === 'restart')
    return state.phase === 'preview'
      ? state
      : { ...beginAttempt(mode, puzzle, action.today), friend: state.friend };
  if (action.type === 'shuffle') {
    if (mode === 'Daily' || state.phase === 'preview') return state;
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
      undone: [...state.undone, last],
    };
  }
  // Making the swap again costs a move, like doing it by hand.
  if (action.type === 'redo') {
    const last = state.undone.at(-1);
    if (!last) return state;
    return {
      ...state,
      board: swap(state.board, ...last),
      selected: null,
      history: [...state.history, last],
      hint: null,
      undone: state.undone.slice(0, -1),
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
    undone: [],
    hint: null,
    board,
    phase: isSolved(board) ? 'won' : 'playing',
    selected: null,
  };
}
