import Favorite from './Favorite';
import styles from './Game.module.css';
import Icon from './Icon';
import Share from './Share';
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
  const { game, daily, dailyDay, zen, after, fact, moves, target, score, perform, request } = play;
  const { puzzle, hints, undos } = game;
  return (
    <section aria-label="Completed puzzle" className={styles.finish}>
      {fact && <p>{fact}</p>}
      <div className={styles.controls}>
        <button className={styles.start} onClick={(e) => request('restart', e.currentTarget)}>
          <Icon name="play" />
          Play again
        </button>
        {!daily && (
          <button onClick={(e) => request('shuffle', e.currentTarget)}>
            <Icon name="shuffle" />
            New puzzle
          </button>
        )}
        <button onClick={() => perform('leave')}>
          <Icon name="home" />
          Back to start
        </button>
      </div>
      {daily && after.solved.has(dailyDay) && (
        <>
          <Week summary={after} />
          <p>A new gradient arrives at midnight UTC.</p>
        </>
      )}
      {zen ? (
        <p>
          Afterglow · {puzzle.width} × {puzzle.height}
        </p>
      ) : (
        <details>
          <summary>Score breakdown</summary>
          <p>
            Minimum: {target} · Moves: {moves} · Hints: {hints} · Undos: {undos}
          </p>
          <p>
            {moves} moves + {hints * 2} hint cost + {undos} undone = {moves + hints * 2 + undos}{' '}
            counted swaps.
          </p>
          <p>
            {target} ÷ {moves + hints * 2 + undos} × 1000 = {score} points, rounded.
          </p>
        </details>
      )}
      <Share game={game} score={score} favorite={<Favorite play={play} id={puzzle.id} />} />
    </section>
  );
}
