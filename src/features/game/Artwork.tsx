import { useEffect, useRef } from 'react';
import { dailyTitle } from './daily';
import { isLocked, type Puzzle } from './engine/puzzleId';
import { type Artwork } from './progress';
import styles from './Game.module.css';

// The longer side is `pixels` wide.
export function artwork({ puzzle, history }: Artwork, pixels = 2400) {
  const { width, height, colors } = puzzle;
  const side = pixels / Math.max(width, height);
  // Whole pixels keep seams out of boards that do not divide evenly.
  const edge = (cells: number) => Math.round(cells * side);
  const canvas = document.createElement('canvas');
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
  history.forEach(([a, b], i) => {
    const x = (a % width) + 0.5,
      y = Math.floor(a / width) + 0.5;
    const u = (b % width) + 0.5,
      v = Math.floor(b / width) + 0.5;
    const dx = u - x,
      dy = v - y,
      len = Math.hypot(dx, dy);
    const bend = (0.34 + (0.32 * i) / history.length) / len;
    const midX = (x + u) / 2 - dy * bend,
      midY = (y + v) / 2 + dx * bend;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(midX, midY, u, v);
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
    ctx.beginPath();
    ctx.arc(u, v, 0.082, 0, Math.PI * 2);
    ctx.lineWidth = 0.021;
    ctx.strokeStyle = '#fffae5';
    ctx.stroke();
  });
  return canvas;
}
export function filename({ puzzle, history }: Artwork) {
  return (
    'gradient-' +
    (dailyTitle(puzzle) ?? puzzle.id) +
    (history.length ? '-fingerprint' : '') +
    '.png'
  );
}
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
export async function shareArtwork(item: Artwork, title: string) {
  try {
    // toBlob waits until the browser is idle, and by then it may refuse to share.
    const url = artwork(item).toDataURL('image/png');
    if (url === 'data:,') throw Error('PNG unavailable');
    const blob = await (await fetch(url)).blob();
    const files = [new File([blob], filename(item), { type: 'image/png' })];
    if (navigator.canShare({ files })) {
      await navigator.share({ files, title });
      return '';
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return '';
  }
  return 'Image sharing unavailable. Use Download PNG instead.';
}

export function Preview({ item }: { item: Artwork }) {
  const ref = useRef<HTMLDivElement>(null);
  const { puzzle, history } = item;
  useEffect(() => {
    const node = ref.current!;
    try {
      node.replaceChildren(artwork({ puzzle, history }, 720));
    } catch {
      node.textContent = 'Preview unavailable.';
    }
  }, [puzzle, history]);
  return (
    <div
      ref={ref}
      className={styles.print}
      role="img"
      aria-label={history.length ? 'Move fingerprint' : 'Restored gradient'}
    />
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
