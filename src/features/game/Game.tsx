import { minimumMoves, classicScore } from './engine/classic';
import { useEffect, useLayoutEffect, useState, useReducer, useRef } from 'react';
import { gameReducer, initialState, modes } from './engine/game';
import {
  challengeFromUrl,
  loadAttempt,
  saveAttempt,
  preferredSize,
  saveSize,
  records,
  syncProgress,
} from './progress';
import styles from './Game.module.css';
import Share from './Share';
import { afterglow } from './engine/afterglow';
import Board from './Board';

const levels = [
  [4, 'Easy'],
  [5, 'Medium'],
  [6, 'Hard'],
] as const;

type DiscardAction = 'challenge' | 'start' | 'restart' | 'shuffle' | 'reset';

function today() {
  return new Date().toISOString().slice(0, 10);
}

export default function Game() {
  const devMode = import.meta.env.DEV && new URLSearchParams(location.search).get('dev') === '1';
  const [patterns, setPatterns] = useState(false);
  const [freeSize, setFreeSize] = useState(preferredSize);
  const [challenge, setChallenge] = useState(() =>
    challengeFromUrl(new URL(location.href), today()),
  );
  const [saved, setSaved] = useState(loadAttempt);
  const [game, dispatch] = useReducer(gameReducer, freeSize, (size) =>
    gameReducer(initialState, { type: 'difficulty', size }),
  );
  const { mode, size, puzzle, board, selected, history, hint, hints, undos, phase } = game;
  const daily = mode === 'Daily';
  const day = puzzle?.day;
  const [summary, setSummary] = useState(() => records(today()));
  const best = summary.best[daily ? summary.today : size];
  const zen = mode === 'Zen';
  const moves = history.length;
  const target = puzzle && !zen ? minimumMoves(puzzle.opening) : 0;
  const score = phase === 'won' && !zen ? classicScore(target, moves, undos, hints) : null;
  useEffect(() => syncProgress(game, score), [game, score]);
  const status = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (phase === 'won') status.current?.scrollIntoView?.({ block: 'nearest' });
  }, [phase]);

  const firstMovable = useRef<HTMLButtonElement>(null);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<DiscardAction | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const continued = useRef(false);
  const focusAfter = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(() => {
    if (pending) cancelButton.current?.focus();
    else if (continued.current) firstMovable.current?.focus();
    else focusAfter.current?.focus();
    continued.current = false;
    focusAfter.current = null;
  });

  function request(action: DiscardAction, button: HTMLButtonElement) {
    if (
      ((action === 'start' || action === 'challenge') && saved) ||
      (phase === 'playing' && moves > 0)
    ) {
      trigger.current = button;
      setPending(action);
    } else perform(action);
  }

  function cancel() {
    focusAfter.current = trigger.current;
    setPending(null);
  }

  function clearChallenge() {
    if (!challenge) return;
    const url = new URL(location.href);
    url.searchParams.delete('challenge');
    window.history.replaceState(null, '', url);
    setChallenge(null);
  }

  function perform(action: DiscardAction | 'undo') {
    setPending(null);
    if (action === 'reset') {
      saveAttempt(initialState);
      setSummary(records(today()));
    }
    if (action === 'start' || action === 'challenge') {
      setSaved(null);
      clearChallenge();
    }
    if (action === 'challenge') {
      if (challenge) {
        dispatch({ type: 'continue', attempt: challenge });
        continued.current = true;
        setMessage('Challenge started.');
      }
      return;
    }
    if (action === 'start' && daily) {
      dispatch({ type: 'daily', day: today() });
    } else if (action === 'start' || action === 'shuffle') {
      dispatch({ type: action, seed: Math.floor(Math.random() * 2 ** 32) });
    } else dispatch({ type: action });
    setMessage(
      {
        start: 'Game started.',
        shuffle: zen ? 'Shuffled.' : 'Shuffled. No moves yet.',
        reset: 'Reset to preview.',
        restart: 'Restarted from the opening.',
        undo: zen ? 'Undone.' : `Undone. Total moves: ${moves - 1}.`,
      }[action],
    );
    focusAfter.current = action === 'reset' ? startButton.current : firstMovable.current;
  }

  function coordinates(position: number) {
    return `row ${Math.floor(position / size) + 1}, column ${(position % size) + 1}`;
  }
  function select(position: number, from?: number) {
    const location = coordinates(position);
    if (from === undefined && selected === null) setMessage(`Selected ${location}.`);
    else if (from === undefined && selected === position) setMessage('Selection cancelled.');
    else if (zen) setMessage(`Swapped with ${location}.`);
    else setMessage(`Swapped with ${location}. ${moves + 1} ${moves === 0 ? 'move' : 'moves'}.`);
    dispatch(from === undefined ? { type: 'select', position } : { type: 'drag', from, position });
  }

  return (
    <main className={styles.container}>
      <h1 className={styles.title}>Gradient Game</h1>
      {phase === 'preview' && (saved || challenge) && (
        <div inert={pending !== null} className={styles.controls}>
          {challenge && (
            <button className={styles.start} onClick={(e) => request('challenge', e.currentTarget)}>
              Play {challenge.mode} challenge{' '}
              {challenge.puzzle?.day ?? levels.find(([n]) => n === challenge.size)?.[1]}
            </button>
          )}
          {saved && (
            <button
              className={styles.resume}
              onClick={() => {
                if (saved.mode !== 'Daily') {
                  saveSize(saved.size);
                  setFreeSize(saved.size);
                }
                clearChallenge();
                dispatch({ type: 'continue', attempt: saved });
                setSaved(null);
                setMessage('Game continued.');
                continued.current = !saved.hint;
              }}
            >
              <span
                aria-hidden="true"
                className={styles.snapshot}
                style={{ gridTemplateColumns: 'repeat(' + saved.size + ',1fr)' }}
              >
                {saved.board.map((id) => (
                  <i
                    key={id}
                    style={{ backgroundColor: 'rgb(' + afterglow[saved.size][id]!.join(',') + ')' }}
                  />
                ))}
              </span>
              Continue {saved.mode}{' '}
              {saved.puzzle?.day ?? levels.find(([n]) => n === saved.size)?.[1]}
            </button>
          )}
        </div>
      )}
      {phase === 'preview' ? (
        <p className={styles.goal}>Swap tiles to restore the gradient.</p>
      ) : (
        <p className={styles.goal}>
          {zen ? 'Zen · Take your time' : mode} · {size}×{size}
          {daily && ' · ' + day + ' UTC'}
        </p>
      )}
      {!zen && phase === 'playing' && (
        <p className={styles.count}>
          <span>Total moves: {moves}</span> · <span>Minimum: {target}</span> ·{' '}
          <span>Hints: {hints}</span> · <span>Undos: {undos}</span>
        </p>
      )}

      <div inert={pending !== null} className={styles.layout}>
        <Board
          hint={hint}
          key={size}
          size={size}
          showNumbers={devMode}
          patterns={patterns}
          board={board}
          selected={selected}
          phase={phase}
          firstMovable={firstMovable}
          onSelect={select}
        />

        <div className={styles.panel}>
          {phase === 'preview' && (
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
          {phase === 'preview' && !daily && (
            <fieldset className={styles.difficulty}>
              <legend>Difficulty</legend>
              {levels.map(([n, label]) => (
                <label key={n}>
                  <input
                    type="radio"
                    name="difficulty"
                    checked={size === n}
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
          <div className={styles.controls}>
            {phase === 'playing' && (
              <button disabled={!moves} onClick={() => perform('undo')}>
                Undo
              </button>
            )}
            {phase === 'playing' && (
              <button
                disabled={!!hint}
                onClick={() => {
                  dispatch({ type: 'hint' });
                  setMessage('');
                }}
              >
                Hint
              </button>
            )}
            {phase !== 'preview' && (
              <button onClick={(e) => request('restart', e.currentTarget)}>Restart</button>
            )}
            {!daily && phase === 'playing' && (
              <button onClick={(e) => request('shuffle', e.currentTarget)}>Shuffle Tiles</button>
            )}
            <button
              ref={startButton}
              className={phase === 'preview' && !saved && !challenge ? styles.start : undefined}
              onClick={(e) => request(phase === 'preview' ? 'start' : 'reset', e.currentTarget)}
            >
              {phase === 'preview' ? (saved ? 'Start a new game' : 'Start game') : 'Reset game'}
            </button>
          </div>
          {daily && phase === 'preview' && (
            <p className={styles.description}>
              One shared 5×5 puzzle per day. Changes at midnight UTC.
              {summary.last && ` Last solved: ${summary.last}. Streak: ${summary.streak}.`}
            </p>
          )}
          {phase === 'preview' && !zen && best !== undefined && (
            <p className={styles.description}>
              {daily ? "Today's best" : 'Personal best'}: {best}/1000
            </p>
          )}
          <label className={styles.patterns}>
            <input
              type="checkbox"
              name="patterns"
              checked={patterns}
              onChange={(event) => setPatterns(event.target.checked)}
            />
            Show tile patterns
          </label>
          {patterns && (
            <p className={styles.legend}>
              Dots increase from left to right. Bars increase from top to bottom.
            </p>
          )}
        </div>
      </div>
      {devMode && puzzle && <p className={styles.description}>Seed: {puzzle.id}</p>}
      <p
        ref={status}
        role="status"
        aria-atomic="true"
        className={phase === 'won' ? styles.victory : styles.description}
      >
        {phase === 'won'
          ? zen
            ? 'Solved!'
            : `Solved in ${moves} ${moves === 1 ? 'move' : 'moves'}! Score: ${score}/1000. Minimum: ${target} · Hints: ${hints} · Undos: ${undos}`
          : message}
        {hint && ` Swap ${coordinates(hint[0])} with ${coordinates(hint[1])}.`}
      </p>
      {puzzle && (
        <div inert={pending !== null}>
          <Share key={puzzle.id + phase} game={game} score={score} />
        </div>
      )}
      {pending && (
        <div
          role="group"
          aria-labelledby="question"
          onKeyDown={(e) => {
            if (e.key === 'Escape') cancel();
          }}
        >
          <p id="question">
            {pending === 'start' || pending === 'challenge'
              ? 'Replace your saved game and start a new one?'
              : `Discard your progress and ${pending}?`}
          </p>
          <div className={styles.controls}>
            <button ref={cancelButton} onClick={cancel}>
              Cancel
            </button>
            <button onClick={() => perform(pending)}>Confirm {pending}</button>
          </div>
        </div>
      )}
      <details className={styles.help}>
        <summary>How to play</summary>
        <p className={styles.description}>
          Tap two tiles or drag one onto another to restore the gradient. Corners stay locked.
        </p>
        {!zen && (
          <p className={styles.description}>
            Earn 1000 points for a minimum-move solve. Each Hint adds two moves to scoring. Undone
            swaps still count toward your score.
          </p>
        )}
        {phase !== 'preview' && (
          <p className={styles.description}>
            Restart restores the starting layout.{' '}
            {!daily && phase === 'playing' && 'Shuffle draws a new one. '}
            Reset returns to preview.
          </p>
        )}
        <p className={styles.description}>
          Arrows move focus. Home and End reach row edges. Enter or Space selects. Escape cancels.
        </p>
      </details>
    </main>
  );
}
