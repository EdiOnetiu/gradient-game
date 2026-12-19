import { StrictMode } from 'react';
import { expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

test('start, swap two movable tiles, and reset the original board', async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  const tiles = container.querySelectorAll<HTMLDivElement>('.color-grid > div');
  const colors = () => Array.from(tiles, (tile) => tile.style.backgroundColor);
  expect(tiles).toHaveLength(36);
  const original = colors();
  expect(original[0]).toBe('rgb(50, 50, 50)');
  expect(original[8]).toBe('rgb(90, 80, 130)');
  expect(original[35]).toBe('rgb(250, 150, 250)');
  await user.click(screen.getByText('Start game'));
  const shuffled = colors();
  expect([...shuffled].sort()).toEqual([...original].sort());
  for (const i of [0, 5, 30, 35]) expect(shuffled[i]).toBe(original[i]);
  await user.click(tiles.item(0));
  await user.click(tiles.item(1));
  await user.click(tiles.item(2));
  expect(colors().slice(1, 3)).toEqual([shuffled[2], shuffled[1]]);
  expect(screen.getByText('Total moves: 1')).toBeInTheDocument();
  await user.click(screen.getByText('Reset game'));
  expect(colors()).toEqual(original);
  expect(screen.getByText('Start game')).toBeInTheDocument();
});

test('solving the grid announces the final move count once', () => {
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
  try {
    const { container } = render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    const cells = container.querySelectorAll<HTMLDivElement>('.color-grid > div');
    const tiles = Array.from(cells);
    const target = tiles.map((tile) => tile.style.backgroundColor);
    alert.mockImplementation(() => {
      expect(tiles.map((tile) => tile.style.backgroundColor)).toEqual(target);
    });
    fireEvent.click(cells.item(1));
    fireEvent.click(cells.item(2));
    fireEvent.click(screen.getByText('Start game'));
    let moves = 0;
    for (const [index, tile] of tiles.entries()) {
      const color = target[index];
      if (tile.style.backgroundColor === color) continue;
      const match = tiles.find((tile) => tile.style.backgroundColor === color);
      if (!match) throw new Error('Shuffle lost a color');
      fireEvent.click(tile);
      fireEvent.click(match);
      moves++;
    }
    expect(alert).toHaveBeenCalledExactlyOnceWith(
      `Congratulations! You solved the puzzle in ${moves} moves!`,
    );
    fireEvent.click(cells.item(1));
    fireEvent.click(cells.item(2));
    expect(screen.getByText(`Total moves: ${moves + 1}`)).toBeInTheDocument();
    expect(alert).toHaveBeenCalledTimes(1);
  } finally {
    alert.mockRestore();
  }
});

test('locked corners ignore clicks and a repeated click cancels selection', () => {
  const { container } = render(<App />);
  const tiles = container.querySelectorAll<HTMLDivElement>('.color-grid > div');
  fireEvent.click(tiles.item(1));
  for (const i of [0, 5, 30, 35]) {
    expect(tiles.item(i)).toHaveTextContent('x');
    fireEvent.click(tiles.item(i));
    expect(tiles.item(1).style.border).toBe('2px solid blue');
  }
  fireEvent.click(tiles.item(1));
  expect(tiles.item(1).style.border).not.toBe('2px solid blue');
});

test('legacy shuffle keeps moves and selection survives reset and start', () => {
  const { container } = render(<App />);
  const tiles = container.querySelectorAll<HTMLDivElement>('.color-grid > div');
  const click = (i: number) => fireEvent.click(tiles.item(i));
  click(1);
  click(2);
  expect(tiles.item(1).style.backgroundColor).toBe('rgb(50, 70, 130)');
  fireEvent.click(screen.getByText('Shuffle Tiles'));
  expect(screen.queryByText(/Total moves/)).toBeNull();
  fireEvent.click(screen.getByText('Start game'));
  click(1);
  click(2);
  click(3);
  fireEvent.click(screen.getByText('Shuffle Tiles'));
  expect(screen.getByText('Total moves: 1')).toBeInTheDocument();
  expect(tiles.item(3).style.border).toBe('2px solid blue');
  fireEvent.click(screen.getByText('Reset game'));
  fireEvent.click(screen.getByText('Start game'));
  click(2);
  expect(screen.getByText('Total moves: 1')).toBeInTheDocument();
});
