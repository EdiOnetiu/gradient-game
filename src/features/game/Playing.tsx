import styles from './Game.module.css';
import Icon from './Icon';
import Share from './Share';
import { Sheet } from './Tools';
import type { Play } from './useGame';

export function Counts({ play }: { play: Play }) {
  const { moves, target, game } = play;
  const { hints, undos } = game;
  return (
    <p className={styles.count}>
      <span>Total moves: {moves}</span> <span>Minimum: {target}</span>
      <span>Hints: {hints}</span> <span>Undos: {undos}</span>
    </p>
  );
}

export default function Playing({ play }: { play: Play }) {
  const { game, moves, score, zen, daily, more, request, perform, showHint } = play;
  return (
    <>
      <div className={styles.controls}>
        <button disabled={!moves} onClick={() => perform('undo')}>
          <Icon name="undo" />
          Undo
        </button>
        <button disabled={!!game.hint} onClick={showHint}>
          <Icon name="hint" />
          Hint
        </button>
        <button onClick={() => more.current?.showModal()}>
          <Icon name="more" />
          More
        </button>
      </div>
      {!zen && <p className={styles.cost}>Each hint counts as two extra swaps.</p>}
      <Sheet dialog={more} title="More actions">
        <div className={styles.controls}>
          <button onClick={(e) => request('restart', e.currentTarget)}>
            <Icon name="restart" />
            Restart
          </button>
          {!daily && (
            <button onClick={(e) => request('shuffle', e.currentTarget)}>
              <Icon name="shuffle" />
              Shuffle Tiles
            </button>
          )}
          <button onClick={(e) => request('leave', e.currentTarget)}>
            <Icon name="home" />
            Back to start
          </button>
          <button onClick={(e) => request('reset', e.currentTarget)}>
            <Icon name="close" />
            Reset game
          </button>
        </div>
        <Share game={game} score={score} />
      </Sheet>
    </>
  );
}
