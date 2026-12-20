import { hintFor } from './classic';
import type { Size } from './afterglow';
import { createPuzzle, solution, swap, isLocked, isSolved } from './puzzle';

interface GameState {
  size: Size;
  history: readonly (readonly [number, number])[];
  hint: readonly [number, number] | null;
  hints: number;
  undos: number;
  puzzle: ReturnType<typeof createPuzzle> | null;
  board: readonly number[];
  selected: number | null;
  phase: 'preview' | 'playing' | 'won';
}

export const initialState: GameState = {
  history: [],
  hint: null,
  hints: 0,
  undos: 0,
  puzzle: null,
  size: 4,
  board: solution(4),
  selected: null,
  phase: 'preview',
};

type Action =
  | { type: 'difficulty'; size: Size }
  | { type: 'undo' }
  | { type: 'hint' }
  | { type: 'restart' }
  | { type: 'reset' }
  | { type: 'start'; seed: number }
  | { type: 'shuffle'; seed: number }
  | { type: 'select'; position: number };

function beginAttempt(size: Size, puzzle: ReturnType<typeof createPuzzle>): GameState {
  return { ...initialState, size, puzzle, board: puzzle.opening, phase: 'playing' };
}

export function gameReducer(state: GameState, action: Action): GameState {
  if (action.type === 'difficulty' || action.type === 'reset') {
    if (action.type === 'difficulty' && state.phase !== 'preview') return state;
    const size = action.type === 'difficulty' ? action.size : state.size;
    return { ...initialState, size, board: solution(size) };
  }
  if (action.type === 'restart')
    return state.puzzle ? beginAttempt(state.size, state.puzzle) : state;
  if (action.type === 'start' || action.type === 'shuffle') {
    const requiredPhase = action.type === 'start' ? 'preview' : 'playing';
    if (state.phase !== requiredPhase) return state;
    return beginAttempt(state.size, createPuzzle(action.seed, state.size));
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
  if (isLocked(position, state.size) || state.board[position] === undefined) return state;
  if (state.selected === null) return { ...state, selected: position };
  if (state.selected === position) return { ...state, selected: null };
  const board = swap(state.board, state.selected, position);
  return {
    ...state,
    history: [...state.history, [state.selected, position]],
    hint: null,
    board,
    phase: isSolved(board) ? 'won' : 'playing',

    selected: null,
  };
}
