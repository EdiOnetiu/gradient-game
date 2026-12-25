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

const dayKey = 'gradient-game.day.v1';
function travel(zone: string, time: string) {
  vi.stubEnv('TZ', zone);
  vi.setSystemTime(new Date(time));
}
afterEach(() => {
  vi.unstubAllEnvs();
  localStorage.clear();
});

test('the day begins at the player’s own midnight', async () => {
  fetchMock.mockRejectedValue(new TypeError('offline'));
  const { today } = await import('./clock');
  for (const [zone, time, day] of [
    ['Europe/Bucharest', '2026-12-25T21:59:59Z', '2026-12-25'],
    ['Europe/Bucharest', '2026-12-25T22:00:00Z', '2026-12-26'],
    ['Europe/Bucharest', '2026-07-01T20:59:59Z', '2026-07-01'],
    ['Europe/Bucharest', '2026-07-01T21:00:00Z', '2026-07-02'],
    ['Pacific/Kiritimati', '2026-12-25T10:00:00Z', '2026-12-26'],
    ['Pacific/Honolulu', '2026-12-26T09:59:59Z', '2026-12-25'],
  ] as const) {
    travel(zone, time);
    expect(today(), zone + ' ' + time).toBe(day);
  }
});

test('reports midnight also on the two days that change the clocks', async () => {
  fetchMock.mockRejectedValue(new TypeError('offline'));
  for (const [noon, hours, day] of [
    // 23 and 25 hours long in Romania.
    ['2026-03-28T22:00:00Z', 23, '2026-03-30'],
    ['2026-10-24T21:00:00Z', 25, '2026-10-26'],
  ] as const) {
    vi.resetModules();
    travel('Europe/Bucharest', noon);
    const { day: shown, report, stop } = await watch();
    await vi.advanceTimersByTimeAsync(hours * 3_600_000 - 1);
    expect(report).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(report).toHaveBeenCalledTimes(2);
    expect(shown()).toBe(day);
    stop();
  }
});

test('a journey west keeps the latest Daily begun until its date arrives', async () => {
  const { rememberDay, today } = await import('./clock');
  travel('Asia/Tokyo', '2026-12-25T16:00:00Z');
  expect(today()).toBe('2026-12-26');
  rememberDay('2026-12-26');
  // An older one changes nothing.
  rememberDay('2026-12-20');
  travel('America/Los_Angeles', '2026-12-26T02:00:00Z');
  expect(today()).toBe('2026-12-26');
  travel('America/Los_Angeles', '2026-12-26T08:00:00Z');
  expect(today()).toBe('2026-12-26');
  travel('America/Los_Angeles', '2026-12-27T08:00:00Z');
  expect(today()).toBe('2026-12-27');
  // Back east the date jumps ahead.
  travel('Asia/Tokyo', '2026-12-27T15:00:00Z');
  expect(today()).toBe('2026-12-28');
});

test('a day that has begun nowhere is never kept', async () => {
  const { rememberDay, today } = await import('./clock');
  travel('Europe/Bucharest', '2026-12-25T09:00:00Z');
  rememberDay('2026-12-26');
  expect(localStorage.getItem(dayKey)).toBeNull();
  for (const damaged of ['"2026-12-27"', '"2999-01-01"', '"soon"', '7', '{']) {
    localStorage.setItem(dayKey, damaged);
    expect(today(), damaged).toBe('2026-12-25');
  }
  // And does not stand in the way of a real one.
  rememberDay('2026-12-25');
  expect(localStorage.getItem(dayKey)).toBe('"2026-12-25"');
});

test('a clock set one day ahead is corrected, even after it began a Daily', async () => {
  travel('Europe/Bucharest', '2026-12-26T12:00:00Z');
  fetchMock.mockRejectedValueOnce(new TypeError('offline'));
  const { day, stop } = await watch();
  const { rememberDay } = await import('./clock');
  rememberDay('2026-12-26');
  fetchMock.mockImplementation(async () => reply('Fri, 25 Dec 2026 12:00:00 GMT'));
  window.dispatchEvent(new Event('online'));
  await vi.advanceTimersByTimeAsync(0);
  expect(day()).toBe('2026-12-25');
  stop();
});
