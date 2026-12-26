import { expect, test } from '@playwright/test';
import { pastIntro } from './helpers';

test.beforeEach(pastIntro);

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
  await expect(page.getByRole('switch', { name: 'Tiles without gaps' })).not.toBeChecked();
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
  const imported = (entries: object) =>
    input.evaluate(
      (node: HTMLInputElement, text) => {
        const chosen = new DataTransfer();
        chosen.items.add(new File([text], 'progress.json'));
        node.files = chosen.files;
        node.dispatchEvent(new Event('change', { bubbles: true }));
      },
      JSON.stringify({ app: 'gradient-game', version: 1, entries }),
    );
  const warm = page.getByRole('button', { name: 'Warm', includeHidden: true });
  await imported({ 'gradient-game.mood.v1': 'warm', 'gradient-game.south.v1': true });
  await expect(warm).toHaveAttribute('aria-pressed', 'true');
  // The own choice stays.
  await imported({ 'gradient-game.mood.v1': 'cool' });
  await expect(page.getByText('Done. This file has no new solves.')).toBeVisible();
  await expect(warm).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Open a progress file' })).toContainText(
    'Your solves here stay.',
  );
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
  // Reading goes on at the same place.
  await help.evaluate(
    (node) =>
      new Promise((done) => {
        // The place is noted with this event, which a slow machine sends late.
        node.addEventListener('scroll', done, { once: true });
        node.scrollTop = 300;
      }),
  );
  const place = await help.evaluate((node) => node.scrollTop);
  expect(place).toBeGreaterThan(100);
  await page.keyboard.press('Escape');
  await expect(help).toBeHidden();
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await expect(open).toHaveCount(1);
  await expect.poll(() => help.evaluate((node) => node.scrollTop)).toBe(place);
  // It stays there.
  await page.waitForTimeout(300);
  expect(await help.evaluate((node) => node.scrollTop)).toBe(place);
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

test('the page stays dimmed while the profile takes the place of Settings', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  // Counts the sheets in every frame.
  await page.evaluate(() => {
    const seen: number[] = [];
    Object.assign(window, { seen });
    const look = () => {
      seen.push(document.querySelectorAll('dialog[open]').length);
      requestAnimationFrame(look);
    };
    look();
  });
  await page.getByRole('link', { name: 'Name, picture and birthday' }).click();
  await expect(page.getByRole('dialog', { name: 'Your profile' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeHidden();
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(new Set(seen)).toEqual(new Set([1]));
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Me', exact: true })).toBeFocused();
});

test('the bars around the page follow the chosen theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./');
  const bars = () =>
    page
      .locator('meta[name="theme-color"]')
      .evaluateAll((all) => all.map((one) => (one as HTMLMetaElement).content));
  expect(await bars()).toEqual(['#ffffff', '#1b1c1f']);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect(settings.locator('> span')).toHaveAttribute('hidden', '');
  // Nobody is faster than the sheet that slides in.
  await settings.evaluate((node) => Promise.all(node.getAnimations().map((one) => one.finished)));
  // An iPhone samples its color from a strip that must look like the dimmed page.
  await settings.locator('> span').evaluate((node) => {
    const strips: string[] = [];
    Object.assign(window, { strips });
    new MutationObserver(() => {
      if (node.hasAttribute('hidden')) return;
      const { top, width } = node.getBoundingClientRect();
      const { position, backgroundColor } = getComputedStyle(node);
      strips.push([position, top, width === innerWidth, backgroundColor].join(' '));
    }).observe(node, { attributes: true });
  });
  await settings.getByLabel('Theme').selectOption('light');
  const strips = await page.evaluate(() => (window as unknown as { strips: string[] }).strips);
  // Half of white, which is the page in this theme.
  expect(strips[0]).toMatch(/^fixed 0 true (rgb\(119|color\(srgb 0\.467)/);
  await expect(settings.locator('> span')).toBeHidden();
  expect(await bars()).toEqual(['#ffffff', '#ffffff']);
  await settings.getByLabel('Theme').selectOption('dark');
  expect(await bars()).toEqual(['#1b1c1f', '#1b1c1f']);
  await settings.getByLabel('Theme').selectOption('system');
  expect(await bars()).toEqual(['#ffffff', '#1b1c1f']);
});
