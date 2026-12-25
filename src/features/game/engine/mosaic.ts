import { toOklab, type Color } from './gradient';

// The places of a square spiral around the middle, to the right and then down. A place never
// changes, so a tile stays where it is when more follow.
function spiral(count: number) {
  const places: [x: number, y: number][] = [];
  let [x, y, stepX, stepY] = [0, 0, 1, 0];
  for (let side = 1; places.length < count; side++)
    for (let turn = 0; turn < 2; turn++) {
      for (let i = 0; i < side; i++) {
        places.push([x, y]);
        x += stepX;
        y += stepY;
      }
      [stepX, stepY] = [-stepY, stepX];
    }
  return places.slice(0, count);
}

const labs = new WeakMap<readonly Color[], Color[]>();
function labsOf(colors: readonly Color[]) {
  let found = labs.get(colors);
  if (!found) labs.set(colors, (found = colors.map(toOklab)));
  return found;
}

// One very large color wheel: the angle of a place asks for a hue, and its tile is the closest
// color of the gradient that was solved. Lightness counts half.
export function mosaicOf(gradients: readonly (readonly Color[])[]) {
  const places = spiral(gradients.length);
  const left = Math.min(0, ...places.map(([x]) => x));
  const top = Math.min(0, ...places.map(([, y]) => y));
  const tiles = places.map(([x, y], i) => {
    const angle = Math.atan2(y, x);
    const chroma = Math.min(0.14, 0.05 + 0.03 * Math.hypot(x, y));
    const [a, b] = [chroma * Math.cos(angle), chroma * Math.sin(angle)];
    const colors = gradients[i]!;
    const away = labsOf(colors).map(
      ([L, one, two]) => (L - 0.7) ** 2 / 2 + (one - a) ** 2 + (two - b) ** 2,
    );
    return { x: x - left, y: y - top, color: colors[away.indexOf(Math.min(...away))]! };
  });
  return {
    width: Math.max(0, ...tiles.map(({ x }) => x + 1)),
    height: Math.max(0, ...tiles.map(({ y }) => y + 1)),
    // The first tile, which the others go around.
    middle: [-left, -top] as const,
    tiles,
  };
}
