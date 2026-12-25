import { useEffect, useEffectEvent } from 'react';
import { hasUnsaved } from './saved/attempts';

const key = 'gradient-game.reloaded';
// The code and the styles of a page. Their names change with what is in them.
const versionOf = (html: string) => (html.match(/assets\/index-[\w-]+\.(js|css)/g) ?? []).join();

// A phone can keep the page of an installed game for days. So the game asks for a newer version
// when it opens and each time the player comes back, and loads it right away if nothing has begun.
// Otherwise it waits for the next time.
export function useNewVersion(idle: boolean) {
  // With a full storage a game may live only in this page.
  const mayReload = useEffectEvent(
    () => idle && !hasUnsaved() && !document.querySelector('dialog[open]'),
  );
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    const current = versionOf(document.head.innerHTML);
    let touched = false;
    const touch = () => (touched = true);
    async function check() {
      if (document.visibilityState !== 'visible') return;
      touched = false;
      try {
        const page = await fetch(import.meta.env.BASE_URL, { cache: 'no-cache' });
        const newest = versionOf(page.ok ? await page.text() : '');
        if (!newest || newest === current || touched || !mayReload()) return;
        // Once for each version, whatever the servers answer.
        const tried = sessionStorage.getItem(key) ?? '';
        if (tried.includes(newest)) return;
        sessionStorage.setItem(key, tried + ' ' + newest);
        location.reload();
      } catch {
        // Offline, or without storage. The version at hand works.
      }
    }
    void check();
    document.addEventListener('visibilitychange', check);
    document.addEventListener('pointerdown', touch, true);
    document.addEventListener('keydown', touch, true);
    return () => {
      document.removeEventListener('visibilitychange', check);
      document.removeEventListener('pointerdown', touch, true);
      document.removeEventListener('keydown', touch, true);
    };
  }, []);
}
