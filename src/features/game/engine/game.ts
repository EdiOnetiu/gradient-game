import { createPuzzle, home, swap, isLocked, isSolved } from './puzzle';

interface GameState {
  puzzle: ReturnType<typeof createPuzzle> | null;
  board: readonly number[];
  selected: number | null;
  moves: number;
  phase: 'preview' | 'playing' | 'won';
}

export const initialState: GameState = {
  puzzle: null,
  board: home,
  selected: null,
  moves: 0,
  phase: 'preview',
};

type Action =
  | { type: 'reset' }
  | { type: 'start'; seed: number }
  | { type: 'shuffle'; seed: number }
  | { type: 'select'; position: number };

export function gameReducer(state: GameState, action: Action): GameState {
  if (action.type === 'reset') return initialState;
  if (action.type === 'start' || action.type === 'shuffle') {
    const requiredPhase = action.type === 'start' ? 'preview' : 'playing';
    if (state.phase !== requiredPhase) return state;
    const puzzle = createPuzzle(action.seed);
    return { ...initialState, puzzle, board: puzzle.opening, phase: 'playing' };
  }
  const { position } = action;
  if (state.phase !== 'playing' || isLocked(position) || state.board[position] === undefined)
    return state;
  if (state.selected === null) return { ...state, selected: position };
  if (state.selected === position) return { ...state, selected: null };
  const board = swap(state.board, state.selected, position);
  return {
    puzzle: state.puzzle,
    board,
    phase: isSolved(board) ? 'won' : 'playing',
    moves: state.moves + 1,
    selected: null,
  };
}
