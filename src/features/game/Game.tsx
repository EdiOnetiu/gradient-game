import { minimumMoves, classicScore } from './engine/classic';
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useState,
  useReducer,
  useRef,
  useSyncExternalStore,
} from 'react';
import { checkedDay, today, watchClock } from './clock';
import { dailyOn } from './daily';
import { isSunday } from './engine/daily';
import { beginAttempt, gameReducer, initialState, modes } from './engine/game';
import {
  challengeFromUrl,
  loadAttempt,
  saveAttempt,
  waitingAttempt,
  preferences,
  savePreferences,
  preferredSize,
  saveSize,
  records,
  syncProgress,
} from './progress';
import styles from './Game.module.css';
import Tools, { Sheet } from './Tools';
import Icon from './Icon';
import Share from './Share';
import { isLocked, openingOf, solutionOf } from './engine/puzzleId';
import Board from './Board';
import { Favorites } from './Artwork';

const levels = [
  [4, 'Easy'],
  [5, 'Medium'],
  [6, 'Hard'],
] as const;

type Attempt = typeof initialState;

function dimensions({ puzzle }: Attempt) {
  return `${puzzle.width}×${puzzle.height}`;
}

function label(game: Attempt) {
  const { width, height, day } = game.puzzle;
  const level = levels.find(([n]) => n === width && n === height);
  return day ?? (game.mode === 'Shared' ? undefined : level?.[1]) ?? dimensions(game);
}

const warning = {
  restart: 'Restart this puzzle?',
  shuffle: 'Shuffle a new puzzle?',
  reset: 'Return to the start screen?',
};
type DiscardAction = 'challenge' | 'start' | keyof typeof warning;

const dailyDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

