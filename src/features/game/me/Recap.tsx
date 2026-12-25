import styles from '../Game.module.css';
import { PosterButton } from '../Poster';
import type { records } from '../saved/progress';
import { Framed } from '../Thumb';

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
    <section aria-label="Last month">
      <div className={styles.part}>
        <h3>Your {name}</h3>
      </div>
      <div className={styles.birthday}>
        <div>
          <Framed puzzle={puzzles.at(-1)!} />
        </div>
        <div>
          <p>{line}. They hang together on one poster.</p>
          <PosterButton
            label="See the poster"
            title={`${name} ${month.getFullYear()}`}
            line={line}
            puzzles={puzzles}
          />
        </div>
      </div>
    </section>
  );
}
