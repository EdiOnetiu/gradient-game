import { useRef, type ReactNode } from 'react';
import { Earned } from './Badges';
import { nameOfPuzzle } from './Gallery';
import { factsOf } from './engine/fingerprint';
import { chapterOf, chapters, isFinished, levelAfter, levelOf, openLevel } from './levels';
import { savedGame, type Artwork } from './progress';
import Poster from './Poster';
import Favorite from './Favorite';
import styles from './Game.module.css';
import Icon from './Icon';
import Share from './Share';
import type { Play } from './useGame';
import { Run } from './Week';

export const posterOf = ({ name, levels }: (typeof chapters)[number]) => ({
  title: name,
  line: `All ${levels.length} gradients restored`,
  puzzles: levels.map(({ puzzle }) => puzzle),
});

// Three things a fingerprint tells.
export function Print({ item: { puzzle, history } }: { item: Artwork }) {
  const { swaps, longest, busiest } = factsOf(history, puzzle.width);
  return (
    <section aria-label="Your fingerprint" className={styles.facets}>
      <h3>Your fingerprint</h3>
      <ul>
        {(
          [
            [swaps, swaps === 1 ? 'swap' : 'swaps'],
            [longest, (longest === 1 ? 'tile' : 'tiles') + ', your longest'],
            [busiest, (busiest === 1 ? 'swap' : 'swaps') + ', busiest tile'],
          ] as const
        ).map(([count, word], i) => (
          <li key={i}>
            <b>{count}</b> {word}
          </li>
        ))}
      </ul>
    </section>
  );
}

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
  const points = score ?? 0;
  const counted = moves === 1 ? '1 move' : moves + ' moves';
  return (
    <>
      {points === 1000 && <b>Perfect</b>}
      {title}
      <span>{about}</span>
      {play.fact && <span className={styles.story}>{play.fact}</span>}
      <span className={styles.spoken}>Score: {points} of 1000.</span>{' '}
      <span className={styles.spoken}>Restored in {counted}.</span>
      <span className={styles.points} aria-hidden="true">
        {points}
      </span>
      <span aria-hidden="true">of 1000 · {counted}</span>
      <span className={styles.score} aria-hidden="true">
        <span style={{ width: points / 10 + '%' }} />
      </span>
      {/* A replay names the best of before. */}
      {best !== undefined && <span>Best before: {best}</span>}
      {(daily || best !== undefined) && score !== null && score > (best ?? 0) && !saveFailed && (
        <small>{daily ? 'Daily best' : 'Personal best'}</small>
      )}
    </>
  );
}

export default function Victory({ play, fingerprint }: { play: Play; fingerprint: boolean }) {
  const { game, daily, dailyDay, zen, after, moves, score, perform, request } = play;
  const { puzzle, hints, undos } = game;
  const classic = play.mode === 'Classic';
  const earned = useRef<HTMLParagraphElement>(null);
  const level = classic ? levelOf(puzzle.id) : undefined;
  const next = classic ? levelAfter(puzzle.id, after.best) : undefined;
  // After a Daily the way leads on to Classic: an unfinished level, or else the next one.
  // Another tab may have changed the saved one, which also brings a new `after`.
  const unfinished = daily ? savedGame('Classic') : null;
  const onward = daily
    ? ((unfinished && levelOf(unfinished.puzzle.id)) ?? openLevel(after.best))
    : undefined;
  const chapter = level && chapterOf(level);
  // The last level of a chapter closes it.
  const closes = chapter?.levels.at(-1) === level && !!chapter && isFinished(chapter, after.best);
  return (
    <section aria-label="Completed puzzle" className={styles.finish}>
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
        ) : onward ? (
          <button
            className={styles.start}
            onClick={(e) => play.playLevel(onward.puzzle, e.currentTarget)}
          >
            <Icon name="play" />
            Classic · Level {onward.number}
          </button>
        ) : daily ? (
          <button
            className={styles.start}
            onClick={(e) => request('start', e.currentTarget, 'Zen')}
          >
            <Icon name="play" />
            New Zen gradient
          </button>
        ) : (
          <button className={styles.start} onClick={(e) => request('restart', e.currentTarget)}>
            <Icon name="play" />
            Play again
          </button>
        )}
      </div>
      <Share
        game={game}
        score={score}
        fingerprint={fingerprint}
        favorite={<Favorite play={play} id={puzzle.id} short />}
      >
        {play.mode !== 'Shared' && (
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
      {daily && after.solved.has(dailyDay) && (
        <>
          <Run summary={after} />
          <p>The next one arrives at midnight UTC</p>
        </>
      )}
      <Earned badges={play.earned} />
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
