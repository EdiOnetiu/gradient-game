import { expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

test('start, swap two movable tiles, and reset the original board', async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  const tiles = container.querySelectorAll<HTMLDivElement>('.color-grid > div');
  const colors = () => Array.from(tiles, tile => tile.style.backgroundColor);
  expect(tiles).toHaveLength(36);
  const original = colors();
  await user.click(screen.getByText('Start game'));
  const shuffled = colors();
  for (const i of [0, 5, 30, 35]) expect(shuffled[i]).toBe(original[i]);
  await user.click(tiles[0]);
  await user.click(tiles[1]);
  await user.click(tiles[2]);
  expect(colors().slice(1, 3)).toEqual([shuffled[2], shuffled[1]]);
  expect(screen.getByText('Total moves: 1')).toBeInTheDocument();
  await user.click(screen.getByText('Reset game'));
  expect(colors()).toEqual(original);
  expect(screen.getByText('Start game')).toBeInTheDocument();
});
