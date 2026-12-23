import { useLayoutEffect, useRef } from 'react';
import Board from './Board';
import Confirm from './Confirm';
import styles from './Game.module.css';
import Playing, { Counts } from './Playing';
import { Placeholder, useScreen } from './Screens';
import Start, { Resume } from './Start';
import Tools from './Tools';
import { dimensions, useGame } from './useGame';
import Victory, { Result } from './Victory';

const dailyDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

export default function Game({ offline }: { offline: string }) {
  const devMode = import.meta.env.DEV && new URLSearchParams(location.search).get('dev') === '1';
  const play = useGame();
  const { options, challenge, current, phase, mode, daily, dailyDay, zen, entry, name } = play;
  const { completedDaily, pending, firstMovable, saveFailed, settingsFailed, coordinates } = play;
  const { puzzle, hint } = current;
  const title = mode === 'Shared' ? 'Shared puzzle' : mode;
  const status = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (phase === 'won') status.current?.scrollIntoView?.({ block: 'nearest' });
  }, [phase]);

  const screen = useScreen();
  // Leaving answers an open question with no.
  if (screen && pending) play.dismiss();
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(screen);
  useLayoutEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    (!screen && phase === 'playing' ? firstMovable : heading).current?.focus();
  }, [screen, phase, firstMovable]);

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
        heading={heading}
      />
      {screen ? (
        <>
          <Placeholder screen={screen} heading={heading} />
          {alert}
        </>
      ) : (
        <>
          {challenge && !daily && (
            <p className={styles.goal}>
              {title} · {dimensions(current)}
            </p>
          )}
          {phase === 'preview' && <Resume play={play} />}
          {daily ? (
            <p className={styles.goal}>
              {challenge ? 'Shared Daily' : 'Daily'} · {entry && `No. ${entry.number} · `}
              <time dateTime={dailyDay}>{dailyDate.format(Date.parse(dailyDay))} UTC</time> ·{' '}
              {dimensions(current)}
              {name && ' · ' + name}
            </p>
          ) : challenge ? null : phase === 'preview' ? (
            <p className={styles.goal}>Swap tiles to restore the gradient.</p>
          ) : (
            <p className={styles.goal}>
              {zen ? 'Zen · Take your time' : title} · {dimensions(current)}
            </p>
          )}
          {!zen && phase === 'playing' && <Counts play={play} />}

          <div inert={pending !== null} className={styles.layout}>
            {play.noDaily ? (
              <p>
                {play.date
                  ? 'No Daily for this date. Check the date on your device.'
                  : 'Checking the date…'}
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
            )}

            <div className={styles.panel}>
              {phase === 'preview' && <Start play={play} />}
              {phase === 'playing' && <Playing play={play} />}
            </div>
          </div>
          {alert}
          {devMode && (challenge || phase !== 'preview') && (
            <p className={styles.description}>Seed: {puzzle.id}</p>
          )}
          <p
            ref={status}
            role="status"
            aria-atomic="true"
            className={phase === 'won' ? styles.victory : styles.description}
          >
            {phase === 'won' ? <Result play={play} /> : play.message}
            {hint && ` Swap ${coordinates(hint[0])} with ${coordinates(hint[1])}.`}
          </p>

          {phase === 'won' && <Victory play={play} />}
          <Confirm play={play} />
        </>
      )}
    </main>
  );
}
