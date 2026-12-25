import { useEffect, useEffectEvent } from 'react';

const key = 'gradient-game.reloaded';
const script = () => document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src;

// A phone can keep the page of an installed game for days. So the game asks for a newer version
// when it opens and each time the player comes back, and loads it right away if nothing has begun.
// Otherwise it waits for the next time.
export function useNewVersion(idle: boolean) {
  const mayReload = useEffectEvent(() => idle && !document.querySelector('dialog[open]'));
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    let touched = false;
    const touch = () => (touched = true);
    async function check() {
      if (document.visibilityState !== 'visible') return;
      touched = false;
      try {
        const page = await fetch(import.meta.env.BASE_URL, { cache: 'no-cache' });
        const name = /assets\/index-[\w-]+\.js/.exec(page.ok ? await page.text() : '')?.[0];
        if (!name || script()?.endsWith(name) || touched || !mayReload()) return;
        // Once for each version, whatever the servers answer.
        if (sessionStorage.getItem(key) === name) return;
        sessionStorage.setItem(key, name);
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
