import type { MouseEvent, ReactNode } from 'react';
import { Snapshot } from './Artwork';
import { chapterOf, levelOf, openLevel } from './levels';
import { createAfterglow } from './engine/afterglow';
import { isSunday } from './engine/daily';
import { sizes, type Choice } from './engine/generate';
import { openingOf, solutionOf } from './engine/puzzleId';
import styles from './Game.module.css';
import Icon from './Icon';
import Install from './Install';
import { cardButton, label, type Play } from './useGame';
import { Ended, Offer } from './Streak';
import Week, { Repair } from './Week';

type Mode = Play['mode'];

const levels: Record<Choice, string> = {
  '4x4': 'Easy',
  '4x6': 'Medium',
  '5x5': 'Medium',
  '6x6': 'Hard',
  '7x7': 'Hard',
  any: 'Random',
};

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
  const name = `${mode === 'Shared' ? 'shared puzzle' : mode} ${label(game)}`;
  // The date is already on the card.
  return (
    <button
      id={main ? cardButton(mode) : undefined}
      aria-label={main ? 'Continue ' + name : undefined}
      className={main ? styles.start : undefined}
      onClick={() => play.resume(mode)}
    >
      <Snapshot puzzle={game.puzzle} board={game.board} sealed={sealed} />
      <span>
        {children} {main ? mode : name}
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

// One line with one main button. A new game beside an unfinished one starts from a quiet link.
function Row({ play, mode }: { play: Play; mode: 'Classic' | 'Zen' | 'Shared' }) {
  const { saved, summary, freeSize, chooseSize, request, resume } = play;
  const game = saved[mode];
  const classic = mode === 'Classic';
  const open = classic ? openLevel(summary.best) : undefined;
  const level = classic && game ? levelOf(game.puzzle.id) : open;
  // Zen shows the gradient solved last, or the first one of the game.
  const [last] = summary.solves
    .filter((solve) => solve.mode === mode && !classic)
    .sort((a, b) => b.at - a.at);
  const target =
    game?.puzzle ??
    open?.puzzle ??
    last?.puzzle ??
    createAfterglow(freeSize === 'any' ? '4x4' : freeSize, 0);
  const board = game?.board ?? (open ? openingOf(target) : solutionOf(target));
  const about = level
    ? `${chapterOf(level).name} · ${level.number} of ${chapterOf(level).levels.length}`
    : classic && !game
      ? 'Every level solved'
      : mode === 'Zen'
        ? 'No score, no rush'
        : label(game!);
  const title = mode === 'Shared' ? 'Shared puzzle' : mode;
  const start = (e: MouseEvent<HTMLButtonElement>) => request('start', e.currentTarget, mode);
  return (
    <section aria-labelledby={mode} className={styles.row}>
      <Snapshot puzzle={target} board={board} />
      <div>
        <h2 id={mode}>{classic ? <a href="#classic">{title}</a> : title}</h2>
        <p id={'about-' + mode}>{about}</p>
      </div>
      <div className={styles.controls}>
        {(game || open || !classic) && (
          <button
            id={cardButton(mode)}
            aria-label={
              game
                ? `Continue ${mode === 'Shared' ? 'shared puzzle' : mode} ${label(game)}`
                : 'Start ' + mode
            }
            aria-describedby={'about-' + mode}
            className={styles.start}
            onClick={game ? () => resume(mode) : start}
          >
            {game ? 'Continue' : 'Start'}
          </button>
        )}
        {classic && !game && !open && (
          <a id={cardButton(mode)} className={styles.start} href="#classic">
            See levels
          </a>
        )}
        {mode === 'Shared' && (
          <button
            aria-label="Remove shared puzzle"
            className={styles.quiet}
            onClick={(e) => request('remove', e.currentTarget, mode)}
          >
            Remove
          </button>
        )}
        {game && mode === 'Zen' && (
          <button aria-label={'Start new ' + mode} className={styles.quiet} onClick={start}>
            Start new
          </button>
        )}
      </div>
      {mode === 'Zen' && (
        <fieldset className={styles.difficulty}>
          <legend>Size for a new Zen game</legend>
          {([...sizes, 'any'] as const).map((size) => (
            <label key={size}>
              <input
                type="radio"
                name="size"
                checked={freeSize === size}
                onChange={() => chooseSize(size)}
              />
              <span>
                {size === 'any' ? 'Any' : size.replace('x', '×')} <small>{levels[size]}</small>
              </span>
            </label>
          ))}
        </fieldset>
      )}
    </section>
  );
}

// The large Daily, then a row per mode. The children show today's Daily. The rules are in Help.
export default function Start({ play, children }: { play: Play; children: ReactNode }) {
  const { summary, saved, fact, noDaily, cornersOnly, pending } = play;
  const { completedDaily, savedToday, solvedToday, request } = play;
  const streak = !solvedToday && summary.streak > 0;
  const dailyAction = savedToday ? 'Restart' : completedDaily ? 'Replay' : 'Start';
  const days = (
    <a href="#me/calendar" className={styles.older}>
      <Icon name="calendar" />
      Older days
    </a>
  );
  // Below the week once solved, in one row with the older days.
  const controls = (
    <div className={styles.controls}>
      {savedToday && <Continue play={play} mode="Daily" main />}
      <button
        id={savedToday ? undefined : cardButton('Daily')}
        aria-describedby={completedDaily ? 'completion' : streak ? 'about-Daily' : undefined}
        className={savedToday || completedDaily ? styles.quiet : styles.start}
        disabled={noDaily}
        onClick={(e) => request('start', e.currentTarget, 'Daily')}
      >
        {dailyAction} Daily
      </button>
      {!savedToday && <Continue play={play} mode="Daily" />}
      {completedDaily && days}
    </div>
  );
  return (
    <div inert={pending !== null} className={styles.cards}>
      <section aria-labelledby="Daily" className={styles.daily}>
        <h2 id="Daily">Daily</h2>
        {children}
        {!completedDaily && controls}
        {fact && <p className={styles.description}>{fact}</p>}
        {completedDaily && <Week summary={summary} />}
        {cornersOnly && (
          <p className={styles.description}>On Sundays you see only the corners until you start.</p>
        )}
        {!solvedToday && <Repair summary={summary} />}
        <Ended summary={summary} />
        <Offer summary={summary} started={saved.Shared?.puzzle.id} />
        {completedDaily ? (
          controls
        ) : (
          <div className={styles.days}>
            {streak && (
              <p id="about-Daily" className={styles.completion}>
                <small>Streak: {summary.streak}</small>
              </p>
            )}
            {days}
          </div>
        )}
      </section>

      <Row play={play} mode="Classic" />
      <Row play={play} mode="Zen" />
      {saved.Shared && <Row play={play} mode="Shared" />}
      <Install tip hasSolves={summary.solves.length > 0} />
    </div>
  );
}
