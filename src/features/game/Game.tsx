import { useEffect, useReducer, useRef } from 'react';
import { gameReducer, initialState } from './engine/game';
import styles from './Game.module.css';
import Board from './Board';

const title = 'Gradient Game';
const description =
  'Welcome to the Gradient game! In this game, you will be presented with a grid of colored tiles. Your goal is to rearrange the tiles so that they are in the correct order. Simply click on a tile to select it and then click on another tile to swap their positions. Try to solve the puzzle with as few moves as possible and restore the grid to the correct configuration. Good luck!';

export default function Game() {
  const [{ board, selected, moves, phase }, dispatch] = useReducer(gameReducer, initialState);

  const firstMovable = useRef<HTMLButtonElement>(null);
  // Announce only after React commits the board and move count.
  useEffect(() => {
    if (phase === 'won') {
      window.alert(`Congratulations! You solved the puzzle in ${moves} moves!`);
    }
  }, [phase, moves]);

  return (
    <div className={styles.container}>
      <p className={styles.title}>{title}</p>
      <div className={styles.description}>{description}</div>
      <Board
        board={board}
        selected={selected}
        playing={phase === 'playing'}
        firstMovable={firstMovable}
        onSelect={(position) => dispatch({ type: 'select', position })}
      />

      <div className={styles.controls}>
        <button
          className={styles.buttons}
          disabled={phase !== 'playing'}
          style={{ backgroundColor: 'gray' }}
          onClick={() => dispatch({ type: 'shuffle', seed: Math.floor(Math.random() * 2 ** 32) })}
        >
          Shuffle Tiles
        </button>
        {phase !== 'preview' ? (
          <button
            className={styles.buttons}
            style={{ backgroundColor: 'red' }}
            onClick={(event) => {
              event.currentTarget.focus();
              dispatch({ type: 'reset' });
            }}
          >
            Reset game
          </button>
        ) : (
          <button
            className={styles.buttons}
            style={{ backgroundColor: 'green' }}
            onClick={() => {
              dispatch({ type: 'start', seed: Math.floor(Math.random() * 2 ** 32) });
              firstMovable.current?.focus();
            }}
          >
            Start game
          </button>
        )}
      </div>

      {phase !== 'preview' && <p className={styles.description}>Total moves: {moves}</p>}
    </div>
  );
}
