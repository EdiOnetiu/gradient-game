import { useRef, type ReactNode } from 'react';
import { Earned } from './Badges';
import { nameOfPuzzle } from './Gallery';
import { chapterOf, chapters, isFinished, levelAfter, levelOf } from './levels';
import Poster from './Poster';
import Favorite from './Favorite';
import styles from './Game.module.css';
import Icon from './Icon';
import Share from './Share';
import type { Play } from './useGame';
import Week from './Week';

function Meter({ label, score }: { label: string; score: number }) {
  return (
    <span className={styles.meter}>
      <span className={styles.spoken}>
        {label}: {score} of 1000.
      </span>
      <span aria-hidden="true">{label}</span>
      <span className={styles.score} aria-hidden="true">
        <span style={{ width: score / 10 + '%' }} />
      </span>
      <span aria-hidden="true">
        <b>{score}</b> / 1000
      </span>
    </span>
  );
}

export const posterOf = ({ name, levels }: (typeof chapters)[number]) => ({
  title: name,
  line: `All ${levels.length} gradients restored`,
  puzzles: levels.map(({ puzzle }) => puzzle),
});

// Spoken and shown in the live status line.
export function Result({ play, about }: { play: Play; about: ReactNode }) {
  const { mode, daily, zen, summary, game, moves, score, saveFailed } = play;
  const best = mode === 'Shared' ? undefined : summary.best[game.puzzle.id];
  const title = <strong>{play.name ?? nameOfPuzzle(game.puzzle, play.after.names)}</strong>;
  if (zen)
    return (
      <>
        <span className={styles.spoken}>Solved! </span>
        {title}
        <span>{about}</span>
      </>
    );
  return (
    <>
      {title}
      <span>{about}</span>
      <span>
        Restored in {moves} {moves === 1 ? 'move' : 'moves'}
      </span>
      <Meter label="Score" score={score ?? 0} />
      {/* A replay stands beside the best of before. */}
      {best !== undefined && <Meter label="Best before" score={best} />}
      {score === 1000 && <small>Perfect gradient!</small>}
      {(daily || best !== undefined) && score !== null && score > (best ?? 0) && !saveFailed && (
        <small>{daily ? 'Daily best' : 'Personal best'}</small>
      )}
    </>
  );
}

export default function Victory({ play }: { play: Play }) {
  const { game, daily, dailyDay, zen, after, fact, moves, score, perform, request } = play;
  const { puzzle, hints, undos } = game;
  const classic = play.mode === 'Classic';
  const earned = useRef<HTMLParagraphElement>(null);
  const level = classic ? levelOf(puzzle.id) : undefined;
  const next = classic ? levelAfter(puzzle.id, after.best) : undefined;
  const chapter = level && chapterOf(level);
  // The last level of a chapter closes it.
  const closes = chapter?.levels.at(-1) === level && !!chapter && isFinished(chapter, after.best);
  return (
    <section aria-label="Completed puzzle" className={styles.finish}>
      {fact && <p>{fact}</p>}
      {chapter && closes && (
        <>
          <p>
            <strong>
              {chapter === chapters.at(-1)
                ? `You finished ${chapter.name}, the last chapter.`
                : `You finished ${chapter.name}.`}
            </strong>
          </p>
          <p ref={earned} tabIndex={-1} aria-live="polite">
            {play.profile.title === chapter.id ? (
              `${chapter.title} stands below your name now.`
            ) : (
              <>
                You earned the title <b>{chapter.title}</b>.{' '}
                <button
                  className={styles.quiet}
                  onClick={() => {
                    // The button goes away, and the focus must not go with it.
                    earned.current?.focus();
                    play.changeProfile({ title: chapter.id });
                  }}
                >
                  Use it
                </button>
              </>
            )}
          </p>
        </>
      )}
      <div className={styles.controls}>
        {zen ? (
          <button className={styles.start} onClick={(e) => request('start', e.currentTarget)}>
            <Icon name="play" />
            New gradient
          </button>
        ) : next ? (
          <button
            className={styles.start}
            onClick={(e) => request('start', e.currentTarget, 'Classic', next.puzzle)}
          >
            <Icon name="play" />
            {closes ? 'Next chapter' : 'Next level'}
          </button>
        ) : classic ? (
          <a className={styles.start} href="#classic">
            See all levels
          </a>
        ) : (
          <button className={styles.start} onClick={(e) => request('restart', e.currentTarget)}>
            <Icon name="play" />
            Play again
          </button>
        )}
      </div>
      <Share game={game} score={score} favorite={<Favorite play={play} id={puzzle.id} short />}>
        {(zen || classic) && (
          <button aria-label="Play again" onClick={(e) => request('restart', e.currentTarget)}>
            <Icon name="restart" />
            Again
          </button>
        )}
        {play.mode === 'Shared' && (
          <button aria-label="Shuffle again" onClick={(e) => request('shuffle', e.currentTarget)}>
            <Icon name="shuffle" />
            Shuffle
          </button>
        )}
        <button aria-label="Back to start" onClick={() => perform('leave')}>
          <Icon name="home" />
          Start
        </button>
      </Share>
      {chapter && closes && <Poster {...posterOf(chapter)} />}
      <Earned badges={play.earned} />
      {daily && after.solved.has(dailyDay) && (
        <>
          <Week summary={after} />
          <p>A new gradient arrives at midnight UTC.</p>
        </>
      )}
      {!zen && (
        <details>
          <summary>Score breakdown</summary>
          <p>
            {moves} moves + {hints * 2} hint cost + {undos} undone = {moves + hints * 2 + undos}{' '}
            counted swaps.
          </p>
          <p>Fewer counted swaps bring more points, up to 1,000.</p>
        </details>
      )}
    </section>
  );
}
