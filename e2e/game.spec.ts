import { expect, test } from '@playwright/test';

test('start, swap two tiles and reset the gradient', async ({ page, hasTouch }) => {
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  const tiles = page.locator('[data-testid="board"] > div');
  await expect(tiles).toHaveCount(36);
  const colors = () =>
    tiles.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundColor));
  const original = await colors();
  expect(new Set(original).size).toBe(36);

  const action = hasTouch ? 'tap' : 'click';
  const start = page.getByRole('button', { name: 'Start game' });
  const shuffle = page.getByRole('button', { name: 'Shuffle Tiles' });
  await expect(shuffle).toBeDisabled();
  await start[action]();
  await expect(shuffle).toBeEnabled();
  await expect(page.getByText('Total moves: 0', { exact: true })).toBeVisible();
  const shuffled = await colors();
  expect([...shuffled].sort()).toEqual([...original].sort());
  for (const i of [0, 5, 30, 35]) expect(shuffled[i]).toBe(original[i]);

  await tiles.nth(0)[action]();
  if (hasTouch) {
    for (let i = 1; i < 35; i++) {
      if (i === 5 || i === 30) continue;
      const tile = tiles.nth(i);
      await tile.tap();
      await expect(tile).toHaveCSS('border-top-width', '2px');
      await tile.tap();
      await expect(tile).toHaveCSS('border-top-width', '0px');
    }
    const viewport = page.viewportSize()!;
    await page.setViewportSize({ width: viewport.width, height: 300 });
    await tiles.nth(1).scrollIntoViewIfNeeded();
    const top = await page.evaluate(() => scrollY);
    await tiles.nth(34).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(top);
    await expect(page.getByText('Total moves: 0', { exact: true })).toBeVisible();
    await page.setViewportSize(viewport);
  }
  await tiles.nth(2)[action]();
  await tiles.nth(3)[action]();
  await expect(page.getByText('Total moves: 1', { exact: true })).toBeVisible();
  expect((await colors()).slice(2, 4)).toEqual([shuffled[3], shuffled[2]]);

  await tiles.nth(2)[action]();
  await shuffle[action]();
  await expect(page.getByText('Total moves: 0', { exact: true })).toBeVisible();
  await tiles.nth(3)[action]();
  await expect(page.getByText('Total moves: 0', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reset game' })[action]();
  await expect(start).toBeVisible();
  await expect(shuffle).toBeDisabled();
  expect(await colors()).toEqual(original);
});

test('board and controls fit without horizontal scrolling', async ({ page }) => {
  await page.goto('./');
  const tiles = page.locator('[data-testid="board"] > div');
  await expect(tiles).toHaveCount(36);
  for (const width of [320, 360, 390, 412, 768, 1280]) {
    await page.setViewportSize({ width, height: 640 });
    const bounds = await page.locator('[data-testid="board"] > div, button').evaluateAll((nodes) =>
      nodes.map((node) => {
        const { left, right, width, height } = node.getBoundingClientRect();
        return { left, right, width, height };
      }),
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    for (const [i, box] of bounds.entries()) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(width);
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      if (i < 36) expect(Math.abs(box.width - box.height)).toBeLessThan(1);
    }
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await page.getByText('Start game').click();
  const tile = tiles.nth(1);
  await tile.scrollIntoViewIfNeeded();
  const before = await tile.boundingBox();
  await tile.click();
  expect(await tile.boundingBox()).toEqual(before);
});
