import { expect, type Page, type BrowserContext } from '@playwright/test';
import chapter1 from '../src/features/game/levels/chapter-1.json' with { type: 'json' };
import chapter2 from '../src/features/game/levels/chapter-2.json' with { type: 'json' };
import chapter3 from '../src/features/game/levels/chapter-3.json' with { type: 'json' };
import chapter4 from '../src/features/game/levels/chapter-4.json' with { type: 'json' };
import chapter5 from '../src/features/game/levels/chapter-5.json' with { type: 'json' };
import chapter6 from '../src/features/game/levels/chapter-6.json' with { type: 'json' };
import chapter7 from '../src/features/game/levels/chapter-7.json' with { type: 'json' };
import chapter8 from '../src/features/game/levels/chapter-8.json' with { type: 'json' };
import chapter9 from '../src/features/game/levels/chapter-9.json' with { type: 'json' };
import { hintFor } from '../src/features/game/engine/classic';
import { beginAttempt, gameReducer } from '../src/features/game/engine/game';
import { parsePuzzle } from '../src/features/game/engine/puzzleId';

// Every test but one is past the first gradient.
export const pastIntro = (
  { context }: { context: BrowserContext },
  { title }: { title: string },
) =>
  title.startsWith('the first visit')
    ? undefined
    : context.addInitScript(() => localStorage.setItem('gradient-game.intro.v1', 'true'));

export const chapters = [
  chapter1,
  chapter2,
  chapter3,
  chapter4,
  chapter5,
  chapter6,
  chapter7,
  chapter8,
  chapter9,
];

// The solved colors of the game this mode has saved.
export async function solvedColors(page: Page, mode: string) {
  const { id } = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    'gradient-game.attempt.v3.' + mode,
  );
  return parsePuzzle(id)!.colors.map((color) => 'rgb(' + color.join(', ') + ')');
}

// A stored Classic solve without a wasted swap, the given number of minutes into 2026.
export function perfectSolve(id: string, minutes: number) {
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let game = beginAttempt('Classic', parsePuzzle(id)!);
  while (game.phase === 'playing') {
    const [from, position] = hintFor(game.board)!;
    game = gameReducer(game, { type: 'drag', from, position });
  }
  const swaps = game.history.map(([a, b]) => alphabet.charAt(a) + alphabet.charAt(b)).join('');
  const at = Date.UTC(2026, 0, 1, 12) + minutes * 60_000;
  return { id, mode: 'Classic', at, swaps, hints: 0, undos: 0, patterns: false };
}

export const store = (page: Page, solves: ReturnType<typeof perfectSolve>[]) =>
  page.evaluate((all) => {
    for (const solve of all)
      localStorage.setItem('gradient-game.solve.v1.' + solve.at, JSON.stringify(solve));
  }, solves);

// Swaps every tile home.
export async function bringHome(page: Page, mode = 'Classic') {
  const tiles = page.getByRole('gridcell').getByRole('button');
  const target = await solvedColors(page, mode);
  for (const [i, color] of target.entries()) {
    const now = await tiles.evaluateAll((all) => all.map((one) => one.style.backgroundColor));
    if (now[i] === color) continue;
    await tiles.nth(i).click();
    await tiles.nth(now.indexOf(color)).click();
  }
}

// The same without a wasted swap before it.
export async function solveLevel(page: Page, mode = 'Classic') {
  await bringHome(page, mode);
  await expect(page.getByRole('status')).toContainText('Perfect');
}
