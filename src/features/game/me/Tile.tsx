import type { ReactNode } from 'react';
import styles from '../Game.module.css';

// A small picture, a large number and what it counts.
export default function Tile({
  picture,
  number,
  wide = false,
  children,
}: {
  picture: ReactNode;
  number: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <li className={wide ? styles.across : undefined}>
      <span className={styles.drawing} aria-hidden="true">
        {picture}
      </span>
      <b>{number}</b> {children}
    </li>
  );
}
