import { useId } from 'react';
import { duetSwaps, factsOf } from './engine/fingerprint';
import type { Artwork } from './saved/attempts';
import styles from './Game.module.css';

// A few choices beside each other, one of them chosen.
export function Pills({
  title,
  labels,
  chosen,
  choose,
}: {
  title: string;
  labels: readonly string[];
  chosen: number;
  choose: (index: number) => void;
}) {
  const id = useId();
  return (
    <fieldset className={`${styles.difficulty} ${styles.sides}`} data-count={labels.length}>
      <legend>{title}</legend>
      {labels.map((label, i) => (
        <label key={label}>
          <input type="radio" name={id} checked={chosen === i} onChange={() => choose(i)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

// Turns one picture, or all of them, between the gradient and its fingerprint.
export default function Sides({
  labels = ['Gradient', 'Fingerprint'],
  fingerprint,
  turn,
}: {
  labels?: readonly [string, string];
  fingerprint: boolean;
  turn: (fingerprint: boolean) => void;
}) {
  return (
    <Pills
      title="Show"
      labels={labels}
      chosen={Number(fingerprint)}
      choose={(i) => turn(i === 1)}
    />
  );
}

// Four things a fingerprint tells.
export function Print({ item: { puzzle, history } }: { item: Artwork }) {
  const { swaps, longest, busiest } = factsOf(history, puzzle.width);
  const duets = duetSwaps(puzzle, history);
  return (
    <section aria-label="Your fingerprint" className={styles.facets}>
      <h3>Your fingerprint</h3>
      <ul>
        {(
          [
            [swaps, swaps === 1 ? 'swap' : 'swaps'],
            [longest, (longest === 1 ? 'tile' : 'tiles') + ', your longest'],
            [busiest, (busiest === 1 ? 'swap' : 'swaps') + ', busiest tile'],
            [duets, duets === 1 ? 'duet swap' : 'duet swaps'],
          ] as const
        ).map(([count, word], i) => (
          <li key={i}>
            <b>{count}</b> {word}
          </li>
        ))}
      </ul>
    </section>
  );
}
