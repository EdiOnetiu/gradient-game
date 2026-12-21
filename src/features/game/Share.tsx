import { useState } from 'react';
import { afterglow, type Size } from './engine/afterglow';
import type { initialState } from './engine/game';
import Icon from './Icon';
import styles from './Game.module.css';

function artwork(size: Size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2400;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable');
  const side = canvas.width / size;
  afterglow[size].forEach((color, i) => {
    ctx.fillStyle = 'rgb(' + color.join(',') + ')';
    ctx.fillRect((i % size) * side, Math.floor(i / size) * side, side, side);
  });
  return canvas;
}
function download(size: Size, id: string) {
  const canvas = artwork(size);
  const a = document.createElement('a');
  a.download = 'afterglow-' + id + '.png';
  a.href = canvas.toDataURL('image/png');
  if (a.href === 'data:,') throw Error('PNG unavailable');
  a.click();
}

export default function Share({
  game,
  score,
}: {
  game: typeof initialState;
  score: number | null;
}) {
  const [notice, setNotice] = useState('');
  const [manual, setManual] = useState('');
  const { puzzle, mode, size, phase, history, hints, undos } = game;
  if (!puzzle) return null;
  const { id, day } = puzzle;
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('challenge', day ? mode + '/' + id + '/' + day : mode + '/' + id);
  const title = 'Gradient Game · ' + mode + ' ' + (day ?? size + '×' + size);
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
        artwork(size).toBlob(resolve, 'image/png'),
      );
      if (!blob) throw Error('PNG unavailable');
      const files = [new File([blob], 'afterglow-' + id + '.png', { type: 'image/png' })];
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
            <button
              onClick={() => {
                try {
                  download(size, id);
                  setNotice('PNG requested.');
                } catch {
                  setNotice('Could not create PNG.');
                }
              }}
            >
              <Icon name="download" />
              Download PNG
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
