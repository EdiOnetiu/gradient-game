import { expect, test, type Page } from '@playwright/test';
import chapter1 from '../src/features/game/levels/chapter-1.json' with { type: 'json' };
import chapter2 from '../src/features/game/levels/chapter-2.json' with { type: 'json' };
import chapter3 from '../src/features/game/levels/chapter-3.json' with { type: 'json' };
import chapter4 from '../src/features/game/levels/chapter-4.json' with { type: 'json' };
import chapter5 from '../src/features/game/levels/chapter-5.json' with { type: 'json' };
import chapter6 from '../src/features/game/levels/chapter-6.json' with { type: 'json' };
import chapter7 from '../src/features/game/levels/chapter-7.json' with { type: 'json' };
import chapter8 from '../src/features/game/levels/chapter-8.json' with { type: 'json' };
import chapter9 from '../src/features/game/levels/chapter-9.json' with { type: 'json' };
import dailyList from '../src/features/game/daily.json' with { type: 'json' };
import { hintFor } from '../src/features/game/engine/classic';
import { dailyFor } from '../src/features/game/engine/daily';
import { beginAttempt, gameReducer } from '../src/features/game/engine/game';
import { parsePuzzle } from '../src/features/game/engine/puzzleId';

const chapters = [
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

// Every test but one is past the first gradient.
test.beforeEach(({ context }, { title }) =>
  title.startsWith('the first visit')
    ? undefined
    : context.addInitScript(() => localStorage.setItem('gradient-game.intro.v1', 'true')),
);

// The solved colors of the game this mode has saved.
async function solvedColors(page: Page, mode: string) {
  const { id } = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    'gradient-game.attempt.v3.' + mode,
  );
  return parsePuzzle(id)!.colors.map((color) => 'rgb(' + color.join(', ') + ')');
}

// A stored Classic solve without a wasted swap, the given number of minutes into 2026.
function perfectSolve(id: string, minutes: number) {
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

const store = (page: Page, solves: ReturnType<typeof perfectSolve>[]) =>
  page.evaluate((all) => {
    for (const solve of all)
      localStorage.setItem('gradient-game.solve.v1.' + solve.at, JSON.stringify(solve));
  }, solves);

// Swaps every tile home.
async function solveLevel(page: Page, mode = 'Classic') {
  const tiles = page.getByRole('gridcell').getByRole('button');
  const target = await solvedColors(page, mode);
  for (const [i, color] of target.entries()) {
    const now = await tiles.evaluateAll((all) => all.map((one) => one.style.backgroundColor));
    if (now[i] === color) continue;
    await tiles.nth(i).click();
    await tiles.nth(now.indexOf(color)).click();
  }
  await expect(page.getByRole('status')).toContainText('Perfect');
}

test('start, swap two tiles and reset the gradient', async ({ page, hasTouch }) => {
  await page.goto('./?puzzle=v3-6x6-35236fda346627c1c9ffd572-c-0', {
    waitUntil: 'domcontentloaded',
  });
  const tiles = page.getByRole('grid').getByRole('button');
  const colors = () =>
    tiles.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundColor));

  const action = hasTouch ? 'tap' : 'click';
  const start = page.getByRole('button', { name: /Play shared puzzle/ });
  const shuffle = page.getByRole('button', { name: 'Shuffle Tiles' });
  await expect(shuffle).toHaveCount(0);
  await start[action]();
  await expect(shuffle).toHaveCount(0);
  await expect(page.getByText('Total swaps: 0', { exact: true })).toBeVisible();
  await expect(tiles).toHaveCount(36);
  const original = await solvedColors(page, 'Shared');
  expect(new Set(original).size).toBe(36);
  const shuffled = await colors();
  expect([...shuffled].sort()).toEqual([...original].sort());
  for (const i of [0, 5, 30, 35]) expect(shuffled[i]).toBe(original[i]);

  const corner = tiles.first();
  await expect(corner).toBeDisabled();
  await corner.scrollIntoViewIfNeeded();
  const box = await corner.boundingBox();
  if (!box) throw new Error('Locked corner missing');
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  if (hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  if (hasTouch) {
    for (let i = 1; i < 35; i++) {
      if (i === 5 || i === 30) continue;
      const tile = tiles.nth(i);
      await tile.tap();
      await expect(tile).toHaveAttribute('aria-pressed', 'true');
      await tile.tap();
      await expect(tile).toHaveAttribute('aria-pressed', 'false');
    }
    const viewport = page.viewportSize()!;
    await page.setViewportSize({ width: viewport.width, height: 300 });
    await tiles.nth(1).scrollIntoViewIfNeeded();
    const top = await page.evaluate(() => scrollY);
    await tiles.nth(34).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(top);
    await expect(page.getByText('Total swaps: 0', { exact: true })).toBeVisible();
    await page.setViewportSize(viewport);
  }
  await tiles.nth(2)[action]();
  await tiles.nth(3)[action]();
  await expect(page.getByText('Total swaps: 1', { exact: true })).toBeVisible();
  expect((await colors()).slice(2, 4)).toEqual([shuffled[3], shuffled[2]]);

  await tiles.nth(2)[action]();
  await page.getByText('More', { exact: true })[action]();
  await expect(shuffle).toBeEnabled();
  await shuffle[action]();
  await page.getByText('Confirm shuffle')[action]();
  await expect(page.getByText('Total swaps: 0', { exact: true })).toBeVisible();
  await tiles.nth(3)[action]();
  await expect(page.getByText('Total swaps: 0', { exact: true })).toBeVisible();
  await page.getByText('More', { exact: true })[action]();
  await page.getByRole('button', { name: 'Back to start' })[action]();
  await expect(page.getByRole('button', { name: 'Continue shared puzzle 6×6' })).toBeFocused();
  await expect(shuffle).toHaveCount(0);
});

test('board and controls fit without horizontal scrolling', async ({ page }) => {
  await page.goto('./');
  const tiles = page.getByRole('grid').getByRole('button');
  await expect(tiles).toHaveCount(36);
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 1366, height: 768 },
  ]) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole('grid')).toBeInViewport({ ratio: 1 });
    const action = page.getByRole('button', { name: 'Start Daily' });
    await expect(action).toBeInViewport({ ratio: 1 });
    const start = await action.boundingBox();
    expect(start?.height).toBeGreaterThanOrEqual(50);
    for (const radio of await page.getByRole('radio').all()) {
      expect((await radio.boundingBox())?.height).toBeGreaterThanOrEqual(48);
    }
  }
  // Every mode is in view on a common phone.
  await page.setViewportSize({ width: 360, height: 672 });
  await expect(page.getByRole('button', { name: 'Start Zen' })).toBeInViewport({ ratio: 1 });
  for (const width of [320, 360, 390, 412, 768, 1280]) {
    await page.setViewportSize({ width, height: 640 });
    const bounds = await page.getByRole('button').evaluateAll((nodes) =>
      nodes.map((node) => {
        const { left, right, width, height } = node.getBoundingClientRect();
        const tile = !!node.closest('[role=gridcell]');
        return { left, right, width, height, tile };
      }),
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    for (const box of bounds) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(width);
      // The board on the start screen is only a picture of the Daily.
      if (!box.tile) expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      if (box.tile) expect(Math.abs(box.width - box.height)).toBeLessThan(1);
    }
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addStyleTag({ content: 'html {font-size: 200%}' });
  await page.evaluate(() => document.fonts.ready);
  const start = page.getByRole('button', { name: 'Start Daily' });
  const stackedWidth = (await start.boundingBox())!.width;
  for (const radio of await page.getByRole('radio').all()) {
    expect((await radio.boundingBox())!.width).toBeGreaterThanOrEqual(80);
  }
  await start.click();
  for (const name of ['Undo', 'Redo', 'Hint', 'More']) {
    const button = page.getByRole('button', { name, exact: true });
    expect((await button.boundingBox())!.width).toBeGreaterThanOrEqual(stackedWidth);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const tile = tiles.nth(1);
  await tile.scrollIntoViewIfNeeded();
  // The picked tile grows without moving the others, also when picked by keyboard.
  const next = tiles.nth(2);
  const before = await next.boundingBox();
  await tile.click();
  expect(await next.boundingBox()).toEqual(before);
  await next.click();
  for (const other of [4, 6, 7, 8]) await tiles.nth(other).click();
  await page.getByText('More', { exact: true }).click();
  await page.getByRole('button', { name: 'Restart' }).click();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Restart' })).toBeFocused();
});

test('a sheet is as wide as the board', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A sheet fills a phone.');
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Daily' }).click();
  const board = await page.getByRole('grid').boundingBox();
  await page.getByRole('button', { name: 'Settings' }).click();
  const sheet = await page.getByRole('dialog').boundingBox();
  expect([sheet!.x, sheet!.width]).toEqual([board!.x, board!.width]);
});

test('one board tab stop, positional keyboard play and reset focus', async ({ page }) => {
  await page.goto('./');
  const grid = page.getByRole('grid', { name: 'Gradient puzzle' });
  const tiles = grid.getByRole('button');
  await expect(grid.getByRole('row')).toHaveCount(6);
  const key = (value: string) => page.keyboard.press(value);
  // Whether Tab reaches a link depends on the system in WebKit, so begin on it.
  await page.getByRole('link', { name: 'Me' }).focus();
  for (const name of ['Help', 'Settings']) {
    await key('Tab');
    await expect(page.getByRole('button', { name })).toBeFocused();
  }
  await key('Tab');
  await expect(tiles.first()).toBeFocused();
  await key('Tab');
  await expect(page.getByRole('button', { name: 'Start Daily' })).toBeFocused();
  await page.getByRole('link', { name: 'Classic' }).focus();
  await key('Tab');
  const start = page.getByRole('button', { name: 'Start Classic' });
  await expect(start).toBeFocused();
  await key('Tab');
  await expect(page.getByRole('button', { name: 'Start Zen' })).toBeFocused();
  await key('Tab');
  await expect(page.getByRole('radio', { name: '4×4' })).toBeFocused();
  await key('ArrowRight');
  await key('ArrowRight');
  await key('ArrowRight');
  await key('Shift+Tab');
  await key('Enter');
  await expect(tiles.nth(1)).toBeFocused();
  await expect(tiles.nth(1)).toHaveCSS('outline-style', 'solid');
  await key('Space');
  await key('Home');
  await key('ArrowLeft');
  await expect(tiles.first()).toBeFocused();
  await key('Enter');
  await expect(tiles.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await key('Escape');
  await expect(tiles.nth(1)).toHaveAttribute('aria-pressed', 'false');
  await key('ArrowDown');
  await key('Enter');
  await key('End');
  await key('ArrowRight');
  await expect(tiles.nth(11)).toBeFocused();
  await key('Space');
  await expect(tiles.nth(11)).toBeFocused();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();
  await key('ArrowUp');
  await key('ArrowUp');
  await expect(tiles.nth(5)).toBeFocused();
  await key('Tab');
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused();
  await key('Tab');
  await expect(page.getByText('Hint', { exact: true })).toBeFocused();
  await key('Tab');
  await expect(page.getByText('More', { exact: true })).toBeFocused();
  await key('Enter');
  await expect(page.getByRole('button', { name: 'Close More actions' })).toBeFocused();
  await key('Tab');
  await key('Tab');
  await key('Tab');
  await expect(page.getByRole('button', { name: 'Back to start' })).toBeFocused();
  await key('Enter');
  // The game stays, and the quiet link below asks before replacing it.
  await expect(page.getByRole('button', { name: 'Continue Zen 6×6' })).toBeFocused();
  await key('Tab');
  const again = page.getByRole('button', { name: 'Start new Zen' });
  await expect(again).toBeFocused();
  await key('Enter');
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await key('Enter');
  await expect(again).toBeFocused();
});

test('resizing and theme changes preserve the attempt', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  const tiles = page.getByRole('grid').getByRole('button');
  await tiles.nth(2).click();
  await tiles.nth(5).click();
  await tiles.nth(1).click();
  const colors = () =>
    tiles.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundColor));
  const before = await colors();
  const surface = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await surface();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(surface).not.toBe(light);
  for (const [width, height] of [
    [320, 640],
    [640, 320],
    [1280, 720],
  ] as const) {
    await page.setViewportSize({ width, height });
    expect(await colors()).toEqual(before);
    await expect(tiles.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Total swaps: 1', { exact: true })).toBeVisible();
  }
});

