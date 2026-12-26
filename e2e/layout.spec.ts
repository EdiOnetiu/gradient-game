import { expect, test } from '@playwright/test';
import dailyList from '../src/features/game/daily.json' with { type: 'json' };
import { dailyFor } from '../src/features/game/engine/daily';
import { chapters, pastIntro, solvedColors, solveLevel, perfectSolve, store } from './helpers';

test.beforeEach(pastIntro);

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

test('the moods of Zen stand in one row on the smallest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('./');
  const moods = page.getByRole('group', { name: 'Mood for a new Zen game' }).getByRole('button');
  await expect(moods).toHaveText(['Soft', 'Warm', 'Cool']);
  const boxes = await moods.evaluateAll((all) =>
    all.map((one) => one.getBoundingClientRect().toJSON()),
  );
  expect(new Set(boxes.map(({ top }) => top)).size).toBe(1);
  for (const { height } of boxes) expect(height).toBeGreaterThanOrEqual(44);
  await moods.first().press('Space');
  await expect(moods.first()).toHaveAttribute('aria-pressed', 'true');
  await moods.first().press('Space');
  await expect(moods.first()).toHaveAttribute('aria-pressed', 'false');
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
      const picture = page.getByRole('region', { name: 'Zen' }).locator('i:not([data-mood])');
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
      // A tap on the picture turns it, and nothing moves.
      const grid = page.getByRole('grid');
      const turn = page.getByRole('button', { name: 'Fingerprint of today’s Daily' });
      const places = async () => {
        const [board, word] = [(await grid.boundingBox())!, (await turn.boundingBox())!];
        return [board.width, board.height, word.y - board.y].map(Math.round);
      };
      const before = await places();
      await expect(turn).toHaveAttribute('aria-pressed', 'false');
      const tap = () => turn.click({ position: { x: 60, y: -60 } });
      await tap();
      await expect(turn).toHaveAttribute('aria-pressed', 'true');
      const print = page.getByRole('img', { name: 'Swap fingerprint' }).locator('canvas');
      expect(await places()).toEqual(before);
      expect(Math.round((await print.boundingBox())!.height)).toBe(before[1]);
      await tap();
      await expect(print).toHaveCount(0);
      await turn.press('Enter');
      await expect(print).toBeVisible();
      expect(await turn.evaluate((node) => getComputedStyle(node).fontFamily)).toContain('DM Sans');
      // It starts with the colors again.
      await page.getByRole('link', { name: 'Me', exact: true }).click();
      await expect(turn).toHaveCount(0);
      await page.goBack();
      await expect(turn).toHaveAttribute('aria-pressed', 'false');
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

test('sections and sheets keep the same sizes and distances everywhere', async ({ page }) => {
  await page.goto('./');
  await store(page, [perfectSolve(chapters[0]!.levels[0]!.id, 0)]);
  await page.reload();
  const headings = (root: string) =>
    page.locator(root + ' h3:visible').evaluateAll((all) =>
      all.map((node) => {
        const { fontSize, fontWeight } = getComputedStyle(node);
        return fontSize + ' ' + fontWeight;
      }),
    );
  for (const address of ['#classic', '#me', '#me/finds', '#me/stats']) {
    await page.goto('./' + address);
    await expect
      .poll(async () => [...new Set(await headings('body'))], address)
      .toEqual(['18px 700']);
  }
  await page.goto('./#me');
  await page.getByRole('button', { name: 'Edit profile' }).click();
  await expect(page.getByText(/^Finish .+ in Classic$/).first()).toHaveCSS('font-size', '14px');
  await page.keyboard.press('Escape');
  // From the title of a sheet to the first thing below it, which may be a picture.
  const below = (name: string) =>
    page.getByRole('dialog', { name, exact: true }).evaluate(({ children: [title, first] }) => {
      const thing = first!.querySelector('canvas') ?? first!;
      return Math.round(thing.getBoundingClientRect().top - title!.getBoundingClientRect().bottom);
    });
  await page.goto('./#me/gallery');
  await page.getByRole('listitem').getByRole('link').click();
  await expect.poll(() => below(chapters[0]!.levels[0]!.name)).toBe(16);
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await expect.poll(() => below('Share')).toBe(16);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  for (const name of ['Help', 'Settings']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect.poll(() => below(name)).toBe(16);
    expect(new Set(await headings('dialog[open]')), name).toEqual(new Set(['18px 700']));
    await page.keyboard.press('Escape');
  }
});

test('choosing for Zen at the end of the page never moves it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Make your own' })).toBeVisible();
  await page.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight);
    // Safari may lay out the page in the middle of a change. A page that is shorter then moves.
    const { removeChild } = Node.prototype;
    Node.prototype.removeChild = function <T extends Node>(child: T) {
      const removed = removeChild.call(this, child) as T;
      document.documentElement.getBoundingClientRect();
      scrollBy(0, 0);
      return removed;
    };
  });
  const place = await page.evaluate(() => scrollY);
  expect(place).toBeGreaterThan(0);
  for (const name of [/^7×7/, /^Any/, /^4×4/]) {
    await page.getByRole('radio', { name }).check({ force: true });
    expect(await page.evaluate(() => scrollY)).toBe(place);
  }
  for (const name of ['Warm', 'Warm']) {
    await page.getByRole('button', { name }).click();
    expect(await page.evaluate(() => scrollY)).toBe(place);
  }
});

