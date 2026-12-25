import { validDay } from '../engine/daily';
import { read, write } from './local';

// The site's own clock, so that setting the device ahead does not open future days.
const margin = 15 * 60_000;
let site: { time: number; at: number } | null = null;
let checked = false;
let pending: Promise<void> | null = null;

async function askSite() {
  try {
    const reply = await fetch(import.meta.env.BASE_URL, {
      method: 'HEAD',
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    // A cached reply carries an old date and its age in seconds.
    const age = Number(reply.headers.get('age') ?? 0);
    const time = Date.parse(reply.headers.get('date') ?? '') + age * 1000;
    site = reply.ok && Number.isFinite(time) ? { time, at: performance.now() } : null;
  } catch {
    // Offline, the device is all there is.
    site = null;
  }
  checked = true;
}

function checkClock() {
  pending ??= askSite().finally(() => (pending = null));
  return pending;
}

// The site's time if the device runs ahead of it.
function corrected() {
  if (!site) return null;
  // performance.now() keeps counting when someone changes the device clock.
  const time = site.time + performance.now() - site.at;
  return Date.now() - time > margin ? time : null;
}
const now = () => corrected() ?? Date.now();

// The latest Daily begun on this device.
const dayKey = 'gradient-game.day.v1';
// The date where the day begins first, UTC+14. No Daily after it can have been open.
const furthest = () => new Date(now() + 14 * 3_600_000).toISOString().slice(0, 10);
function begunDay() {
  const day = read(dayKey);
  return validDay(day) && day <= furthest() ? day : '';
}
export function rememberDay(day: string) {
  if (day > begunDay() && day <= furthest()) write(dayKey, day);
}

// The date on this device at a moment, such as 2026-12-25.
export function localDay(at: number) {
  const time = new Date(at);
  return [time.getFullYear(), time.getMonth() + 1, time.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
}

// The player's own date. After a journey west it waits at the latest Daily already begun, so that
// no solve lies in the future. See ADR 0007.
export function today() {
  const local = localDay(now());
  const begun = corrected() === null ? begunDay() : '';
  return begun > local ? begun : local;
}

// Null until the first check is done, so that no future day flashes by.
export const checkedDay = () => (checked ? today() : null);

// Reports a new day at the player's midnight and checks again after a pause or while back online.
export function watchClock(report: () => void) {
  let timer = 0;
  let watching = true;
  function wait() {
    window.clearTimeout(timer);
    // By the calendar, because a day may have 23 or 25 hours.
    const time = now();
    const midnight = new Date(time);
    midnight.setHours(24, 0, 0, 0);
    timer = window.setTimeout(update, midnight.getTime() - time);
  }
  function update() {
    if (!watching) return;
    wait();
    report();
  }
  const check = () => void checkClock().then(update);
  const resume = () => {
    if (document.visibilityState === 'visible') check();
  };
  wait();
  if (!checked) check();
  window.addEventListener('online', check);
  document.addEventListener('visibilitychange', resume);
  return () => {
    watching = false;
    window.clearTimeout(timer);
    window.removeEventListener('online', check);
    document.removeEventListener('visibilitychange', resume);
  };
}
