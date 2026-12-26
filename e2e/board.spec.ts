import { expect, test } from '@playwright/test';
import { pastIntro, perfectSolve } from './helpers';

test.beforeEach(pastIntro);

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

test('production ignores the development flag', async ({ page }) => {
  await page.goto('./?dev=1');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await expect(page.getByText('Total swaps: 0')).toBeVisible();
  await expect(page.getByRole('grid')).toHaveText('');
  await expect(page.getByText(/^Seed:/)).toHaveCount(0);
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
  for (const element of [tiles.first(), page.getByRole('status')]) {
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

test('after the last swap a wave closes the lines from the tile where it ended', async ({
  page,
}) => {
  const id = 'v3-4x4-35236fda346627c1c9ffd572-c-7';
  const { swaps } = perfectSolve(id, 0);
  const alphabet = '0123456789abcdef';
  const pairs = swaps.match(/../g)!.map((pair) => [...pair].map((one) => alphabet.indexOf(one)));
  const tiles = page.getByRole('gridcell').getByRole('button');
  // How long each tile waits, or null without a wave.
  const waits = () =>
    tiles.evaluateAll((all) =>
      all.map((one) => {
        const { animationName, animationDelay } = getComputedStyle(one);
        return animationName.includes('close') ? parseFloat(animationDelay) : null;
      }),
    );
  for (const [reduced, drag] of [
    [false, false],
    [false, true],
    [true, false],
  ] as const) {
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.goto('./?puzzle=' + id);
    await page.getByRole('button', { name: /^Play shared puzzle/ }).click();
    for (const [i, [from, to]] of pairs.entries()) {
      if (drag && i === pairs.length - 1) await tiles.nth(from!).dragTo(tiles.nth(to!));
      else {
        await tiles.nth(from!).click();
        await tiles.nth(to!).click();
      }
    }
    await expect(page.getByRole('status')).toContainText('Perfect');
    const [, end] = pairs.at(-1)!;
    const found = await waits();
    if (reduced) expect(found).toEqual(Array(16).fill(null));
    else {
      expect(found[end!]).toBe(0.2);
      expect(found.filter((wait) => wait === 0.2)).toHaveLength(1);
      expect(Math.max(...found.map(Number))).toBe(0.6);
    }
    await page.goto('./');
  }
});

test('tiles without gaps touch on every board, and what is marked stays easy to see', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('./?puzzle=v3-7x7-482196d52701c46ffeffc675-c-112');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const toggle = page.getByRole('switch', { name: 'Tiles without gaps' });
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await page.reload();
  await page.getByRole('button', { name: /^Play shared puzzle/ }).click();
  const grid = page.getByRole('grid');
  const tiles = grid.getByRole('button');
  const box = async (i: number) => (await tiles.nth(i).boundingBox())!;
  const [first, second, below] = [await box(0), await box(1), await box(7)];
  expect(second.x - first.x - first.width).toBeCloseTo(0, 0);
  expect(below.y - first.y - first.height).toBeCloseTo(0, 0);
  // The picked tile stands out over its neighbors.
  await tiles.nth(9).click();
  await expect(tiles.nth(9)).toHaveAttribute('aria-pressed', 'true');
  expect(await tiles.nth(9).evaluate((node) => getComputedStyle(node).outlineWidth)).not.toBe(
    '0px',
  );
  await tiles.nth(10).click();
  // Without lines there is nothing to close: one small bounce, no wave.
  for (let i = 0; i < 60 && (await page.getByText('Hint', { exact: true }).isVisible()); i++) {
    await page.getByText('Hint', { exact: true }).click();
    const hinted = page.getByRole('button', { name: /hinted/ });
    await hinted.first().click();
    await hinted.last().click();
  }
  const motion = (node: Element) => getComputedStyle(node).animationName;
  expect(await grid.evaluate(motion)).toContain('settle');
  expect(await tiles.first().evaluate(motion)).toBe('none');
});

test('a solved board of every width closes its gaps', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const id of [
    'v3-4x4-35236fda346627c1c9ffd572-c-7',
    'v3-7x7-482196d52701c46ffeffc675-c-112',
  ]) {
    await page.goto('./?puzzle=' + id);
    await page.getByRole('button', { name: /^Play shared puzzle/ }).click();
    const grid = page.getByRole('grid');
    const gap = () => grid.evaluate((node) => getComputedStyle(node).getPropertyValue('--gap'));
    expect(parseFloat(await gap())).toBeGreaterThan(0);
    for (let i = 0; i < 60 && (await page.getByText('Hint', { exact: true }).isVisible()); i++) {
      await page.getByText('Hint', { exact: true }).click();
      const hinted = page.getByRole('button', { name: /hinted/ });
      await hinted.first().click();
      await hinted.last().click();
    }
    const [first, second] = await grid
      .getByRole('button')
      .evaluateAll((all) => all.slice(0, 2).map((one) => one.getBoundingClientRect().toJSON()));
    expect(second.left - first.right).toBeCloseTo(0, 0);
  }
});
