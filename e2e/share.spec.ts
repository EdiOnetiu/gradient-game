import { expect, test } from '@playwright/test';
import { pastIntro, perfectSolve, solveLevel } from './helpers';

test.beforeEach(pastIntro);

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

test('the fingerprint of the friend whose game was accepted stays', async ({ page, context }) => {
  const id = 'v3-4x4-35236fda346627c1c9ffd572-c-7';
  const short = perfectSolve(id, 0).swaps;
  // The same way with one swap made and taken back by hand.
  const long = short.slice(0, 2) + short.slice(0, 2) + short;
  await page.goto('./?puzzle=' + id + '&swaps=' + short);
  await page.getByRole('button', { name: /^Play shared puzzle/ }).click();
  const other = await context.newPage();
  await other.goto('./?puzzle=' + id + '&swaps=' + long);
  await expect(other.getByText('Your friend’s fingerprint waits for you')).toBeVisible();
  await other.getByRole('button', { name: 'Back to start' }).click();
  const friend = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('gradient-game.attempt.v3.Shared')!).friend,
    );
  expect(await friend()).toBe(short);
  // Going on with the own game leaves the other link too.
  await other.goto('./?puzzle=' + id + '&swaps=' + long);
  await other.getByRole('button', { name: /^Keep my game/ }).click();
  expect(await friend()).toBe(short);
  await page.reload();
  await page.getByRole('button', { name: /^Continue shared puzzle/ }).click();
  await solveLevel(page, 'Shared');
  await expect(page.getByRole('figure', { name: 'Your friend' })).toBeVisible();
});

test('a link to copy never keeps a fingerprint the player took out', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: () =>
          new Promise((_, reject) => Object.assign(window, { refuse: () => reject(Error()) })),
      },
    });
  });
  const refuse = () => page.evaluate(() => (window as unknown as { refuse: () => void }).refuse());
  await page.goto('./?puzzle=v3-4x4-35236fda346627c1c9ffd572-c-7');
  await page.getByRole('button', { name: /^Play shared puzzle/ }).click();
  await solveLevel(page, 'Shared');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const text = page.getByLabel('Share text');
  const together = page.getByRole('switch', { name: 'Send my fingerprint' });
  for (const name of ['Share puzzle', 'Share result']) {
    await together.check();
    await page.getByRole('button', { name }).click();
    await refuse();
    await expect(text).toHaveValue(/&swaps=/);
    await together.uncheck();
    await expect(text).toHaveCount(0);
    // The browser refuses only after the switch.
    await together.check();
    await page.getByRole('button', { name }).click();
    await together.uncheck();
    await refuse();
    await page.waitForTimeout(100);
    await expect(text).toHaveCount(0);
    await expect(page.getByText('Select and copy the text below.')).toHaveCount(0);
    await page.getByRole('button', { name }).click();
    await refuse();
    await expect(text).toHaveValue(/puzzle=[^&]+$/);
  }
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
  // Later it waits in the gallery.
  await page.goto('./#me');
  await page.reload();
  await page.getByRole('region', { name: 'Gallery' }).getByRole('listitem').first().click();
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('button', { name: 'Daily picture' }).click();
  await expect(
    page.getByRole('img', { name: /^Daily picture: Daily No\. \d+, 25 December 2026, .* Mika$/ }),
  ).toBeVisible();
});

for (const standalone of [false, true])
  test(`a link moves to the game on the Home Screen of an iPhone, ${standalone ? 'there' : 'from the browser'}`, async ({
    page,
  }) => {
    await page.addInitScript((standalone) => {
      Object.defineProperty(navigator, 'standalone', { value: standalone });
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 });
      Object.defineProperty(navigator, 'clipboard', { value: undefined });
    }, standalone);
    const address = './?puzzle=v3-4x6-1f3f9a8a5ae018b0c8becfff-c-107';
    await page.goto(standalone ? './' : address);
    const link = new URL(address, page.url()).href;
    const button = page.getByRole('button', { name: 'Open a copied link' });
    const shared = page.getByRole('button', { name: 'Play shared puzzle · 4×6' });
    if (!standalone) {
      await expect(shared).toBeVisible();
      await page.getByRole('button', { name: 'Copy link' }).click();
      await expect(page.getByLabel('Share text')).toHaveValue(link);
      await page.getByRole('button', { name: 'Back to start' }).click();
      await expect(button).toHaveCount(0);
      return;
    }
    await button.click();
    const field = page.getByRole('textbox', { name: 'Link' });
    await expect(field).toBeFocused();
    await field.fill('https://example.com/?puzzle=v3-4x6-1f3f9a8a5ae018b0c8becfff-c-107');
    await field.press('Enter');
    await expect(page.getByRole('alert')).toContainText('does not open anything here');
    await field.fill('Can you restore this gradient? ' + link);
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await expect(shared).toBeVisible();
    await expect(page).toHaveURL(link);
    await expect(page.getByRole('button', { name: 'Copy link' })).toHaveCount(0);
  });