for (const [mode, level, size] of [
  ['Classic', 'level 1', 4],
  ['Zen', '5×5', 5],
  ['Zen', '6×6', 6],
  ['Daily', 'Daily', 6],
] as const) {
  const title = mode === 'Daily' ? mode : mode + ' ' + level;
  test('solve ' + title + ' and return to its card', async ({ page, hasTouch }) => {
    if (mode === 'Daily') await page.clock.setFixedTime(new Date('2026-12-21T23:59:59Z'));
    await page.goto('./');
    const tiles = page.getByRole('grid').getByRole('button');
    const colors = () =>
      tiles.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundColor));
    if (mode === 'Daily')
      await expect(page.getByText('21 December', { exact: true })).toBeVisible();
    const choice = page.getByRole('radio', { name: new RegExp(level) });
    if (mode === 'Zen') await choice.check();
    await page.setViewportSize(
      hasTouch ? { width: 390, height: 664 } : { width: 1280, height: 720 },
    );
    const start = page.getByRole('button', { name: 'Start ' + mode });
    const key = (name: string) => page.keyboard.press(name);
    // Daily waits for the date check.
    await expect(start).toBeEnabled();
    if (hasTouch) await start.tap();
    else await start.press('Enter');
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    await expect(tiles).toHaveCount(size * size);
    const target = await solvedColors(page, mode);
    let current = 1;
    async function select(position: number) {
      if (hasTouch) return tiles.nth(position).tap();
      while (Math.floor(current / size) !== Math.floor(position / size)) {
        const down = current < position;
        await key(down ? 'ArrowDown' : 'ArrowUp');
        current += down ? size : -size;
      }
      while (current !== position) {
        const right = current < position;
        await key(right ? 'ArrowRight' : 'ArrowLeft');
        current += right ? 1 : -1;
      }
      await key('Space');
    }
    let moves = 0;
    for (const [position, color] of target.entries()) {
      const match = (await colors()).indexOf(color);
      if (match === position) continue;
      expect(match).toBeGreaterThan(position);
      await select(position);
      await select(match);
      moves++;
    }
    expect(moves).toBeGreaterThan(0);
    await expect(page.getByRole('status')).toContainText(
      mode === 'Zen' ? 'Solved!' : `Restored in ${moves} swaps`,
    );
    await expect(page.getByRole('status')).toBeInViewport({ ratio: 1 });
    if (mode === 'Daily')
      await expect(page.getByRole('status').getByText('21 December')).toBeVisible();
    expect(await colors()).toEqual(target);
    await expect(page.getByRole('grid').locator('svg')).toHaveCount(0);
    await expect(page.getByText('Score breakdown')).toHaveCount(mode === 'Zen' ? 0 : 1);
    const reset = page.getByRole('button', { name: 'Back to start' });
    const fresh = page.getByRole('button', { name: 'New gradient' });
    await expect(fresh).toHaveCount(mode === 'Zen' ? 1 : 0);
    // One main button over the width, then a row of small ones.
    const buttons = page.getByRole('region', { name: 'Completed puzzle' }).getByRole('button');
    const boxes = await buttons.evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().toJSON() as DOMRect),
    );
    const row = boxes.slice(1, 6);
    expect(new Set(row.map(({ y }) => Math.round(y))).size).toBe(1);
    expect(Math.min(...row.map(({ width }) => width))).toBeGreaterThanOrEqual(44);
    expect(boxes[0]!.width).toBeGreaterThan(4 * row[0]!.width);
    if (hasTouch) await reset.tap();
    else {
      await key('Tab');
      // Past the switch between gradient and fingerprint.
      await key('Tab');
      if (mode !== 'Zen') {
        await expect(
          page.getByRole('button', { name: mode === 'Daily' ? 'Classic · Level 1' : 'Next level' }),
        ).toBeFocused();
        await key('Tab');
      }
      if (mode === 'Zen') {
        await expect(fresh).toBeFocused();
        await key('Tab');
      }
      await expect(page.getByRole('button', { name: 'Play again' })).toBeFocused();
      await key('Tab');
      await expect(reset).toBeFocused();
      await key('Enter');
    }
    const replay = page.getByRole('button', { name: 'Replay Daily' });
    await expect(mode === 'Daily' ? replay : start).toBeFocused();
    if (mode === 'Zen') {
      await expect(choice).toBeChecked();
      // The card shows the gradient just solved.
      const picture = page.getByRole('region', { name: 'Zen' }).locator('i');
      expect(
        await picture.evaluateAll((all) => all.map((one) => getComputedStyle(one).backgroundColor)),
      ).toEqual(target);
    } else if (mode === 'Daily') {
      await page.reload();
      await expect(replay).toBeVisible();
      await expect(page.getByRole('grid')).toHaveCSS('gap', '0px');
      await expect(page.getByText(/Best: 1000$/)).toBeVisible();
      await expect(page.getByRole('region', { name: 'Your week' })).toContainText(
        'Monday 21 December, solved',
      );
      // The week and the fact take the place of the Zen card.
      await page.setViewportSize({ width: 360, height: 672 });
      await expect(page.getByRole('button', { name: 'Start Classic' })).toBeInViewport({
        ratio: 1,
      });
      await page.setViewportSize({ width: 320, height: 640 });
      await page.addStyleTag({ content: 'html {font-size: 200%}' });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      await expect(replay).toHaveAccessibleDescription(
        /Completed today.*1 day played · 1-day streak/,
      );
      expect(await colors()).toEqual(target);
    }
  });
}
test('production ignores the development flag', async ({ page }) => {
  await page.goto('./?dev=1');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await expect(page.getByText('Total swaps: 0')).toBeVisible();
  await expect(page.getByRole('grid')).toHaveText('');
  await expect(page.getByText(/^Seed:/)).toHaveCount(0);
});

test('a gallery of 1000 solves opens a piece and returns to the same place', async ({ page }) => {
  const solves = Array.from({ length: 1000 }, (_, seed) =>
    perfectSolve('v3-6x6-35236fda346627c1c9ffd572-c-' + seed, seed),
  );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  await store(page, solves);
  await page.reload();
  await page.getByRole('link', { name: 'Me' }).click();
  const pieces = page.getByRole('listitem').getByRole('link');
  await expect(pieces).toHaveCount(6);
  await page.getByRole('link', { name: 'See all 1000 in Gallery' }).click();
  await expect(page.getByRole('heading', { name: 'Gallery' })).toBeFocused();
  await expect(pieces).toHaveCount(1000);
  // Newest first.
  await expect(pieces.first()).toHaveAttribute('href', '#me/gallery/' + solves[999]!.id);
  const piece = pieces.nth(600);
  await piece.scrollIntoViewIfNeeded();
  const top = () => page.evaluate(() => Math.round(scrollY));
  const before = await top();
  expect(before).toBeGreaterThan(500);
  for (const leave of ['Back', 'Escape']) {
    await piece.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('img', { name: 'Restored gradient' })).toBeVisible();
    await dialog.getByRole('radio', { name: 'Fingerprint' }).check();
    const print = dialog.getByRole('img', { name: 'Swap fingerprint' });
    await expect(print).toBeVisible();
    const turn = () =>
      print.evaluate((node) => getComputedStyle(node.parentElement!).animationName);
    expect(await turn()).not.toBe('none');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await turn()).toBe('none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // The setting in the game does the same.
    await page.getByRole('main').evaluate((node) => (node.dataset.reduced = 'true'));
    expect(await turn()).toBe('none');
    await page.getByRole('main').evaluate((node) => (node.dataset.reduced = 'false'));
    // Only the colors, from edge to edge, and back to the piece.
    await dialog.getByRole('button', { name: 'Full screen' }).click();
    const wide = page.getByRole('dialog', { name: 'Full screen' });
    // The window can grow with it.
    await expect
      .poll(() =>
        wide.locator('canvas').evaluate((node) => {
          const { x, y, width, height } = node.getBoundingClientRect();
          return [x, y, width - innerWidth, height - innerHeight];
        }),
      )
      .toEqual([0, 0, 0, 0]);
    // Not on iPhone.
    const [full, able] = await page.evaluate(() => [
      !!document.fullscreenElement,
      !!document.documentElement.requestFullscreen,
    ]);
    expect(full).toBe(able);
    await page.keyboard.press(leave === 'Back' ? 'Enter' : 'Escape');
    await expect(wide).toBeHidden();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
    await expect(dialog.getByRole('button', { name: 'Full screen' })).toBeVisible();
    if (leave === 'Back') await page.goBack();
    else await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/#me\/gallery$/);
    await expect.poll(async () => Math.abs((await top()) - before)).toBeLessThan(2);
    await expect(piece).toBeFocused();
  }
  // Closing after a reload adds no extra step for Back.
  await piece.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /^Close/ }).click();
  await expect(page).toHaveURL(/#me\/gallery$/);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Me', exact: true })).toBeFocused();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Start Classic' })).toBeVisible();
  // Opened by its address, a piece closes to the gallery too.
  await page.goto('./#me/' + solves[5]!.id);
  await page.reload();
  await page.getByRole('button', { name: /^Close/ }).click();
  await expect(page).toHaveURL(/#me$/);
});

test('Classic suggests swaps and undoes back to the opening', async ({ page, hasTouch }) => {
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.goto('./');
  const press = hasTouch ? 'tap' : 'click';
  await page.getByRole('button', { name: 'Start Classic' })[press]();
  const tiles = page.getByRole('gridcell').getByRole('button');
  await expect(tiles).toHaveCount(16);
  const colors = () =>
    tiles.evaluateAll((nodes) => nodes.map((node) => node.style.backgroundColor));
  const opening = await colors();
  const hint = page.getByRole('button', { name: 'Hint', exact: true });
  for (let i = 0; i < 2; i++) {
    await hint[press]();
    const pair = page.getByRole('button', { name: /hinted/ });
    await expect(pair).toHaveCount(2);
    await expect(pair.first()).toBeFocused();
    await expect(hint).toBeDisabled();
    await pair.first()[press]();
    await pair.last()[press]();
    await expect(pair).toHaveCount(0);
  }
  const undo = page.getByText('Undo', { exact: true });
  await undo[press]();
  await undo[press]();
  await expect(undo).toBeDisabled();
  expect(await colors()).toEqual(opening);
  await expect(page.getByText('Hints: 2', { exact: true })).toBeVisible();
  await expect(page.getByText('Undos: 2', { exact: true })).toBeVisible();
  await page.getByText('More', { exact: true })[press]();
  await page.getByText('Restart', { exact: true })[press]();
  await expect(page.getByText('Hints: 0', { exact: true })).toBeVisible();
  await expect(page.getByText('Undos: 0', { exact: true })).toBeVisible();
});

test('Continue restores swaps and Undo after reload', async ({ page, hasTouch }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const press = hasTouch ? 'tap' : 'click';
  await page.getByRole('button', { name: 'Start Classic' })[press]();
  const tiles = page.getByRole('gridcell').getByRole('button');
  const colors = () =>
    tiles.evaluateAll((nodes) => nodes.map((node) => node.style.backgroundColor));
  const opening = await colors();
  await tiles.nth(1)[press]();
  await tiles.nth(2)[press]();
  const changed = await colors();
  await page.reload();
  const resume = page.getByRole('button', { name: 'Continue Classic level 1' });
  await expect(resume).toBeVisible();
  expect(
    await page
      .getByRole('region', { name: 'Classic' })
      .locator('i')
      .evaluateAll((nodes) => nodes.map((node) => node.style.backgroundColor)),
  ).toEqual(changed);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (hasTouch) await resume.tap();
  else await resume.press('Enter');
  await expect(tiles.nth(1)).toBeFocused();
  expect(await colors()).toEqual(changed);
  await page.getByText('Undo', { exact: true })[press]();
  expect(await colors()).toEqual(opening);
});

