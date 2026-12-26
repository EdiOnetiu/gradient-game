import { expect, test } from '@playwright/test';
import {
  bringHome,
  pastIntro,
  chapters,
  solvedColors,
  perfectSolve,
  store,
  solveLevel,
} from './helpers';
import { oopsOn } from '../src/features/game/saved/oopsSwitch';

test.beforeEach(pastIntro);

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

test('the gradients of a streak fill their place on Me', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() =>
    localStorage.setItem('gradient-game.seen.v1', JSON.stringify({ gradients: [7, 30, 100] })),
  );
  await page.goto('./#me/days');
  await page.reload();
  const pictures = page.getByRole('region', { name: 'Your days' }).locator('canvas');
  await expect(pictures).toHaveCount(3);
  for (const picture of await pictures.all())
    expect((await picture.boundingBox())!.width).toBeGreaterThan(80);
});

test('the link above a page leads back to the place on Me', async ({ page }) => {
  await page.goto('./#me/finds');
  const all = page.getByRole('link', { name: /^See all badges/ });
  await all.scrollIntoViewIfNeeded();
  const place = await page.evaluate(() => scrollY);
  await all.click();
  const back = page.getByRole('link', { name: 'Back to Me' });
  expect(Math.round((await back.boundingBox())!.height)).toBeGreaterThanOrEqual(44);
  await back.click();
  await expect(page).toHaveURL(/#me\/finds$/);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(place);
  // Opened by its address there is no step back to take.
  await page.goto('./#me/stats');
  await page.reload();
  await page.getByRole('link', { name: 'Back to Me' }).click();
  await expect(page).toHaveURL(/#me\/finds$/);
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
  // It can also be chosen here. After another removal the question is empty again.
  for (const day of ['27', '28']) {
    await expect(profile.getByLabel('Day')).toBeFocused();
    await expect(profile.getByLabel('Day')).toHaveValue('');
    await expect(profile.getByLabel('Month')).toHaveValue('');
    await expect(profile.getByRole('button', { name: 'is my birthday' })).toBeDisabled();
    await profile.getByLabel('Month').selectOption('February');
    await profile.getByLabel('Day').selectOption(day);
    await profile.getByRole('button', { name: day + ' February is my birthday' }).click();
    if (day === '28') break;
    await profile.getByLabel('Day').selectOption('26');
    await profile.getByRole('button', { name: 'Remove birthday' }).click();
  }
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
    /^\d+ swaps?$/,
    /duet swaps?$/,
    /longest$/,
    /busiest tile$/,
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

test('a title that is not earned is locked', async ({ page }) => {
  await page.goto('./#me');
  await page.getByRole('button', { name: 'Edit profile' }).click();
  const dialog = page.getByRole('dialog', { name: 'Your profile' });
  await expect(dialog.getByRole('radio', { name: 'No title' })).toBeEnabled();
  await expect(dialog.getByRole('radio', { name: 'Mist Painter' })).toBeDisabled();
  // Its row shows a lock in place of the circle.
  await expect(dialog.locator('label', { hasText: 'Mist Painter' }).locator('svg')).toBeVisible();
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
  const top = () => page.evaluate(() => Math.round(scrollY));
  for (const [part, home] of [
    ['calendar', 'days'],
    ['stats', 'finds'],
    ['badges', 'finds'],
  ] as const) {
    await page.goto('./#me/' + home);
    await page.reload();
    const link = page.locator(`main a[href="#me/${part}"]`);
    await link.scrollIntoViewIfNeeded();
    await link.evaluate((node) => node.scrollIntoView({ block: 'start' }));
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
    // Safari rounds the place of a page.
    await expect.poll(async () => Math.abs((await top()) - before)).toBeLessThanOrEqual(1);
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
  await page.goto('./#me/finds');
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

test('Back leads to Me at once after gradients of Colors and Seasons were open', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./');
  const level = chapters[0]!.levels[0]!;
  await store(page, [perfectSolve(level.id, 0)]);
  for (const [home, door, place] of [
    ['finds', /colors? found$/, 'Your colors'],
    ['days', /of 30$/, 'Winter'],
  ] as const) {
    await page.goto('./#me/' + home);
    await page.reload();
    const link = page.getByRole('link', { name: door });
    await link.scrollIntoViewIfNeeded();
    const top = await page.evaluate(() => scrollY);
    await link.click();
    const region = page.getByRole('region', { name: place });
    await expect(region).toBeVisible();
    if (place === 'Your colors') await region.locator('summary').first().click();
    const tile = region.getByRole('link').first();
    const sheet = page.getByRole('dialog', { name: level.name });
    for (let i = 0; i < 2; i++) {
      await tile.click();
      await expect(sheet).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
      await expect(page).toHaveURL(/#me\/(colors|seasons)$/);
      await expect(tile).toBeFocused();
    }
    await page.goBack();
    await expect(page).toHaveURL(new RegExp('#me/' + home + '$'));
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(top);
  }
  // Opened by its address, closing stays on the page.
  await page.goto('./#me/seasons/' + level.id);
  await page.reload();
  await expect(page.getByRole('dialog', { name: level.name })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/#me\/seasons$/);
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

test('Me has three parts, and each page leads back to its own', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('./');
  const levels = chapters[0]!.levels;
  await store(
    page,
    levels.map(({ id }, i) => perfectSolve(id, i)),
  );
  await page.reload();
  await page.getByRole('link', { name: 'Me', exact: true }).click();
  const part = (name: string) => page.getByRole('radio', { name });
  const edit = page.getByRole('button', { name: 'Edit profile' });
  await expect(part('Pictures')).toBeChecked();
  await expect(page.getByRole('region', { name: 'Gallery' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Calendar' })).toHaveCount(0);
  const place = await edit.boundingBox();
  await part('Pictures').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/#me\/days$/);
  await expect(part('Days')).toBeChecked();
  await expect(part('Days')).toBeFocused();
  await expect(page.getByRole('region', { name: 'Calendar' })).toBeVisible();
  expect(await edit.boundingBox()).toEqual(place);
  await part('Finds').click();
  await expect(page.getByRole('region', { name: 'Stats' })).toBeVisible();
  // The parts are no steps for Back.
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Start Classic' })).toBeVisible();
  await page.goForward();
  await expect(part('Finds')).toBeChecked();
  // Pages opened by their address, or from Help over another part.
  for (const [name, home] of [
    ['gallery', 'Pictures'],
    ['favorites', 'Pictures'],
    ['calendar', 'Days'],
    ['seasons', 'Days'],
    ['colors', 'Finds'],
    ['stats', 'Finds'],
    ['badges', 'Finds'],
  ] as const) {
    await page.goto('./#me/' + name);
    await page.reload();
    await page.getByRole('link', { name: 'Back to Me' }).click();
    await expect(part(home)).toBeChecked();
  }
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  const help = page.getByRole('dialog', { name: 'Help' });
  await help.locator('summary', { hasText: 'Seasons' }).click();
  await help.getByRole('link', { name: 'See your seasons' }).click();
  await page.getByRole('link', { name: 'Back to Me' }).click();
  await expect(part('Days')).toBeChecked();
  // A gradient opened by its address closes to the part in it.
  await page.goto('./#me/days/' + levels[0]!.id);
  await page.reload();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/#me\/days$/);
});

for (const mode of ['Classic', 'Shared'])
  test(`every way from a ${mode} win leads back to it`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 600 });
    await page.goto(mode === 'Shared' ? './?puzzle=v3-4x4-35236fda346627c1c9ffd572-c-0' : './');
    await page
      .getByRole('button', { name: mode === 'Shared' ? /^Play shared/ : 'Start Classic' })
      .click();
    await solveLevel(page, mode);
    const badges = page.getByRole('link', { name: /^New badge/ });
    const back = page.getByRole('link', { name: 'Back to Your win' });
    const win = page.getByRole('region', { name: 'Completed puzzle' });
    await page.getByRole('radio', { name: 'Fingerprint' }).check();
    const story = await page.getByRole('status').textContent();
    const same = async (place: number) => {
      await expect(win).toBeVisible();
      await expect(badges).toBeVisible();
      await expect(page.getByRole('radio', { name: 'Fingerprint' })).toBeChecked();
      expect(await page.getByRole('status').textContent()).toBe(story);
      await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(place, -1);
    };
    for (const link of [badges, win.locator('a[href="#me/colors"]')]) {
      await link.scrollIntoViewIfNeeded();
      const place = await page.evaluate(() => scrollY);
      expect(place).toBeGreaterThan(0);
      await link.click();
      await expect(win).toHaveCount(0);
      await back.click();
      await same(place);
      await link.click();
      await expect(back).toBeVisible();
      await page.goBack();
      await same(place);
    }
    // Me itself, its parts and its pages, one step after the other.
    await page.getByRole('link', { name: 'Me', exact: true }).click();
    await page.getByRole('radio', { name: 'Finds' }).check();
    await expect(back).toBeVisible();
    await page.getByRole('link', { name: 'See all stats' }).click();
    await page.getByRole('link', { name: 'Back to Me' }).click();
    await expect(page.getByRole('radio', { name: 'Finds' })).toBeChecked();
    await back.click();
    await same(0);
    // The profile is a sheet over Me.
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('link', { name: 'Name, picture and birthday' }).click();
    await expect(page.getByRole('dialog', { name: 'Your profile' })).toBeVisible();
    await page.keyboard.press('Escape');
    await back.click();
    await same(0);
    // Once the win is left, the arrows lead to Me again.
    await page.getByRole('button', { name: 'Back to start' }).click();
    await page.goto('./#me/badges');
    await expect(page.getByRole('link', { name: 'Back to Me' })).toBeVisible();
    await expect(back).toHaveCount(0);
  });

test('the arrow leads to Me once the win below a page is gone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const start = async () => {
    await page.goto('./');
    await page.getByRole('button', { name: /^(Start|Play|Continue) Classic/ }).click();
    await solveLevel(page);
    await page.locator('a[href="#me/colors"]').click();
    await expect(page.getByRole('link', { name: 'Back to Your win' })).toBeVisible();
  };
  const leadsToMe = async () => {
    await page.getByRole('link', { name: 'Back to Me' }).click();
    await expect(page.getByRole('radio', { name: 'Finds' })).toBeChecked();
  };
  await start();
  await page.reload();
  await leadsToMe();
  await start();
  await page.getByRole('link', { name: 'Gradient Game' }).click();
  await expect(page.getByRole('link', { name: 'Back to Me' })).toHaveCount(0);
  await page.goBack();
  await leadsToMe();
});

test('two players compare through a link, and one who has not played gets an invitation', async ({
  page,
  browser,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
  });
  await page.goto('./#me/finds');
  // Without a solve there is nothing to send.
  const compare = page.getByRole('button', { name: 'Compare with a friend' });
  await expect(page.getByRole('region', { name: 'Badges' })).toBeVisible();
  await expect(compare).toHaveCount(0);
  await store(
    page,
    chapters[0]!.levels.slice(0, 3).map(({ id }, i) => perfectSolve(id, i)),
  );
  await page.evaluate(() =>
    localStorage.setItem(
      'gradient-game.profile.v1',
      JSON.stringify({ name: '<i>Mia</i>', birthday: '02-29' }),
    ),
  );
  await page.reload();
  await compare.click();
  await page.getByRole('button', { name: 'Share link' }).click();
  const link = await page.getByLabel('Share text').inputValue();
  expect(link).not.toContain('02-29');

  // The friend has never played.
  const context = await browser.newContext();
  const friend = await context.newPage();
  await friend.goto(link);
  await expect(friend.getByRole('heading', { name: 'Side by side' })).toBeVisible();
  const main = friend.getByRole('main');
  await expect(main).toContainText('<i>Mia</i>');
  await expect(main).toContainText('3 gradients solved');
  await expect(main).toContainText('Your side begins with your first gradient');
  await friend.getByRole('link', { name: 'Play', exact: true }).click();
  await expect(friend).not.toHaveURL(/compare/);

  // Then solves one level, not perfectly known to the first player.
  await store(friend, [perfectSolve(chapters[0]!.levels[0]!.id, 0)]);
  const before = await friend.evaluate(() => JSON.stringify(localStorage));
  await friend.goto(link);
  await friend.reload();
  const numbers = friend.getByRole('region', { name: 'Numbers' }).getByRole('listitem');
  await expect(numbers).toHaveCount(6);
  await expect(numbers.nth(2)).toContainText('Gradients solved: you 1, <i>Mia</i> 3');
  await expect(numbers.nth(3)).toContainText('Classic levels: you 1, <i>Mia</i> 3');
  const badges = friend.getByRole('region', { name: 'Badges' });
  await expect(badges.getByRole('heading', { name: 'Both of you' })).toBeVisible();
  await expect(badges).toContainText('Perfect Match');
  await expect(badges.getByRole('heading', { name: 'Only you' })).toHaveCount(0);
  for (const width of [320, 390]) {
    await friend.setViewportSize({ width, height: 700 });
    expect(await friend.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  // Nothing from the link is kept.
  const kept = (text: string) => JSON.parse(text)['gradient-game.profile.v1'];
  expect(kept(await friend.evaluate(() => JSON.stringify(localStorage)))).toBe(kept(before));
  await friend.getByRole('button', { name: 'Send yours back' }).click();
  await expect(friend.getByRole('dialog')).toContainText('It never shows your birthday');

  // A secret badge of the friend stays one.
  const params = new URLSearchParams(link.split('#compare/')[1]);
  params.set('badges', '1'.repeat(29));
  params.set('title', 'night-owl');
  await friend.goto('./#compare/' + params);
  await expect(badges).toContainText('6 secret badges');
  await expect(badges).toContainText('Masterpiece');
  await expect(main).not.toContainText('Night Owl');
  // Its two groups share their rows, and all groups the same four columns.
  params.set('name', 'A friend with a name');
  await store(
    friend,
    chapters[0]!.levels.map(({ id }, i) => perfectSolve(id, i)),
  );
  params.set('badges', '01100000000000010110110000011');
  await friend.goto('./#compare/' + params);
  await friend.reload();
  for (const width of [360, 390, 1000]) {
    await friend.setViewportSize({ width, height: 700 });
    const [groups, columns] = await badges.evaluate((section) => {
      const boxes = [...section.querySelectorAll('ul')].map((list) =>
        [...list.children].map((item) => {
          const { x, y } = item.getBoundingClientRect();
          return [Math.round(x), Math.round(y)] as const;
        }),
      );
      const tops = boxes.slice(-2).map((list) => [...new Set(list.map(([, y]) => y))]);
      return [tops, new Set(boxes.flat().map(([x]) => x)).size] as const;
    });
    const rows = Math.min(...groups.map((tops) => tops.length));
    expect(rows).toBeGreaterThan(0);
    expect(groups[0]!.slice(0, rows)).toEqual(groups[1]!.slice(0, rows));
    expect(columns).toBeLessThanOrEqual(4);
  }
  await friend.goto(link.slice(0, -40));
  await expect(main).toContainText('This link is not complete.');
  await context.close();
});

test('a removed nickname leaves no link behind to copy', async ({ page }) => {
  // The first link waits for its answer, which comes only after the name is gone.
  await page.addInitScript(() => {
    const share = () => new Promise((_, fail) => Object.assign(window, { fail }));
    Object.defineProperty(navigator, 'share', { value: share });
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
    localStorage.setItem('gradient-game.profile.v1', '{"name":"Mia"}');
  });
  await page.goto('./');
  await store(page, [perfectSolve(chapters[0]!.levels[0]!.id, 0)]);
  await page.goto('./#me/finds');
  await page.reload();
  const send = async () => {
    await page.getByRole('button', { name: 'Compare with a friend' }).click();
    await page.getByRole('button', { name: 'Share link' }).click();
  };
  const refuse = () => page.evaluate(() => (window as unknown as { fail(): void }).fail());
  const field = page.getByLabel('Share text');
  const rename = async (name: string) => {
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Edit profile' }).click();
    await page.getByLabel('Nickname').fill(name);
    await page.keyboard.press('Escape');
  };
  await send();
  await refuse();
  await expect(field).toHaveValue(/name=Mia/);
  await rename('');
  await page.getByRole('button', { name: 'Compare with a friend' }).click();
  await expect(field).toHaveCount(0);
  await rename('Mia');
  await send();
  await rename('');
  await refuse();
  await page.getByRole('button', { name: 'Compare with a friend' }).click();
  await expect(page.getByRole('button', { name: 'Share link' })).toBeVisible();
  await expect(field).toHaveCount(0);
});

test('the link above a list never lies on the list', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./');
  const levels = chapters.flatMap(({ levels }) => levels).slice(0, 30);
  await store(
    page,
    levels.map(({ id }, i) => perfectSolve(id, i)),
  );
  for (const size of ['100%', '200%'])
    for (const address of ['./#me', './#me/finds', './#me/days']) {
      await page.goto(address);
      await page.reload();
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), size);
      // Every link or button in a heading row against all others on the page.
      const overlaps = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll('main :is(a, button)')].map((node) => ({
          text: node.textContent,
          row: !!node.closest('[class*="part"]') && !!node.parentElement?.querySelector('h3'),
          box: node.getBoundingClientRect(),
        }));
        return boxes
          .filter(({ row }) => row)
          .flatMap((one) =>
            boxes
              .filter(
                ({ box }) =>
                  box !== one.box &&
                  box.width > 0 &&
                  box.top < one.box.bottom - 0.5 &&
                  box.bottom > one.box.top + 0.5 &&
                  box.left < one.box.right - 0.5 &&
                  box.right > one.box.left + 0.5,
              )
              .map(({ text }) => one.text + ' | ' + text),
          );
      });
      expect(overlaps, address + ' ' + size).toEqual([]);
    }
  await page.goto('./#me');
  await page.reload();
  const link = page.getByRole('link', { name: /^See all 30/ }).first();
  const box = (await link.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height - 2);
  await expect(page).toHaveURL(/#me\/gallery$/);
});

test('badges that older solves have earned come without a note', async ({ page }) => {
  await page.goto('./');
  await store(page, [perfectSolve(chapters[0]!.levels[0]!.id, 0)]);
  await page.reload();
  await page.getByRole('button', { name: /^(Start|Play|Continue) Classic/ }).click();
  await solveLevel(page);
  await expect(page.getByRole('region', { name: 'Completed puzzle' })).toBeVisible();
  // A win after a long break brings its own badge, and names none from before.
  const card = page.getByRole('link', { name: /^New badge/ });
  await expect(card).toContainText('Welcome Back');
  await expect(card).not.toContainText('Perfect Match');
  await page.goto('./#me/badges');
  await expect(page.getByRole('button', { name: /^Perfect Match, step 1/ })).toBeVisible();
});

test('a game that goes wrong brings a badge nobody knew of', async ({ page }) => {
  test.skip(!oopsOn);
  await page.goto('./#me/badges');
  const oops = page.getByRole('region', { name: 'Oops' });
  await expect(page.getByRole('heading', { name: 'Badges' })).toBeVisible();
  await expect(oops).toHaveCount(0);
  await page.goto('./');
  await page.getByRole('button', { name: /^(Start|Play|Continue) Classic/ }).click();
  const tiles = page.getByRole('gridcell').getByRole('button');
  const target = await solvedColors(page, 'Classic');
  const now = await tiles.evaluateAll((all) => all.map((one) => one.style.backgroundColor));
  const wrong = now.flatMap((color, i) => (color === target[i] ? [] : [i]));
  const [a, b] = wrong
    .flatMap((a) => wrong.map((b) => [a, b] as const))
    .find(([a, b]) => a < b && now[a] !== target[b] && now[b] !== target[a])!;
  for (let i = 0; i < 6; i++) {
    await tiles.nth(a).click();
    await tiles.nth(b).click();
  }
  await bringHome(page);
  const card = page.getByRole('link', { name: /^Oops, new badges/ });
  await expect(card).toContainText('Are We There Yet?');
  await expect(card).toContainText('There Is a Button for That');
  await card.click();
  await expect(oops.getByRole('button', { name: 'Are We There Yet?' })).toBeVisible();
  // They stand apart from the other badges, on the wall and in their number.
  await expect(page.getByRole('region', { name: 'Badges' })).not.toContainText('Are We There Yet?');
  await oops.getByRole('button', { name: 'Are We There Yet?' }).click();
  await expect(page.getByRole('dialog')).toContainText('They looked good on both sides');
  // The gradient that earned it is named, the first level here.
  await expect(page.getByRole('dialog')).toContainText(
    new RegExp('Earned .* on ' + chapters[0]!.levels[0]!.name),
  );
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(oops.getByRole('button', { name: 'Are We There Yet?' })).toBeVisible();
});
