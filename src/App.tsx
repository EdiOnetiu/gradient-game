import { useEffect, useState } from 'react';
import Game from './features/game/Game';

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

export default function App() {
  const [offline, setOffline] = useState('');
  useEffect(() => {
    if (import.meta.env.PROD && 'serviceWorker' in navigator) void watchOfflineSetup(setOffline);
  }, []);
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
