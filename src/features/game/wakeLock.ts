import { useEffect } from 'react';

// Someone who looks at the board for longer than this has probably put it down.
const patience = 5 * 60_000;

// Keeps the screen on while a game is played. Every change of the game starts the time again.
export function useWakeLock(playing: boolean, game: unknown) {
  useEffect(() => {
    if (!playing || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let ended = false;
    const release = () => void lock?.release().catch(() => {});
    // Browsers drop it whenever the page is hidden, and refuse it on a low battery.
    async function hold() {
      if (ended || document.visibilityState !== 'visible') return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (ended) release();
      } catch {
        // The screen turns off as usual.
      }
    }
    const stop = () => {
      ended = true;
      release();
    };
    void hold();
    document.addEventListener('visibilitychange', hold);
    const timer = setTimeout(stop, patience);
    return () => {
      document.removeEventListener('visibilitychange', hold);
      clearTimeout(timer);
      stop();
    };
  }, [playing, game]);
}
