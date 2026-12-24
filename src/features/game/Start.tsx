import type { ReactNode } from 'react';
import { Favorites, Snapshot } from './Artwork';
import { createAfterglow } from './engine/afterglow';
import { isSunday } from './engine/daily';
import { solutionOf } from './engine/puzzleId';
import styles from './Game.module.css';
import { cardButton, label, levels, type Play } from './useGame';
import Week, { Repair } from './Week';

type Mode = Play['mode'];

function Continue({
  play,
  mode,
  main = false,
  children = 'Continue',
}: {
  play: Play;
  mode: Mode;
  main?: boolean;
  children?: ReactNode;
}) {
  const game = play.saved[mode];
  if (!game) return null;
  const { day } = game.puzzle;
  const sealed = !!day && isSunday(day) && !play.summary.solved.has(day);
  return (
    <button
      id={main ? cardButton(mode) : undefined}
      className={main ? styles.start : undefined}
      onClick={() => play.resume(mode)}
    >
      <Snapshot puzzle={game.puzzle} board={game.board} sealed={sealed} />
      <span>
        {children} {mode === 'Shared' ? 'shared puzzle' : mode} {label(game)}
      </span>
    </button>
  );
}

// Shown above the board of a link.
export function Challenge({ play }: { play: Play }) {
  const { challenge, daily, pending, request, backToStart } = play;
  if (!challenge) return null;
  return (
    <div inert={pending !== null} className={styles.controls}>
      <button className={styles.start} onClick={(e) => request('challenge', e.currentTarget)}>
        Play shared {daily ? 'Daily' : 'puzzle'} · {label(challenge)}
      </button>
      <Continue play={play} mode={challenge.mode}>
        Keep my game ·
      </Continue>
      <button onClick={backToStart}>Back to start</button>
    </div>
  );
}

function FreeCard({ play, mode }: { play: Play; mode: 'Classic' | 'Zen' }) {
  const { saved, summary, freeSize, request } = play;
  const game = saved[mode];
  const target = createAfterglow(freeSize, 0);
  const best = summary.bySize[freeSize];
  const level = levels.find(([n]) => n === freeSize)![1];
  const description = 'about-' + mode;
  return (
    <section aria-labelledby={mode} className={styles.card}>
      <h2 id={mode}>{mode}</h2>
      <p id={description} className={styles.description}>
        {mode === 'Classic'
          ? 'Use fewer swaps to score up to 1,000 points.'
          : 'Play at your own pace without a score or move counter.'}
        {mode === 'Classic' && best !== undefined && (
          <>
            {' '}
            <span>
              Best on {level}: {best}/1000
            </span>
          </>
        )}
      </p>
      <div className={styles.controls}>
        <Continue play={play} mode={mode} main />
        <button
          id={game ? undefined : cardButton(mode)}
          aria-describedby={description}
          className={game ? undefined : styles.start}
          onClick={(e) => request('start', e.currentTarget, mode)}
        >
          {!game && <Snapshot puzzle={target} board={solutionOf(target)} />}
          {game ? 'Start new' : 'Start'} {mode}
        </button>
      </div>
    </section>
  );
}

// One card per mode. The children show today's Daily.
export default function Start({ play, children }: { play: Play; children: ReactNode }) {
  const { summary, saved, fact, noDaily, cornersOnly, pending, freeSize, chooseSize } = play;
  const { completedDaily, savedToday, solvedToday, request } = play;
  const dailyAction = savedToday ? 'Restart' : completedDaily ? 'Replay' : 'Start';
  return (
    <div inert={pending !== null} className={styles.cards}>
      <section aria-labelledby="Daily" className={styles.daily}>
        <h2 id="Daily">Daily</h2>
        {children}
        <div className={styles.controls}>
          {savedToday && <Continue play={play} mode="Daily" main />}
          <button
            id={savedToday ? undefined : cardButton('Daily')}
            aria-describedby={completedDaily ? 'completion about-Daily' : 'about-Daily'}
            className={savedToday ? undefined : styles.start}
            disabled={noDaily}
            onClick={(e) => request('start', e.currentTarget, 'Daily')}
          >
            {dailyAction} Daily
          </button>
          {!savedToday && <Continue play={play} mode="Daily" />}
        </div>
        {fact && <p className={styles.description}>{fact}</p>}
        {completedDaily && <Week summary={summary} />}
        <p id="about-Daily" className={styles.description}>
          {!completedDaily && 'A new puzzle for everyone each day at midnight UTC. '}
          Classic scoring applies.
          {cornersOnly && ' On Sundays you see only the corners until you start.'}
          {summary.last &&
            !solvedToday &&
            ' Last solved: ' + summary.last + '. Streak: ' + summary.streak + '.'}
        </p>
        {!solvedToday && <Repair summary={summary} />}
      </section>

      <fieldset className={styles.difficulty}>
        <legend>Difficulty for Classic and Zen</legend>
        {levels.map(([n, label]) => (
          <label key={n}>
            <input
              type="radio"
              name="difficulty"
              checked={freeSize === n}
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
      <FreeCard play={play} mode="Classic" />
      <FreeCard play={play} mode="Zen" />
      {saved.Shared && (
        <section aria-labelledby="Shared" className={styles.card}>
          <h2 id="Shared">Shared puzzle</h2>
          <div className={styles.controls}>
            <Continue play={play} mode="Shared" main />
          </div>
        </section>
      )}
      <Favorites />
    </div>
  );
}
