import type { ComponentProps, ReactNode } from 'react';
import styles from './Game.module.css';
import Icon from './Icon';

// A caption and a box of rows. Every sheet is a list of these.
export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className={styles.group}>
      {title && <h3>{title}</h3>}
      <div>{children}</div>
    </section>
  );
}

// A row that opens. Of the rows with one name only one is open at a time.
export function Fold({
  icon,
  title,
  name,
  children,
}: {
  icon: ComponentProps<typeof Icon>['name'];
  title: string;
  name?: string;
  children: ReactNode;
}) {
  return (
    <details name={name}>
      <summary>
        <Icon name={icon} />
        {title}
        <Icon name="down" />
      </summary>
      <div>{children}</div>
    </details>
  );
}
