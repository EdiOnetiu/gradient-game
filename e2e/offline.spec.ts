import { expect, test, type Page } from '@playwright/test';
import { pastIntro, chapters, solvedColors, solveLevel, perfectSolve, store } from './helpers';

test.beforeEach(pastIntro);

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

// The site answers with a newer version from now on.
async function publish(page: Page) {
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
  return () => (newer = true);
}
async function comeBack(page: Page) {
  const asked = page.waitForResponse((one) => one.url().endsWith('/gradient-game/'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await (await asked).finished();
  await page.waitForTimeout(300);
}

test.describe('without the offline worker', () => {
  // Its requests do not reach the test in every browser.
  test.use({ serviceWorkers: 'block' });
  test('a new version waits for a game under Me and for an unsaved nickname', async ({
    page,
    context,
  }) => {
    const release = await publish(page);
    let loads = 0;
    page.on('load', () => loads++);
    const swap = async (tab: Page, a: number, b: number) => {
      const tiles = tab.getByRole('grid').getByRole('button');
      await tiles.nth(a).click();
      await tiles.nth(b).click();
    };
    const history = () =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('gradient-game.attempt.v3.Classic')!).history.length,
      );
    await page.goto('./');
    await page.getByRole('button', { name: 'Start Classic' }).click();
    const other = await context.newPage();
    await other.goto('./');
    await other.getByRole('button', { name: /^Continue Classic/ }).click();
    await swap(page, 1, 2);
    await swap(page, 4, 5);
    await page.getByRole('link', { name: 'Me', exact: true }).click();
    await swap(other, 6, 7);
    expect(await history()).toBe(1);
    release();
    await comeBack(page);
    expect(loads).toBe(1);
    // The player still decides which of the two games stays.
    await page.goBack();
    await page.getByRole('link', { name: 'Gradient Game' }).click();
    await page.getByRole('button', { name: 'Confirm', exact: false }).click();
    expect(await history()).toBe(2);

    await page.getByRole('link', { name: 'Me', exact: true }).click();
    await page.evaluate(() => {
      const save = Storage.prototype.setItem;
      Storage.prototype.setItem = () => {
        throw Error('full');
      };
      Object.assign(window, { free: () => (Storage.prototype.setItem = save) });
    });
    await page.getByRole('button', { name: 'Edit profile' }).click();
    await page.getByLabel('Nickname').fill('Ada');
    await page.keyboard.press('Escape');
    await comeBack(page);
    expect(loads).toBe(1);
    await expect(page.getByRole('heading', { name: 'Ada' })).toBeVisible();
    // A setting that can be stored later brings the nickname along.
    await page.evaluate(() => (window as unknown as { free: () => void }).free());
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('switch', { name: 'Show tile patterns' }).click();
    await page.getByRole('button', { name: 'Close Settings' }).click();
    await comeBack(page);
    await expect.poll(() => loads).toBe(2);
    await expect(page.getByRole('heading', { name: 'Ada' })).toBeVisible();
  });
  test('a new version loads when the player comes back, but never during a game', async ({
    page,
  }) => {
    const release = await publish(page);
    let loads = 0;
    page.on('load', () => loads++);
    await page.goto('./');
    await comeBack(page);
    expect(loads).toBe(1);
    release();
    // A win waits below Me too.
    await page.getByRole('button', { name: 'Start Classic' }).click();
    await solveLevel(page);
    await page.getByRole('link', { name: 'Me', exact: true }).click();
    await comeBack(page);
    expect(loads).toBe(1);
    await page.getByRole('link', { name: 'Back to Your win' }).click();
    await page.getByRole('button', { name: 'Next level' }).click();
    await comeBack(page);
    expect(loads).toBe(1);
    await expect(page.getByRole('grid')).toBeVisible();
    await page.getByRole('link', { name: 'Gradient Game' }).click();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await comeBack(page);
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
    await comeBack(page);
    expect(loads).toBe(1);
    await page.evaluate(() => (window as unknown as { free: () => void }).free());
    await page.getByRole('button', { name: /^Continue Classic/ }).click();
    await swap();
    await comeBack(page);
    await expect.poll(() => loads).toBe(2);
    // The game that had begun is still there, and it does not load again and again.
    await expect(page.getByRole('button', { name: /^Continue Classic/ })).toBeVisible();
    await comeBack(page);
    expect(loads).toBe(2);
    // On other screens it reloads too, and stays there.
    await page.evaluate(() => sessionStorage.removeItem('gradient-game.reloaded'));
    await page.goto('./#me');
    await comeBack(page);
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
