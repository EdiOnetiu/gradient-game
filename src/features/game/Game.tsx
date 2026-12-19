import { useEffect, useReducer } from 'react';
import { gameReducer, initialState } from './engine/game';
import { tileColor, isLocked, swap } from './engine/puzzle';
import './Game.css';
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

  function shuffleTiles() {
    let shuffledTiles = board;
    for (let i = 0; i < board.length; i++) {
      if (!isLocked(i)) {
        let randomIndex = Math.floor(Math.random() * board.length);
        while (isLocked(randomIndex) || randomIndex === i) {
          randomIndex = Math.floor(Math.random() * board.length);
        }
        shuffledTiles = swap(shuffledTiles, i, randomIndex);
      }
    }
    return shuffledTiles;
  }

  return (
    <div className="container">
      <p className="title">{title}</p>
      <div
        style={{
          width: '700px',
          fontFamily: 'Oxygen',
          fontSize: '16px',
          color: '#333',
          textAlign: 'center',
          margin: '10px',
        }}
      >
        {description}
      </div>
      <div className="color-grid">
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

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <button
          className="buttons"
          disabled={phase !== 'playing'}
          style={{ backgroundColor: 'gray', marginRight: '10px' }}
          onClick={() => dispatch({ type: 'shuffle', board: shuffleTiles() })}
        >
          Shuffle Tiles
        </button>
        {phase !== 'preview' ? (
          <button
            className="buttons"
            style={{ backgroundColor: 'red' }}
            onClick={() => dispatch({ type: 'reset' })}
          >
            Reset game
          </button>
        ) : (
          <button
            className="buttons"
            style={{ backgroundColor: 'green' }}
            onClick={() => dispatch({ type: 'start', board: shuffleTiles() })}
          >
            Start game
          </button>
        )}
      </div>

      {phase !== 'preview' && (
        <div style={{ marginTop: '5px' }}>
          <p className="description">Total moves: {moves}</p>
        </div>
      )}
    </div>
  );
}
