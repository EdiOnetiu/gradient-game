import { Earned } from './Badges';
import { chapterOf, chapters, isDone, levelAfter, levelOf } from './levels';
import Favorite from './Favorite';
import styles from './Game.module.css';
import Icon from './Icon';
import Share from './Share';
import { Framed } from './Thumb';
import type { Play } from './useGame';
import Week from './Week';

// Spoken and shown in the live status line.
export function Result({ play }: { play: Play }) {
  const { mode, daily, zen, summary, game, moves, score, name, saveFailed } = play;
  const best = mode === 'Shared' ? undefined : summary.best[game.puzzle.id];
  if (zen) return 'Solved!';
  return (
    <>
      <strong>{score === 1000 ? 'Perfect gradient!' : 'Gradient restored!'}</strong>
      <span>
        Solved in {moves} {moves === 1 ? 'move' : 'moves'}! Score: {score}/1000
      </span>
      {name && <span>This gradient is called {name}.</span>}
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
  const level = classic ? levelOf(puzzle.id) : undefined;
  const next = classic ? levelAfter(puzzle.id, after.best) : undefined;
  const chapter = level && chapterOf(level);
  // The last level of a chapter closes it.
  const closes = chapter?.levels.at(-1) === level && chapter?.levels.every(isDone(after.best));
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
          <div className={styles.closing} aria-hidden="true">
            {chapter.levels.map(({ puzzle }) => (
              <Framed key={puzzle.id} puzzle={puzzle} />
            ))}
          </div>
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
            Next level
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
      <Earned badges={play.earned} />
      {daily && after.solved.has(dailyDay) && (
        <>
          <Week summary={after} />
          <p>A new gradient arrives at midnight UTC.</p>
        </>
      )}
      {zen ? (
        <p>
          {puzzle.width} × {puzzle.height}
        </p>
      ) : (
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