test('challenge links reproduce the opening and ask before replacing progress', async ({
  page,
  hasTouch,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
  });
  await page.goto('./?dev=1');
  const press = hasTouch ? 'tap' : 'click';
  await page.getByRole('button', { name: 'Start Classic' })[press]();
  const tiles = page.getByRole('gridcell').getByRole('button');
  const colors = () =>
    tiles.evaluateAll((nodes) => nodes.map((node) => node.style.backgroundColor));
  const opening = await colors();
  await tiles.nth(1)[press]();
  await tiles.nth(2)[press]();
  await page.getByText('More', { exact: true })[press]();
  await page.getByText('Share puzzle')[press]();
  const link = await page.getByLabel('Share text').inputValue();
  expect(link).not.toContain('dev=');
  await page.goto(link);
  await expect(tiles.nth(1)).toBeDisabled();
  expect(await colors()).toEqual(opening);
  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(page.getByText(/Keep my game/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to start' })[press]();
  await page.getByRole('button', { name: 'Continue Classic level 1' })[press]();
  await expect(page.getByText('Total swaps: 1', { exact: true })).toBeVisible();
  expect(page.url()).not.toContain('puzzle=');
  await page.goto(link);
  const play = page.getByText('Play shared puzzle · 4×4');
  await play[press]();
  await tiles.nth(1)[press]();
  await tiles.nth(2)[press]();
  await expect(page.getByText('Total swaps: 1', { exact: true })).toBeVisible();
  await page.goto(link);
  await expect(page.getByText(/Keep my game/)).toBeVisible();
  await play[press]();
  await expect(page.getByRole('dialog')).toContainText('this shared puzzle');
  await page.getByRole('button', { name: 'Cancel', exact: true })[press]();
  await expect(play).toBeFocused();
  await play[press]();
  await page.getByText('Confirm challenge')[press]();
  await expect(tiles.nth(1)).toBeFocused();
  expect(await colors()).toEqual(opening);
  await expect(page.getByText('Total swaps: 0')).toBeVisible();
});

test('a 4×6 link shows its own colors and can be solved by keyboard and downloaded', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('./?puzzle=v3-4x6-1f3f9a8a5ae018b0c8becfff-c-107');
  const grid = page.getByRole('grid');
  const tiles = grid.getByRole('button');
  await expect(grid.getByRole('row')).toHaveCount(6);
  await expect(tiles).toHaveCount(24);
  await expect(tiles.first()).toHaveAccessibleName(/red 31, green 63, blue 154, locked/);
  await expect(grid.getByRole('button', { name: /, locked/ })).toHaveCount(4);
  // White on dark locked tiles, ink on light ones.
  for (const [position, color] of [
    [0, 'rgb(255, 255, 255)'],
    [3, 'rgb(255, 255, 255)'],
    [20, 'rgb(23, 22, 37)'],
    [23, 'rgb(23, 22, 37)'],
  ] as const)
    await expect(tiles.nth(position).locator('svg')).toHaveCSS('color', color);
  const box = (await tiles.nth(5).boundingBox())!;
  expect(Math.abs(box.width - box.height)).toBeLessThan(1);
  expect(box.width).toBeGreaterThanOrEqual(44);

  await page.getByText('Play shared puzzle · 4×6').press('Enter');
  await expect(tiles.nth(1)).toBeFocused();
  await page.reload();
  await page.getByRole('button', { name: 'Continue shared puzzle 4×6' }).press('Enter');
  await expect(tiles.nth(1)).toBeFocused();
  const hint = page.getByRole('button', { name: 'Hint', exact: true });
  const press = (key: string) => page.keyboard.press(key);
  while (await hint.count()) {
    await hint.press('Enter');
    const [from, to] = await tiles.evaluateAll((nodes) =>
      nodes.flatMap((node, i) => (node.dataset.hinted === 'true' ? [i] : [])),
    );
    await expect(tiles.nth(from!)).toBeFocused();
    await press('Space');
    for (let row = Math.floor(from! / 4); row < Math.floor(to! / 4); row++)
      await press('ArrowDown');
    const across = (to! % 4) - (from! % 4);
    for (let i = 0; i < Math.abs(across); i++) await press(across > 0 ? 'ArrowRight' : 'ArrowLeft');
    await expect(tiles.nth(to!)).toBeFocused();
    await press('Space');
  }
  await expect(page.getByRole('status')).toContainText('Score: 333 of 1000');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save as PNG' }).press('Enter');
  const download = await file;
  expect(download.suggestedFilename()).toBe('gradient-v3-4x6-1f3f9a8a5ae018b0c8becfff-c-107.png');
  const size = await page
    .getByRole('button', { name: 'Save as PNG' })
    .evaluate(async (button: HTMLButtonElement) => {
      const image = new Image();
      HTMLAnchorElement.prototype.click = function () {
        image.src = this.href;
      };
      button.click();
      await image.decode();
      return [image.width, image.height];
    });
  expect(size).toEqual([1600, 2400]);
  await page.getByRole('button', { name: 'Back to start' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Start Daily' })).toBeFocused();
});

test('a shared puzzle asks before replacing a game saved in another tab', async ({
  page,
  context,
}) => {
  await page.goto('./?puzzle=v3-4x6-1f3f9a8a5ae018b0c8becfff-c-107');
  const play = page.getByText('Play shared puzzle · 4×6');
  await expect(play).toBeVisible();

  const other = await context.newPage();
  await other.goto('./?puzzle=v3-4x4-35236fda346627c1c9ffd572-c-42');
  await other.getByText('Play shared puzzle · 4×4').click();
  await other.getByRole('grid').getByRole('button').nth(1).click();
  await other.getByRole('grid').getByRole('button').nth(2).click();
  await expect(other.getByText('Total swaps: 1')).toBeVisible();
  const save = () => page.evaluate(() => localStorage.getItem('gradient-game.attempt.v3.Shared'));
  const before = await save();
  expect(before).toContain('v3-4x4');

  await play.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await save()).toBe(before);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(await save()).toBe(before);
});

test('two tabs winning at the same moment record both solves and a reload adds none', async ({
  page,
  context,
}) => {
  const solves = () =>
    page.evaluate(() =>
      Object.keys(localStorage)
        .filter((key) => key.startsWith('gradient-game.solve.v1.'))
        .sort()
        .flatMap((key) => JSON.parse(localStorage.getItem(key)!)),
    );
  const tabs = [page, await context.newPage()];
  for (let round = 1; round <= 3; round++) {
    const last: number[] = [];
    for (const tab of tabs) {
      await tab.goto('./');
      const tiles = tab.getByRole('gridcell').getByRole('button');
      const colors = () =>
        tiles.evaluateAll((nodes) => nodes.map((node) => node.style.backgroundColor));
      await tab.getByRole('button', { name: /^Start (new )?Zen/ }).click();
      const confirm = tab.getByRole('button', { name: 'Confirm start' });
      if (await confirm.isVisible()) await confirm.click();
      await expect(tiles).toHaveCount(16);
      const target = await solvedColors(tab, 'Zen');
      for (;;) {
        const now = await colors();
        const wrong = target.flatMap((color, i) => (color === now[i] ? [] : [i]));
        const match = now.indexOf(target[wrong[0]!]!);
        await tiles.nth(wrong[0]!).click();
        if (wrong.length === 2) {
          last.push(match);
          break;
        }
        await tiles.nth(match).click();
      }
    }
    // Both tabs make their winning swap at the same clock time.
    const at = Date.now() + 500;
    await Promise.all(
      tabs.map((tab, i) =>
        tab
          .getByRole('gridcell')
          .getByRole('button')
          .nth(last[i]!)
          .evaluate(
            (tile, time) =>
              new Promise<void>((resolve) => {
                setTimeout(
                  () => {
                    while (Date.now() < time);
                    (tile as HTMLButtonElement).click();
                    resolve();
                  },
                  time - Date.now() - 50,
                );
              }),
            at,
          ),
      ),
    );
    for (const tab of tabs) await expect(tab.getByRole('status')).toContainText('Solved!');
    await expect.poll(async () => (await solves()).length).toBe(2 * round);
  }
  const recorded = await solves();
  expect(new Set(recorded.map(({ id }) => id)).size).toBe(6);
  for (const tab of tabs) {
    await tab.reload();
    await expect(tab.getByRole('button', { name: 'Start Zen' })).toBeVisible();
  }
  expect(await solves()).toEqual(recorded);
});

test('a clock set ahead opens no future day while online', async ({ page, context }) => {
  await page.goto('./');
  const today = await page.evaluate(async () => {
    const reply = await fetch('./', { method: 'HEAD', cache: 'no-store' });
    return new Date(reply.headers.get('date')!).toISOString().slice(0, 10);
  });
  const ahead = new Date(Date.parse(today) + 1.5 * 86_400_000);
  const tomorrow = ahead.toISOString().slice(0, 10);
  const date = page.locator('time');

  // Changed while the page is open.
  await expect(date).toHaveAttribute('datetime', today);
  await page.clock.setFixedTime(ahead);
  await page.getByRole('button', { name: 'Start Zen' }).click();
  await page.getByText('More', { exact: true }).click();
  await page.getByRole('button', { name: 'Back to start' }).click();
  await expect(date).toHaveAttribute('datetime', today);

  // Changed before loading, then through a link.
  await page.reload();
  await expect(date).toHaveAttribute('datetime', today);
  await page.goto('./?daily=' + tomorrow);
  await expect(page.getByRole('button', { name: 'Start Classic' })).toBeVisible();
  await expect(page.getByText(/Play shared/)).toHaveCount(0);
  await expect(page.getByText(/^This Daily opens on \d+ \w+ \d+\.$/)).toBeVisible();

  // The same date has the same gradient everywhere.
  const far = await context.browser()!.newContext({ timezoneId: 'Pacific/Kiritimati' });
  const other = await far.newPage();
  await other.goto(new URL('?daily=2026-12-21', page.url()).href);
  await page.goto('./?daily=2026-12-21');
  const names = (tab: typeof page) =>
    tab
      .getByRole('gridcell')
      .getByRole('button')
      .evaluateAll((n) => n.map((x) => x.ariaLabel));
  await expect(other.getByText(/Play shared Daily/)).toBeVisible();
  await expect(page.getByText(/Play shared Daily/)).toBeVisible();
  expect(await names(other)).toEqual(await names(page));
  await far.close();
});

test('invalid links open the start screen, keep the saved game and drop old data', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  const tiles = page.getByRole('grid').getByRole('button');
  await tiles.nth(1).click();
  await tiles.nth(2).click();
  await page.evaluate(() => localStorage.setItem('gradient-game.attempt.v2', '{}'));
  for (const query of [
    'daily=2999-01-01',
    'daily=nonsense',
    'puzzle=v3-9x9-35236fda346627c1c9ffd572-c-1',
    'puzzle=v4-4x4-35236fda346627c1c9ffd572-c-1',
    'challenge=Classic%2Fv2-5-42',
  ]) {
    await page.goto('./?' + query);
    await expect(page.getByRole('button', { name: 'Continue Classic level 1' })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  }
  expect(await page.evaluate(() => Object.keys(localStorage))).not.toContain(
    'gradient-game.attempt.v2',
  );
  await page.getByRole('button', { name: 'Continue Classic level 1' }).click();
  await expect(page.getByText('Total swaps: 1', { exact: true })).toBeVisible();
});

test('download solved colors as a square PNG and copy a scored result', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', {
      value: ({ files }: ShareData) =>
        !sessionStorage.getItem('image') && files?.[0]?.type === 'image/png',
    });
    Object.defineProperty(navigator, 'share', {
      value: async ({ files }: ShareData) => {
        if (!files) throw Error('Use clipboard');
        const file = files[0]!;
        sessionStorage.setItem('image', file.name + ' ' + file.type + ' ' + file.size);
      },
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: (text: string) => sessionStorage.setItem('copy', text) },
    });
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await expect(page.getByText('Download PNG')).toHaveCount(0);
  const grid = page.getByRole('grid');
  const tile = grid.getByRole('button').first();
  await expect(tile).toHaveCSS('border-radius', '5px');
  for (let i = 0; i < 12 && (await page.getByText('Hint', { exact: true }).count()); i++) {
    await page.getByText('Hint', { exact: true }).click();
    const pair = page.getByRole('button', { name: /hinted/ });
    await pair.first().click();
    await pair.last().click();
  }
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByText('Share result').click();
  await expect(grid).toHaveCSS('gap', '0px');
  await expect(tile).toHaveCSS('border-radius', '0px');
  await expect(page.getByRole('button', { name: 'Result copied.' })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('copy'))).toMatch(
    /Classic .*333\/1000 .*Swaps: .*Hints: .*Undos: 0/,
  );
  await page.getByRole('button', { name: 'Share artwork' }).click();
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem('image')))
    .toMatch(/^gradient-v3-4x4-6d37b2f9679a01b0fefaf4d8-c-\d+\.png image\/png [1-9]\d*$/);
  await page.getByRole('button', { name: 'Share artwork' }).click();
  await expect(page.getByText(/Image sharing unavailable/)).toBeVisible();
  const image = await page
    .getByRole('button', { name: 'Download PNG' })
    .evaluate(async (button: HTMLButtonElement) => {
      const img = new Image();
      HTMLAnchorElement.prototype.click = function () {
        img.src = this.href;
        img.alt = this.download;
      };
      button.click();
      await img.decode();
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      return {
        name: img.alt,
        png: img.src.startsWith('data:image/png;'),
        size: [img.width, img.height],
        corner: Array.from(ctx.getImageData(0, 0, 1, 1).data),
      };
    });
  expect(image).toEqual({
    name: expect.stringMatching(/^gradient-v3-4x4-6d37b2f9679a01b0fefaf4d8-c-\d+\.png$/),
    png: true,
    size: [2400, 2400],
    corner: [109, 55, 178, 255],
  });
  // Also restores the download changed above.
  await page.reload();
  await page.getByRole('link', { name: 'Me' }).click();
  await page.getByRole('region', { name: 'Gallery' }).getByRole('link').click();
  await page.getByRole('radio', { name: 'Fingerprint' }).check();
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save as PNG' }).click();
  expect((await file).suggestedFilename()).toMatch(/-fingerprint\.png$/);
  await page.getByRole('button', { name: 'Add to favorites' }).click();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/#me$/);
  const favorite = page.getByRole('region', { name: 'Favorites' }).getByRole('link');
  await favorite.click();
  await page.getByRole('button', { name: 'Remove from favorites' }).click();
  await page.keyboard.press('Escape');
  await expect(favorite).toHaveCount(0);
  // Its piece is gone, so the focus goes to the heading.
  await expect(page.getByRole('heading', { name: 'Me', exact: true })).toBeFocused();
});

