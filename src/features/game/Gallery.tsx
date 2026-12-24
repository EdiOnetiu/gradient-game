import { memo, useLayoutEffect, useRef, useState } from 'react';
import { download, Preview, shareArtwork } from './Artwork';
import { dailyOn } from './daily';
import { createAfterglow } from './engine/afterglow';
import type { Puzzle } from './engine/puzzleId';
import styles from './Game.module.css';
import Icon from './Icon';
import type { Piece } from './progress';
import { Sheet } from './Tools';

const localDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });
const dailyDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const time = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short' });
const afterglow = createAfterglow(4, 0);

const dateOf = ({ day, at }: Piece) =>
  day ? dailyDate.format(Date.parse(day)) : localDate.format(at);

// Only a solved Daily has a day here, so its name is no secret. The list may have changed since.
function nameOf(piece: Piece) {
  const daily = piece.day ? dailyOn(piece.day) : null;
  return daily?.puzzle.id === piece.puzzle.id ? daily.name : dateOf(piece);
}

// One pixel per tile, scaled up by CSS.
function paint(canvas: HTMLCanvasElement | null, { width, colors }: Puzzle) {
  const context = canvas?.getContext('2d');
  if (!context) return;
  colors.forEach((color, i) => {
    context.fillStyle = 'rgb(' + color.join(',') + ')';
    context.fillRect(i % width, Math.floor(i / width), 1, 1);
  });
}

function Thumb({ puzzle }: { puzzle: Puzzle }) {
  const { width, height } = puzzle;
  return (
    <canvas
      ref={(canvas) => paint(canvas, puzzle)}
      width={width}
      height={height}
      aria-hidden="true"
    />
  );
}

const Hung = memo(function Hung({ piece }: { piece: Piece }) {
  const { mode, puzzle, at } = piece;
  // Tells pieces of one day apart without seeing them.
  const label = [nameOf(piece), mode, puzzle.width + '×' + puzzle.height, time.format(at)];
  return (
    <a href={'#me/' + puzzle.id} aria-label={label.join(', ')}>
      <Thumb puzzle={piece.puzzle} />
      {nameOf(piece)}
    </a>
  );
});

function Opened({ piece, onClose }: { piece: Piece; onClose: () => void }) {
  const { mode, puzzle, day, history, hints, score } = piece;
  const dialog = useRef<HTMLDialogElement>(null);
  const [fingerprint, setFingerprint] = useState(false);
  const [notice, setNotice] = useState('');
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    // Closing before it goes gives the focus back to the grid.
    return () => node.close();
  }, []);
  // The day puts the Daily's date and name in the file name.
  const item = {
    puzzle: day ? { ...puzzle, day } : puzzle,
    history: fingerprint ? history : [],
  };
  const size = puzzle.width + '×' + puzzle.height;
  const title = 'Gradient Game · ' + (day ? 'Daily ' + day : size);
  return (
    <Sheet
      title={nameOf(piece)}
      dialog={dialog}
      onClose={() => {
        // The event comes late: by then another piece may be open, or none.
        if (dialog.current?.open === false) onClose();
      }}
    >
      <div key={String(fingerprint)} className={styles.turn}>
        <Preview item={item} />
      </div>
      <p aria-live="polite">
        {fingerprint
          ? 'Fingerprint. Each arc traces a swap from dot to ring. Undone swaps are left out.'
          : 'The gradient as you restored it.'}
      </p>
      <p>
        {day ? 'Daily of ' : 'Solved '}
        {dateOf(piece)} · {size}
        {mode !== 'Zen' && (
          <>
            {' '}
            · Moves: {history.length} · Hints: {hints} · Score: {score}/1000
          </>
        )}
      </p>
      <div className={styles.controls}>
        <button onClick={() => setFingerprint(!fingerprint)}>
          <Icon name="turn" />
          {fingerprint ? 'Show gradient' : 'Show fingerprint'}
        </button>
        {typeof navigator.canShare === 'function' && (
          <button onClick={async () => setNotice(await shareArtwork(item, title))}>
            <Icon name="share" />
            Share artwork
          </button>
        )}
        <button onClick={() => setNotice(download(item))}>
          <Icon name="download" />
          Download PNG
        </button>
      </div>
      <p aria-live="polite">{notice}</p>
    </Sheet>
  );
}

// Every restored gradient once, newest first.
export default function Gallery({ pieces, open }: { pieces: readonly Piece[]; open: string }) {
  const opened = pieces.find(({ puzzle }) => puzzle.id === open);
  function close() {
    if (!location.hash.startsWith('#me/')) return;
    if (history.state === 'gallery') history.back();
    else location.replace('#me');
  }
  return (
    <>
      <h3>Gallery</h3>
      {pieces.length ? (
        <ul
          className={styles.gallery}
          onClick={({ target }) => {
            // Lets closing go one step back, also after a reload.
            window.addEventListener('hashchange', () => history.replaceState('gallery', ''), {
              once: true,
            });
            // Safari does not focus a clicked link, and closing returns the focus to it.
            (target as Element).closest('a')?.focus();
          }}
        >
          {pieces.map((piece) => (
            <li key={piece.puzzle.id}>
              <Hung piece={piece} />
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.gallery}>
          <div>
            <Thumb puzzle={afterglow} />
            Afterglow
          </div>
          <p>
            Every gradient you restore hangs here. <a href="#">Play your first one</a>
          </p>
        </div>
      )}
      {opened && <Opened key={open} piece={opened} onClose={close} />}
    </>
  );
}
