import { useState } from 'react';
import { flushSync } from 'react-dom';
import './App.css';
import Tile from './Components/Tile';

const title = 'Gradient Game';
const description =
  'Welcome to the Gradient game! In this game, you will be presented with a grid of colored tiles. Your goal is to rearrange the tiles so that they are in the correct order. Simply click on a tile to select it and then click on another tile to swap their positions. Try to solve the puzzle with as few moves as possible and restore the grid to the correct configuration. Good luck!';

const initialConfig = Array.from({ length: 36 }, (_, index) => {
  const row = Math.floor(index / 6);
  const col = index % 6;
  return `rgb(${50 + row * 40}, ${50 + (row + col) * 10}, ${50 + col * 40})`;
});

function swapColors(board: string[], a: number, b: number) {
  const first = board[a];
  const second = board[b];
  if (first === undefined || second === undefined) {
    throw new RangeError(`Missing tile for swap at ${a} and ${b}`);
  }
  board[a] = second;
  board[b] = first;
}

function ColorGrid() {
  const [colors, setColors] = useState(initialConfig);
  const [selectedTile, setSelectedTile] = useState<number | null>(null);

  const [moveCounter, setMoveCounter] = useState(0);
  const [isGameStarted, setIsGameStarted] = useState(false);

  function updateBoard(nextColors: string[], moves: number, started = isGameStarted) {
    function commitBoard() {
      setColors(nextColors);
      setMoveCounter(moves);
    }
    if (!started || nextColors.some((color, i) => color !== initialConfig[i])) {
      commitBoard();
      return;
    }
    // Commit the winning board before the blocking dialog.
    flushSync(commitBoard);
    window.alert(`Congratulations! You solved the puzzle in ${moves} moves!`);
  }

  function resetGame() {
    setMoveCounter(0);
    setColors(initialConfig);
    setIsGameStarted(false);
  }

  function shuffleTiles() {
    const shuffledTiles = colors.slice();
    for (let i = 0; i < 36; i++) {
      if (i !== 0 && i !== 5 && i !== 30 && i !== 35) {
        let randomIndex = Math.floor(Math.random() * 36);
        while (
          randomIndex === 0 ||
          randomIndex === 5 ||
          randomIndex === 30 ||
          randomIndex === 35 ||
          randomIndex === i
        ) {
          randomIndex = Math.floor(Math.random() * 36);
        }
        swapColors(shuffledTiles, i, randomIndex);
      }
    }
    return shuffledTiles;
  }

  function handleTileClick(index: number) {
    // If no tile is currently selected, select this tile
    if (selectedTile === null) {
      setSelectedTile(index);
      return;
    }

    // If the selected tile is the same as the clicked tile, deselect it and return
    if (selectedTile === index) {
      setSelectedTile(null);
      return;
    }

    // Swap the colors of the selected and clicked tiles
    const newColors = [...colors];
    swapColors(newColors, index, selectedTile);
    setSelectedTile(null);
    updateBoard(newColors, moveCounter + 1);
  }

  function handleStartButtonClick() {
    setIsGameStarted(true);
    updateBoard(shuffleTiles(), 0, true);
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
        {colors.map((color, index) => (
          <Tile
            key={index}
            index={index}
            color={color}
            onClick={() => handleTileClick(index)}
            selected={index === selectedTile}
          />
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <button
          className="buttons"
          style={{ backgroundColor: 'gray', marginRight: '10px' }}
          onClick={() => updateBoard(shuffleTiles(), moveCounter)}
        >
          Shuffle Tiles
        </button>
        {isGameStarted ? (
          <button className="buttons" style={{ backgroundColor: 'red' }} onClick={resetGame}>
            Reset game
          </button>
        ) : (
          <button
            className="buttons"
            style={{ backgroundColor: 'green' }}
            onClick={handleStartButtonClick}
          >
            Start game
          </button>
        )}
      </div>

      {isGameStarted && (
        <div style={{ marginTop: '5px' }}>
          <p className="description">Total moves: {moveCounter}</p>
        </div>
      )}
    </div>
  );
}

function App() {
  return <ColorGrid />;
}

export default App;