test('glides leave hit targets fixed and allow the next swap immediately', async ({
  page,
  hasTouch,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./?puzzle=v3-6x6-35236fda346627c1c9ffd572-c-42');
  await expect(page.getByRole('gridcell')).toHaveCount(36);
  await page.getByRole('button', { name: 'Back to start' }).click();
  await expect(page.getByRole('button', { name: 'Start Daily' })).toBeFocused();
  await page.goto('./?puzzle=v3-6x6-35236fda346627c1c9ffd572-c-42');
  await page.getByText('Play shared puzzle · 6×6').click();
  await page.addStyleTag({ content: '[data-face] { animation-play-state: paused !important }' });
  const tiles = page.getByRole('grid').getByRole('button');
  const first = tiles.nth(1);
  const second = tiles.nth(28);
  const start = await first.boundingBox();
  const press = hasTouch ? 'tap' : 'click';
  await first[press]();
  await second[press]();
  const moving = page.locator('[data-glide]');
  await expect(moving).toHaveCount(2);
  expect(
    await moving.first().evaluate((node) => node.getAnimations()[0]?.effect?.getTiming().duration),
  ).toBe(300);
  // The picked tile settles back into its place.
  await expect.poll(() => first.boundingBox()).toEqual(start);
  await first[press]();
  await second[press]();
  await expect(page.getByText('Total swaps: 2')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(moving).toHaveCount(0);
  await page.getByText('Undo', { exact: true }).click();
  await expect(moving).toHaveCount(0);
});

test('drag cancels safely and exchanges exactly two tiles', async ({
  page,
  browserName,
  hasTouch,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await page.addStyleTag({ content: '[data-face] { animation-play-state: paused !important }' });
  const tiles = page.getByRole('gridcell').getByRole('button');
  const source = tiles.nth(1);
  const target = tiles.nth(2);
  const colors = () =>
    tiles.evaluateAll((nodes) => nodes.map((node) => node.style.backgroundColor));
  const opening = await colors();
  await source.dragTo(tiles.first());
  await expect(source).toHaveAttribute('aria-pressed', 'false');
  await source.hover();
  await page.mouse.down();
  await target.hover();
  await expect(target).toHaveAttribute('data-drag', 'target');
  const lifted = source.locator('i[aria-hidden=true]');
  await expect(lifted).toHaveCSS('background-color', opening[1]!);
  const before = await lifted.boundingBox();
  const box = await target.boundingBox();
  if (!before || !box) throw Error('Missing drag preview');
  expect(Math.abs(before.width - box.width)).toBeLessThan(1);
  await expect(target).toHaveCSS('outline-style', 'dashed');
  await page.mouse.move(box.x + box.width / 2 + 12, box.y + box.height / 2);
  await expect.poll(async () => Math.round((await lifted.boundingBox())!.x - before.x)).toBe(12);
  await expect(target).toHaveAttribute('data-drag', 'target');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(lifted).toHaveCount(0);
  expect(await colors()).toEqual(opening);
  await tiles.nth(4).click();
  if (hasTouch && browserName === 'chromium') {
    const session = await page.context().newCDPSession(page);
    const [start, end] = await tiles.evaluateAll((nodes) =>
      nodes.slice(1, 3).map((node) => {
        const rect = node.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      }),
    );
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start!] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end!] });
    await expect(lifted).toBeVisible();
    const held = await lifted.boundingBox();
    expect(held!.y + held!.height).toBeLessThan(end!.y);
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else await source.dragTo(target);
  await expect(source.locator('[data-glide]')).toHaveCount(1);
  await expect(target.locator('[data-glide]')).toHaveCount(0);
  await expect(page.getByText('Total swaps: 1')).toBeVisible();
  expect(await colors()).toEqual([opening[0], opening[2], opening[1], ...opening.slice(3)]);
  await expect(page.getByRole('button', { pressed: true })).toHaveCount(0);
  await page.getByText('Undo', { exact: true })[hasTouch ? 'tap' : 'click']();
  await expect(page.locator('[data-glide]')).toHaveCount(2);
  expect(await colors()).toEqual(opening);
});

test('solve with patterns alone and respect the motion preference', async ({ page, hasTouch }) => {
  await page.emulateMedia({ reducedMotion: hasTouch ? 'reduce' : 'no-preference' });
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('./?puzzle=v3-6x6-35236fda346627c1c9ffd572-c-0');
  const grid = page.getByRole('grid');
  const tiles = grid.getByRole('button');
  const settings = page.getByRole('button', { name: 'Settings', exact: true });
  await settings.click();
  const toggle = page.getByRole('switch', { name: 'Show tile patterns' });
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await page.keyboard.press('Escape');
  await page.addStyleTag({ content: '[role=grid] button {background:gray!important}' });
  await page.getByRole('button', { name: /Play shared puzzle/ }).click();
  await expect(tiles).toHaveCount(36);
  const press = hasTouch ? 'tap' : 'click';
  for (let i = 0; i < 36; i++) {
    const pattern = new RegExp(1 + (i % 6) + ' dots?, ' + (1 + Math.floor(i / 6)) + ' bars?');
    const match = grid.getByRole('button', { name: pattern });
    await expect(match).toHaveCount(1);
    if (pattern.test((await tiles.nth(i).getAttribute('aria-label'))!)) continue;
    await tiles.nth(i)[press]();
    await match[press]();
  }
  await expect(page.getByRole('status')).toContainText('Score: 1000 of 1000');
  for (const element of [grid, page.getByRole('status')]) {
    const animation = await element.evaluate((node) => getComputedStyle(node).animationName);
    expect(animation === 'none').toBe(hasTouch);
  }
  await settings.click();
  await toggle.uncheck();
  await page.keyboard.press('Escape');
  await expect(tiles.first()).not.toHaveAccessibleName(/dot/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

for (const [size, id] of [
  ['4×6', 'v3-4x6-1467883ca92561cffbf3fb8a-c-104'],
  ['6×6 with a locked edge', 'v3-6x6-681a69f04b16be58e1ffcf5a-e-110'],
  ['7×7', 'v3-7x7-482196d52701c46ffeffc675-c-112'],
] as const)
  test(`${size} fits a small phone and can be solved by dragging the drawn marks`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.addInitScript(() =>
      localStorage.setItem('gradient-game.preferences', '{"theme":"light","patterns":true}'),
    );
    await page.goto('./?puzzle=' + id);
    await page.getByRole('button', { name: /Play shared/ }).click();
    const tiles = page.getByRole('gridcell').getByRole('button');
    await expect(page.getByText('Total swaps: 0')).toBeVisible();
    const [width, height] = id.slice(3, 6).split('x').map(Number) as [number, number];
    // What the eye sees: the drawn marks, their size and the lock beside them.
    const seen = () =>
      tiles.evaluateAll((nodes) =>
        nodes.map((node) => {
          const marks = node.querySelector('svg:has(circle)')!;
          const box = marks.getBoundingClientRect();
          const lock = node.querySelector(':scope > svg')?.getBoundingClientRect();
          return {
            dots: marks.querySelectorAll('circle').length,
            bars: marks.querySelectorAll('rect').length,
            dot: marks.querySelector('circle')!.getBoundingClientRect().width,
            tile: node.getBoundingClientRect().width,
            inside: box.bottom <= node.getBoundingClientRect().bottom,
            covered: !!lock && lock.left < box.right && lock.bottom > box.top,
          };
        }),
      );
    for (const { dot, tile, inside, covered } of await seen()) {
      expect(tile).toBeGreaterThanOrEqual(38);
      expect(dot).toBeGreaterThan(3.5);
      expect([inside, covered]).toEqual([true, false]);
    }
    for (let i = 0; i < width * height; i++) {
      const home = ({ dots, bars }: { dots: number; bars: number }) =>
        dots === 1 + (i % width) && bars === 1 + Math.floor(i / width);
      const from = (await seen()).findIndex(home);
      if (from !== i) await tiles.nth(from).dragTo(tiles.nth(i));
    }
    await expect(page.getByRole('status')).toContainText('Score: 1000 of 1000');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });

test('the first chapter can be played from the first level into the next chapter', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#classic');
  await expect(page.getByText('0 of 12')).toBeVisible();
  await expect(page.getByText(/^Far North/)).toHaveText(
    'Far North, locked. Finish Bold Color to open it.',
  );
  await page.getByRole('button', { name: /, level 1, next/ }).click();
  for (let number = 1; number <= 12; number++) {
    await expect(page.getByText('Level ' + number + ' · ')).toBeVisible();
    await solveLevel(page);
    if (number === 6) {
      // The next level stays open after a reload.
      await page.reload();
      await expect(page.getByText('Soft Light · 7 of 12')).toBeVisible();
      await page.getByRole('button', { name: 'Start Classic' }).click();
    } else if (number < 12) await page.getByRole('button', { name: 'Next level' }).click();
  }
  await expect(page.getByText('You finished Soft Light.')).toBeVisible();
  await page.getByRole('button', { name: 'Use it' }).click();
  await expect(page.getByText(' stands below your name now.')).toBeVisible();
  await expect(page.getByRole('img', { name: /^Poster: Soft Light/ })).toBeVisible();
  const poster = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save the poster' }).click();
  expect((await poster).suggestedFilename()).toBe('gradient-game-soft-light.png');
  await page.getByRole('button', { name: 'Next chapter' }).click();
  await expect(page.getByRole('heading', { name: chapters[1]!.levels[0]!.name })).toBeVisible();
});

test('the three marks of a narrow level stand below its name', async ({ page }) => {
  await page.goto('./');
  const levels = chapters[0]!.levels.slice(0, 12);
  await store(
    page,
    levels.map(({ id }, i) => perfectSolve(id, i)),
  );
  await page.goto('./#classic');
  await page.reload();
  const narrow = levels.find(({ id }) => id.includes('-4x6-'))!;
  const level = page.getByRole('button', { name: narrow.name });
  const picture = (await level.locator('canvas').boundingBox())!;
  expect(picture.width / picture.height).toBeCloseTo(4 / 6, 1);
  const dots = level.locator('[data-reached=true]');
  await expect(dots).toHaveCount(3);
  const dot = (await dots.nth(1).boundingBox())!;
  expect(dot.y).toBeGreaterThan(picture.y + picture.height);
  // In the middle.
  expect(dot.x + dot.width / 2).toBeCloseTo(picture.x + picture.width / 2, 0);
});

test('the gradients of a streak fill their place on Me', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() =>
    localStorage.setItem('gradient-game.seen.v1', JSON.stringify({ gradients: [7, 30, 100] })),
  );
  await page.goto('./#me');
  await page.reload();
  const pictures = page.getByRole('region', { name: 'Your days' }).locator('canvas');
  await expect(pictures).toHaveCount(3);
  for (const picture of await pictures.all())
    expect((await picture.boundingBox())!.width).toBeGreaterThan(80);
});

