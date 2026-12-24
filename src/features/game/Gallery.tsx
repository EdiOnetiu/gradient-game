import { memo, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { download, Preview, shareArtwork } from './Artwork';
import { dailyOn } from './daily';
import { createAfterglow } from './engine/afterglow';
import type { Puzzle } from './engine/puzzleId';
import Favorite from './Favorite';
import styles from './Game.module.css';
import Icon from './Icon';
import { Picture } from './Profile';
import { cornersOf, type Piece } from './progress';
import { Sheet } from './Tools';
import type { Play } from './useGame';

const localDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });
const dailyDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const time = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short' });
const afterglow = createAfterglow(4, 0);
const preview = 6;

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

const Hung = memo(function Hung({ piece, from }: { piece: Piece; from: string }) {
  const { mode, puzzle, at } = piece;
  // Tells pieces of one day apart without seeing them.
  const label = [nameOf(piece), mode, puzzle.width + '×' + puzzle.height, time.format(at)];
  return (
    <a href={from + puzzle.id} aria-label={label.join(', ')}>
      <Thumb puzzle={piece.puzzle} />
      {nameOf(piece)}
    </a>
  );
});

function close() {
  if (history.state === 'gallery') history.back();
  // Opened by its address.
  else location.replace(location.hash.replace(/\/[^/]*$/, ''));
}

export function Opened({
  piece,
  play,
  heading,
}: {
  piece: Piece;
  play: Play;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const { mode, puzzle, day, history, hints, score } = piece;
  const dialog = useRef<HTMLDialogElement>(null);
  const [fingerprint, setFingerprint] = useState(false);
  const [notice, setNotice] = useState('');
  useLayoutEffect(() => {
    const node = dialog.current!;
    const fallback = heading.current;
    node.showModal();
    // Closing before it goes gives the focus back to the grid, if the piece still hangs there.
    return () => {
      node.close();
      // Firefox may leave it inside the closed dialog.
      const active = document.activeElement;
      if (active === document.body || node.contains(active))
        fallback?.focus({ preventScroll: true });
    };
  }, [heading]);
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
        if (dialog.current?.open === false) close();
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
        <Favorite play={play} id={puzzle.id} />
        <button
          onClick={() => {
            play.changeProfile({ corners: cornersOf(puzzle.id) });
            setNotice('This is your picture now.');
          }}
        >
          <Picture corners={cornersOf(puzzle.id)} />
          Use as my picture
        </button>
      </div>
      <p aria-live="polite">{notice}</p>
    </Sheet>
  );
}

// Lets closing go one step back, also after a reload.
const markEntry = () =>
  window.addEventListener('hashchange', () => history.replaceState('gallery', ''), { once: true });

// Newest first. The Me screen shows a few and leads to the rest.
export default function Gallery({
  name,
  pieces,
  full,
}: {
  name: 'Gallery' | 'Favorites';
  pieces: readonly Piece[];
  full: boolean;
}) {
  const address = '#me/' + name.toLowerCase();
  const from = full ? address + '/' : '#me/';
  return (
    <section aria-label={name}>
      {!full && (
        <div className={styles.part}>
          <h3>{name}</h3>
          {pieces.length > preview && (
            <a
              href={address}
              onClick={() =>
                window.addEventListener('hashchange', () => scrollTo(0, 0), { once: true })
              }
            >
              See all {pieces.length}
              <span className={styles.spoken}> in {name}</span>
            </a>
          )}
        </div>
      )}
      {pieces.length ? (
        <ul
          className={styles.gallery}
          onClick={({ target }) => {
            markEntry();
            // Safari does not focus a clicked link, and closing returns the focus to it.
            (target as Element).closest('a')?.focus();
          }}
        >
          {(full ? pieces : pieces.slice(0, preview)).map((piece) => (
            <li key={piece.puzzle.id}>
              <Hung piece={piece} from={from} />
            </li>
          ))}
        </ul>
      ) : name === 'Favorites' ? (
        <p className={styles.description}>
          Open a gradient and choose <b>Add to favorites</b> to keep it here.
        </p>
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
    </section>
  );
}
