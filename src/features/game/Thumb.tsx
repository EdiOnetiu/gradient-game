import type { ReactNode } from 'react';
import styles from './Game.module.css';
import type { Puzzle } from './engine/puzzleId';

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