test('the link above a page leads back to the place on Me', async ({ page }) => {
  await page.goto('./#me');
  const all = page.getByRole('link', { name: /^See all badges/ });
  await all.scrollIntoViewIfNeeded();
  const place = await page.evaluate(() => scrollY);
  await all.click();
  const back = page.getByRole('link', { name: 'Back to Me' });
  expect(Math.round((await back.boundingBox())!.height)).toBeGreaterThanOrEqual(44);
  await back.click();
  await expect(page).toHaveURL(/#me$/);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(place);
  // Opened by its address there is no step back to take.
  await page.goto('./#me/stats');
  await page.reload();
  await page.getByRole('link', { name: 'Back to Me' }).click();
  await expect(page).toHaveURL(/#me$/);
  await page.goto('./#classic');
  await page.getByRole('link', { name: 'Back to Start' }).click();
  await expect(page.getByRole('button', { name: 'Start Daily' })).toBeVisible();
});

test('the own birthday is asked for once, stays on Me and is always perfect', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./#me');
  const birthday = page.getByRole('region', { name: 'Birthday gradient' });
  // Nothing can be saved before both parts are chosen.
  await expect(birthday.getByLabel('Day')).toHaveValue('');
  await expect(birthday.getByRole('button', { name: 'is my birthday' })).toBeDisabled();
  await birthday.getByLabel('Month').selectOption('January');
  await expect(birthday.getByRole('button', { name: 'is my birthday' })).toBeDisabled();
  await birthday.getByLabel('Day').selectOption('31');
  await birthday.getByLabel('Month').selectOption('February');
  await expect(birthday.getByLabel('Day')).toHaveValue('29');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await birthday.getByRole('button', { name: '29 February is my birthday' }).click();
  await expect(birthday.getByLabel('Day')).toHaveCount(0);
  const play = birthday.getByRole('link', { name: 'Play your gradient' });
  await expect(play).toBeFocused();
  await play.click();
  await expect(page.getByRole('heading', { name: 'Birthday · 29 February' })).toBeVisible();
  await page.getByRole('button', { name: /^Play shared puzzle/ }).click();
  // Hints and an undone move cost nothing.
  await page.getByText('Hint', { exact: true }).click();
  const pair = page.getByRole('button', { name: /hinted/ });
  await pair.first().click();
  await pair.last().click();
  await page.getByText('Undo', { exact: true }).click();
  await solveLevel(page, 'Shared');
  await expect(page.getByRole('status').getByText('Perfect', { exact: true })).toBeVisible();
  await expect(page.getByText('Your birthday gradient is always perfect.')).toBeVisible();
  await page.goto('./#me');
  await expect(page.getByRole('link', { name: /^29 February, Shared, 5×5/ })).toBeVisible();
  await expect(birthday.getByRole('link', { name: 'Play again' })).toBeVisible();
  // A mistake is changed in the profile.
  await page.getByRole('button', { name: 'Edit profile' }).click();
  await page.getByRole('dialog').getByLabel('Day').selectOption('28');
  await expect(page.getByRole('dialog').getByLabel('Day')).toHaveValue('28');
  await page.getByRole('dialog').getByRole('button', { name: 'Remove birthday' }).click();
  const profile = page.getByRole('dialog', { name: 'Your profile' });
  await expect(profile.getByLabel('Day')).toBeFocused();
  // It can also be chosen here.
  await profile.getByLabel('Month').selectOption('February');
  await profile.getByLabel('Day').selectOption('28');
  await profile.getByRole('button', { name: '28 February is my birthday' }).click();
  await expect(profile.getByLabel('Day')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(birthday.getByText('28 February', { exact: true })).toBeVisible();
  await expect(birthday.getByRole('link', { name: 'Play your gradient' })).toBeVisible();
});

test('a win turns between its gradient and its fingerprint', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await solveLevel(page);
  const print = page.getByRole('img', { name: 'Swap fingerprint' });
  await expect(print).toHaveCount(0);
  const sides = page.getByRole('group', { name: 'Show' });
  const bar = (await sides.boundingBox())!;
  // Both halves fill the switch.
  for (const half of await sides.locator('label > span').all())
    expect((await half.boundingBox())!.width).toBeGreaterThan(bar.width / 2 - 10);
  await page.getByRole('radio', { name: 'Fingerprint' }).check();
  await expect(print).toBeInViewport();
  const facts = page.getByRole('region', { name: 'Your fingerprint' });
  await expect(facts.getByRole('listitem')).toHaveText([
    /swaps?$/,
    /longest$/,
    /busiest tile$/,
    /duet swaps?$/,
  ]);
  // Save takes the side on show.
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save as PNG' }).click();
  expect((await file).suggestedFilename()).toMatch(/-fingerprint\.png$/);
  // The next game starts with its gradient again.
  await page.getByRole('button', { name: 'Play again' }).click();
  await solveLevel(page);
  await expect(print).toHaveCount(0);
  await page.goto('./#me/gallery');
  const picture = page.getByRole('region', { name: 'Gallery' }).getByRole('link').locator('path');
  await expect(picture).toHaveCount(0);
  await page.getByRole('radio', { name: 'Fingerprints' }).check();
  await expect(picture.first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('the title leads to the start screen from everywhere and keeps the game', async ({ page }) => {
  await page.goto('./');
  const title = page.getByRole('link', { name: 'Gradient Game' });
  await expect(title).toHaveCount(0);
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await page.getByText('Hint', { exact: true }).click();
  const pair = page.getByRole('button', { name: /hinted/ });
  await pair.first().click();
  await pair.last().click();
  await title.click();
  const resume = page.getByRole('button', { name: /^Continue Classic/ });
  await expect(resume).toBeFocused();
  await resume.click();
  await expect(page.getByText('Total swaps: 1')).toBeVisible();
  // Also from Me, with the game still open behind it.
  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Me', exact: true })).toBeFocused();
  await title.click();
  await expect(resume).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Gradient Game' })).toBeFocused();
  // And from a shared puzzle that is not started.
  await page.goto('./?puzzle=v3-5x5-35236fda346627c1c9ffd572-c-42');
  await title.click();
  await expect(resume).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test('a title that is not earned is locked', async ({ page }) => {
  await page.goto('./#me');
  await page.getByRole('button', { name: 'Edit profile' }).click();
  const dialog = page.getByRole('dialog', { name: 'Your profile' });
  await expect(dialog.getByRole('radio', { name: 'No title' })).toBeEnabled();
  await expect(dialog.getByRole('radio', { name: 'Mist Painter' })).toBeDisabled();
  // Its row shows a lock in place of the circle.
  await expect(dialog.locator('label', { hasText: 'Mist Painter' }).locator('svg')).toBeVisible();
});

test('the last level ends without a dead button', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const levels = chapters.flatMap((chapter) => chapter.levels);
  await store(
    page,
    levels.slice(0, -1).map(({ id }, i) => perfectSolve(id, i)),
  );
  await page.reload();
  await expect(page.getByText('Sweet Shop · 12 of 12')).toBeVisible();
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await solveLevel(page);
  await expect(page.getByText('You finished Sweet Shop, the last chapter.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next level' })).toHaveCount(0);
  await page.getByRole('link', { name: 'See all levels' }).click();
  await expect(page.getByText('12 of 12')).toHaveCount(chapters.length);
  await expect(page.getByRole('button', { name: /, perfect$/ })).toHaveCount(levels.length);
  await page.goBack();
  await page.getByRole('button', { name: 'Back to start' }).click();
  await expect(page.getByText('Every level solved')).toBeVisible();
  await expect(page.getByRole('link', { name: 'See levels' })).toBeFocused();
});

test('cached game reopens saved progress, Daily and challenge links offline', async ({
  page,
  context,
}) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByText('Ready for offline play.')).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Close Settings' }).click();
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel=manifest]')!;
    return (await fetch(link.href)).json();
  });
  expect(manifest).toMatchObject({
    name: 'Gradient Game',
    scope: './',
    start_url: './',
    display: 'standalone',
  });
  await page.getByRole('button', { name: 'Start Classic' }).click();
  const tiles = page.getByRole('gridcell').getByRole('button');
  await tiles.nth(1).click();
  await tiles.nth(2).click();
  const saved = await tiles.evaluateAll((nodes) => nodes.map((node) => node.style.backgroundColor));
  await context.setOffline(true);
  await page.goto('./#classic');
  await page.reload();
  await expect(page.getByText('0 of 12')).toBeVisible();
  await page.getByRole('link', { name: 'Gradient Game' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByText('Ready for offline play.')).toBeVisible();
  await page.getByRole('button', { name: 'Close Settings' }).click();
  expect(
    await page.evaluate(async () => {
      const app = await (await fetch('./manifest.json')).json();
      return Promise.all(
        app.icons.map(async ({ src }: { src: string }) => {
          const image = new Image();
          image.src = src;
          await image.decode();
          return [image.naturalWidth, image.naturalHeight];
        }),
      );
    }),
  ).toEqual([
    [192, 192],
    [512, 512],
  ]);
  await page.getByRole('button', { name: 'Continue Classic level 1' }).click();
  expect(
    await tiles.evaluateAll((nodes) => nodes.map((node) => node.style.backgroundColor)),
  ).toEqual(saved);
  await page.getByText('Undo', { exact: true }).click();
  await page.getByText('More', { exact: true }).click();
  await page.getByRole('button', { name: 'Back to start' }).click();
  await page.getByRole('button', { name: 'Start Daily' }).click();
  await expect(tiles).toHaveCount(36);
  await page.getByText('More', { exact: true }).click();
  await page.getByRole('button', { name: 'Back to start' }).click();
  await page.goto('./?puzzle=v3-6x6-35236fda346627c1c9ffd572-c-0');
  await page.getByText('Play shared puzzle · 6×6').click();
  await expect(tiles).toHaveCount(36);
  expect(
    await page.evaluate(async () => {
      await document.fonts.ready;
      return ['DM Sans', 'Space Grotesk'].every((name) =>
        [...document.fonts].some((face) => face.family.includes(name) && face.status === 'loaded'),
      );
    }),
  ).toBe(true);
});

