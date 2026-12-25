import type { ReactNode } from 'react';
import styles from './Game.module.css';
import { arcsOf } from './engine/fingerprint';
import type { Puzzle } from './engine/puzzleId';
import type { Artwork } from './saved/attempts';

// One pixel per tile, scaled up by CSS.
function paint(
  canvas: HTMLCanvasElement | null,
  { width, colors }: Puzzle,
  board?: readonly number[],
) {
  const context = canvas?.getContext('2d');
  if (!context) return;
  colors.forEach((color, i) => {
    context.fillStyle = 'rgb(' + (board ? colors[board[i]!]! : color).join(',') + ')';
    context.fillRect(i % width, Math.floor(i / width), 1, 1);
  });
}

// The gradient, or the given board.
export function Thumb({
  puzzle,
  board,
}: {
  puzzle: Puzzle;
  board?: readonly number[] | undefined;
}) {
  const { width, height } = puzzle;
  return (
    <canvas
      ref={(canvas) => paint(canvas, puzzle, board)}
      width={width}
      height={height}
      aria-hidden="true"
    />
  );
}

// The arcs of a fingerprint for a small picture: thicker, and without dots and rings.
export function Lines({ item: { puzzle, history } }: { item: Artwork }) {
  const { width, height } = puzzle;
  const d = arcsOf(history, width)
    .map(
      ({ x, y, midX, midY, u, v }) => `M${x} ${y}Q${midX.toFixed(2)} ${midY.toFixed(2)} ${u} ${v}`,
    )
    .join('');
  return (
    <svg className={styles.lines} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={d} />
      <path d={d} />
    </svg>
  );
}

// A small drawing of a board. Without colors only its shape.
export function Mini({
  width,
  height,
  colors,
}: Pick<Puzzle, 'width' | 'height'> & { colors?: Puzzle['colors'] | undefined }) {
  return (
    <svg className={styles.mini} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {Array.from({ length: width * height }, (_, i) => (
        <rect
          key={i}
          x={(i % width) + 0.07}
          y={Math.floor(i / width) + 0.07}
          width="0.86"
          height="0.86"
          rx="0.16"
          fill={colors ? 'rgb(' + colors[i]!.join(',') + ')' : 'currentColor'}
        />
      ))}
    </svg>
  );
}

// A Thumb in a square place. Its box is the drawn picture, so children sit on that.
export function Framed({
  children,
  ...picture
}: Parameters<typeof Thumb>[0] & { children?: ReactNode }) {
  const { width, height } = picture.puzzle;
  return (
    <span className={styles.framed} style={{ width: (100 * width) / height + '%' }}>
      <Thumb {...picture} />
      {children}
    </span>
  );
}
