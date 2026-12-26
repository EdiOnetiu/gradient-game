import { useLayoutEffect, useReducer, useRef, useState } from 'react';
import { Preview } from './Artwork';
import Board from './Board';
import { birthdayOf } from './birthdays';
import Chapters from './Chapters';
import { reasonFor } from './engine/reason';
import { levelOf } from './levels/levels';
import Confirm from './Confirm';
import Icon from './Icon';
import styles from './Game.module.css';
import Intro from './Intro';
import Compare from './me/Compare';
import Me, { useScreen } from './me/Me';
import Playing, { Counts } from './Playing';
import Sides, { Print } from './Sides';
import Start, { Challenge } from './Start';
import Tools from './Tools';
import { useNewVersion } from './newVersion';
import type { Artwork } from './saved/attempts';
import { dimensions, useGame } from './useGame';
import Victory, { Result } from './Victory';

const dailyDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
const dayAndMonth = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});
const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' });
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' });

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
  // What can turn to its fingerprint: a win, or today's Daily on the start screen with its solve
  // from the gallery. Another one, or the same after leaving, starts with its gradient again.
  const [turned, setTurned] = useState<Artwork | null>(null);
  const today =
    completedDaily && screen === 'game'
      ? play.summary.gallery.find((piece) => piece.puzzle.id === puzzle.id)
      : undefined;
  const solved = phase === 'won' ? current : today;
  if (turned && turned !== solved) setTurned(null);
  const fingerprint = !!turned && turned === solved;

  // A game or a win waits below Me, and only the player says which game to keep if another tab has
  // saved one too.
  useNewVersion(phase === 'preview' && !challenge && !saveFailed && !settingsFailed);
  // Leaving answers an open question with no.
  if (pending && pending.screen !== location.hash) play.dismiss();
  const level = mode === 'Classic' ? levelOf(puzzle.id) : undefined;
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(screen);
  // Where the player left the win for another screen.
  const left = useRef({ game: play.game, place: 0 });
  const [, showWayBack] = useReducer((count: number) => count + 1, 0);
  useLayoutEffect(() => {
    if (shown.current === screen) return;
    const before = shown.current;
    shown.current = screen;
    if (phase === 'won' && before === 'game') {
      // The arrow of this page leads back to the win.
      history.replaceState({ win: true }, '');
      showWayBack();
    }
    const returns = phase === 'won' && screen === 'game' && left.current.game === play.game;
    const target = screen === 'game' && phase === 'playing' ? firstMovable : heading;
    target.current?.focus({ preventScroll: returns });
    if (returns) scrollTo(0, left.current.place);
  }, [screen, phase, firstMovable, play.game]);

  const size = dimensions(current);
  const day = Date.parse(dailyDay);
  // One strong line and what belongs to it.
  const [top, about] = daily
    ? [
        challenge ? 'Shared Daily' : 'Daily',
        <>
          {entry && `No. ${entry.number} · `}
          <time dateTime={dailyDay}>
            {phase === 'won' ? dayAndMonth.format(day) : dailyDate.format(day)}
          </time>{' '}
          · {size}
          {/* After a win the name is the title. */}
          {name && phase !== 'won' && ' · ' + name}
        </>,
      ]
    : zen
      ? ['Zen', 'Take your time · ' + size]
      : level
        ? [level.name, `Level ${level.number} · ${size}`]
        : [title, size];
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
      gapless={options.gapless}
      cornersOnly={play.cornersOnly}
      board={current.board}
      selected={current.selected}
      phase={completedDaily ? 'won' : phase}
      firstMovable={firstMovable}
      onSelect={play.select}
      perfect={play.score === 1000}
      arriving={play.arriving}
      settle={play.settle}
      turn={
        // One without swaps has no fingerprint.
        today &&
        today.history.length > 0 && (
          <button
            className={styles.reverse}
            aria-label="Fingerprint of today’s Daily"
            aria-pressed={fingerprint}
            onClick={() => setTurned(fingerprint ? null : today)}
          >
            <Icon name="turn" />
            Fingerprint
          </button>
        )
      }
    >
      {fingerprint && (
        <div className={styles.over}>
          <Preview item={turned} film={!today} />
        </div>
      )}
    </Board>
  );

  // Today's Daily as a page of a calendar.
  const page = play.setup && (
    <div className={styles.today}>
      <div>
        <h2 id="Daily">Daily</h2>
        {dailyDay && (
          <>
            <time dateTime={dailyDay}>
              <b>{new Date(day).getUTCDate()}</b> {monthName.format(day)}
            </time>
            <p>
              {weekday.format(day)} · {size}
            </p>
          </>
        )}
        {name && <p className={styles.known}>{name}</p>}
      </div>
      {board}
    </div>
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
      onClickCapture={(event) => {
        const { target } = event;
        const link = (target as Element).closest<HTMLAnchorElement>('a[href^="?"]');
        if (link && alert && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
          event.preventDefault();
          play.follow(link.href);
        }
        if (phase === 'won' && screen === 'game' && (target as Element).closest('a'))
          left.current = { game: play.game, place: scrollY };
      }}
      // Safari shows a focus ring in a sheet that a finger opened. Only the keyboard needs one.
      onPointerDownCapture={({ currentTarget }) => (currentTarget.dataset.pointer = '')}
      onKeyDownCapture={({ currentTarget }) => delete currentTarget.dataset.pointer}
    >
      <Tools
        offline={offline}
        options={options}
        change={play.change}
        screen={screen}
        home={screen === 'game' && play.setup ? undefined : play.goHome}
        corners={play.profile.corners}
        refresh={play.reload}
        heading={heading}
      />
      {screen !== 'game' ? (
        <>
          {screen === 'me' ? (
            <Me heading={heading} play={play} />
          ) : screen === 'compare' ? (
            <Compare heading={heading} play={play} />
          ) : (
            <Chapters heading={heading} play={play} />
          )}
          {alert}
        </>
      ) : play.intro && play.setup ? (
        <Intro play={play} />
      ) : (
        <>
          {!play.setup && phase !== 'won' && (
            <div className={styles.head}>
              <div className={styles.goal}>
                <h2>{top}</h2>
                <p>{about}</p>
              </div>
              {!zen && phase === 'playing' && <Counts play={play} />}
            </div>
          )}
          {phase === 'preview' && <Challenge play={play} />}
          {play.setup ? <Start play={play}>{page}</Start> : null}
          {!play.setup && (
            <div inert={pending !== null} className={styles.layout}>
              {board}
              {phase === 'won' && current.history.length > 0 && (
                <>
                  <Sides fingerprint={fingerprint} turn={(on) => setTurned(on ? current : null)} />
                  {fingerprint && <Print item={current} />}
                </>
              )}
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
            {phase === 'won' ? (
              <Result
                play={play}
                about={zen && !birthday ? size : level || daily ? about : top + ' · ' + size}
              />
            ) : (
              play.message
            )}
            {hint && ` Swap ${coordinates(hint[0])} with ${coordinates(hint[1])}. `}
            {hint && reasonFor(puzzle, current.board, hint)}
          </p>

          {phase === 'won' && <Victory play={play} fingerprint={fingerprint} />}
        </>
      )}
      <Confirm play={play} />
    </main>
  );
}