test.describe('without the offline worker', () => {
  // Its requests do not reach the test in every browser.
  test.use({ serviceWorkers: 'block' });
  test('a new version loads when the player comes back, but never during a game', async ({
    page,
  }) => {
    let newer = false;
    await page.route(/\/gradient-game\/$/, async (route) => {
      const response = await route.fetch();
      // The page itself stays, so that a second reload would show.
      const isPage = route.request().isNavigationRequest();
      const body = await response.text();
      await route.fulfill({
        response,
        body: newer && !isPage ? body.replace(/index-[\w-]+\.js/, 'index-newer.js') : body,
      });
    });
    let loads = 0;
    page.on('load', () => loads++);
    const comeBack = async () => {
      const asked = page.waitForResponse((one) => one.url().endsWith('/gradient-game/'));
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await (await asked).finished();
      await page.waitForTimeout(300);
    };
    await page.goto('./');
    await comeBack();
    expect(loads).toBe(1);
    newer = true;
    await page.getByRole('button', { name: 'Start Classic' }).click();
    await comeBack();
    expect(loads).toBe(1);
    await expect(page.getByRole('grid')).toBeVisible();
    await page.getByRole('link', { name: 'Gradient Game' }).click();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await comeBack();
    expect(loads).toBe(1);
    await page.getByRole('button', { name: 'Close Settings' }).click();
    // A game that could not be saved would be lost.
    await page.evaluate(() => {
      const save = Storage.prototype.setItem;
      Storage.prototype.setItem = () => {
        throw Error('full');
      };
      Object.assign(window, { free: () => (Storage.prototype.setItem = save) });
    });
    await page.getByRole('button', { name: /^Continue Classic/ }).click();
    const swap = async () => {
      const tiles = page.getByRole('grid').getByRole('button');
      await tiles.nth(1).click();
      await tiles.nth(2).click();
      await page.getByRole('link', { name: 'Gradient Game' }).click();
    };
    await swap();
    await comeBack();
    expect(loads).toBe(1);
    await page.evaluate(() => (window as unknown as { free: () => void }).free());
    await page.getByRole('button', { name: /^Continue Classic/ }).click();
    await swap();
    await comeBack();
    await expect.poll(() => loads).toBe(2);
    // The game that had begun is still there, and it does not load again and again.
    await expect(page.getByRole('button', { name: /^Continue Classic/ })).toBeVisible();
    await comeBack();
    expect(loads).toBe(2);
    // On other screens it reloads too, and stays there.
    await page.evaluate(() => sessionStorage.removeItem('gradient-game.reloaded'));
    await page.goto('./#me');
    await comeBack();
    await expect.poll(() => loads).toBe(3);
    await expect(page.getByRole('region', { name: 'Gallery' })).toBeVisible();
  });
});

test('failed offline registration leaves play available', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'serviceWorker', {
      value: {
        register: async () => {
          throw Error('disabled');
        },
      },
    }),
  );
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByText(/Offline setup unavailable/)).toBeVisible();
  await page.getByRole('button', { name: 'Close Settings' }).click();
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await expect(page.getByText('Total swaps: 0')).toBeVisible();
});

test('theme, pattern and motion preferences survive reload and Help returns focus', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
  await page.goto('./');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Settings').click();
  await page.getByLabel('Theme').selectOption('dark');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(27, 28, 31)');
  await page.getByLabel('Reduce motion').check();
  await page.getByText('How to read a tile').click();
  const lesson = page.locator('details[open]');
  await expect(lesson.locator('span').nth(9).locator('circle')).toHaveCount(2);
  await expect(lesson.locator('span').nth(9).locator('rect')).toHaveCount(3);
  const patterns = page.getByRole('switch', { name: 'Show tile patterns' });
  await patterns.focus();
  await page.keyboard.press('Space');
  await expect(patterns).toBeChecked();
  await page.reload();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(27, 28, 31)');
  await expect(page.getByRole('grid').getByRole('button').first()).toHaveAccessibleName(
    /1 dot, 1 bar/,
  );
  await button('Help').focus();
  await page.keyboard.press('Enter');
  const help = page.getByRole('dialog', { name: 'Help' });
  await expect(help).toHaveCSS('animation-name', 'none');
  await help.getByText('Keyboard shortcuts').click();
  await expect(help.getByText('Move between tiles')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(button('Help')).toBeFocused();
  await button('Start Classic').click();
  const tiles = page.getByRole('grid').getByRole('button');
  await tiles.nth(1).click();
  await tiles.nth(2).click();
  await expect(page.locator('[data-glide]')).toHaveCount(0);
});

test('progress moves through a file, and a reset asks first', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(
    ([name]) => localStorage.setItem('gradient-game.profile.v1', JSON.stringify({ name })),
    ['<i>Mia</i>'],
  );
  await page.goto('./#me');
  await page.reload();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save progress to a file' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^gradient-game-\d{4}-\d\d-\d\d\.json$/);
  const file = await download.path();
  await page.getByText('Start over').click();
  const reset = page.getByRole('button', { name: 'Reset everything' });
  await reset.click();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(reset).toBeFocused();
  await reset.click();
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByRole('button', { name: 'Start Daily' })).toBeVisible();
  // Set before each page load, see above.
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['gradient-game.intro.v1']);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const input = page.getByLabel('Progress file');
  await input.setInputFiles('package.json');
  await expect(page.getByText(/Nothing was changed/)).toBeVisible();
  await input.setInputFiles(file);
  await expect(page.getByText('Done. This file has no new solves.')).toBeVisible();
  // Straight to the profile, and Back leaves it.
  await page.getByRole('link', { name: 'Name, picture and birthday' }).click();
  const profile = page.getByRole('dialog', { name: 'Your profile' });
  await expect(profile.getByLabel('Nickname')).toHaveValue('<i>Mia</i>');
  await page.keyboard.press('Escape');
  await expect(profile).toBeHidden();
  await expect(page).toHaveURL(/#me$/);
  await expect(page.getByRole('heading', { name: '<i>Mia</i>' })).toBeVisible();
});

test('older days open from the Daily card, by keyboard and back', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Older days' }).click();
  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
  const today = page.locator('[aria-current=date] a');
  await today.focus();
  await page.keyboard.press('ArrowLeft');
  const before = page.getByRole('grid').locator('a:focus');
  await expect(before).toHaveAttribute('href', /^\?daily=/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /Play shared Daily/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
});

test('Back from a part of Me returns to the same place', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('./');
  await store(page, [perfectSolve('v3-6x6-35236fda346627c1c9ffd572-c-1', 1)]);
  await page.goto('./#me');
  await page.reload();
  const top = () => page.evaluate(() => Math.round(scrollY));
  for (const part of ['calendar', 'stats', 'badges']) {
    const link = page.locator(`main a[href="#me/${part}"]`);
    await link.scrollIntoViewIfNeeded();
    await link.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    const before = await top();
    expect(before).toBeGreaterThan(0);
    await link.click();
    await expect(page.getByRole('heading', { level: 2, name: part })).toBeFocused();
    await expect.poll(top).toBe(0);
    if (part === 'badges') {
      await page.reload();
      await expect(page.getByRole('heading', { level: 2, name: part })).toBeVisible();
    }
    await page.goBack();
    await expect.poll(top).toBe(before);
  }
});

