import { useEffect, useRef, useState } from 'react';
import { artwork, saveCanvas } from './Artwork';
import type { Puzzle } from './engine/puzzleId';
import styles from './Game.module.css';
import Icon from './Icon';
import { Sheet } from './Sheet';

type Content = {
  title: string;
  line: string;
  puzzles: readonly Puzzle[];
  // Below the pictures, in the same order.
  names?: readonly string[];
};

// A sheet of paper with a title and every gradient, three across or more when there are many.
function draw({ title, line, puzzles, names }: Content, width: number) {
  const canvas = document.createElement('canvas');
  const columns = Math.max(3, Math.ceil(Math.sqrt(puzzles.length * 0.75)));
  const rows = Math.ceil(puzzles.length / columns);
  // In hundredths of the width.
  const margin = 8;
  const gap = 9 / columns;
  const cell = (100 - 2 * margin - (columns - 1) * gap) / columns;
  const label = names ? cell * 0.2 : 0;
  const top = line ? 27 : 21;
  const height = top + rows * (cell + label + gap) - gap + 14;
  canvas.width = width;
  canvas.height = Math.round((width * height) / 100);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable');
  ctx.scale(width / 100, width / 100);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 100, height);
  ctx.textAlign = 'center';
  const write = (
    text: string,
    y: number,
    size: number,
    color: string,
    font: string,
    x = 50,
    most = 100 - 2 * margin,
  ) => {
    ctx.fillStyle = color;
    ctx.font = `600 ${size}px ${font}, sans-serif`;
    ctx.fillText(text, x, y, most);
  };
  write(title, 14, 8, '#222432', "'Space Grotesk'");
  write(line, 20.5, 3.6, '#545c6c', "'DM Sans'");
  puzzles.forEach((puzzle, i) => {
    // A last row that is not full stands in the middle.
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, puzzles.length - row * columns);
    const left = 50 - (inRow * (cell + gap) - gap) / 2;
    const longer = Math.max(puzzle.width, puzzle.height);
    const [w, h] = [(cell * puzzle.width) / longer, (cell * puzzle.height) / longer];
    const y = top + row * (cell + label + gap);
    const x = left + (i % columns) * (cell + gap);
    ctx.drawImage(
      artwork({ puzzle, history: [] }, Math.ceil((cell * width) / 100)),
      x + (cell - w) / 2,
      y + (cell - h) / 2,
      w,
      h,
    );
    const name = names?.[i];
    if (name)
      write(name, y + cell * 1.14, cell * 0.105, '#545c6c', "'DM Sans'", x + cell / 2, cell);
  });
  write('Gradient Game', height - 5, 3, '#545c6c', "'Space Grotesk'");
  return canvas;
}

export default function Poster(props: Content) {
  const { title, line, puzzles } = props;
  const paper = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState('');
  // The same gradients can come in a new list.
  const ids = puzzles.map(({ id }) => id).join();
  const content = useRef(props);
  useEffect(() => {
    content.current = props;
  });
  useEffect(() => {
    const node = paper.current!;
    try {
      node.replaceChildren(draw(content.current, 1000));
    } catch {
      node.textContent = 'Preview unavailable.';
    }
  }, [title, line, ids]);
  return (
    <>
      <div
        ref={paper}
        className={styles.poster}
        role="img"
        aria-label={`Poster: ${title}${line && '. ' + line}`}
      />
      <div className={styles.controls}>
        <button
          onClick={() =>
            setNotice(
              saveCanvas(
                () => draw(content.current, 2400),
                'gradient-game-' + title.toLowerCase().replaceAll(' ', '-') + '.png',
              ),
            )
          }
        >
          <Icon name="download" />
          Save the poster
        </button>
      </div>
      <p aria-live="polite">{notice}</p>
    </>
  );
}

// A button that opens the poster.
export function PosterButton({ label, ...content }: Content & { label: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className={styles.quiet}
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        {label}
      </button>
      <Sheet title={content.title} dialog={dialog} onClose={() => setOpen(false)}>
        {open && <Poster {...content} />}
      </Sheet>
    </>
  );
}
