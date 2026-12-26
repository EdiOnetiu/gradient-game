import type { RefObject } from 'react';
import { chapters, isDone, openLevel, type Level } from './levels/levels';
import { BackToGame } from './me/Me';
import { openingOf } from './engine/puzzleId';
import styles from './Game.module.css';
import { Dots } from './Dots';
import Icon from './Icon';
import { Framed } from './Thumb';
import type { Play } from './useGame';
import { PosterButton } from './Poster';
import { posterOf } from './Victory';

function Tile({
  level,
  play,
  open,
  needs,
}: {
  level: Level;
  play: Play;
  open: boolean;
  needs: string;
}) {
  const { name, number, puzzle } = level;
  const score = play.after.best[puzzle.id];
  if (score === undefined && !open)
    return (
      <p>
        <span className={styles.locked} aria-hidden="true">
          {number}
          <Icon name="lock" />
        </span>
        Level {number}
        <span className={styles.spoken}>, locked. {needs} to open it.</span>
      </p>
    );
  const marks = play.after.marks.get(puzzle.id) ?? [];
  const [, calm, perfect] = marks;
  const state =
    score === undefined
      ? 'next'
      : perfect
        ? 'perfect'
        : `solved, best ${score}${calm ? ', without hints' : ''}`;
  return (
    <button
      aria-label={`${name}, level ${number}, ${state}`}
      data-next={open || undefined}
      onClick={(e) => play.playLevel(puzzle, e.currentTarget)}
    >
      <Framed puzzle={puzzle} board={open ? openingOf(puzzle) : undefined} />
      {name}
      {score !== undefined && <Dots reached={marks} />}
    </button>
  );
}

export default function Chapters({
  heading,
  play,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  play: Play;
}) {
  const { best } = play.after;
  const next = openLevel(best);
  return (
    <section className={styles.chapters}>
      <BackToGame phase={play.phase} />
      <h2 ref={heading} tabIndex={-1}>
        Classic
      </h2>
      <p>{next ? 'Solve a level to open the next one.' : 'You solved every level.'}</p>
      {chapters.map(({ name, levels }, i) => {
        const done = levels.filter(isDone(best)).length;
        const before = 'Finish ' + chapters[i - 1]?.name;
        if (!done && !levels.includes(next!))
          return (
            <h3 key={name} className={styles.closed}>
              {name}
              <span className={styles.spoken}>, locked. {before} to open it.</span>
              <Icon name="lock" />
            </h3>
          );
        return (
          <section key={name} aria-label={name}>
            <h3>
              {name}
              <span>
                {done} of {levels.length}
              </span>
            </h3>
            <ol className={styles.gallery}>
              {levels.map((level) => (
                <li key={level.puzzle.id}>
                  <Tile
                    level={level}
                    play={play}
                    open={level === next}
                    needs={level.number > 1 ? 'Solve level ' + (level.number - 1) : before}
                  />
                </li>
              ))}
            </ol>
            {done === levels.length && (
              <p>
                <PosterButton label="See the poster" {...posterOf(chapters[i]!)} />
              </p>
            )}
          </section>
        );
      })}
    </section>
  );
}
