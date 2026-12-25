import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import Facts from './features/game/me/Facts';
import { parsePuzzle } from './features/game/engine/puzzleId';
import type { Piece } from './features/game/saved/progress';

const puzzle = parsePuzzle('v3-4x4-35236fda346627c1c9ffd572-c-1')!;
const other = parsePuzzle('v3-4x4-35236fda346627c1c9ffd572-c-2')!;
vi.mock('./features/game/daily', () => ({
  dailyOn: (day: string) => ({ puzzle, name: 'Name ' + day, fact: 'Fact ' + day }),
}));
const piece = (day: string | undefined, one = puzzle) => ({ day, puzzle: one }) as Piece;

test('the newest fact comes first, and a button shows all of them', () => {
  // The last one was solved before the list changed, so its fact may be about other colors.
  const pieces = [
    piece('2026-01-01'),
    piece('2026-01-03'),
    piece(undefined),
    piece('2026-01-04', other),
  ];
  const { rerender } = render(<Facts pieces={pieces} />);
  expect(screen.getByRole('listitem')).toHaveTextContent('Name 2026-01-03Fact 2026-01-03');
  fireEvent.click(screen.getByRole('button', { name: 'See all 2' }));
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  rerender(<Facts pieces={[]} />);
  expect(screen.getByText('Solve a Daily to learn one')).toBeVisible();
});
