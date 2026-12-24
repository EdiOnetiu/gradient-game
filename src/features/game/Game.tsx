import { useLayoutEffect, useRef } from 'react';
import Board from './Board';
import { birthdayOf } from './birthdays';
import Chapters from './Chapters';
import { reasonFor } from './engine/reason';
import { levelOf } from './levels';
import Confirm from './Confirm';
import styles from './Game.module.css';
import Intro from './Intro';
import Me, { useScreen } from './Me';
import Playing, { Counts } from './Playing';
import Start, { Challenge } from './Start';
import Tools from './Tools';
import { dimensions, useGame } from './useGame';
import Victory, { Result } from './Victory';

const dailyDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

export default function Game({ offline }: { offline: string }) {
  const devMode = import.meta.env.DEV && new URLSearchParams(location.search).get('dev') === '1';
  const play = useGame();
  const { options, challenge, current, phase, mode, daily, dailyDay, zen, entry, name } = play;
  const { completedDaily, pending, firstMovable, saveFailed, settingsFailed, coordinates } = play;
  const { puzzle, hint } = current;
  const birthday = birthdayOf(puzzle.id);
  const title =
    mode !== 'Shared' ? mode : birthday ? 'Birthday · ' + birthday.name : 'Shared puzzle';
  const status = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (phase === 'won') status.current?.scrollIntoView?.({ block: 'nearest' });
  }, [phase]);

  const screen = useScreen();
  // Leaving answers an open question with no.
  if (pending && pending.screen !== location.hash) play.dismiss();
  const level = mode === 'Classic' ? levelOf(puzzle.id) : undefined;
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(screen);
  useLayoutEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    (screen === 'game' && phase === 'playing' ? firstMovable : heading).current?.focus();
  }, [screen, phase, firstMovable]);

  const dailyLine = daily && (
    <p className={styles.goal}>
      {!play.setup && (challenge ? 'Shared Daily · ' : 'Daily · ')}
      {entry && `No. ${entry.number} · `}
      <time dateTime={dailyDay}>
        {play.setup
          ? shortDate.format(Date.parse(dailyDay))
          : dailyDate.format(Date.parse(dailyDay)) + ' UTC'}
      </time>{' '}
      · {dimensions(current)}
      {name && (play.setup ? <br /> : ' · ')}
      {name}
    </p>
  );
  const board = play.noDaily ? (
    <p className={styles.waiting}>
      {play.date ? 'No Daily for this date. Check the date on your device.' : 'Checking the date…'}
    </p>
  ) : (
    <Board
      hint={hint}
      key={dimensions(current)}
      puzzle={puzzle}
      showNumbers={devMode}
      patterns={options.patterns && !completedDaily}
      cornersOnly={play.cornersOnly}
      board={current.board}
      selected={current.selected}
      phase={completedDaily ? 'won' : phase}
      firstMovable={firstMovable}
      onSelect={play.select}
    />
  );

  const alert = (saveFailed || settingsFailed) && (
    <p role="alert">
      This browser couldn’t save {saveFailed ? 'your progress' : 'your settings'}. Keep this tab
      open to continue.
    </p>
  );

  return (
    <main
      className={styles.container}
      data-theme={options.theme}
      data-reduced={options.reduced}
      data-phase={phase}
      data-mode={mode}
    >
      <Tools
        offline={offline}
        options={options}
        zen={zen}
        change={play.change}
        screen={screen}
        corners={play.profile.corners}
        refresh={play.reload}
        hasSolves={play.after.solves.length > 0}
        heading={heading}
      />
      {screen !== 'game' ? (
        <>
          {screen === 'me' ? (
            <Me heading={heading} play={play} />
          ) : (
            <Chapters heading={heading} play={play} />
          )}
          {alert}
        </>
      ) : play.intro && play.setup ? (
        <Intro play={play} />
      ) : (
        <>
          {challenge && !daily && (
            <p className={styles.goal}>
              {title} · {dimensions(current)}
            </p>
          )}
          {phase === 'preview' && <Challenge play={play} />}
          {play.setup ? (
            <Start play={play}>
              {dailyLine}
              {board}
            </Start>
          ) : (
            dailyLine ||
            (!challenge && (
              <p className={styles.goal}>
                {zen
                  ? 'Zen · Take your time'
                  : level
                    ? `Level ${level.number} · ${level.name}`
                    : title}{' '}
                · {dimensions(current)}
              </p>
            ))
          )}
          {!zen && phase === 'playing' && <Counts play={play} />}

          {!play.setup && (
            <div inert={pending !== null} className={styles.layout}>
              {board}
              {phase === 'playing' && (
                <div className={styles.panel}>
                  <Playing play={play} />
                </div>
              )}
            </div>
          )}
          {alert}
          {devMode && (challenge || phase !== 'preview') && (
            <p className={styles.description}>Seed: {puzzle.id}</p>
          )}
          <p
            ref={status}
            role="status"
            aria-atomic="true"
            className={
              phase === 'won' ? styles.victory : hint ? styles.description : styles.spoken // The board shows it.
            }
          >
            {phase === 'won' ? <Result play={play} /> : play.message}
            {hint && ` Swap ${coordinates(hint[0])} with ${coordinates(hint[1])}. `}
            {hint && reasonFor(puzzle, current.board, hint)}
          </p>

          {phase === 'won' && <Victory play={play} />}
        </>
      )}
      <Confirm play={play} />
    </main>
  );
}
