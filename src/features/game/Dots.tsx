import styles from './Game.module.css';

// How a gradient was solved, from all its solves with a score together. Each step holds the ones
// before it, because 1000 points take no hint.
export const marks = ['Solved', 'Without hints', 'Perfect'] as const;

export const Dots = ({ count }: { count: number }) => (
  <span className={styles.steps} aria-hidden="true">
    {marks.map((mark, i) => (
      <span key={mark} data-reached={i < count} />
    ))}
  </span>
);

// The same with words.
export const Marks = ({ count }: { count: number }) => (
  <>
    <span className={styles.spoken}>{marks.slice(0, count).join(', ')}.</span>
    <span className={styles.marks} aria-hidden="true">
      {marks.map((mark, i) => (
        <span key={mark} data-reached={i < count}>
          {mark}
        </span>
      ))}
    </span>
  </>
);
