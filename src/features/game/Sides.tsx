import { useId } from 'react';
import { doubleFixes, factsOf } from './engine/fingerprint';
import type { Artwork } from './attempts';
import styles from './Game.module.css';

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
  const id = useId();
  return (
    <fieldset className={`${styles.difficulty} ${styles.sides}`}>
      <legend>Show</legend>
      {labels.map((label, i) => (
        <label key={label}>
          <input
            type="radio"
            name={id}
            checked={fingerprint === (i === 1)}
            onChange={() => turn(i === 1)}
          />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

// Four things a fingerprint tells.
export function Print({ item: { puzzle, history } }: { item: Artwork }) {
  const { swaps, longest, busiest } = factsOf(history, puzzle.width);
  const doubles = doubleFixes(puzzle, history);
  return (
    <section aria-label="Your fingerprint" className={styles.facets}>
      <h3>Your fingerprint</h3>
      <ul>
        {(
          [
            [swaps, swaps === 1 ? 'swap' : 'swaps'],
            [longest, (longest === 1 ? 'tile' : 'tiles') + ', your longest'],
            [busiest, (busiest === 1 ? 'swap' : 'swaps') + ', busiest tile'],
            [doubles, doubles === 1 ? 'double fix' : 'double fixes'],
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