test('the page behind a sheet stays in place', async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 700, height: 500 });
  await page.goto('./');
  const own = page.getByRole('button', { name: 'Make your own', exact: true });
  await own.scrollIntoViewIfNeeded();
  const place = () =>
    own.evaluate((node) => {
      const { x, y } = node.getBoundingClientRect();
      return [x, y, scrollY];
    });
  const before = await place();
  expect(before[2]).toBeGreaterThan(50);
  await own.click();
  const sheet = page.getByRole('dialog', { name: 'Make your own' });
  await expect(sheet).toBeVisible();
  expect(await place()).toEqual(before);
  // Opened with a mouse or a finger, so no ring. The first key brings it.
  const close = sheet.getByRole('button', { name: 'Close Make your own' });
  await expect(close).toBeFocused();
  await expect(close).toHaveCSS('outline-style', 'none');
  const title = (await sheet.getByRole('heading', { name: 'Make your own' }).boundingBox())!;
  // The dimmed page first, then the choices, which scroll themselves, and the title.
  for (const y of [10, 400, 10, title.y + 10])
    for (const way of [-300, 900, 900]) {
      if (isMobile) break;
      await page.mouse.move(title.x + 10, y);
      await page.mouse.wheel(0, way);
      await page.waitForTimeout(100);
    }
  if (!isMobile) expect(await sheet.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
  expect(await place()).toEqual(before);
  // Whether a finger that moves there would scroll something.
  const held = (y: number, selector?: string) =>
    sheet.evaluate(
      (node, [y, selector]) => {
        const target = selector ? node.querySelector(selector)! : node;
        const event = new Event('touchmove', { bubbles: true, cancelable: true });
        const touches = [{ target, clientX: 50, clientY: y }];
        target.dispatchEvent(Object.assign(event, { touches }));
        return event.defaultPrevented;
      },
      [y, selector] as const,
    );
  expect(await held(10)).toBe(true);
  expect(await held(400, 'h3')).toBe(false);
  await page.setViewportSize({ width: 700, height: 1600 });
  expect(await held(1400, 'h3')).toBe(true);
  await page.setViewportSize({ width: 700, height: 500 });
  await page.keyboard.press('Shift');
  await expect(page.locator('[data-pointer]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});

test('keys that scroll move the sheet, never the page behind it', async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.setViewportSize({ width: 700, height: 430 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  const place = await page.evaluate(() => scrollY);
  for (const key of ['Home', 'End', 'PageUp', 'PageDown']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => scrollY), key).toBe(place);
  }
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Help' }).click();
  const sheet = page.getByRole('dialog');
  await page.setViewportSize({ width: 700, height: 300 });
  // It may still slide in.
  await expect(async () => {
    await page.keyboard.press('End');
    expect(await sheet.evaluate((node) => node.scrollTop)).toBeGreaterThan(20);
  }).toPass();
  await page.keyboard.press('Home');
  await expect.poll(() => sheet.evaluate((node) => node.scrollTop)).toBe(0);
  await page.keyboard.press('Escape');
  // Also with the focus on a switch at the end of the sheet.
  await page.getByRole('button', { name: 'Settings' }).click();
  const behind = await page.evaluate(() => scrollY);
  await sheet.getByRole('switch').or(sheet.getByRole('checkbox')).last().focus();
  for (const key of ['End', 'PageDown', 'PageDown']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => scrollY), key).toBe(behind);
  }
});

test('a wheel over a text field in a sheet does not move the page', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A phone has no wheel');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await solveLevel(page);
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('button', { name: 'Greeting card' }).click();
  const words = page.getByLabel('Your words');
  const { x, y } = (await words.boundingBox())!;
  const before = await page.evaluate(() => scrollY);
  await page.mouse.move(x + 20, y + 10);
  for (const way of [-300, 300, 300]) {
    await page.mouse.wheel(0, way);
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => scrollY)).toBe(before);
  }
});

test('a list over an open gradient scrolls up and down', async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await page.goto('./');
  await store(
    page,
    chapters.flatMap(({ levels }) => levels).map(({ id }, i) => perfectSolve(id, i)),
  );
  await page.goto('./#me/gallery');
  await page.reload();
  await page.getByRole('region', { name: 'Gallery' }).getByRole('link').first().click();
  await page.getByRole('button', { name: 'Mix with another gradient' }).click();
  const list = page.getByRole('dialog', { name: 'Mix with' });
  await expect(list.getByRole('listitem').first()).toBeVisible();
  // On a tall screen the gradient below has nothing to scroll.
  for (const height of [600, 1100]) {
    await page.setViewportSize({ width: 412, height });
    const prevented = await list
      .getByRole('listitem')
      .first()
      .evaluate((target) => {
        const event = new Event('touchmove', { bubbles: true, cancelable: true });
        const touches = [{ target, clientX: 50, clientY: 500 }];
        target.dispatchEvent(Object.assign(event, { touches }));
        return event.defaultPrevented;
      });
    expect(prevented).toBe(false);
    if (isMobile) continue;
    const top = () => list.evaluate((node) => node.scrollTop);
    await page.mouse.move(200, height - 100);
    await page.mouse.wheel(0, 500);
    await expect.poll(top).toBeGreaterThan(100);
    await page.mouse.wheel(0, -900);
    await expect.poll(top).toBe(0);
  }
});
