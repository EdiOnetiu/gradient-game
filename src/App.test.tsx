import { StrictMode } from 'react';
import { expect, test } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

test('start, swap two movable tiles, and reset the original board', async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  const tiles = container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button');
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

function solve(tiles: HTMLButtonElement[], target: string[]) {
  let moves = 0;
  for (const [index, tile] of tiles.entries()) {
    const color = target[index];
    if (tile.style.backgroundColor === color) continue;
    const match = tiles.find((candidate) => candidate.style.backgroundColor === color);
    if (!match) throw new Error('Shuffle lost a color');
    fireEvent.click(tile);
    fireEvent.click(match);
    moves++;
  }
  return moves;
}

test('solving announces the final count once and leaves an inspectable solution', () => {
  const { container } = render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  const tiles = Array.from(container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button'));
  const colors = () => tiles.map((tile) => tile.style.backgroundColor);
  const target = colors();
  const status = screen.getByRole('status');
  for (let attempt = 0; attempt < 2; attempt++) {
    fireEvent.click(screen.getByText('Start game'));
    const moves = solve(tiles, target);
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent(`Solved in ${moves} moves!`);
    expect(screen.getAllByText(/Solved in/)).toHaveLength(1);
    expect(screen.getByText(`Total moves: ${moves}`)).toBeInTheDocument();
    for (const tile of tiles) expect(tile).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(tiles[1]!);
    fireEvent.click(tiles[2]!);
    expect(colors()).toEqual(target);
    expect(screen.getByText('Shuffle Tiles')).toBeDisabled();
    fireEvent.click(screen.getByText('Reset game'));
    expect(status).toHaveTextContent('Reset');
  }
});

test('one live region describes tile actions', () => {
  render(<App />);
  const status = screen.getByRole('status');
  fireEvent.click(screen.getByText('Start game'));
  const tile = screen.getByRole('button', {
    name: /Row 1, column 2, red \d+, green \d+, blue \d+/,
  });
  fireEvent.click(tile);
  expect(status).toHaveTextContent('Selected row 1, column 2');
  fireEvent.click(tile);
  expect(status).toHaveTextContent('Selection cancelled');
  fireEvent.click(tile);
  fireEvent.click(screen.getByRole('button', { name: /Row 1, column 3/ }));
  expect(status).toHaveTextContent(/Swapped.*1 move/);
  fireEvent.click(screen.getByText('Shuffle Tiles'));
  expect(status).toHaveTextContent('Shuffled');
});

test('locked corners ignore clicks and a repeated click cancels selection', () => {
  const { container } = render(<App />);
  const tiles = container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button');
  fireEvent.click(screen.getByText('Start game'));
  fireEvent.click(tiles.item(1));
  for (const i of [0, 5, 30, 35]) {
    expect(tiles.item(i)).toHaveTextContent('x');
    fireEvent.click(tiles.item(i));
    expect(tiles.item(1)).toHaveAttribute('aria-pressed', 'true');
  }
  fireEvent.click(tiles.item(1));
  expect(tiles.item(1)).toHaveAttribute('aria-pressed', 'false');
});

test('preview disables shuffle and ignores tile input', () => {
  const { container } = render(<App />);
  const tiles = container.querySelectorAll<HTMLButtonElement>('[role=gridcell] button');
  expect(screen.getByText('Shuffle Tiles')).toBeDisabled();
  fireEvent.click(tiles.item(1));
  fireEvent.click(tiles.item(2));
  expect(tiles.item(1).style.backgroundColor).toBe('rgb(50, 60, 90)');
});
