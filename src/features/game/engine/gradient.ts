export type Color = readonly [number, number, number];
export type Corners = readonly [
  topLeft: Color,
  topRight: Color,
  bottomLeft: Color,
  bottomRight: Color,
];

const toLinear = (byte: number) => {
  const v = byte / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const toByte = (linear: number) => {
  const v = Math.min(1, Math.max(0, linear));
  return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
};

export function toOklab(rgb: Color): Color {
  const r = toLinear(rgb[0]);
  const g = toLinear(rgb[1]);
  const b = toLinear(rgb[2]);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

// Null outside sRGB, with a small tolerance for rounding in the conversion.
export function toRgb([L, a, b]: Color): Color | null {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ] as const;
  if (linear.some((v) => v < -1e-4 || v > 1.0001)) return null;
  return [toByte(linear[0]), toByte(linear[1]), toByte(linear[2])];
}

const mix = (a: Color, b: Color, t: number): Color => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export const chroma = ([, a, b]: Color) => Math.hypot(a, b);

// Oklab in reading order.
export function blend(corners: Corners, width: number, height: number): Color[] {
  const [topLeft, topRight, bottomLeft, bottomRight] = corners;
  const colors: Color[] = [];
  for (let row = 0; row < height; row++)
    for (let col = 0; col < width; col++) {
      const across = col / (width - 1);
      const top = mix(topLeft, topRight, across);
      const bottom = mix(bottomLeft, bottomRight, across);
      colors.push(mix(top, bottom, row / (height - 1)));
    }
  return colors;
}

// Null when any blend leaves sRGB.
export function blendCorners(
  [topLeft, topRight, bottomLeft, bottomRight]: Corners,
  width: number,
  height: number,
): readonly Color[] | null {
  const corners = [
    toOklab(topLeft),
    toOklab(topRight),
    toOklab(bottomLeft),
    toOklab(bottomRight),
  ] as const;
  const colors = blend(corners, width, height).map(toRgb);
  return colors.every((color) => color !== null) ? colors : null;
}

function contrast(a: Color, b: Color) {
  const luminance = (rgb: Color) =>
    0.2126 * toLinear(rgb[0]) + 0.7152 * toLinear(rgb[1]) + 0.0722 * toLinear(rgb[2]);
  const first = luminance(a) + 0.05;
  const second = luminance(b) + 0.05;
  return Math.max(first, second) / Math.min(first, second);
}

const white: Color = [255, 255, 255];
const ink: Color = [23, 22, 37]; // #171625

export function lockColor(tile: Color): 'white' | 'ink' {
  return contrast(tile, white) >= contrast(tile, ink) ? 'white' : 'ink';
}
