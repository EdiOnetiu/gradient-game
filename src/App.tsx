import { useEffect, useState, useSyncExternalStore } from 'react';
import { checkedDay, watchClock } from './features/game/saved/clock';
import Game from './features/game/Game';
import { loadAttempts } from './features/game/saved/attempts';

async function watchOfflineSetup(report: (message: string) => void) {
  const unavailable = 'Offline setup unavailable. Try reloading while online.';
  try {
    const registration = await navigator.serviceWorker.register(
      import.meta.env.BASE_URL + 'sw.js',
      { updateViaCache: 'none' },
    );
    const worker = registration.active ?? registration.installing ?? registration.waiting;
    if (!worker) return report(unavailable);
    function checkState() {
      if (worker?.state === 'activated') report('Ready for offline play.');
      if (worker?.state === 'redundant') report(unavailable);
    }
    if (worker.state !== 'activated') worker.addEventListener('statechange', checkState);
    checkState();
  } catch {
    report(unavailable);
  }
}

// Only a Daily needs the date before anything is shown.
const opensDaily = () =>
  new URLSearchParams(location.search).has('daily') || !!loadAttempts().Daily;

export default function App() {
  const [waits] = useState(opensDaily);
  const day = useSyncExternalStore(watchClock, checkedDay);
  const [offline, setOffline] = useState('');
  useEffect(() => {
    if (import.meta.env.PROD && 'serviceWorker' in navigator) void watchOfflineSetup(setOffline);
  }, []);
  if (waits && !day) return <p role="status">Checking the date…</p>;
  return (
    <Game
      offline={
        offline ||
        (!import.meta.env.PROD || !('serviceWorker' in navigator)
          ? 'Offline play unavailable here.'
          : '')
      }
    />
  );
}
