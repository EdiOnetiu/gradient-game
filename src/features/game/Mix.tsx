import { useLayoutEffect, useRef, useState } from 'react';
import type { Size } from './engine/generate';
import { ownPuzzle } from './engine/own';
import type { Puzzle } from './engine/puzzleId';
import styles from './Game.module.css';
import Icon from './Icon';
import { Return, Sheet } from './Sheet';
import { cornersOf } from './storage';
import { Framed } from './Thumb';

type Named = { puzzle: Puzzle; name: string };

// Two corners of each, because the average of two colors often turns gray.
function mixOf(first: Puzzle, second: Puzzle, seed: number) {
  const [a, b] = [first, second].map(({ id }) => cornersOf(id).match(/.{6}/g)!);
  const corners = [a![0]!, b![1]!, b![2]!, a![3]!];
  const puzzle = ownPuzzle(corners, `${first.width}x${first.height}` as Size, seed);
  return { puzzle, moved: puzzle && cornersOf(puzzle.id) !== corners.join('') };
}

function Mixed({ first, second, back }: { first: Named; second: Named; back: () => void }) {
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 32));
  const { puzzle, moved } = mixOf(first.puzzle, second.puzzle, seed);
  return (
    <>
      <Return onClick={back}>Choose another</Return>
      <div className={styles.mix}>
        <div role="img" aria-label={first.name + ' and ' + second.name}>
          <span>
            <Framed puzzle={first.puzzle} />
          </span>
          +
          <span>
            <Framed puzzle={second.puzzle} />
          </span>
        </div>
        {puzzle && (
          <>
            <Icon name="down" />
            <div role="img" aria-label="The new gradient">
              <Framed puzzle={puzzle} />
            </div>
            <div className={styles.controls}>
              <a className={styles.start} href={'?puzzle=' + puzzle.id}>
                <Icon name="play" />
                Play it
              </a>
            </div>
          </>
        )}
      </div>
      <p aria-live="polite">
        {puzzle
          ? moved && 'Some colors were changed, so every tile looks different.'
          : 'Together these two make tiles look alike. Choose another one.'}
      </p>
    </>
  );
}

function Choices({ first, others }: { first: Named; others: readonly Named[] }) {
  const [second, setSecond] = useState<Named | null>(null);
  const last = useRef('');
  if (second) return <Mixed first={first} second={second} back={() => setSecond(null)} />;
  return (
    <ul className={styles.gallery}>
      {others.map((other) => (
        <li key={other.puzzle.id}>
          <button
            ref={(node) => {
              // Coming back returns to the one chosen before.
              if (!node || other.puzzle.id !== last.current) return;
              last.current = '';
              node.focus();
            }}
            onClick={() => {
              last.current = other.puzzle.id;
              setSecond(other);
            }}
          >
            <Framed puzzle={other.puzzle} />
            {other.name}
          </button>
        </li>
      ))}
    </ul>
  );
}

// Makes a new gradient of an opened piece and another one from the gallery.
export default function Mix({
  close,
  ...pair
}: Parameters<typeof Choices>[0] & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => dialog.current!.showModal(), []);
  return (
    <Sheet title="Mix with" dialog={dialog} onClose={close}>
      <Choices {...pair} />
    </Sheet>
  );
}
