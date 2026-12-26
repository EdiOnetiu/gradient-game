import { useRef, useState, type FormEvent } from 'react';
import styles from './Game.module.css';
import { Group } from './Group';
import { onHomeScreen } from './Install';
import { linkIn } from './saved/copied';
import { Sheet } from './Sheet';
import { useSending } from './useSending';

// iPhone and iPad open every link in the browser, which has a storage of its own. A copied link
// takes the way into the game on the Home Screen.
function Paste({ follow }: { follow: (link: string) => void }) {
  const [failed, setFailed] = useState(false);
  function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const link = linkIn(String(new FormData(event.currentTarget).get('link')));
    setFailed(!link);
    if (link) follow(link);
  }
  return (
    <form onSubmit={open}>
      <Group>
        <label>
          Link
          <input
            type="text"
            name="link"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            autoFocus
            required
            aria-describedby="copied"
          />
        </label>
        <p id="copied">Paste a link from Gradient Game that you copied. It opens right here.</p>
      </Group>
      <div className={styles.controls}>
        <button className={styles.start}>Open</button>
      </div>
      <p role="alert">
        {failed && 'This link does not open anything here. Copy the whole link and try again.'}
      </p>
    </form>
  );
}

// Only in the game on the Home Screen of an iPhone or iPad.
export function OpenCopied({ follow }: { follow: (link: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  if (!onHomeScreen()) return null;
  return (
    <div>
      <button
        className={styles.quiet}
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        Open a copied link
      </button>
      <Sheet title="Open a copied link" dialog={dialog} onClose={() => setOpen(false)}>
        {open && <Paste follow={follow} />}
      </Sheet>
    </div>
  );
}

// Below what a link opened in the browser of an iPhone or iPad.
export function CopyHere() {
  const { notice, copy, answer } = useSending();
  if (onHomeScreen() !== false) return null;
  return (
    <div>
      <p className={styles.description}>
        Playing from your Home Screen? Copy this link and choose <b>Open a copied link</b> there.
      </p>
      <button className={styles.quiet} onClick={() => copy(location.href)}>
        {notice === 'Link copied.' ? notice : 'Copy link'}
      </button>
      {answer}
    </div>
  );
}
