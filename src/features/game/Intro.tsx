import { useEffect, useRef, useState } from 'react';
import Board from './Board';
import { blendCorners } from './engine/gradient';
import { isSolved, swap } from './engine/puzzle';
import type { Puzzle } from './engine/puzzleId';
import styles from './Game.module.css';
import type { Play } from './useGame';

// Too small for a puzzle ID, because nobody shares or saves it.
const puzzle: Puzzle = {
  id: 'intro',
  width: 3,
  height: 3,
  colors: blendCorners(
    [
      [53, 35, 111],
      [218, 52, 102],
      [39, 193, 201],
      [255, 213, 114],
    ],
    3,
    3,
  )!,
  locks: 'corners',
  seed: 0,
};
// The top middle and the center traded places.
const opening = swap(
  puzzle.colors.map((_, id) => id),
  1,
  4,
);

// The first thing a new player sees. Restoring it opens the game.
export default function Intro({ play }: { play: Play }) {
  const [board, setBoard] = useState(opening);
  const [selected, setSelected] = useState<number | null>(null);
  const first = useRef<HTMLButtonElement>(null);
  const done = isSolved(board);
  const wrong = board.filter((id, i) => id !== i).length;
  const { finishIntro } = play;
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(finishIntro, 1100);
    return () => clearTimeout(timer);
  }, [done, finishIntro]);
  return (
    <section aria-label="First gradient" className={styles.intro}>
      <p role="status">
        {done
          ? 'That is the whole game.'
          : `${['Two', 'Three', 'Four', 'Five'][wrong - 2]} tiles are in the wrong place. Tap one, then ${wrong > 2 ? 'another' : 'the other'}.`}
        {selected !== null && (
          <span className={styles.spoken}>
            {' '}
            Selected row {Math.floor(selected / 3) + 1}, column {(selected % 3) + 1}.
          </span>
        )}
      </p>
      <Board
        hint={null}
        puzzle={puzzle}
        showNumbers={false}
        patterns={play.options.patterns}
        gapless={play.options.gapless}
        cornersOnly={false}
        board={board}
        selected={selected}
        phase={done ? 'won' : 'playing'}
        firstMovable={first}
        onSelect={(position, from = selected ?? undefined) => {
          setSelected(from === undefined ? position : null);
          if (from !== undefined && from !== position) setBoard(swap(board, from, position));
        }}
      />
      <button className={styles.skip} onClick={finishIntro}>
        {done ? 'Open the game' : 'Skip'}
      </button>
    </section>
  );
}
