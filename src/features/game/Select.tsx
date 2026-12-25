import type { ComponentProps } from 'react';
import styles from './Game.module.css';
import Icon from './Icon';

// Browsers place their own arrow too close to the edge.
export default function Select(props: ComponentProps<'select'>) {
  return (
    <span className={styles.select}>
      <select {...props} />
      <Icon name="down" />
    </span>
  );
}
