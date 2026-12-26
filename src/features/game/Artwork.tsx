import { useEffect, useRef, useState } from 'react';
import { dailyTitle } from './daily';
import { arcsOf } from './engine/fingerprint';
import { isLocked, type Puzzle } from './engine/puzzleId';
import { type Artwork } from './saved/attempts';
import Icon from './Icon';
import styles from './Game.module.css';

// Keeps the signs at the end of a Hebrew or Arabic line in their place, and lets a line that is
// too long have smaller letters.
export function writeLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  [x, y, most]: readonly [number, number, number],
  size: number,
  font: string,
  align: 'left' | 'center' | 'right' = 'center',
) {
  const letters = (size: number) => (ctx.font = `600 ${size}px ${font}, sans-serif`);
  ctx.direction = /^\P{L}*[\p{Script=Hebrew}\p{Script=Arabic}]/u.test(text) ? 'rtl' : 'ltr';
  ctx.textAlign = align;
  letters(size);
  letters(Math.min(size, (size * most) / ctx.measureText(text).width));
  ctx.fillText(text, x, y, most);
}

export function paper(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable');
  return { canvas, ctx };
}

// The longer side is `pixels` wide. `drawn` lines are on it, the last one maybe in part.
export function artwork(
  { puzzle, history }: Artwork,
  pixels = 2400,
  drawn = history.length,
  canvas = document.createElement('canvas'),
) {
  const { width, height, colors } = puzzle;
  const side = pixels / Math.max(width, height);
  // Whole pixels keep seams out of boards that do not divide evenly.
  const edge = (cells: number) => Math.round(cells * side);
  canvas.width = edge(width);
  canvas.height = edge(height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable');
  colors.forEach((color, i) => {
    const col = i % width,
      row = Math.floor(i / width);
    ctx.fillStyle = 'rgb(' + color.join(',') + ')';
    ctx.fillRect(edge(col), edge(row), edge(col + 1) - edge(col), edge(row + 1) - edge(row));
  });
  if (!history.length) return canvas;
  ctx.scale(side, side);
  ctx.lineCap = 'round';
  arcsOf(history, width).forEach(({ x, y, u, v, midX, midY }, i) => {
    const part = Math.min(1, drawn - i);
    if (part <= 0) return;
    // The beginning of a curve is a curve of its own.
    const along = (from: number, to: number) => from + (to - from) * part;
    const [cx, cy] = [along(x, midX), along(y, midY)];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cx, cy, along(cx, along(midX, u)), along(cy, along(midY, v)));
    ctx.lineWidth = 0.043;
    ctx.strokeStyle = 'rgba(36,20,71,.27)';
    ctx.stroke();
    ctx.lineWidth = 0.022;
    ctx.strokeStyle = 'rgba(255,251,226,' + (0.72 + (0.28 * i) / history.length) + ')';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 0.044, 0, Math.PI * 2);
    ctx.fillStyle = '#fffae5';
    ctx.fill();
    if (part < 1) return;
    ctx.beginPath();
    ctx.arc(u, v, 0.082, 0, Math.PI * 2);
    ctx.lineWidth = 0.021;
    ctx.strokeStyle = '#fffae5';
    ctx.stroke();
  });
  return canvas;
}
export function filename({ puzzle, history }: Artwork, name = dailyTitle(puzzle) ?? puzzle.id) {
  return 'gradient-' + name + (history.length ? '-fingerprint' : '') + '.png';
}
// Without the Daily's name, because a friend may not have solved it yet.
export const sharedName = (item: Artwork) => filename(item, item.puzzle.id);
export const download = (item: Artwork) => saveCanvas(() => artwork(item), filename(item));
// Drawing can fail too, so it happens in here.
export function saveCanvas(draw: () => HTMLCanvasElement, name: string) {
  try {
    const a = document.createElement('a');
    a.download = name;
    a.href = draw().toDataURL('image/png');
    if (a.href === 'data:,') throw Error('PNG unavailable');
    a.click();
    return 'PNG requested.';
  } catch {
    return 'Could not create PNG.';
  }
}

// Resolves to a message for the player, or to nothing once shared or cancelled.
export async function shareCanvas(draw: () => HTMLCanvasElement, name: string, title: string) {
  try {
    // toBlob waits until the browser is idle, and by then it may refuse to share.
    const url = draw().toDataURL('image/png');
    if (url === 'data:,') throw Error('PNG unavailable');
    const blob = await (await fetch(url)).blob();
    const files = [new File([blob], name, { type: 'image/png' })];
    if (navigator.canShare({ files })) {
      await navigator.share({ files, title });
      return '';
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return '';
  }
  return 'Image sharing unavailable. Save the picture instead.';
}

// With `film` a fingerprint can draw itself again.
export function Preview({ item, film = false }: { item: Artwork; film?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { puzzle, history } = item;
  const [running, setRunning] = useState(false);
  useEffect(() => {
    const node = ref.current!;
    let frame = 0;
    try {
      const canvas = artwork({ puzzle, history }, 720, running ? 0 : undefined);
      node.replaceChildren(canvas);
      if (!running) return;
      const length = Math.min(3000, Math.max(1500, history.length * 500));
      let start: number | undefined;
      const draw = (now: number) => {
        start ??= now;
        const done = (now - start) / length;
        if (done >= 1) return setRunning(false);
        artwork({ puzzle, history }, 720, done * history.length, canvas);
        frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
    } catch {
      node.textContent = 'Preview unavailable.';
    }
    return () => cancelAnimationFrame(frame);
  }, [puzzle, history, running]);
  return (
    <>
      <div
        ref={ref}
        className={styles.print}
        role="img"
        aria-label={history.length ? 'Swap fingerprint' : 'Restored gradient'}
      />
      {film && history.length > 0 && (
        // It stays in place while the film runs, so that the focus does too.
        <button
          className={styles.watch}
          aria-label="Watch your swaps"
          aria-disabled={running}
          onClick={() => setRunning(true)}
        >
          <Icon name="play" />
        </button>
      )}
    </>
  );
}

// A small board. A sealed one shows only its locked tiles.
export function Snapshot({
  puzzle,
  board,
  sealed = false,
}: {
  puzzle: Puzzle;
  board: readonly number[];
  sealed?: boolean;
}) {
  const { width, height, colors } = puzzle;
  return (
    <span
      aria-hidden="true"
      className={styles.snapshot}
      style={{
        gridTemplateColumns: 'repeat(' + width + ',1fr)',
        aspectRatio: width + ' / ' + height,
      }}
    >
      {board.map((id, position) =>
        sealed && !isLocked(puzzle, position) ? (
          <i key={id} data-hidden />
        ) : (
          <i key={id} style={{ backgroundColor: 'rgb(' + colors[id]!.join(',') + ')' }} />
        ),
      )}
    </span>
  );
}
