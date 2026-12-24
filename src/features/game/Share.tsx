import { useRef, useState, type ReactNode } from 'react';
import { download, Preview, shareArtwork } from './Artwork';
import type { initialState } from './engine/game';
import Icon from './Icon';
import styles from './Game.module.css';
import { Sheet } from './Sheet';

export default function Share({
  game,
  score,
  favorite,
  children,
}: {
  game: typeof initialState;
  score: number | null;
  favorite?: ReactNode;
  children?: ReactNode;
}) {
  const [fingerprint, setFingerprint] = useState(false);
  const [notice, setNotice] = useState('');
  const [manual, setManual] = useState('');
  const [saved, setSaved] = useState('');
  const sheet = useRef<HTMLDialogElement>(null);
  const { puzzle, mode, phase, history, hints, undos } = game;
  const { id, day, width, height } = puzzle;
  const item = { puzzle, history: fingerprint ? history : [] };
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set(day ? 'daily' : 'puzzle', day ?? id);
  // Never the Daily's name, because a friend may not have solved it yet.
  const title =
    'Gradient Game · ' +
    (mode === 'Shared' ? 'Shared puzzle' : mode) +
    ' ' +
    (day ?? width + '×' + height);
  const result =
    'Can you restore this gradient? ' +
    title +
    (score === null
      ? ' · Solved!'
      : ` · ${score}/1000 · Moves: ${history.length} · Hints: ${hints} · Undos: ${undos}`);

  async function share(text?: string) {
    setManual('');
    setNotice('');
    if (navigator.share) {
      try {
        await navigator.share({ text: text ?? title, url: url.href });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    const content = text ? text + '\n' + url.href : url.href;
    try {
      await navigator.clipboard.writeText(content);
      setNotice(text ? 'Result copied.' : 'Link copied.');
    } catch {
      setManual(content);
      setNotice('Select and copy the text below.');
    }
  }

  async function shareArt() {
    setManual('');
    setNotice('');
    setNotice(await shareArtwork(item, title));
  }

  const options = (
    <>
      {phase === 'won' && (
        <>
          <fieldset className={styles.difficulty}>
            <legend>Artwork style</legend>
            {['Original', 'Fingerprint'].map((label, i) => (
              <label key={label}>
                <input
                  type="radio"
                  name="artwork"
                  checked={fingerprint === (i === 1)}
                  onChange={() => {
                    setFingerprint(i === 1);
                    setNotice('');
                  }}
                />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
          {fingerprint && (
            <>
              <Preview item={item} />
              <p>Each arc traces a swap from dot to ring. Undone swaps are left out.</p>
            </>
          )}
        </>
      )}
      <div className={styles.controls}>
        <button onClick={() => share()}>
          <Icon name="share" />
          {notice === 'Link copied.' ? 'Link copied.' : 'Share puzzle'}
        </button>
        {phase === 'won' && (
          <>
            <button onClick={() => share(result)}>
              <Icon name="share" />
              {notice === 'Result copied.' ? 'Result copied.' : 'Share result'}
            </button>
            {typeof navigator.canShare === 'function' && (
              <button onClick={shareArt}>
                <Icon name="share" />
                Share artwork
              </button>
            )}
            <button onClick={() => setNotice(download(item))}>
              <Icon name="download" />
              Download PNG
            </button>
          </>
        )}
      </div>
      <p
        aria-live="polite"
        className={notice.endsWith('copied.') ? styles.spoken : styles.description}
      >
        {notice}
      </p>
      {manual && (
        <textarea
          aria-label="Share text"
          readOnly
          value={manual}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </>
  );
  if (phase !== 'won') return options;
  // One small button for each action, and every way to share in a sheet.
  return (
    <>
      <div className={styles.actions}>
        {children}
        <button onClick={() => sheet.current?.showModal()}>
          <Icon name="share" />
          Share
        </button>
        <button aria-label="Save as PNG" onClick={() => setSaved(download(item))}>
          <Icon name="download" />
          Save
        </button>
        {favorite}
      </div>
      <p aria-live="polite">{saved}</p>
      <Sheet title="Share" dialog={sheet}>
        {options}
      </Sheet>
    </>
  );
}
