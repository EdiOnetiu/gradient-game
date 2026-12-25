import { useId } from 'react';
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
