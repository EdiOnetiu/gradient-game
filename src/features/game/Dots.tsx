import styles from './Game.module.css';

// How a gradient was solved, from all its solves with a score together.
export const marks = ['Solved', 'Without hints', 'Perfect'] as const;
// Which of them are reached.
export type Reached = readonly boolean[];

export const Dots = ({ reached }: { reached: Reached }) => (
  <span className={styles.steps} aria-hidden="true">
    {marks.map((mark, i) => (
      <span key={mark} data-reached={reached[i]} />
    ))}
  </span>
);

// The same with words.
export const Marks = ({ reached }: { reached: Reached }) => (
  <>
    <span className={styles.spoken}>{marks.filter((_, i) => reached[i]).join(', ')}.</span>
    <span className={styles.marks} aria-hidden="true">
      {marks.map((mark, i) => (
        <span key={mark} data-reached={reached[i]}>
          {mark}
        </span>
      ))}
    </span>
  </>
);
