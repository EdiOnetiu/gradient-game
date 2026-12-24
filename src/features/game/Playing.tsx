import styles from './Game.module.css';
import Icon from './Icon';
import Share from './Share';
import { Sheet } from './Sheet';
import type { Play } from './useGame';

export function Counts({ play }: { play: Play }) {
  const { moves, game } = play;
  const { hints, undos } = game;
  return (
    <p className={styles.count}>
      <span>Total moves: {moves}</span> <span>Hints: {hints}</span> <span>Undos: {undos}</span>
    </p>
  );
}

export default function Playing({ play }: { play: Play }) {
  const { game, moves, score, zen, mode, more, request, perform, showHint } = play;
  return (
    <>
      <div className={styles.controls}>
        <button disabled={!moves} onClick={() => perform('undo')}>
          <Icon name="undo" />
          Undo
        </button>
        <button disabled={!game.undone.length} onClick={() => perform('redo')}>
          <Icon name="redo" />
          Redo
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
      <Sheet dialog={more} title="More actions">
        <div className={styles.controls}>
          <button onClick={(e) => request('restart', e.currentTarget)}>
            <Icon name="restart" />
            Restart
          </button>
          {(zen || mode === 'Shared') && (
            <button onClick={(e) => request('shuffle', e.currentTarget)}>
              <Icon name="shuffle" />
              Shuffle Tiles
            </button>
          )}
          <button onClick={(e) => request('leave', e.currentTarget)}>
            <Icon name="home" />
            Back to start
          </button>
        </div>
        <Share game={game} score={score} />
      </Sheet>
    </>
  );
}
