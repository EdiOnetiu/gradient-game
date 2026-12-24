import { useState, useSyncExternalStore } from 'react';
import Icon from './Icon';
import styles from './Game.module.css';
import { hideInstallTip, showsInstallTip } from './progress';

// Chromium offers its own dialog, but only through this event.
interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}
let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
function setOffer(next: InstallEvent | null) {
  offer = next;
  listeners.forEach((listener) => listener());
}
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  setOffer(event as InstallEvent);
});
window.addEventListener('appinstalled', () => setOffer(null));
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

// Only Safari and other browsers on iPhone and iPad have this property. True on the Home Screen.
const onIphone = () => (navigator as { standalone?: boolean }).standalone === false;

// How to keep the game on this device. On the start screen it can be put away for good.
export default function Install({ hasSolves, tip }: { hasSolves: boolean; tip?: boolean }) {
  const event = useSyncExternalStore(subscribe, () => offer);
  const [shown, setShown] = useState(() => !tip || showsInstallTip());
  const manual = onIphone();
  if (!shown || (!manual && !event)) return null;
  const text = manual ? (
    <>
      <p>
        Tap <b>Share</b> in your browser, then <b>Add to Home Screen</b>. Safari can delete your
        progress after seven days of use without a visit. The Home Screen keeps it.
      </p>
      {hasSolves && (
        <p>
          The game there starts empty. First save your progress to a file in <b>Settings</b>, then
          open the file in <b>Settings</b> there.
        </p>
      )}
    </>
  ) : (
    <p>It opens like an app and works offline. Your progress comes along.</p>
  );
  const button = event && !manual && (
    <button
      onClick={() => {
        // The event works only once.
        setOffer(null);
        void event.prompt();
      }}
    >
      <Icon name="download" />
      Install
    </button>
  );
  if (!tip)
    return (
      <>
        {text}
        {button && <div className={styles.controls}>{button}</div>}
      </>
    );
  return (
    <section aria-labelledby="install" className={styles.tip}>
      <h2 id="install">Keep the game on your {manual ? 'Home Screen' : 'device'}</h2>
      {text}
      <div className={styles.controls}>
        {button}
        <button
          onClick={() => {
            hideInstallTip();
            setShown(false);
            // The button is gone, so the focus needs a new place.
            document.querySelector<HTMLElement>('h1')?.focus();
          }}
        >
          Not now
        </button>
      </div>
    </section>
  );
}
