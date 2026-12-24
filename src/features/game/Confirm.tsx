import styles from './Game.module.css';
import type { Play } from './useGame';

const warning = {
  restart: 'Restart this puzzle?',
  shuffle: 'Shuffle a new puzzle?',
  reset: 'Return to the start screen?',
};

export default function Confirm({ play }: { play: Play }) {
  const { pending, mode, daily, savedToday, moves, confirm, cancelButton, cancel, perform } = play;
  if (!pending) return null;
  const replaceQuestion =
    pending === 'challenge'
      ? `Replace your saved game with this shared ${daily ? 'Daily' : 'puzzle'}?`
      : savedToday
        ? 'Restart today’s Daily and replace your saved progress?'
        : `Replace your saved game with a new ${mode} game?`;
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
  );
}