test('stats and badges fit a narrow screen and a badge opens by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./#me/stats');
  await expect(page.getByText('Your numbers begin with your first solve')).toBeVisible();
  await store(page, [perfectSolve(chapters[0]!.levels[0]!.id, 0)]);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Stats' })).toContainText('1 gradient solved');
  await page.goto('./#me/badges');
  await expect(page.getByText('1 badge earned')).toBeVisible();
  const badge = page.getByRole('button', { name: /^Perfect Match, step 1 of 3/ });
  await badge.focus();
  await page.keyboard.press('Enter');
  const opened = page.getByRole('dialog', { name: 'Perfect Match' });
  await expect(opened).toBeVisible();
  // The rule has the width beside the picture.
  const rule = await opened.getByText(/^Solve a gradient with 1000 points/).boundingBox();
  expect(rule!.width).toBeGreaterThan(150);
  await page.keyboard.press('Escape');
  await expect(badge).toBeFocused();
  await page.addStyleTag({ content: 'html {font-size: 200%}' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('Help opens one row at a time and leads to the pages', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  const help = page.getByRole('dialog', { name: 'Help' });
  await expect(help.getByText('Swap 3 and 2')).toBeVisible();
  const open = help.locator('details[open]');
  await expect(open).toHaveCount(0);
  await help.locator('summary', { hasText: 'Fingerprint' }).click();
  await help.locator('summary', { hasText: 'Colors' }).click();
  await expect(open).toHaveCount(1);
  await page.addStyleTag({ content: 'html {font-size: 200%}' });
  await open.evaluate(() =>
    document.querySelectorAll('dialog details').forEach((row) => {
      row.removeAttribute('name');
      (row as HTMLDetailsElement).open = true;
    }),
  );
  expect(await help.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
  await help.getByRole('link', { name: 'See your colors' }).click();
  await expect(help).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Colors' })).toBeVisible();
});

test('a sheet closes when pulled down or when tapped outside', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('./');
  const open = page.getByRole('button', { name: 'Help', exact: true });
  const sheet = page.getByRole('dialog', { name: 'Help' });
  const pull = async (distance: number, steps: number) => {
    // The opening animation moves the title.
    await sheet.evaluate((node) => Promise.all(node.getAnimations().map((one) => one.finished)));
    const box = (await sheet.getByRole('heading', { name: 'Help' }).boundingBox())!;
    await page.mouse.move(box.x + 20, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + 20, box.y + 10 + distance, { steps });
    // Slow enough not to count as a flick.
    await page.waitForTimeout(400);
    await page.mouse.up();
  };
  await open.click();
  await pull(40, 4);
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveCSS('translate', 'none');
  await pull(200, 4);
  await expect(sheet).toBeHidden();
  await open.click();
  await page.mouse.click(195, 10);
  await expect(sheet).toBeHidden();
  // A press on the sheet itself does nothing.
  await open.click();
  await sheet.getByText('Restore a smooth gradient').click();
  await expect(sheet).toBeVisible();
  // Neither does a press that begins outside and ends on it.
  await page.mouse.move(195, 10);
  await page.mouse.down();
  await sheet.getByText('Restore a smooth gradient').hover();
  await page.mouse.up();
  await expect(sheet).toBeVisible();
});

test('the first visit is one tiny gradient, played by touch or drag', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const tiles = page.getByRole('gridcell').getByRole('button');
  await expect(tiles).toHaveCount(9);
  await expect(page.getByRole('status')).toContainText('Tap one, then the other');
  await page.addStyleTag({ content: 'html {font-size: 200%}' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (isMobile) {
    await tiles.nth(1).tap();
    await tiles.nth(4).tap();
  } else await tiles.nth(1).dragTo(tiles.nth(4));
  await expect(page.getByRole('button', { name: 'Start Daily' })).toBeFocused();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Start Daily' })).toBeVisible();
});

test('a tile picked by keyboard lifts, and Reduce motion keeps buttons still', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Keyboard and mouse');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  const tile = page.getByRole('gridcell').getByRole('button').nth(1);
  await tile.press('Enter');
  await expect(tile).toHaveCSS('scale', '1.1');
  await expect(tile).toHaveCSS('box-shadow', /14px 4px/);
  const hint = page.getByRole('button', { name: 'Hint', exact: true });
  const press = async () => {
    await hint.hover();
    await page.mouse.down();
    const scale = await hint.evaluate((node) => getComputedStyle(node).scale);
    await page.mouse.move(0, 0);
    await page.mouse.up();
    return scale;
  };
  expect(await press()).toBe('0.97');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('switch', { name: 'Reduce motion' }).click();
  await page.keyboard.press('Escape');
  expect(await press()).toBe('none');
});

test('a crash keeps the progress within reach and leaves the broken page', async ({ page }) => {
  await page.goto('./');
  await store(page, [perfectSolve(chapters[0]!.levels[0]!.id, 0)]);
  await page.reload();
  await page.evaluate(() => {
    Object.defineProperty(Intl.DateTimeFormat.prototype, 'format', {
      get() {
        throw Error('broken');
      },
    });
    location.hash = '#me';
  });
  await expect(page.getByRole('alert')).toContainText('Something went wrong');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save progress to a file' }).click();
  expect((await downloading).suggestedFilename()).toMatch(/^gradient-game-.*\.json$/);
  await page.getByRole('button', { name: 'Reload' }).click();
  await expect(page.getByRole('button', { name: 'Start Daily' })).toBeVisible();
});

for (const viewport of [
  { width: 390, height: 780 },
  { width: 320, height: 568 },
  { width: 740, height: 340 },
])
  test(`the own gradient stays in view at ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('./');
    await page.getByRole('button', { name: 'Make your own' }).click();
    const sheet = page.getByRole('dialog', { name: 'Make your own' });
    const play = sheet.getByRole('link', { name: /^Play/ });
    // The sheet still slides up at first.
    await sheet.evaluate((node) => Promise.all(node.getAnimations().map((one) => one.finished)));
    const color = sheet.getByLabel('Bottom right');
    await color.scrollIntoViewIfNeeded();
    const before = await play.boundingBox();
    await color.fill('#ffd573');
    await sheet.getByLabel('Top right').fill('#f7f000');
    await expect(sheet.getByText('Some colors were changed', { exact: false })).toBeInViewport();
    await expect(sheet.locator('canvas')).toBeInViewport({ ratio: 1 });
    // The text beside it moves nothing.
    expect(await play.boundingBox()).toEqual(before);
    const title = (await sheet.getByRole('heading', { name: 'Make your own' }).boundingBox())!;
    expect(before!.y).toBeGreaterThanOrEqual(title.y + title.height);
    // The choices keep room below it.
    const low = (await color.boundingBox())!;
    expect(low.y).toBeGreaterThan(before!.y + before!.height);
  });

test('a photo and four colors become a gradient to play', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Make your own' }).click();
  const sheet = page.getByRole('dialog', { name: 'Make your own' });
  const play = sheet.getByRole('link', { name: /^Play/ });
  const corners = async () => (await play.getAttribute('href'))!.split('-')[2];
  const usual = await corners();
  // A picture of four plain quarters, or a file that is no picture.
  const choose = (works: boolean) =>
    sheet.getByLabel('Photo').evaluate(async (node, works) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 200;
      const ctx = canvas.getContext('2d')!;
      ['#1a4fd0', '#e0457a', '#20b080', '#ffe08a'].forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.fillRect((i % 2) * 100, i > 1 ? 100 : 0, 100, 100);
      });
      const photo = await (await fetch(canvas.toDataURL('image/png'))).blob();
      const files = new DataTransfer();
      files.items.add(new File([works ? photo : 'no photo'], 'photo.png', { type: 'image/png' }));
      (node as HTMLInputElement).files = files.files;
      node.dispatchEvent(new Event('change', { bubbles: true }));
    }, works);
  await choose(true);
  await expect.poll(corners).not.toBe(usual);
  const [blue] = (await corners())!.match(/.{6}/g)!;
  expect(parseInt(blue!.slice(4), 16)).toBeGreaterThan(150);
  await expect(sheet.getByRole('button', { name: 'Use this birthday' })).toBeDisabled();
  await sheet.getByLabel('Day').selectOption('3');
  await sheet.getByLabel('Month').selectOption('March');
  await sheet.getByRole('button', { name: 'Use 3 March' }).click();
  await expect(play).toHaveText('Play 5×5');
  await choose(false);
  await expect(sheet.getByText('This file could not be opened as a photo.')).toBeVisible();
  await sheet.getByLabel('Top left').fill('#103090');
  await expect(sheet.getByText('Some colors were changed', { exact: false })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
  await play.click();
  await expect(page.getByRole('button', { name: /^Play shared puzzle/ })).toBeVisible();
});

test('no setting makes the open sheet slide in again', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Settings' });
  await sheet.evaluate((node) => Promise.all(node.getAnimations().map((one) => one.finished)));
  // Watches every frame until the settings have long been changed.
  const moved = sheet.evaluate(async (node) => {
    const places = new Set<number>();
    const end = performance.now() + 1500;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      places.add(Math.round(node.getBoundingClientRect().bottom));
    }
    return places.size;
  });
  const motion = page.getByLabel('Reduce motion');
  await motion.check();
  await motion.uncheck();
  await page.getByLabel('Tile patterns').check();
  await page.getByLabel('Theme').selectOption('dark');
  expect(await moved).toBe(1);
});

test('the title and X of a sheet stay in place while it scrolls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 500 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Settings' });
  const close = page.getByRole('button', { name: 'Close Settings' });
  const title = sheet.getByRole('heading', { name: 'Settings', exact: true });
  const places = async () => [await title.boundingBox(), await close.boundingBox()];
  const before = await places();
  const scrolled = await sheet.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
    return node.scrollTop;
  });
  expect(scrolled).toBeGreaterThan(100);
  expect(await places()).toEqual(before);
  // The content does not cover it.
  await close.click();
  await expect(sheet).toBeHidden();
});

test('after five solves Stats says something about the player', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./#me/stats');
  const solves = chapters[0]!.levels.slice(0, 5).map(({ id }, i) => perfectSolve(id, i));
  await store(page, solves.slice(1));
  await page.reload();
  await expect(page.getByText('4 gradients solved')).toBeVisible();
  const about = page.getByRole('heading', { name: 'About you' });
  await expect(about).toBeHidden();
  await store(page, solves);
  await page.reload();
  await expect(about).toBeVisible();
  const tiles = about.locator('xpath=following-sibling::ul[1]').getByRole('listitem');
  await expect(tiles.filter({ hasText: 'Careful Observer' })).toBeVisible();
  await expect(
    tiles.filter({ hasText: /^\d+ duet swaps: one swap, two tiles home/ }),
  ).toBeVisible();
  await expect(tiles.filter({ hasText: 'in your best round' })).toBeVisible();
  await expect(tiles.filter({ hasText: 'where you often start' })).toBeVisible();
  await expect(tiles.filter({ hasText: 'your favorite time to play' })).toBeVisible();
  const boldest = tiles.filter({ hasText: /far, your boldest swap$/ });
  // A 4×6 board is narrower than the 52px of a square one.
  expect((await boldest.locator('canvas').boundingBox())!.width).toBeGreaterThan(30);
  await expect(tiles.filter({ hasText: 'your tiles have traveled' })).toBeVisible();
  // These need more solves.
  await expect(tiles.filter({ hasText: /lucky day|see best|last ten|twelve months/ })).toHaveCount(
    0,
  );
  await page.addStyleTag({ content: 'html {font-size: 200%}' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('days, streak and a day to catch up leave every mode in view', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-25T12:00:00Z'));
  await page.setViewportSize({ width: 360, height: 672 });
  await page.goto('./');
  const solves = ['2026-12-21', '2026-12-22', '2026-12-24'].map((day, i) => ({
    ...perfectSolve(dailyFor(day, dailyList)!.id, i),
    mode: 'Daily',
    day,
    on: day,
    at: Date.parse(day + 'T12:00Z'),
  }));
  await store(page, solves);
  await page.reload();
  await expect(page.getByText('3 days played · 1-day streak')).toBeVisible();
  await expect(page.getByRole('link', { name: 'You can still solve 23 December' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start Zen' })).toBeInViewport({ ratio: 1 });
});

test('the picture on Me opens over the whole screen and can be saved', async ({ page }) => {
  await page.goto('./');
  await store(
    page,
    chapters[0]!.levels.slice(0, 7).map(({ id }, i) => perfectSolve(id, i)),
  );
  await page.goto('./#me');
  await page.reload();
  const small = page.getByRole('button', { name: 'Your picture, 7 tiles' });
  // Three by three with square tiles.
  const box = (await small.locator('canvas').boundingBox())!;
  expect(box.width / box.height).toBeCloseTo(1, 1);
  // Safari gives a button no focus when it is tapped.
  await small.press('Enter');
  const wide = page.getByRole('dialog', { name: 'Full screen' });
  const saved = page.waitForEvent('download');
  await wide.getByRole('button', { name: 'Save' }).click();
  expect((await saved).suggestedFilename()).toBe('gradient-game-your-picture.png');
  await expect(wide).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(wide).toBeHidden();
  await expect(small).toBeFocused();
});

test('a found color opens the first gradient that had it', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./');
  const level = chapters[0]!.levels[0]!;
  await store(page, [perfectSolve(level.id, 0)]);
  await page.goto('./#me');
  await page.reload();
  await page.getByRole('link', { name: /colors? found$/ }).click();
  await expect(page.getByRole('heading', { name: 'Colors' })).toBeVisible();
  const group = page.locator('summary', { hasText: 'found' }).first();
  await group.click();
  const color = page.getByRole('region', { name: 'Your colors' }).getByRole('link').first();
  await color.click();
  const sheet = page.getByRole('dialog', { name: level.name });
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  // Back on the page, with its group still open.
  await expect(color).toBeVisible();
  await page.addStyleTag({ content: 'html {font-size: 200%}' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  // The old address of the facts leads here too.
  await page.goto('./#me/facts');
  await expect(page.getByRole('region', { name: 'Color facts' })).toBeVisible();
});

test('drawings in Stats stay inside their tiles on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./');
  // Enough solves to fill every drawing.
  const levels = chapters.flatMap((chapter) => chapter.levels).slice(0, 24);
  await store(
    page,
    levels.map(({ id }, i) => perfectSolve(id, i)),
  );
  await page.goto('./#me/stats');
  await page.reload();
  const tiles = page.getByRole('region', { name: 'Stats' }).locator('li:has(> [aria-hidden])');
  await expect(tiles.first()).toBeVisible();
  const out = await tiles.evaluateAll(
    (all) =>
      all.filter((tile) => {
        const edge = tile.getBoundingClientRect().right;
        return [...tile.querySelectorAll('*')].some((x) => x.getBoundingClientRect().right > edge);
      }).length,
  );
  expect(out).toBe(0);
});

test('the Daily follows the date of the player', async ({ browser, baseURL }) => {
  // 26 December has begun on Kiritimati, but not in Honolulu.
  const now = new Date('2026-12-25T12:00Z');
  for (const [timezoneId, day] of [
    ['Pacific/Kiritimati', '2026-12-26'],
    ['Pacific/Honolulu', '2026-12-25'],
  ] as const) {
    const context = await browser.newContext({ timezoneId, serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.clock.setFixedTime(now);
    // The device decides.
    await page.route('**/*', (route) =>
      route.request().method() === 'HEAD' ? route.abort() : route.continue(),
    );
    await page.goto(baseURL + '?daily=2026-12-26');
    const started = page.getByText(/Play shared Daily/);
    const opens = page.getByText('This Daily opens on 26 December 2026.');
    // The first gradient comes before the start screen.
    if (day === '2026-12-25') await page.getByRole('button', { name: 'Skip' }).click();
    await expect(day === '2026-12-26' ? started : opens).toBeVisible();
    await expect(day === '2026-12-26' ? opens : started).toHaveCount(0);
    if (day === '2026-12-25')
      await expect(page.locator('time').first()).toHaveAttribute('datetime', day);
    await context.close();
  }
});

test('the tiles of a new board arrive, and the first tap already counts', async ({ page }) => {
  // The time stands still, so the arrival cannot end by itself.
  await page.clock.install();
  await page.goto('./');
  await page.clock.pauseAt(Date.now() + 60_000);
  const board = page.getByRole('grid');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await expect(board).toHaveAttribute('data-arriving', 'true');
  const tile = board.getByRole('button').nth(1);
  const { x, y } = (await tile.boundingBox())!;
  // On the edge of a tile that has not grown yet.
  await page.mouse.click(x + 3, y + 3);
  await expect(tile).toHaveAttribute('aria-pressed', 'true');
  await expect(board).not.toHaveAttribute('data-arriving');
  await board.getByRole('button').nth(2).click();
  await page.getByText('More', { exact: true }).click();
  await page.getByRole('button', { name: 'Back to start' }).click();
  await page.getByRole('button', { name: 'Continue Classic level 1' }).click();
  await expect(board).toBeVisible();
  await expect(board).not.toHaveAttribute('data-arriving');
});

test('a fingerprint draws itself again, but not with Reduce motion', async ({ page }) => {
  await page.clock.install();
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  for (let i = 0; i < 20 && (await page.getByText('Hint', { exact: true }).isVisible()); i++) {
    await page.getByText('Hint', { exact: true }).click();
    await page
      .getByRole('button', { name: /hinted/ })
      .first()
      .click();
    await page
      .getByRole('button', { name: /hinted/ })
      .last()
      .click();
  }
  const watch = page.getByRole('button', { name: 'Watch your swaps' });
  await expect(watch).toHaveCount(0);
  await page.getByRole('radio', { name: 'Fingerprint', exact: true }).check({ force: true });
  const picture = () =>
    page
      .getByRole('img', { name: 'Swap fingerprint' })
      .locator('canvas')
      .evaluate((canvas: HTMLCanvasElement) =>
        canvas
          .getContext('2d')!
          .getImageData(0, 0, canvas.width, canvas.height)
          .data.reduce((sum, value) => sum + value, 0),
      );
  const finished = await picture();
  await page.clock.pauseAt(Date.now() + 600_000);
  await watch.focus();
  await page.keyboard.press('Enter');
  await expect(watch).toHaveAttribute('aria-disabled', 'true');
  await page.clock.runFor(1000);
  const missing = Math.abs((await picture()) - finished);
  expect(missing).toBeGreaterThan(0);
  await page.clock.runFor(4000);
  await expect(watch).toHaveAttribute('aria-disabled', 'false');
  await expect(watch).toBeFocused();
  // WebKit rounds a few pixels differently each time.
  expect(Math.abs((await picture()) - finished)).toBeLessThan(missing / 10);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(watch).toHaveCount(0);
});

test('a solved gradient becomes a card, a sticker and color codes', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text: string) => sessionStorage.setItem('copy', text) },
    });
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await page.getByText('More', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Share puzzle' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Greeting card' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  for (let i = 0; i < 20 && (await page.getByText('Hint', { exact: true }).isVisible()); i++) {
    await page.getByText('Hint', { exact: true }).click();
    await page
      .getByRole('button', { name: /hinted/ })
      .first()
      .click();
    await page
      .getByRole('button', { name: /hinted/ })
      .last()
      .click();
  }
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const sheet = page.locator('dialog[open]');
  const back = sheet.getByRole('button', { name: 'Back to Share' });

  await sheet.getByRole('button', { name: 'Greeting card' }).click();
  await expect(back).toBeFocused();
  await sheet.getByLabel('Your words').fill('For you'.repeat(9));
  await expect(sheet.getByLabel('Your words')).toHaveValue('For you'.repeat(9).slice(0, 40));
  await sheet.getByLabel('Your words').fill('  Happy birthday, Ana ');
  await expect(
    sheet.getByRole('img', { name: 'Greeting card: Happy birthday, Ana' }),
  ).toBeVisible();
  const [card] = await Promise.all([
    page.waitForEvent('download'),
    sheet.getByRole('button', { name: 'Save' }).click(),
  ]);
  expect(card.suggestedFilename()).toMatch(/^gradient-.*-card\.png$/);
  await back.click();
  await expect(sheet.getByRole('button', { name: 'Greeting card' })).toBeFocused();

  await sheet.getByRole('button', { name: 'Sticker' }).click();
  const sticker = await sheet
    .getByRole('img', { name: 'Sticker' })
    .locator('canvas')
    .evaluate((canvas: HTMLCanvasElement) => {
      const alpha = (x: number, y: number) =>
        canvas.getContext('2d')!.getImageData(x, y, 1, 1).data[3];
      return [canvas.width, canvas.height, alpha(1, 1), alpha(256, 256)];
    });
  expect(sticker).toEqual([512, 512, 0, 255]);
  await back.click();

  await sheet.getByRole('button', { name: 'Color codes' }).click();
  // Two in a row, in the places the corners have in the gradient.
  const places = await sheet
    .getByRole('button', { name: /^Copy #[0-9A-F]{6}$/ })
    .evaluateAll((all) =>
      all.map((one) => {
        const { left, top } = (one as HTMLElement).getBoundingClientRect();
        const first = all[0]!.getBoundingClientRect();
        return [left > first.left, top > first.top];
      }),
    );
  expect(places).toEqual([
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ]);
  await sheet.getByRole('button', { name: /row 1, column 1$/ }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await expect(sheet.getByRole('button', { name: /row 2, column 2$/ })).toBeFocused();
  await page.keyboard.press('Enter');
  const code = await page.evaluate(() => sessionStorage.getItem('copy'));
  expect(code).toMatch(/^#[0-9A-F]{6}$/);
  await expect(sheet.getByText('Copied ' + code)).toBeVisible();

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(sheet.getByRole('button', { name: 'Share result' })).toBeVisible();
});

test('every chapter has its bar on one row of the Classic card', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('./');
    const line = page.getByText(`Chapter 1 of ${chapters.length}`, { exact: false });
    await expect(line).toBeVisible();
    const tops = await line.evaluate((one) =>
      [...one.previousElementSibling!.children].map((bar) => bar.getBoundingClientRect().top),
    );
    expect(tops).toHaveLength(chapters.length);
    expect(new Set(tops).size).toBe(1);
  }
});

test('a friend sees both fingerprints, but only after solving', async ({ page, browser }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: (text: string) => sessionStorage.setItem('copy', text) },
    });
  });
  await page.goto('./?puzzle=v3-4x4-35236fda346627c1c9ffd572-c-7');
  await page.getByRole('button', { name: /^Play shared puzzle/ }).click();
  await solveLevel(page, 'Shared');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const link = async () => {
    await page.getByRole('button', { name: /^(Share puzzle|Link copied)/ }).click();
    return page.evaluate(() => sessionStorage.getItem('copy')!);
  };
  await expect.poll(link).toContain('&swaps=');
  const url = await link();
  // The switch leaves the fingerprint out.
  await page.getByRole('switch', { name: 'Send my fingerprint' }).click();
  await expect.poll(link).not.toContain('swaps');

  const context = await browser.newContext({ viewport: { width: 320, height: 700 } });
  const friend = await context.newPage();
  await friend.goto(url);
  await expect(friend.getByText('Your friend’s fingerprint waits for you')).toBeVisible();
  await friend.getByRole('button', { name: /^Play shared puzzle/ }).click();
  const both = friend.getByRole('region', { name: 'Both fingerprints' });
  await expect(both).toHaveCount(0);
  await friend.reload();
  await friend.getByRole('button', { name: /^Continue shared puzzle/ }).click();
  await solveLevel(friend, 'Shared');
  await expect(both.getByRole('figure', { name: 'You', exact: true })).toBeVisible();
  await expect(both.getByRole('figure', { name: 'Your friend' })).toBeVisible();
  expect(await friend.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await context.close();
});

test('a solved Daily becomes a picture with its number, score and name', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-25T12:00:00Z'));
  await page.addInitScript(() =>
    localStorage.setItem('gradient-game.profile.v1', JSON.stringify({ name: 'Mika' })),
  );
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Daily' }).click();
  for (let i = 0; i < 40 && (await page.getByText('Hint', { exact: true }).isVisible()); i++) {
    await page.getByText('Hint', { exact: true }).click();
    const hinted = page.getByRole('button', { name: /hinted/ });
    await hinted.first().click();
    await hinted.last().click();
  }
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const sheet = page.locator('dialog[open]');
  await sheet.getByRole('button', { name: 'Daily picture' }).click();
  await expect(
    sheet.getByRole('img', {
      name: /^Daily picture: Daily No\. \d+, 25 December 2026, \d+ of 1000, Mika$/,
    }),
  ).toBeVisible();
  await expect(sheet.getByText('It shows the finished colors', { exact: false })).toBeVisible();
  const [picture] = await Promise.all([
    page.waitForEvent('download'),
    sheet.getByRole('button', { name: 'Save' }).click(),
  ]);
  expect(picture.suggestedFilename()).toMatch(/^gradient-game-daily-\d+\.png$/);
});

test('two solved gradients mix into a new one', async ({ page }) => {
  await page.goto('./');
  async function solve() {
    for (let i = 0; i < 20 && (await page.getByText('Hint', { exact: true }).isVisible()); i++) {
      await page.getByText('Hint', { exact: true }).click();
      await page
        .getByRole('button', { name: /hinted/ })
        .first()
        .click();
      await page
        .getByRole('button', { name: /hinted/ })
        .last()
        .click();
    }
  }
  const pieces = page.getByRole('region', { name: 'Gallery' }).getByRole('link', { name: /4×4/ });
  const mix = page.getByRole('button', { name: 'Mix with another gradient' });
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await solve();
  await page.goto('./#me');
  await pieces.first().click();
  await expect(page.getByRole('button', { name: 'Full screen' })).toBeVisible();
  // There is nothing to mix it with yet.
  await expect(mix).toHaveCount(0);
  await page.goto('./#');
  await page
    .getByRole('button', { name: /^(Start|Next).*(Classic|level|Level)/ })
    .first()
    .click();
  await solve();
  await page.goto('./#me');
  await pieces.first().click();
  const first = page.url().split('/').pop()!.split('-')[2]!;
  await mix.click();
  const sheet = page.getByRole('dialog', { name: 'Mix with' });
  await expect(sheet.getByRole('listitem')).toHaveCount(1);
  await sheet.getByRole('listitem').getByRole('button').click();
  const back = sheet.getByRole('button', { name: 'Choose another' });
  await expect(back).toBeFocused();
  await back.click();
  await expect(sheet.getByRole('listitem').getByRole('button')).toBeFocused();
  await page.keyboard.press('Enter');
  const link = sheet.getByRole('link', { name: 'Play it' });
  const mixed = new URL((await link.getAttribute('href'))!, page.url()).searchParams.get('puzzle')!;
  if (!(await sheet.getByText('Some colors were changed').isVisible())) {
    const [a, b] = [first, mixed.split('-')[2]!].map((corners) => corners.match(/.{6}/g)!);
    expect(b!.filter((corner, i) => corner === a![i])).toHaveLength(2);
  }
  await link.click();
  await expect(page.getByRole('grid')).toBeVisible();
  expect(page.url()).toContain(mixed);
});

test('three favorites make a poster', async ({ page }) => {
  await page.goto('./#me/profile');
  await page.getByLabel('Nickname').fill('Ana');
  await page.goto('./#');
  const poster = page.getByRole('button', { name: 'Make a poster' });
  for (let level = 1; level <= 3; level++) {
    if (level === 1) await page.getByRole('button', { name: 'Start Classic' }).click();
    else await page.getByRole('button', { name: 'Next level' }).click();
    for (let i = 0; i < 20 && (await page.getByText('Hint', { exact: true }).isVisible()); i++) {
      await page.getByText('Hint', { exact: true }).click();
      await page
        .getByRole('button', { name: /hinted/ })
        .first()
        .click();
      await page
        .getByRole('button', { name: /hinted/ })
        .last()
        .click();
    }
    await page.getByRole('button', { name: 'Add to favorites' }).click();
    if (level < 2) continue;
    await page.evaluate(() => (location.hash = '#me/favorites'));
    await expect(page.getByRole('listitem')).toHaveCount(level);
    await expect(poster).toHaveCount(level === 3 ? 1 : 0);
    if (level < 3) await page.evaluate(() => (location.hash = ''));
  }
  await poster.click();
  await expect(page.getByRole('img', { name: 'Poster: Favorites. Ana' })).toBeVisible();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save the poster' }).click(),
  ]);
  expect(file.suggestedFilename()).toBe('gradient-game-favorites.png');
});
