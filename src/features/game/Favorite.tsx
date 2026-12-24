import { useState } from 'react';
import Icon from './Icon';
import type { Play } from './useGame';

// Marks a solved gradient. It appears under Favorites on the Me screen.
export default function Favorite({
  play,
  id,
  short = false,
}: {
  play: Play;
  id: string;
  short?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const on = play.after.favorites.has(id);
  const label = failed
    ? 'Could not save. Try again'
    : on
      ? 'Remove from favorites'
      : 'Add to favorites';
  return (
    <button aria-label={label} onClick={() => setFailed(!play.favorite(id, !on))}>
      <Icon name="heart" filled={on} />
      {short && !failed ? 'Favorite' : label}
    </button>
  );
}
