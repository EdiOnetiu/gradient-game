import type { Size } from './afterglow';
import { createPuzzle, solution, swap, isLocked, isSolved } from './puzzle';

interface GameState {
  size: Size;
  lastSwap: readonly [number, number] | null;
  puzzle: ReturnType<typeof createPuzzle> | null;
  board: readonly number[];
  selected: number | null;
  moves: number;
  phase: 'preview' | 'playing' | 'won';
}

export const initialState: GameState = {
  lastSwap: null,
  puzzle: null,
  size: 4,
  board: solution(4),
  selected: null,
  moves: 0,
  phase: 'preview',
};

type Action =
  | { type: 'difficulty'; size: Size }
  | { type: 'undo' }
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
  if (action.type === 'undo') {
    if (state.phase !== 'playing' || !state.lastSwap) return state;
    return {
      ...state,
      board: swap(state.board, ...state.lastSwap),
      selected: null,
      lastSwap: null,
      moves: state.moves - 1,
    };
  }
  const { position } = action;
  if (
    state.phase !== 'playing' ||
    isLocked(position, state.size) ||
    state.board[position] === undefined
  )
    return state;
  if (state.selected === null) return { ...state, selected: position };
  if (state.selected === position) return { ...state, selected: null };
  const board = swap(state.board, state.selected, position);
  return {
    lastSwap: [state.selected, position],
    puzzle: state.puzzle,
    size: state.size,
    board,
    phase: isSolved(board) ? 'won' : 'playing',
    moves: state.moves + 1,
    selected: null,
  };
}
