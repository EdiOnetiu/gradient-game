import { minimumMoves, classicScore } from './engine/classic';
import { useLayoutEffect, useState, useReducer, useRef } from 'react';
import { gameReducer, initialState } from './engine/game';
import styles from './Game.module.css';
import Board from './Board';

const levels = [
  [4, 'Easy'],
  [5, 'Medium'],
  [6, 'Hard'],
] as const;

type DiscardAction = 'restart' | 'shuffle' | 'reset';

export default function Game() {
  const devMode = import.meta.env.DEV && new URLSearchParams(location.search).get('dev') === '1';
  const [{ size, puzzle, board, selected, history, hint, hints, undos, phase }, dispatch] =
    useReducer(gameReducer, initialState);

  const moves = history.length;
  const target = puzzle ? minimumMoves(puzzle.opening) : 0;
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
  const focusAfter = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(() => {
    if (pending) cancelButton.current?.focus();
    else focusAfter.current?.focus();
    focusAfter.current = null;
  });

  function request(action: DiscardAction, button: HTMLButtonElement) {
    if (phase === 'playing' && moves > 0) {
      trigger.current = button;
      setPending(action);
    } else perform(action);
  }

  function cancel() {
    focusAfter.current = trigger.current;
    setPending(null);
  }

  function perform(action: 'start' | DiscardAction | 'undo') {
    setPending(null);
    if (action === 'start' || action === 'shuffle') {
      dispatch({ type: action, seed: Math.floor(Math.random() * 2 ** 32) });
    } else dispatch({ type: action });
    setMessage(
      {
        start: 'Game started.',
        shuffle: 'Shuffled. No moves yet.',
        reset: 'Reset to preview.',
        restart: 'Restarted from the opening.',
        undo: `Undone. Total moves: ${moves - 1}.`,
      }[action],
    );
    focusAfter.current = action === 'reset' ? startButton.current : firstMovable.current;
  }

  function coordinates(position: number) {
    return `row ${Math.floor(position / size) + 1}, column ${(position % size) + 1}`;
  }
  function select(position: number) {
    const location = coordinates(position);
    if (selected === null) setMessage(`Selected ${location}.`);
    else if (selected === position) setMessage('Selection cancelled.');
    else setMessage(`Swapped with ${location}. ${moves + 1} ${moves === 0 ? 'move' : 'moves'}.`);
    dispatch({ type: 'select', position });
  }

  return (
    <main className={styles.container}>
      <h1 className={styles.title}>Gradient Game</h1>
      <p className={styles.description}>
        Classic · Swap tiles to restore the gradient. Corners stay locked.
      </p>
      <div inert={pending !== null}>
        {phase === 'preview' && (
          <fieldset className={styles.difficulty}>
            <legend>Difficulty</legend>
            {levels.map(([n, label]) => (
              <label key={n}>
                <input
                  type="radio"
                  name="difficulty"
                  checked={size === n}
                  onChange={() => {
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
        <Board
          hint={hint}
          key={size}
          size={size}
          showNumbers={devMode}
          board={board}
          selected={selected}
          phase={phase}
          firstMovable={firstMovable}
          onSelect={select}
        />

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
          {phase === 'playing' && (
            <button onClick={(e) => request('shuffle', e.currentTarget)}>Shuffle Tiles</button>
          )}
          <button
            ref={startButton}
            className={phase === 'preview' ? styles.start : undefined}
            onClick={(e) =>
              phase === 'preview' ? perform('start') : request('reset', e.currentTarget)
            }
          >
            {phase === 'preview' ? 'Start game' : 'Reset game'}
          </button>
        </div>
      </div>
      {phase === 'playing' && (
        <p className={styles.count}>
          <span>Total moves: {moves}</span> · Minimum: {target} · Hints: {hints} · Undos: {undos}
        </p>
      )}
      {devMode && puzzle && <p className={styles.description}>Seed: {puzzle.id}</p>}
      <p
        ref={status}
        role="status"
        aria-atomic="true"
        className={phase === 'won' ? styles.victory : styles.description}
      >
        {phase === 'won'
          ? `Solved in ${moves} ${moves === 1 ? 'move' : 'moves'}! Score: ${classicScore(target, moves, undos, hints)}/1000. Minimum: ${target} · Hints: ${hints} · Undos: ${undos}`
          : message}
        {hint && ` Swap ${coordinates(hint[0])} with ${coordinates(hint[1])}.`}
      </p>
      {pending && (
        <div
          role="group"
          aria-labelledby="question"
          onKeyDown={(e) => {
            if (e.key === 'Escape') cancel();
          }}
        >
          <p id="question">Discard your progress and {pending}?</p>
          <div className={styles.controls}>
            <button ref={cancelButton} onClick={cancel}>
              Cancel
            </button>
            <button onClick={() => perform(pending)}>Confirm {pending}</button>
          </div>
        </div>
      )}
      <p className={styles.description}>
        Earn 1000 points for a minimum-move solve. Each Hint adds two moves to scoring. Undone swaps
        still count toward your score.
      </p>
      {phase !== 'preview' && (
        <p className={styles.description}>
          Restart restores the starting layout. {phase === 'playing' && 'Shuffle draws a new one. '}
          Reset returns to preview.
        </p>
      )}
      <p className={styles.description}>
        Arrows move focus. Home and End reach row edges. Enter or Space selects. Escape cancels.
      </p>
    </main>
  );
}
