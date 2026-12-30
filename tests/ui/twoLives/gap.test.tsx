import { cleanup, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import { gapText } from '../../../src/ui/twoLives/Gap';
import { openGame, playTo, press, title } from './game';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.location.hash = '';
});

const WISHED = 'Live the life you wished for';
const under = (name: RegExp) => within(screen.getByRole('heading', { level: 2, name }).parentElement!).getAllByText(/ (village|bucharest) (low|high)$/).map((e) => e.textContent!);

describe('the gap between what you do and what you wish', () => {
  it('is said in one plain sentence', () => {
    expect(gapText(2, 0)).toBe('In 2 of 4 moments, you wished for something else.');
    expect(gapText(1, 1)).toBe('In 1 of 4 moments, you wished for something else. In 1, you were not sure.');
    expect(gapText(0, 0)).toBe('In all 4 moments, you would do what you wish you would do.');
    expect(gapText(0, 3)).toBe('In 3 of 4 moments, you were not sure what you wished.');
    expect(gapText(0, 4)).toBe('In all 4 moments, you were not sure what you wished.');
    expect(gapText(4, 0)).toBe('In all 4 moments, you wished for something else.');
  });

  it('offers no other life when it would be the same one', async () => {
    await openGame();
    playTo(undefined, { sad: 'Not sure' });
    press('The village');
    expect(screen.getByText(gapText(0, 1))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: WISHED })).toBeNull();
  });
});

describe('the life you wished for', () => {
  it('shows the moments you would change and only those, what you did beside what you wished', async () => {
    await openGame();
    const did: Record<string, string[]> = {};
    for (const id of ['sad', 'father']) {
      playToFrom(id);
      press(`${id} answer 1`);
      did[id] = screen.getAllByText(new RegExp(`^${id} 1 `)).map((e) => e.textContent!);
      press('The other one');
    }
    playToFrom();
    press('Bucharest');
    expect(screen.getByText(gapText(2, 0))).toBeInTheDocument();
    press(WISHED);

    for (const [at, id, button] of [['At 16, ', 'sad', 'Next'], ['At 47, ', 'father', 'See the life you wished for']]) {
      expect(title()).toBe(`${at}${id} title`);
      expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
      expect(under(/^What you did/)).toEqual(did[id]);
      for (const text of under(/^What you wished/)) expect(text).toMatch(new RegExp(`^${id} 2 `));
      press(button);
    }

    expect(title()).toBe('The life you wished for');
    expect(screen.getByText('Dashed: the life you lived first.', { exact: false })).toBeInTheDocument();
    expect(screen.queryByText(gapText(2, 0))).toBeNull();
    expect(screen.queryByRole('heading', { name: 'What would you keep from each?' })).toBeNull();
    press('The village');
    expect(screen.queryByRole('button', { name: WISHED })).toBeNull();
    expect(screen.getByRole('heading', { name: 'What would you keep from each?' })).toBeInTheDocument();
    press('Live again');
    expect(title()).toBe('born title');
  });
});

/** Plays on from the moment on screen until `until`, first answers and "The same" everywhere. */
function playToFrom(until?: string) {
  for (;;) {
    const id = title()!.match(/(\w+) title$/)?.[1];
    if (!id || id === until) return;
    press(`${id} answer 1`);
    press(/^(The same|Next|See both lives)$/);
  }
}
