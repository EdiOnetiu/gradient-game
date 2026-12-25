import styles from './Game.module.css';

// The score, large, with a bar. Whoever shows it also says it.
export default function Points({ points, about }: { points: number; about: string }) {
  return (
    <>
      <span className={styles.points} aria-hidden="true">
        {points}
      </span>
      <span aria-hidden="true">of 1000 · {about}</span>
      <span className={styles.score} aria-hidden="true">
        <span style={{ width: points / 10 + '%' }} />
      </span>
    </>
  );
}
