import { expect, test } from '@playwright/test';

test('start, swap two tiles and reset the gradient', async ({ page, hasTouch }) => {
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  const tiles = page.locator('.color-grid > div');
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

  if (!hasTouch) await tiles.nth(0).click();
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
