import { hintFor } from './classic';
import type { Size } from './afterglow';
import { createPuzzle, solution, swap, isLocked, isSolved } from './puzzle';

export const modes = ['Classic', 'Zen', 'Daily'] as const;
interface GameState {
  mode: (typeof modes)[number];
  size: Size;
  history: readonly (readonly [number, number])[];
  hint: readonly [number, number] | null;
  hints: number;
  undos: number;
  puzzle: (ReturnType<typeof createPuzzle> & { day?: string }) | null;
  board: readonly number[];
  selected: number | null;
  phase: 'preview' | 'playing' | 'won';
}

export const initialState: GameState = {
  mode: 'Classic',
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
  | { type: 'continue'; attempt: GameState }
  | { type: 'mode'; mode: GameState['mode'] }
  | { type: 'difficulty'; size: Size }
  | { type: 'undo' }
  | { type: 'hint' }
  | { type: 'restart' }
  | { type: 'reset' }
  | { type: 'start'; seed: number }
  | { type: 'daily'; day: string }
  | { type: 'shuffle'; seed: number }
  | { type: 'drag'; from: number; position: number }
  | { type: 'select'; position: number };

function beginAttempt(
  { size, mode }: GameState,
  puzzle: NonNullable<GameState['puzzle']>,
): GameState {
  return { ...initialState, mode, size, puzzle, board: puzzle.opening, phase: 'playing' };
}

export function gameReducer(state: GameState, action: Action): GameState {
  if (action.type === 'continue') return state.phase === 'preview' ? action.attempt : state;
  if (action.type === 'mode') {
    if (state.phase !== 'preview') return state;
    const size = action.mode === 'Daily' ? 5 : state.size;
    return { ...initialState, mode: action.mode, size, board: solution(size) };
  }
  if (action.type === 'difficulty' || action.type === 'reset') {
    if (action.type === 'difficulty' && (state.phase !== 'preview' || state.mode === 'Daily'))
      return state;
    const size = action.type === 'difficulty' ? action.size : state.size;
    return { ...initialState, mode: state.mode, size, board: solution(size) };
  }
  if (action.type === 'restart') return state.puzzle ? beginAttempt(state, state.puzzle) : state;
  if (action.type === 'daily') {
    if (state.mode !== 'Daily' || state.phase !== 'preview') return state;
    const seed = Number(action.day.replaceAll('-', ''));
    return beginAttempt(state, { ...createPuzzle(seed, state.size), day: action.day });
  }
  if (action.type === 'start' || action.type === 'shuffle') {
    if (state.mode === 'Daily') return state;
    if (action.type === 'start' ? state.phase !== 'preview' : state.phase === 'preview')
      return state;
    const puzzle = createPuzzle(action.seed, state.size);
    if (state.phase === 'won' && puzzle.id === state.puzzle?.id)
      return beginAttempt(state, createPuzzle((action.seed + 1) >>> 0, state.size));
    return beginAttempt(state, puzzle);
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
  const from = action.type === 'drag' ? action.from : state.selected;
  if (from === null) return { ...state, selected: position };
  if (from === position) return action.type === 'drag' ? state : { ...state, selected: null };
  if (isLocked(from, state.size) || state.board[from] === undefined) return state;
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
