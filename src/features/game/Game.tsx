import { useState, useReducer, useRef } from 'react';
import { gameReducer, initialState } from './engine/game';
import styles from './Game.module.css';
import Board from './Board';

export default function Game() {
  const [{ board, selected, moves, phase }, dispatch] = useReducer(gameReducer, initialState);

  const firstMovable = useRef<HTMLButtonElement>(null);
  const [message, setMessage] = useState('');
  function select(position: number) {
    const location = `row ${Math.floor(position / 6) + 1}, column ${(position % 6) + 1}`;
    if (selected === null) setMessage(`Selected ${location}.`);
    else if (selected === position) setMessage('Selection cancelled.');
    else setMessage(`Swapped with ${location}. ${moves + 1} ${moves === 0 ? 'move' : 'moves'}.`);
    dispatch({ type: 'select', position });
  }
  return (
    <main className={styles.container}>
      <h1 className={styles.title}>Gradient Game</h1>
      <p className={styles.description}>
        Restore the gradient. Corners stay locked. Select two tiles to swap them.
      </p>
      <p className={styles.description}>
        Use arrows to move, Home or End for row edges, Enter or Space to select, and Escape to
        cancel.
      </p>
      <Board
        board={board}
        selected={selected}
        playing={phase === 'playing'}
        firstMovable={firstMovable}
        onSelect={select}
      />

      <div className={styles.controls}>
        <button
          className={styles.buttons}
          disabled={phase !== 'playing'}
          style={{ backgroundColor: 'gray' }}
          onClick={() => {
            dispatch({ type: 'shuffle', seed: Math.floor(Math.random() * 2 ** 32) });
            setMessage('Shuffled. No moves yet.');
          }}
        >
          Shuffle Tiles
        </button>
        {phase !== 'preview' ? (
          <button
            className={styles.buttons}
            style={{ backgroundColor: 'red' }}
            onClick={(event) => {
              event.currentTarget.focus();
              setMessage('Reset to preview.');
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
              setMessage('Game started.');
              firstMovable.current?.focus();
            }}
          >
            Start game
          </button>
        )}
      </div>

      {phase !== 'preview' && <p className={styles.description}>Total moves: {moves}</p>}
      <p role="status" aria-atomic="true" className={styles.description}>
        {phase === 'won' ? `Solved in ${moves} moves!` : message}
      </p>
    </main>
  );
}
