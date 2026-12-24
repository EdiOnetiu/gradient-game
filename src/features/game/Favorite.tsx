import { useState } from 'react';
import Icon from './Icon';
import type { Play } from './useGame';

// Marks a solved gradient. It appears under Favorites on the Me screen.
export default function Favorite({ play, id }: { play: Play; id: string }) {
  const [failed, setFailed] = useState(false);
  const on = play.after.favorites.has(id);
  return (
    <button onClick={() => setFailed(!play.favorite(id, !on))}>
      <Icon name="heart" filled={on} />
      {failed ? 'Could not save. Try again' : on ? 'Remove from favorites' : 'Add to favorites'}
    </button>
  );
}
