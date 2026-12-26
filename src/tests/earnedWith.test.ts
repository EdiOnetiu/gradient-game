import { expect, test } from 'vitest';
import { birthdayPuzzle } from '../features/game/birthdays';
import { chapters } from '../features/game/levels/levels';
import { earnedWith } from '../features/game/me/Gallery';
import type { Piece } from '../features/game/saved/progress';

test('a badge names its gradient, and a birthday never reads like a second date', () => {
  const level = chapters[0]!.levels[0]!;
  const on = (puzzle: Piece['puzzle']) =>
    earnedWith({ puzzle, at: new Date(2027, 0, 1, 12).getTime() } as Piece, new Map());
  expect(on(level.puzzle)).toBe('Earned 1 Jan 2027 on ' + level.name);
  expect(on(birthdayPuzzle(2, 14))).toBe('Earned 1 Jan 2027 on the gradient of 14 March');
});
