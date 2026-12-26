import { vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { dailyOn } from '../features/game/daily';
import { hintFor } from '../features/game/engine/classic';
import { beginAttempt, gameReducer } from '../features/game/engine/game';
import { parsePuzzle } from '../features/game/engine/puzzleId';
import { clearAttempt } from '../features/game/saved/attempts';
import { syncProgress } from '../features/game/saved/progress';

export function fresh() {
  localStorage.clear();
  localStorage.setItem('gradient-game.intro.v1', 'true');
  // Games that could not be saved stay in memory.
  for (const mode of ['Daily', 'Classic', 'Zen', 'Shared'] as const) clearAttempt(mode);
}

export const attemptKey = (mode: string) => 'gradient-game.attempt.v3.' + mode;

export const boardTiles = () =>
  screen.getAllByRole('gridcell').map((cell) => cell.querySelector('button')!);

export const rgb = (colors: readonly (readonly number[])[]) =>
  colors.map((color) => 'rgb(' + color.join(', ') + ')');

// Names of buttons say more than their text on the start screen.
export const find = (label: string | RegExp) =>
  screen.queryByRole('button', { name: label }) ?? screen.getByText(label);

// Starts a mode from its card. The solved colors come from the saved puzzle.
export function begin(mode: string) {
  fireEvent.click(find('Start ' + mode));
  const { id } = JSON.parse(localStorage.getItem(attemptKey(mode))!);
  return { tiles: boardTiles(), target: rgb(parsePuzzle(id)!.colors) };
}

export const solves = () =>
  Object.keys(localStorage)
    .filter((key) => key.startsWith('gradient-game.solve.v1.'))
    .map((key) => JSON.parse(localStorage.getItem(key)!))
    .sort((a, b) => a.at - b.at);

export function solve(tiles: HTMLButtonElement[], target: string[]) {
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

export function recordDaily(day: string, today = day) {
  vi.setSystemTime(new Date(today + 'T12:00Z'));
  record(beginAttempt('Daily', dailyOn(day)!.puzzle, today));
}

// The same game after the shortest way to its end.
export function played(game: ReturnType<typeof beginAttempt>) {
  while (game.phase === 'playing') {
    const [from, position] = hintFor(game.board)!;
    game = gameReducer(game, { type: 'drag', from, position });
  }
  return game;
}

export const record = (game: ReturnType<typeof beginAttempt>) =>
  syncProgress(played(game), false, () => {});

// The Me icon is a link too.
export const repairLink = { name: /^You can still solve/ };
