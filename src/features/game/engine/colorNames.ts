import { toOklab, type Color } from './gradient';

// Parts of the color circle by OKLab angle, up to the first number. Then the family and
// the words for a dark, a middle and a light color.
const circle = [
  [12, 'Pink', 'wine', 'rose', 'blush'],
  [40, 'Red', 'ruby', 'coral', 'peach'],
  [72, 'Orange', 'copper', 'amber', 'apricot'],
  [100, 'Yellow', 'bronze', 'gold', 'cream'],
  [120, 'Yellow', 'honey', 'citron', 'lemon'],
  [160, 'Green', 'pine', 'leaf', 'lime'],
  [200, 'Green', 'spruce', 'teal', 'mint'],
  [240, 'Blue', 'ocean', 'lagoon', 'sky'],
  [280, 'Blue', 'navy', 'cobalt', 'powder blue'],
  [310, 'Purple', 'indigo', 'violet', 'lavender'],
  [335, 'Purple', 'plum', 'orchid', 'lilac'],
  [360, 'Pink', 'berry', 'magenta', 'candy pink'],
] as const;

export const families = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Pink'] as const;
export type Family = (typeof families)[number];

function place(rgb: Color) {
  const [light, a, b] = toOklab(rgb);
  const angle = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  const [, family, ...words] = circle.find(([end]) => angle < end)!;
  const shade = light < 0.5 ? 0 : light < 0.76 ? 1 : 2;
  // Grays have no hue.
  if (Math.hypot(a, b) < 0.035) return { word: ['ink', 'silver', 'pearl'][shade]! };
  return { family, word: words[shade]! };
}

// The first corner and the one farthest from it, or another if both have one name.
export function colorName(colors: readonly Color[], width: number) {
  const last = colors.length - 1;
  const [first, ...others] = [0, last, width - 1, last - width + 1].map(
    (corner) => place(colors[corner]!).word,
  );
  const other = others.find((word) => word !== first);
  const start = first![0]!.toUpperCase() + first!.slice(1);
  return other ? `${start} to ${other}` : 'All ' + first;
}

// The families that color at least a fifth of the tiles, and always the largest one.
export function familiesOf(colors: readonly Color[]) {
  const found = colors.map((color) => place(color).family);
  const counts = families.map((family) => found.filter((one) => one === family).length);
  const enough = Math.max(1, Math.min(colors.length / 5, Math.max(...counts)));
  return families.filter((_, i) => counts[i]! >= enough);
}
