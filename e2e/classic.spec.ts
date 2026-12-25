import { expect, test } from '@playwright/test';
import { pastIntro, chapters, perfectSolve, store, solveLevel } from './helpers';

test.beforeEach(pastIntro);

test('the first chapter can be played from the first level into the next chapter', async ({
  page,
}) => {
  // It plays twelve levels.
  test.slow();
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