export default function Game({ offline }: { offline: string }) {
  const devMode = import.meta.env.DEV && new URLSearchParams(location.search).get('dev') === '1';
  const [options, setOptions] = useState(preferences);
  const [saveFailed, setSaveFailed] = useState(false);
  const [settingsFailed, setSettingsFailed] = useState(false);
  const more = useRef<HTMLDialogElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  const { patterns } = options;
  const [freeSize, setFreeSize] = useState(preferredSize);
  const [challenge, setChallenge] = useState(() =>
    challengeFromUrl(new URL(location.href), today()),
  );
  const [saved, setSaved] = useState(loadAttempt);
  const [pending, setPending] = useState<DiscardAction | null>(null);
  const [game, dispatch] = useReducer(gameReducer, freeSize, (size) =>
    gameReducer(initialState, { type: 'difficulty', size }),
  );
  const { phase } = game;
  const setup = phase === 'preview' && !challenge;
  const [summary, setSummary] = useState(() => records(today()));
  const date = useSyncExternalStore(watchClock, checkedDay);
  // A device set ahead may have opened a future day before the site was asked.
  const tooEarly = (attempt: Attempt | null) => !!date && (attempt?.puzzle.day ?? '') > date;
  if (date && date !== summary.today) {
    setSummary(records(date));
    // A saved Daily may have reached its day, or turn out to be early.
    if (phase === 'preview' || tooEarly(game)) setSaved(loadAttempt());
  }
  if (tooEarly(challenge)) setChallenge(null);
  if (tooEarly(game)) dispatch({ type: 'reset' });
  const { mode } = challenge ?? game;
  const daily = mode === 'Daily';
  const dailyDay = daily ? ((challenge ?? game).puzzle.day ?? summary.today) : '';
  const entry = useMemo(() => (dailyDay && date ? dailyOn(dailyDay) : null), [dailyDay, date]);
  const current =
    setup && entry
      ? { ...game, puzzle: entry.puzzle, board: solutionOf(entry.puzzle) }
      : (challenge ?? game);
  const { puzzle, board, selected, history, hint, hints, undos } = current;
  const title = mode === 'Shared' ? 'Shared puzzle' : mode;
  const noDaily = setup && daily && !entry;
  const revealed = phase === 'won' || summary.solved.has(dailyDay);
  const name = revealed ? entry?.name : undefined;
  const fact = revealed ? entry?.fact : undefined;
  const savedDay = saved?.puzzle.day;
  const sealed = !!savedDay && isSunday(savedDay) && !summary.solved.has(savedDay);
  const cornersOnly = phase === 'preview' && !revealed && !!entry?.cornersOnly;
  const solvedToday = summary.solved.has(summary.today);
  const completedDaily = setup && daily && solvedToday;
  const savedToday = daily && saved?.puzzle.day === summary.today;
  const dailyAction = savedToday
    ? 'Restart Daily'
    : completedDaily
      ? 'Replay Daily'
      : 'Start Daily';
  const startLabel = daily ? dailyAction : (saved ? 'Start new ' : 'Start ') + mode;
  const replaceQuestion =
    pending === 'challenge'
      ? `Replace your saved game with this shared ${daily ? 'Daily' : 'puzzle'}?`
      : savedToday
        ? 'Restart today’s Daily and replace your saved progress?'
        : `Replace your saved game with a new ${mode} game?`;
  const best = mode === 'Shared' ? undefined : summary.best[puzzle.id];
  const shownBest = daily ? best : summary.bySize[puzzle.width];
  const zen = mode === 'Zen';
  const moves = history.length;
  const target = zen ? 0 : minimumMoves(openingOf(puzzle));
  const score = phase === 'won' && !zen ? classicScore(target, moves, undos, hints) : null;
  // Only a change of the game saves, so changing a setting after a victory records nothing twice.
  const sync = useEffectEvent(() => syncProgress(game, patterns, setSaveFailed));
  useEffect(() => sync(), [game]);
  const status = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (phase === 'won') status.current?.scrollIntoView?.({ block: 'nearest' });
  }, [phase]);

  const firstMovable = useRef<HTMLButtonElement>(null);
  const [message, setMessage] = useState('');
  const trigger = useRef<HTMLButtonElement | null>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const focusAfter = useRef<HTMLButtonElement | 'board' | 'start' | null>(null);

  useLayoutEffect(() => {
    if (pending) {
      if (!confirm.current?.open) confirm.current?.showModal();
      cancelButton.current?.focus();
    } else if (focusAfter.current === 'board') firstMovable.current?.focus();
    else if (focusAfter.current === 'start') startButton.current?.focus();
    else focusAfter.current?.focus();
    focusAfter.current = null;
  });

  function request(action: DiscardAction, button: HTMLButtonElement) {
    let atRisk = phase === 'playing' && moves > 0;
    if (action === 'start' || action === 'challenge') {
      // Another tab may have saved or finished a game since this page loaded.
      const latest = loadAttempt();
      setSaved(latest);
      atRisk = latest !== null;
    }
    if (atRisk) {
      trigger.current = button;
      setPending(action);
    } else perform(action);
  }

  function cancel() {
    confirm.current?.close();
    focusAfter.current = trigger.current;
    setPending(null);
  }

  function clearChallenge() {
    if (!challenge) return;
    const url = new URL(location.href);
    url.searchParams.delete('daily');
    url.searchParams.delete('puzzle');
    window.history.replaceState(null, '', url);
    setChallenge(null);
  }

  // A Daily started early that still waits behind another saved game goes on where it stopped.
  const kept = (day: string | undefined) => (day ? waitingAttempt(day) : null);

  function perform(action: DiscardAction | 'undo') {
    confirm.current?.close();
    more.current?.close();
    setPending(null);
    if (action === 'reset') {
      setSaveFailed(!saveAttempt(initialState));
      setSaved(loadAttempt());
    }
    if (action === 'reset' || phase === 'won') setSummary(records(today()));
    if (action === 'start' || action === 'challenge') {
      setSaved(null);
      clearChallenge();
    }
    if (action === 'challenge') {
      if (challenge) {
        const attempt =
          kept(challenge.puzzle.day) ?? beginAttempt(challenge.mode, challenge.puzzle, today());
        dispatch({ type: 'continue', attempt });
        focusAfter.current = 'board';
        setMessage('Challenge started.');
      }
      return;
    }
    if (action === 'start' && daily) {
      const next = dailyOn(today());
      if (!next) return setSummary(records(today()));
      const attempt = kept(next.puzzle.day);
      dispatch(attempt ? { type: 'continue', attempt } : { type: 'daily', puzzle: next.puzzle });
    } else if (action === 'start' || action === 'shuffle') {
      dispatch({ type: action, seed: Math.floor(Math.random() * 2 ** 32) });
    } else dispatch({ type: action, today: today() });
    if (action === 'reset' && mode === 'Shared') dispatch({ type: 'difficulty', size: freeSize });
    setMessage(
      {
        start: 'Game started.',
        shuffle: zen ? 'Shuffled.' : 'Shuffled. No moves yet.',
        reset: 'Reset to preview.',
        restart: 'Restarted from the opening.',
        undo: zen ? 'Undone.' : `Undone. Total moves: ${moves - 1}.`,
      }[action],
    );
    focusAfter.current = action === 'reset' ? 'start' : 'board';
  }

  function coordinates(position: number) {
    return `row ${Math.floor(position / puzzle.width) + 1}, column ${(position % puzzle.width) + 1}`;
  }
  function select(position: number, from?: number) {
    const location = coordinates(position);
    if (from === undefined && selected === null)
      setMessage(`Selected ${location}. Choose another tile.`);
    else if (from === undefined && selected === position) setMessage('Selection cancelled.');
    else if (zen) setMessage(`Swapped with ${location}.`);
    else setMessage(`Swapped with ${location}. ${moves + 1} ${moves === 0 ? 'move' : 'moves'}.`);
    dispatch(from === undefined ? { type: 'select', position } : { type: 'drag', from, position });
  }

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
        change={(patch) => {
          const next = { ...options, ...patch };
          setOptions(next);
          setSettingsFailed(!savePreferences(next));
        }}
      />
      {challenge && !daily && (
        <p className={styles.goal}>
          {title} · {dimensions(current)}
        </p>
      )}
      {phase === 'preview' && (saved || challenge) && (
        <div inert={pending !== null} className={styles.controls}>
          {challenge && (
            <button className={styles.start} onClick={(e) => request('challenge', e.currentTarget)}>
              Play shared {daily ? 'Daily' : 'puzzle'} · {label(challenge)}
            </button>
          )}
          {challenge && !saved && (
            <button
              onClick={() => {
                clearChallenge();
                focusAfter.current = 'start';
              }}
            >
              Back to start
            </button>
          )}
          {saved && (
            <button
              className={styles.resume}
              onClick={() => {
                const latest = loadAttempt() ?? saved;
                const level = levels.find(([n]) => n === latest.puzzle.width)?.[0];
                if (level && (latest.mode === 'Classic' || latest.mode === 'Zen')) {
                  saveSize(level);
                  setFreeSize(level);
                }
                clearChallenge();
                dispatch({ type: 'continue', attempt: latest });
                setSaved(null);
                setMessage('Game continued.');
                if (!latest.hint) focusAfter.current = 'board';
              }}
            >
              <span
                aria-hidden="true"
                className={styles.snapshot}
                style={{
                  gridTemplateColumns: 'repeat(' + saved.puzzle.width + ',1fr)',
                  aspectRatio: saved.puzzle.width + ' / ' + saved.puzzle.height,
                }}
              >
                {saved.board.map((id, position) =>
                  sealed && !isLocked(saved.puzzle, position) ? (
                    <i key={id} data-hidden />
                  ) : (
                    <i
                      key={id}
                      style={{ backgroundColor: 'rgb(' + saved.puzzle.colors[id]!.join(',') + ')' }}
                    />
                  ),
                )}
              </span>
              {challenge ? 'Keep my game · ' : 'Continue '}
              {saved.mode === 'Shared' ? 'shared puzzle' : saved.mode} {label(saved)}
            </button>
          )}
        </div>
      )}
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
      {!zen && phase === 'playing' && (
        <p className={styles.count}>
          <span>Total moves: {moves}</span> <span>Minimum: {target}</span>
          <span>Hints: {hints}</span> <span>Undos: {undos}</span>
        </p>
      )}

      <div inert={pending !== null} className={styles.layout}>
        {noDaily ? (
          <p>
            {date ? 'No Daily for this date. Check the date on your device.' : 'Checking the date…'}
          </p>
        ) : (
          <Board
            hint={hint}
            key={dimensions(current)}
            puzzle={puzzle}
            showNumbers={devMode}
            patterns={patterns && !completedDaily}
            cornersOnly={cornersOnly}
            board={board}
            selected={selected}
            phase={completedDaily ? 'won' : phase}
            firstMovable={firstMovable}
            onSelect={select}
          />
        )}

        <div className={styles.panel}>
          {completedDaily && (
            <p id="completion" className={styles.completion}>
              Completed today <small>Streak: {summary.streak}</small>
            </p>
          )}
          {phase === 'preview' && fact && <p className={styles.description}>{fact}</p>}
          {setup && (
            <fieldset className={styles.difficulty}>
              <legend>Mode</legend>
              {modes.map((name) => (
                <label key={name}>
                  <input
                    type="radio"
                    name="mode"
                    checked={mode === name}
                    onChange={() => {
                      setSummary(records(today()));
                      dispatch({ type: 'mode', mode: name });
                      if (name !== 'Daily') dispatch({ type: 'difficulty', size: freeSize });
                      setMessage('');
                    }}
                  />
                  <span>{name}</span>
                </label>
              ))}
            </fieldset>
          )}
          {setup && !daily && (
            <fieldset className={styles.difficulty}>
              <legend>Difficulty</legend>
              {levels.map(([n, label]) => (
                <label key={n}>
                  <input
                    type="radio"
                    name="difficulty"
                    checked={puzzle.width === n}
                    onChange={() => {
                      saveSize(n);
                      setFreeSize(n);
                      dispatch({ type: 'difficulty', size: n });
                      setMessage('');
                    }}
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

          {setup && (
            <div className={styles.controls}>
              <button
                ref={startButton}
                aria-describedby={
                  completedDaily ? 'completion mode-description' : 'mode-description'
                }
                className={!saved ? styles.start : undefined}
                disabled={noDaily}
                onClick={(e) => request('start', e.currentTarget)}
              >
                {startLabel}
              </button>
            </div>
          )}
          {phase === 'playing' && (
            <>
              <div className={styles.controls}>
                <button disabled={!moves} onClick={() => perform('undo')}>
                  <Icon name="undo" />
                  Undo
                </button>
                <button
                  disabled={!!hint}
                  onClick={() => {
                    dispatch({ type: 'hint' });
                    setMessage('');
                  }}
                >
                  <Icon name="hint" />
                  Hint
                </button>
                <button onClick={() => more.current?.showModal()}>
                  <Icon name="more" />
                  More
                </button>
              </div>
              {!zen && <p className={styles.cost}>Each hint counts as two extra swaps.</p>}
              <Sheet dialog={more} title="More actions">
                <div className={styles.controls}>
                  <button onClick={(e) => request('restart', e.currentTarget)}>
                    <Icon name="restart" />
                    Restart
                  </button>
                  {!daily && (
                    <button onClick={(e) => request('shuffle', e.currentTarget)}>
                      <Icon name="shuffle" />
                      Shuffle Tiles
                    </button>
                  )}
                  <button onClick={(e) => request('reset', e.currentTarget)}>
                    <Icon name="home" />
                    Reset game
                  </button>
                </div>
                <Share game={game} score={score} />
              </Sheet>
            </>
          )}

          {setup && (
            <p id="mode-description" className={styles.description}>
              {mode === 'Classic' && 'Use fewer swaps to score up to 1,000 points.'}
              {zen && 'Play at your own pace without a score or move counter.'}
              {daily && (
                <>
                  A new puzzle for everyone each day at midnight UTC. Classic scoring applies.
                  {cornersOnly && ' On Sundays you see only the corners until you start.'}
                  {savedToday && ' Today’s puzzle is in progress. Use Continue to resume.'}
                  {summary.last &&
                    !solvedToday &&
                    ' Last solved: ' + summary.last + '. Streak: ' + summary.streak + '.'}
                </>
              )}
            </p>
          )}
          {setup && !zen && shownBest !== undefined && (
            <p className={styles.description}>
              {daily ? "Today's best" : 'Best on ' + label(game)}: {shownBest}/1000
            </p>
          )}
          {setup && <Favorites />}
        </div>
      </div>
      {(saveFailed || settingsFailed) && (
        <p role="alert">
          This browser couldn’t save {saveFailed ? 'your progress' : 'your settings'}. Keep this tab
          open to continue.
        </p>
      )}
      {devMode && (challenge || phase !== 'preview') && (
        <p className={styles.description}>Seed: {puzzle.id}</p>
      )}
      <p
        ref={status}
        role="status"
        aria-atomic="true"
        className={phase === 'won' ? styles.victory : styles.description}
      >
        {phase === 'won' ? (
          zen ? (
            'Solved!'
          ) : (
            <>
              <strong>{score === 1000 ? 'Perfect gradient!' : 'Gradient restored!'}</strong>
              <span>
                Solved in {moves} {moves === 1 ? 'move' : 'moves'}! Score: {score}/1000
              </span>
              {name && <span>This gradient is called {name}.</span>}
              {(daily || best !== undefined) &&
                score !== null &&
                score > (best ?? 0) &&
                !saveFailed && <small>{daily ? 'Daily best' : 'Personal best'}</small>}
            </>
          )
        ) : (
          message
        )}
        {hint && ` Swap ${coordinates(hint[0])} with ${coordinates(hint[1])}.`}
      </p>

      {phase === 'won' && (
        <section aria-label="Completed puzzle" className={styles.finish}>
          {fact && <p>{fact}</p>}
          <div className={styles.controls}>
            <button className={styles.start} onClick={() => perform('restart')}>
              <Icon name="play" />
              Play again
            </button>
            {!daily && (
              <button onClick={() => perform('shuffle')}>
                <Icon name="shuffle" />
                New puzzle
              </button>
            )}
            <button onClick={() => perform('reset')}>
              <Icon name="home" />
              Reset game
            </button>
          </div>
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
          <Share game={game} score={score} />
        </section>
      )}
      {pending && (
        <dialog
          ref={confirm}
          className={styles.confirm}
          onCancel={(e) => {
            e.preventDefault();
            cancel();
          }}
          aria-labelledby="question"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              cancel();
            }
          }}
        >
          <p id="question">
            {pending === 'challenge' || pending === 'start'
              ? replaceQuestion
              : `You’ll lose ${moves} ${moves === 1 ? 'move' : 'moves'}. ${warning[pending]}`}
          </p>
          <div className={styles.controls}>
            <button ref={cancelButton} onClick={cancel}>
              Cancel
            </button>
            <button onClick={() => perform(pending)}>Confirm {pending}</button>
          </div>
        </dialog>
      )}
    </main>
  );
}
