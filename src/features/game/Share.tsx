import { useState } from 'react';
import { artwork, download, filename, Preview } from './Artwork';
import { updateFavorite } from './progress';
import type { initialState } from './engine/game';
import Icon from './Icon';
import styles from './Game.module.css';

export default function Share({
  game,
  score,
  name,
}: {
  game: typeof initialState;
  score: number | null;
  name: string | undefined;
}) {
  const [fingerprint, setFingerprint] = useState(false);
  const [notice, setNotice] = useState('');
  const [manual, setManual] = useState('');
  const { puzzle, mode, phase, history, hints, undos } = game;
  const { id, day, width, height } = puzzle;
  const item = { puzzle, history: fingerprint ? history : [] };
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set(day ? 'daily' : 'puzzle', day ?? id);
  const file = name && day + '-' + name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');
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
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        artwork(item).toBlob(resolve, 'image/png'),
      );
      if (!blob) throw Error('PNG unavailable');
      const files = [new File([blob], filename(item, file), { type: 'image/png' })];
      if (navigator.canShare({ files })) {
        await navigator.share({ files, title });
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
    setNotice('Image sharing unavailable. Use Download PNG instead.');
  }

  return (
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
            <button onClick={() => setNotice(download(item, file))}>
              <Icon name="download" />
              Download PNG
            </button>
            <button
              onClick={() =>
                setNotice(
                  updateFavorite(item)
                    ? 'Saved to Favorites on the start screen.'
                    : 'Could not save this favorite. Download the PNG to keep it.',
                )
              }
            >
              Save favorite
            </button>
          </>
        )}
      </div>
      <p aria-live="polite" className={styles.description}>
        {notice.endsWith('copied.') ? '' : notice}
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
}
