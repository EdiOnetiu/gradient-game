import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { ColorMap } from './features/game/me/Colors';

test('the map of colors has no empty places once every color is found', () => {
  const { container, rerender } = render(<ColorMap found={{ has: () => true }} />);
  const cells = [...container.querySelectorAll('rect')].map((one) =>
    ['x', 'y', 'width', 'height'].map((name) => Number(one.getAttribute(name))),
  );
  expect(cells).toHaveLength(248);
  // Each point belongs to exactly one color.
  for (let x = 0.5; x < 24; x++)
    for (let y = 0.05; y < 13; y += 0.1)
      expect(
        cells.filter(([a, b, w, h]) => x > a! && x < a! + w! && y > b! && y < b! + h!),
      ).toHaveLength(1);
  rerender(<ColorMap found={{ has: ({ place }) => place === 0 }} />);
  expect(container.querySelectorAll('[data-found="false"]')).toHaveLength(247);
});
