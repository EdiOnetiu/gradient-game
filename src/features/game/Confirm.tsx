import styles from './Game.module.css';
import { useHold } from './Sheet';
import type { Play } from './useGame';

const warning = {
  restart: 'Restart this puzzle?',
  shuffle: 'Shuffle a new puzzle?',
};

export default function Confirm({ play }: { play: Play }) {
  const { pending, phase, savedToday, moves, confirm, cancelButton, cancel, perform } = play;
  useHold(confirm, !!pending);
  if (!pending) return null;
  const { action, mode, replaces, level } = pending;
  // Otherwise the game at risk is the saved one, which another tab may have stored.
  const losesMoves = phase === 'playing' && moves > 0;
  const replaceQuestion =
    action === 'challenge'
      ? `Replace your saved game with this shared ${mode === 'Daily' ? 'Daily' : 'puzzle'}?`
      : action === 'leave'
        ? 'Another tab saved a different game. Replace it with this one?'
        : action === 'remove'
          ? 'Remove this shared puzzle and lose your swaps?'
          : phase === 'preview' && mode === 'Daily' && savedToday
            ? 'Restart today’s Daily and replace your saved progress?'
            : `Replace your saved ${mode === 'Shared' ? 'shared puzzle' : mode + ' game'}?`;
  return (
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
        {losesMoves && action in warning
          ? `You’ll lose ${moves} ${moves === 1 ? 'swap' : 'swaps'}. ${warning[action as keyof typeof warning]}${replaces ? ' This also replaces a game saved in another tab.' : ''}`
          : replaceQuestion}
      </p>
      <div className={styles.controls}>
        <button ref={cancelButton} onClick={cancel}>
          Cancel
        </button>
        <button onClick={() => perform(action, mode, level)}>Confirm {action}</button>
      </div>
    </dialog>
  );
}
