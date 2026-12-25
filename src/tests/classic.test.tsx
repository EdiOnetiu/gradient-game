import { beforeEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../App';
import { chapters } from '../features/game/levels/levels';
import { fresh, attemptKey, boardTiles, rgb, find, begin, solve } from './helpers';

beforeEach(fresh);

test('Classic offers a suggested swap and charges two moves for it', () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    render(<App />);
    const { tiles, target } = begin('Classic');
    fireEvent.click(screen.getByText('Hint'));
    expect(tiles[1]).toHaveFocus();
    expect(screen.getAllByRole('button', { name: /hinted/ })).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent(
      'row 1, column 2 with row 2, column 2. The first tile is lighter than the rest of its row.',
    );
    expect(screen.getByText('Hint')).toBeDisabled();
    const moves = solve(tiles, target);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Score: ' + Math.round((1000 * moves) / (moves + 2)) + ' of 1000',
    );
  } finally {
    random.mockRestore();
  }
});

test('Classic replays improve the best score', () => {
  render(<App />);
  const click = (label: string) => fireEvent.click(find(label));
  const { tiles, target } = begin('Classic');
  click('Hint');
  solve(tiles, target);
  // A first solve has nothing to beat.
  expect(screen.queryByText('Personal best')).toBeNull();
  expect(screen.queryByText(/^Best before: /)).toBeNull();
  click('Play again');
  solve(tiles, target);
  expect(screen.getByText('Personal best')).toBeVisible();
  // Both results stand side by side.
  expect(screen.getByText('Score: 1000 of 1000.')).toBeInTheDocument();
  expect(screen.getByText(/^Best before: \d{3}$/)).toBeInTheDocument();
});

test('levels open one after another, and only when played in Classic', async () => {
  const [first, second] = chapters[0]!.levels;
  const open = (hash: string) =>
    act(() => {
      history.replaceState(null, '', hash);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
  const tile = (name: string) => screen.getByRole('button', { name });
  const board = () => ({ tiles: boardTiles(), target: rgb(first!.puzzle.colors) });
  try {
    // A link to a level is a shared puzzle.
    history.replaceState(null, '', '?puzzle=' + first!.puzzle.id);
    render(<App />);
    fireEvent.click(screen.getByText(/Play shared/));
    solve(board().tiles, board().target);
    expect(screen.queryByText('Next level')).toBeNull();
    open('#classic');
    expect(screen.getByRole('heading', { level: 2, name: 'Classic' })).toHaveFocus();
    expect(screen.getByText('0 of 12')).toBeVisible();
    expect(screen.getAllByText(/, locked\. Solve level \d+ to open it\./)).toHaveLength(11);
    fireEvent.click(tile(first!.name + ', level 1, next'));
    await waitFor(() => expect(boardTiles()[1]).toHaveFocus());
    expect(screen.getByText(/^Level 1 · /).previousSibling).toHaveTextContent(first!.name);
    fireEvent.click(boardTiles()[1]!);
    fireEvent.click(boardTiles()[2]!);
    // The game under way goes on.
    open('#classic');
    fireEvent.click(tile(first!.name + ', level 1, next'));
    expect(await screen.findByText('Total swaps: 1')).toBeVisible();
    fireEvent.click(screen.getByText('Undo'));
    fireEvent.click(screen.getByText('Restart'));
    solve(board().tiles, board().target);
    open('#classic');
    expect(screen.getByText('1 of 12')).toBeVisible();
    expect(tile(first!.name + ', level 1, perfect')).toBeVisible();
    fireEvent.click(tile(second!.name + ', level 2, next'));
    await waitFor(() => expect(boardTiles()[1]).toHaveFocus());
    fireEvent.click(boardTiles()[1]!);
    fireEvent.click(boardTiles()[2]!);
    // Another level replaces it, but only after a question on the same page.
    open('#classic');
    fireEvent.click(tile(first!.name + ', level 1, perfect'));
    expect(screen.getByRole('dialog')).toHaveTextContent('Replace your saved Classic game?');
    fireEvent.click(screen.getByText('Cancel'));
    expect(tile(first!.name + ', level 1, perfect')).toHaveFocus();
    // Also when another tab has saved that level.
    const own = localStorage.getItem(attemptKey('Classic'))!;
    const other = { ...JSON.parse(own), id: first!.puzzle.id };
    localStorage.setItem(attemptKey('Classic'), JSON.stringify(other));
    fireEvent.click(tile(first!.name + ', level 1, perfect'));
    expect(screen.getByRole('dialog')).toHaveTextContent('Replace your saved Classic game?');
    fireEvent.click(screen.getByText('Cancel'));
    localStorage.setItem(attemptKey('Classic'), own);
    cleanup();
    history.replaceState(null, '', '/');
    render(<App />);
    expect(screen.getByText('Soft Light · 2 of 12')).toBeVisible();
    expect(find('Continue Classic level 2')).toBeVisible();
  } finally {
    history.replaceState(null, '', '/');
  }
});
