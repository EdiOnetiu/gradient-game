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
  switch (action.type) {
    case 'reset':
      return { ...initialState, selected: state.selected };
    case 'start':
      return { ...state, board: action.board, started: true, moves: 0 };
    case 'shuffle':
      return { ...state, board: action.board };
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
