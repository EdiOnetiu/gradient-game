import styles from '../Game.module.css';
import { PosterButton } from '../Poster';
import type { records } from '../saved/progress';

const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long' });

// Every gradient of the last month on one poster, each once and in the order solved.
export default function Recap({ solves }: { solves: ReturnType<typeof records>['solves'] }) {
  const now = new Date();
  const month = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const found = solves
    .filter(
      ({ at }) =>
        at >= month.getTime() && at < new Date(now.getFullYear(), now.getMonth()).getTime(),
    )
    .sort((a, b) => a.at - b.at)
    .map(({ puzzle }) => puzzle);
  const puzzles = [...new Map(found.map((puzzle) => [puzzle.id, puzzle])).values()];
  if (!puzzles.length) return null;
  const name = monthName.format(month);
  const line = `${puzzles.length} ${puzzles.length === 1 ? 'gradient' : 'gradients'} restored`;
  return (
    <section aria-label="Last month" className={`${styles.rows} ${styles.month}`}>
      <PosterButton
        row
        label={'Your ' + name}
        title={`${name} ${month.getFullYear()}`}
        line={line}
        puzzles={puzzles}
      />
    </section>
  );
}
