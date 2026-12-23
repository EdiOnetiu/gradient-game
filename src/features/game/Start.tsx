import { Favorites, Snapshot } from './Artwork';
import { isSunday } from './engine/daily';
import { modes } from './engine/game';
import styles from './Game.module.css';
import { label, levels, type Play } from './useGame';
import Week, { Repair } from './Week';

// Shown above the board: a shared puzzle and the unfinished game.
export function Resume({ play }: { play: Play }) {
  const { saved, challenge, daily, summary, pending, request, resume, backToStart } = play;
  if (!saved && !challenge) return null;
  const savedDay = saved?.puzzle.day;
  const sealed = !!savedDay && isSunday(savedDay) && !summary.solved.has(savedDay);
  return (
    <div inert={pending !== null} className={styles.controls}>
      {challenge && (
        <button className={styles.start} onClick={(e) => request('challenge', e.currentTarget)}>
          Play shared {daily ? 'Daily' : 'puzzle'} · {label(challenge)}
        </button>
      )}
      {challenge && !saved && <button onClick={backToStart}>Back to start</button>}
      {saved && (
        <button className={styles.resume} onClick={resume}>
          <Snapshot puzzle={saved.puzzle} board={saved.board} sealed={sealed} />
          {challenge ? 'Keep my game · ' : 'Continue '}
          {saved.mode === 'Shared' ? 'shared puzzle' : saved.mode} {label(saved)}
        </button>
      )}
    </div>
  );
}

export default function Start({ play }: { play: Play }) {
  const { mode, daily, zen, setup, saved, summary, current, fact, startButton } = play;
  const { completedDaily, savedToday, solvedToday, noDaily, cornersOnly } = play;
  const { request, chooseMode, chooseSize } = play;
  const { width } = current.puzzle;
  const sizeBest = summary.bySize[width];
  const dailyAction = savedToday
    ? 'Restart Daily'
    : completedDaily
      ? 'Replay Daily'
      : 'Start Daily';
  const startLabel = daily ? dailyAction : (saved ? 'Start new ' : 'Start ') + mode;
  return (
    <>
      {fact && <p className={styles.description}>{fact}</p>}
      {setup && (
        <>
          {completedDaily && <Week summary={summary} />}
          <fieldset className={styles.difficulty}>
            <legend>Mode</legend>
            {modes.map((name) => (
              <label key={name}>
                <input
                  type="radio"
                  name="mode"
                  checked={mode === name}
                  onChange={() => chooseMode(name)}
                />
                <span>{name}</span>
              </label>
            ))}
          </fieldset>
          {!daily && (
            <fieldset className={styles.difficulty}>
              <legend>Difficulty</legend>
              {levels.map(([n, label]) => (
                <label key={n}>
                  <input
                    type="radio"
                    name="difficulty"
                    checked={width === n}
                    onChange={() => chooseSize(n)}
                  />
                  <span>
                    {label}
                    <small>
                      {n}×{n}
                    </small>
                  </span>
                </label>
              ))}
            </fieldset>
          )}

          <div className={styles.controls}>
            <button
              ref={startButton}
              aria-describedby={completedDaily ? 'completion mode-description' : 'mode-description'}
              className={!saved ? styles.start : undefined}
              disabled={noDaily}
              onClick={(e) => request('start', e.currentTarget)}
            >
              {startLabel}
            </button>
          </div>
          <p id="mode-description" className={styles.description}>
            {mode === 'Classic' && 'Use fewer swaps to score up to 1,000 points.'}
            {zen && 'Play at your own pace without a score or move counter.'}
            {daily && (
              <>
                {!completedDaily && 'A new puzzle for everyone each day at midnight UTC. '}
                Classic scoring applies.
                {cornersOnly && ' On Sundays you see only the corners until you start.'}
                {savedToday && ' Today’s puzzle is in progress. Use Continue to resume.'}
                {summary.last &&
                  !solvedToday &&
                  ' Last solved: ' + summary.last + '. Streak: ' + summary.streak + '.'}
              </>
            )}
          </p>
          {daily && !solvedToday && <Repair summary={summary} />}
          {mode === 'Classic' && sizeBest !== undefined && (
            <p className={styles.description}>
              Best on {label(current)}: {sizeBest}/1000
            </p>
          )}
          <Favorites />
        </>
      )}
    </>
  );
}
