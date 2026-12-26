import { useState, useSyncExternalStore } from 'react';
import { Fold } from './Group';
import Icon from './Icon';
import styles from './Game.module.css';
import { hideInstallTip, showsInstallTip } from './saved/storage';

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

// Safari and the other browsers on iPhone and iPad have this property. True on the Home Screen.
// Safari on a Mac has it too, but no touch screen and no Home Screen.
export const onHomeScreen = () =>
  navigator.maxTouchPoints > 1 ? (navigator as { standalone?: boolean }).standalone : undefined;

// A pressed button that goes away leaves the focus without a place.
const focusOn = (place: string) => document.querySelector<HTMLElement>(place)?.focus();

// How to keep the game on this device. On the start screen it can be put away for good.
export default function Install({ tip }: { tip?: boolean }) {
  const event = useSyncExternalStore(subscribe, () => offer);
  const [shown, setShown] = useState(() => !tip || showsInstallTip());
  const manual = onHomeScreen() === false;
  if (!shown || (!manual && !event)) return null;
  const text = manual ? (
    <>
      <p>
        Tap <b>Share</b> in your browser, then <b>Add to Home Screen</b>. Safari can delete your
        progress after seven days of use without a visit. The Home Screen keeps it.
      </p>
      <p>
        The game there starts empty. To take your progress along, first save it to a file in{' '}
        <b>Settings</b>, then open the file in <b>Settings</b> there.
      </p>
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
        focusOn(tip ? 'h1' : 'dialog[open] button');
      }}
    >
      <Icon name="download" />
      Install
    </button>
  );
  if (!tip)
    return (
      <Fold icon="home" title={manual ? 'Add to Home Screen' : 'Install the game'}>
        {text}
        {button && <div className={styles.controls}>{button}</div>}
      </Fold>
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
            focusOn('h1');
          }}
        >
          Not now
        </button>
      </div>
    </section>
  );
}
