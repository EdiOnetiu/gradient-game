import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const fetchMock = vi.fn();
beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal('fetch', fetchMock);
  vi.useFakeTimers({ now: new Date('2026-12-20T12:00Z') });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  fetchMock.mockReset();
});

const reply = (date: string, age?: number, status = 200) =>
  new Response(null, { status, headers: { date, ...(age && { age: String(age) }) } });

async function watch() {
  const { checkedDay, watchClock } = await import('./clock');
  const report = vi.fn();
  expect(checkedDay()).toBeNull();
  const stop = watchClock(report);
  await vi.advanceTimersByTimeAsync(0);
  expect(report).toHaveBeenCalledTimes(1);
  return { day: checkedDay, report, stop };
}

test('a device set ahead gets the site’s day, also after a change while the page is open', async () => {
  fetchMock.mockImplementation(async () => reply('Sat, 19 Dec 2026 12:00:00 GMT'));
  const { day, report, stop } = await watch();
  expect(fetchMock).toHaveBeenCalledWith(
    import.meta.env.BASE_URL,
    expect.objectContaining({ method: 'HEAD', cache: 'no-store' }),
  );
  expect(day()).toBe('2026-12-19');
  vi.setSystemTime(new Date('2027-12-20T12:00Z'));
  expect(day()).toBe('2026-12-19');
  await vi.advanceTimersByTimeAsync(12 * 3_600_000);
  expect(report).toHaveBeenCalledTimes(2);
  expect(day()).toBe('2026-12-20');
  stop();
});

test('the device decides within 15 minutes, when it is behind and when the site is no help', async () => {
  for (const [answer, device] of [
    [reply('Sat, 19 Dec 2026 23:50:00 GMT'), '2026-12-20T00:04Z'],
    [reply('Mon, 21 Dec 2026 00:00:00 GMT'), '2026-12-20T12:00Z'],
    // An old cached reply still knows its age.
    [reply('Fri, 18 Dec 2026 12:00:00 GMT', 2 * 86_400), '2026-12-20T12:00Z'],
    [reply('Fri, 18 Dec 2026 12:00:00 GMT', 0, 503), '2026-12-20T12:00Z'],
    [reply('soon'), '2026-12-20T12:00Z'],
    [new TypeError('offline'), '2026-12-20T12:00Z'],
  ] as const) {
    vi.resetModules();
    vi.setSystemTime(new Date(device));
    if (answer instanceof Error) fetchMock.mockRejectedValueOnce(answer);
    else fetchMock.mockResolvedValueOnce(answer);
    const { day, stop } = await watch();
    expect(day()).toBe('2026-12-20');
    stop();
  }
});

test('checks again when back online and stops when unwatched', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('offline'));
  const { day, report, stop } = await watch();
  expect(day()).toBe('2026-12-20');
  fetchMock.mockImplementation(async () => reply('Sat, 19 Dec 2026 12:00:00 GMT'));
  window.dispatchEvent(new Event('online'));
  await vi.advanceTimersByTimeAsync(0);
  expect(day()).toBe('2026-12-19');
  expect(report).toHaveBeenCalledTimes(2);
  stop();
  window.dispatchEvent(new Event('online'));
  await vi.advanceTimersByTimeAsync(2 * 86_400_000);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(report).toHaveBeenCalledTimes(2);
});
