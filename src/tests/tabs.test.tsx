import { beforeEach, expect, test } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from '../App';
import { fresh, attemptKey, boardTiles, find, begin } from './helpers';

beforeEach(fresh);

test('leaving keeps the moves on screen when another tab replaced or removed the save', () => {
  const key = attemptKey('Classic');
  const id = 'v3-4x4-35236fda346627c1c9ffd572-c-42';
  const other = JSON.stringify({ id, history: [[1, 2]], hints: 0, undos: 0, activeHint: false });
  const click = (label: string) => fireEvent.click(find(label));
  render(<App />);
  begin('Classic');
  // Without moves there is nothing to keep, so the other game stays.
  localStorage.setItem(key, other);
  click('Back to start');
  expect(localStorage.getItem(key)).toBe(other);
  localStorage.removeItem(key);
  cleanup();
  render(<App />);
  begin('Classic');
  fireEvent.click(boardTiles()[1]!);
  fireEvent.click(boardTiles()[2]!);
  const own = localStorage.getItem(key);
  localStorage.setItem(key, other);
  click('Back to start');
  expect(screen.getByRole('dialog')).toHaveTextContent('Another tab saved a different game.');
  click('Cancel');
  expect(localStorage.getItem(key)).toBe(other);
  localStorage.removeItem(key);
  click('Back to start');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(localStorage.getItem(key)).toBe(own);
  expect(find('Continue Classic level 1')).toBeVisible();
});

test('a shared puzzle can be removed, after a question once it has moves', () => {
  const click = (label: string | RegExp) => fireEvent.click(find(label));
  const card = () => screen.queryByRole('region', { name: 'Shared puzzle' });
  for (const played of [false, true]) {
    history.replaceState(null, '', '?puzzle=v3-4x4-35236fda346627c1c9ffd572-c-42');
    const { unmount } = render(<App />);
    click(/Play shared puzzle/);
    if (played) {
      fireEvent.click(boardTiles()[1]!);
      fireEvent.click(boardTiles()[2]!);
    }
    click('Back to start');
    unmount();
    const again = render(<App />);
    expect(card()).toBeVisible();
    click('Remove shared puzzle');
    if (played) {
      expect(screen.getByRole('dialog')).toHaveTextContent('lose your swaps');
      click('Confirm remove');
    }
    expect(card()).toBeNull();
    expect(localStorage.getItem(attemptKey('Shared'))).toBeNull();
    expect(find('Start Daily')).toHaveFocus();
    again.unmount();
  }
});
