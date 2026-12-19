import { useEffect, useReducer } from 'react';
import { gameReducer, initialState } from './engine/game';
import { tileColor } from './engine/puzzle';
import styles from './Game.module.css';
import Tile from './Tile';

const title = 'Gradient Game';
const description =
  'Welcome to the Gradient game! In this game, you will be presented with a grid of colored tiles. Your goal is to rearrange the tiles so that they are in the correct order. Simply click on a tile to select it and then click on another tile to swap their positions. Try to solve the puzzle with as few moves as possible and restore the grid to the correct configuration. Good luck!';

export default function Game() {
  const [{ board, selected, moves, phase }, dispatch] = useReducer(gameReducer, initialState);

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
      <div className={styles.grid} data-testid="board">
        {board.map((id, index) => (
          <Tile
            key={index}
            index={index}
            color={tileColor(id)}
            onClick={() => dispatch({ type: 'select', position: index })}
            selected={index === selected}
          />
        ))}
      </div>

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
            onClick={() => dispatch({ type: 'reset' })}
          >
            Reset game
          </button>
        ) : (
          <button
            className={styles.buttons}
            style={{ backgroundColor: 'green' }}
            onClick={() => dispatch({ type: 'start', seed: Math.floor(Math.random() * 2 ** 32) })}
          >
            Start game
          </button>
        )}
      </div>

      {phase !== 'preview' && <p className={styles.description}>Total moves: {moves}</p>}
    </div>
  );
}
