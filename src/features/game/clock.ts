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

function now() {
  const device = Date.now();
  if (!site) return device;
  // performance.now() keeps counting when someone changes the device clock.
  const time = site.time + performance.now() - site.at;
  return device - time > margin ? time : device;
}

export const today = () => new Date(now()).toISOString().slice(0, 10);

// Null until the first check is done, so that no future day flashes by.
export const checkedDay = () => (checked ? today() : null);

// Reports a new day at midnight UTC and checks again after a pause or while back online.
export function watchClock(report: () => void) {
  const day = 86_400_000;
  let timer = 0;
  let watching = true;
  function wait() {
    window.clearTimeout(timer);
    timer = window.setTimeout(update, day - (now() % day));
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
