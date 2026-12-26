import { useCallback, useEffect, useRef, useState } from 'react';
import {
  artwork,
  filename,
  paper,
  saveCanvas,
  shareCanvas,
  sharedName,
  writeLine,
} from './Artwork';
import { hex } from './engine/generate';
import type { Artwork } from './saved/attempts';
import type { Puzzle } from './engine/puzzleId';
import styles from './Game.module.css';
import { Group } from './Group';
import Icon from './Icon';
import { Return } from './Sheet';
import type { Play } from './useGame';

// What a solved gradient can become outside the game. Only a solved Daily has the first one.
export const views = {
  daily: ['Daily picture', 'calendar'],
  card: ['Greeting card', 'card'],
  sticker: ['Sticker', 'sticker'],
  codes: ['Color codes', 'hash'],
} as const;
export type View = keyof typeof views;

// What the Daily picture tells below the fingerprint.
export type DailyResult = {
  number: number;
  day: string;
  history: Artwork['history'];
  score: number;
  streak: number;
  player: string | undefined;
};

// Of a solved Daily, right after the win and later in the gallery.
export const resultOf = (
  { profile, after }: Play,
  daily: { number: number } | null | undefined,
  { day, history, score }: { day?: string; history: Artwork['history']; score: number | null },
): DailyResult | undefined =>
  daily && day && score !== null
    ? {
        number: daily.number,
        day,
        history,
        score,
        // An older day says nothing about the streak of today.
        streak: day === after.today ? after.streak : 0,
        player: profile.name?.trim(),
      }
    : undefined;

// The gradient and its place in the middle of a square with the given side.
function fitted(puzzle: Puzzle, side: number, history: Artwork['history'] = []) {
  const image = artwork({ puzzle, history }, side);
  return { image, x: (side - image.width) / 2, y: (side - image.height) / 2 };
}

function drawCard(puzzle: Puzzle, text: string) {
  const { canvas, ctx } = paper(1500, 2000);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1500, 2000);
  const { image, x, y } = fitted(puzzle, 1200);
  ctx.drawImage(image, 150 + x, (text ? 230 : 400) + y);
  if (!text) return canvas;
  ctx.fillStyle = '#222432';
  ctx.textBaseline = 'middle';
  writeLine(ctx, text, [750, 1680, 1200], 110, "'Space Grotesk'");
  return canvas;
}

const fullDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', dateStyle: 'long' });

const dailyLines = ({ number, day, score, streak, player }: DailyResult) => ({
  title: 'Daily No. ' + number,
  date: fullDate.format(Date.parse(day)),
  // One day is not a streak yet.
  result: score + ' of 1000' + (streak > 1 ? ` · ${streak}-day streak` : ''),
  player: player ?? '',
});

// Never the Daily's name, because a friend may not have solved it yet.
function drawDaily(puzzle: Puzzle, daily: DailyResult) {
  const { canvas, ctx } = paper(1500, 2000);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1500, 2000);
  const { image, x, y } = fitted(puzzle, 1300, daily.history);
  ctx.drawImage(image, 100 + x, 100 + y);
  const { title, date, result, player } = dailyLines(daily);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#222432';
  writeLine(ctx, title, [100, 1535, 1300], 120, "'Space Grotesk'", 'left');
  if (player) writeLine(ctx, player, [1400, 1850, 460], 64, "'Space Grotesk'", 'right');
  ctx.fillStyle = '#545c6c';
  writeLine(ctx, date, [100, 1665, 800], 58, "'DM Sans'", 'left');
  writeLine(ctx, 'Gradient Game', [1400, 1665, 460], 48, "'Space Grotesk'", 'right');
  writeLine(ctx, result, [100, 1850, player ? 800 : 1300], 64, "'DM Sans'", 'left');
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

function Picture({
  puzzle,
  view,
  daily,
}: {
  puzzle: Puzzle;
  view: 'daily' | 'card' | 'sticker';
  daily?: DailyResult | undefined;
}) {
  const place = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const [notice, setNotice] = useState('');
  const line = text.trim();
  const draw = useCallback(
    () =>
      daily
        ? drawDaily(puzzle, daily)
        : view === 'card'
          ? drawCard(puzzle, line)
          : drawSticker(puzzle),
    [puzzle, view, line, daily],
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
  const facts = daily && dailyLines(daily);
  const words = facts ? Object.values(facts).filter(Boolean).join(', ') : line;
  const item = { puzzle, history: [] };
  const named = (name: string) =>
    daily ? `gradient-game-daily-${daily.number}.png` : name.replace('.png', '-' + view + '.png');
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
        className={view === 'sticker' ? styles.sticker : `${styles.poster} ${styles.card}`}
        role="img"
        aria-label={title + (words && ': ' + words)}
      />
      {daily && <p>It shows the finished colors, also to friends who have not played yet.</p>}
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
export function Along({
  last,
  open,
  daily,
}: {
  last: View | null;
  open: (view: View) => void;
  daily: boolean;
}) {
  const row = useRef<HTMLButtonElement>(null);
  useEffect(() => row.current?.focus(), []);
  return (
    <Group title="Take it with you">
      <div className={styles.rows}>
        {(Object.keys(views) as View[])
          .filter((view) => daily || view !== 'daily')
          .map((view) => (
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
  daily,
  back,
}: {
  view: View;
  puzzle: Puzzle;
  daily: DailyResult | undefined;
  back: () => void;
}) {
  return (
    <>
      <Return onClick={back}>Back to Share</Return>
      {view === 'codes' ? (
        <Codes puzzle={puzzle} />
      ) : (
        <Picture puzzle={puzzle} view={view} daily={view === 'daily' ? daily : undefined} />
      )}
    </>
  );
}
