import { expect, test } from '@playwright/test';
import { chapters, pastIntro, perfectSolve, store } from './helpers';

test.beforeEach(pastIntro);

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

test('the six buttons of a gradient make two even rows on a phone', async ({ page }) => {
  await page.goto('./');
  await store(
    page,
    chapters[0]!.levels.slice(0, 2).map(({ id }, i) => perfectSolve(id, i)),
  );
  await page.goto('./#me/gallery');
  await page.reload();
  await page.getByRole('region', { name: 'Gallery' }).getByRole('link').first().click();
  const mix = page.getByRole('button', { name: 'Mix with another gradient' });
  await expect(mix).toBeVisible();
  const rows = () =>
    mix.evaluate((button) => {
      const tops = [...button.parentElement!.children].map((one) => one.getBoundingClientRect().y);
      return [...new Set(tops)].map((top) => tops.filter((one) => one === top).length);
    });
  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(rows).toEqual([3, 3]);
  }
  await page.setViewportSize({ width: 1200, height: 800 });
  await expect.poll(rows).toEqual([4, 2]);
});
