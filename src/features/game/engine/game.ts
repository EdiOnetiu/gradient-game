import { home, swap, isLocked } from './puzzle';

interface GameState {
  board: readonly number[];
  selected: number | null;
  moves: number;
  started: boolean;
}

export const initialState: GameState = { board: home, selected: null, moves: 0, started: false };

type Action =
  | { type: 'reset' }
  | { type: 'start' | 'shuffle'; board: readonly number[] }
  | { type: 'select'; position: number };

export function gameReducer(state: GameState, action: Action): GameState {
  if (action.type === 'start' || action.type === 'shuffle') {
    if (action.type === 'start' ? state.started : !state.started) return state;
    return { ...initialState, started: true, board: action.board };
  }
  if (!state.started) return state;
  switch (action.type) {
    case 'reset':
      return initialState;
    case 'select': {
      const { position } = action;
      if (isLocked(position) || state.board[position] === undefined) return state;
      if (state.selected === null) return { ...state, selected: position };
      if (state.selected === position) return { ...state, selected: null };
      return {
        ...state,
        board: swap(state.board, state.selected, position),
        moves: state.moves + 1,
        selected: null,
      };
    }
  }
}
