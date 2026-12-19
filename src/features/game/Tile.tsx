import { isLocked } from './engine/puzzle';

interface TileProps {
  index: number;
  color: string;
  selected: boolean;
  onClick: () => void;
}

export default function Tile({ index, color, selected, onClick }: TileProps) {
  const isCornerTile = isLocked(index);
  const style = {
    backgroundColor: color,
    border: selected ? '2px solid blue' : 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };

  return (
    <div style={style} onClick={isCornerTile ? undefined : onClick}>
      {isCornerTile && (
        <span style={{ color: 'white', fontSize: '20px', fontWeight: 'bold' }}>x</span>
      )}
    </div>
  );
}
