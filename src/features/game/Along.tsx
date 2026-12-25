import { useCallback, useEffect, useRef, useState } from 'react';
import { artwork, filename, saveCanvas, shareCanvas, sharedName } from './Artwork';
import { hex } from './engine/generate';
import type { Puzzle } from './engine/puzzleId';
import styles from './Game.module.css';
import { Group } from './Group';
import Icon from './Icon';

// What a solved gradient can become outside the game.
export const views = {
  card: ['Greeting card', 'card'],
  sticker: ['Sticker', 'sticker'],
  codes: ['Color codes', 'hash'],
} as const;
export type View = keyof typeof views;

function paper(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable');
  return { canvas, ctx };
}

// The gradient and its place in the middle of a square with the given side.
function fitted(puzzle: Puzzle, side: number) {
  const image = artwork({ puzzle, history: [] }, side);
  return { image, x: (side - image.width) / 2, y: (side - image.height) / 2 };
}

function drawCard(puzzle: Puzzle, text: string) {
  const { canvas, ctx } = paper(1500, 2000);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1500, 2000);
  const { image, x, y } = fitted(puzzle, 1200);
  ctx.drawImage(image, 150 + x, (text ? 230 : 400) + y);
  if (!text) return canvas;
  const font = (size: number) => (ctx.font = `600 ${size}px 'Space Grotesk', sans-serif`);
  font(110);
  // A long line gets smaller letters.
  font(Math.min(110, (110 * 1200) / ctx.measureText(text).width));
  ctx.fillStyle = '#222432';
  ctx.textAlign = 'center';
  // Keeps the signs at the end of a line in their place.
  if (/^\P{L}*[\p{Script=Hebrew}\p{Script=Arabic}]/u.test(text)) ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 750, 1680, 1200);
  return canvas;
}

// Messengers expect 512 pixels.
function drawSticker(puzzle: Puzzle) {
  const { canvas, ctx } = paper(512, 512);
  const { image, x, y } = fitted(puzzle, 440);
  const shape = (edge: number) => {
    ctx.beginPath();
    ctx.roundRect(
      36 + x - edge,
      32 + y - edge,
      image.width + 2 * edge,
      image.height + 2 * edge,
      84 + edge,
    );
  };
  ctx.shadowColor = '#0005';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#fff';
  shape(12);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  shape(0);
  ctx.clip();
  ctx.drawImage(image, 36 + x, 32 + y);
  return canvas;
}

function Picture({ puzzle, view }: { puzzle: Puzzle; view: 'card' | 'sticker' }) {
  const place = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const [notice, setNotice] = useState('');
  const line = text.trim();
  const draw = useCallback(
    () => (view === 'card' ? drawCard(puzzle, line) : drawSticker(puzzle)),
    [puzzle, view, line],
  );
  useEffect(() => {
    const node = place.current!;
    try {
      node.replaceChildren(draw());
    } catch {
      node.textContent = 'Preview unavailable.';
    }
  }, [draw]);
  const title = views[view][0];
  const item = { puzzle, history: [] };
  const named = (name: string) => name.replace('.png', '-' + view + '.png');
  return (
    <>
      {view === 'card' && (
        <label>
          Your words
          <input
            type="text"
            dir="auto"
            autoComplete="off"
            maxLength={40}
            placeholder="Happy birthday, Ana"
            value={text}
            onChange={({ target }) => setText(target.value)}
          />
        </label>
      )}
      <div
        ref={place}
        className={view === 'card' ? `${styles.poster} ${styles.card}` : styles.sticker}
        role="img"
        aria-label={title + (view === 'card' && line ? ': ' + line : '')}
      />
      <div className={styles.controls}>
        {typeof navigator.canShare === 'function' && (
          <button
            onClick={async () => setNotice(await shareCanvas(draw, named(sharedName(item)), title))}
          >
            <Icon name="share" />
            Share
          </button>
        )}
        <button onClick={() => setNotice(saveCanvas(draw, named(filename(item))))}>
          <Icon name="download" />
          Save
        </button>
      </div>
      <p aria-live="polite">{notice}</p>
    </>
  );
}

function Codes({ puzzle: { width, colors } }: { puzzle: Puzzle }) {
  const [notice, setNotice] = useState('');
  const [active, setActive] = useState(0);
  const tiles = useRef<HTMLDivElement>(null);
  const codeOf = (tile: number) => '#' + hex(colors[tile]!).toUpperCase();
  const colorOf = (tile: number) => ({ backgroundColor: 'rgb(' + colors[tile]!.join(',') + ')' });
  async function copy(tile: number) {
    const code = codeOf(tile);
    try {
      await navigator.clipboard.writeText(code);
      setNotice('Copied ' + code);
    } catch {
      setNotice('Could not copy. The code is ' + code);
    }
  }
  const last = colors.length - 1;
  return (
    <>
      {/* Above the tiles, where a small phone shows it too. */}
      <p aria-live="polite">{notice || 'Tap a tile to copy its code.'}</p>
      <div
        ref={tiles}
        role="group"
        aria-label="Tiles. Arrow keys move between them."
        className={styles.tiles}
        style={{ gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))` }}
        onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -width, ArrowDown: width }[
            event.key
          ];
          if (!step) return;
          event.preventDefault();
          tiles.current!.querySelectorAll('button')[active + step]?.focus();
        }}
      >
        {colors.map((_, i) => (
          <button
            key={i}
            tabIndex={i === active ? 0 : -1}
            aria-label={`Copy ${codeOf(i)}, row ${Math.floor(i / width) + 1}, column ${(i % width) + 1}`}
            style={colorOf(i)}
            onFocus={() => setActive(i)}
            onClick={() => copy(i)}
          />
        ))}
      </div>
      <div className={styles.codes}>
        {[0, width - 1, last - width + 1, last].map((i) => (
          <button key={i} aria-label={'Copy ' + codeOf(i)} onClick={() => copy(i)}>
            <i style={colorOf(i)} />
            {codeOf(i)}
          </button>
        ))}
      </div>
    </>
  );
}

// The rows in the Share sheet. After coming back the last one has the focus again.
export function Along({ last, open }: { last: View | null; open: (view: View) => void }) {
  const row = useRef<HTMLButtonElement>(null);
  useEffect(() => row.current?.focus(), []);
  return (
    <Group title="Take it with you">
      <div className={styles.rows}>
        {(Object.keys(views) as View[]).map((view) => (
          <button key={view} ref={view === last ? row : null} onClick={() => open(view)}>
            <Icon name={views[view][1]} />
            {views[view][0]}
            <Icon name="forward" />
          </button>
        ))}
      </div>
    </Group>
  );
}

export default function AlongView({
  view,
  puzzle,
  back,
}: {
  view: View;
  puzzle: Puzzle;
  back: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  return (
    <>
      <button ref={button} className={styles.back} aria-label="Back to Share" onClick={back}>
        <Icon name="back" />
        <span>Share</span>
      </button>
      {view === 'codes' ? <Codes puzzle={puzzle} /> : <Picture puzzle={puzzle} view={view} />}
    </>
  );
}
