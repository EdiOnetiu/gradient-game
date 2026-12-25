import type { ComponentProps, ReactNode } from 'react';
import styles from './Game.module.css';
import Icon from './Icon';

// A caption and a box of rows. Settings and Help are lists of these.
export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.group}>
      <h3>{title}</h3>
      <div>{children}</div>
    </section>
  );
}

// A row that opens.
export function Fold({
  icon,
  title,
  children,
}: {
  icon: ComponentProps<typeof Icon>['name'];
  title: string;
  children: ReactNode;
}) {
  return (
    <details>
      <summary>
        <Icon name={icon} />
        {title}
      </summary>
      <div>{children}</div>
    </details>
  );
}
