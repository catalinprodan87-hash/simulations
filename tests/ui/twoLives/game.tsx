import { act, fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { App } from '../../../src/App';
import { clearTwoLivesCache } from '../../../src/twoLives/load';
import type { TwoLivesData } from '../../../src/twoLives/schema';
import { makeTwoLives } from '../../twoLives/makeTwoLives';

/** Answers every request for the files of Two lives with this data; anything else fails. */
export function serveTwoLives(data: TwoLivesData = makeTwoLives()) {
  clearTwoLivesCache();
  const { sources, assumptions, ...life } = data;
  const files: Record<string, unknown> = { 'life.json': life, 'sources.json': sources, 'assumptions.json': assumptions };
  const fetcher = vi.fn(async (url: string | URL | Request) => {
    const file = files[String(url).split('/simulations/two-lives/')[1]];
    return new Response(JSON.stringify(file ?? null), { status: file ? 200 : 404 });
  });
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}

/** Opens the game at an address and waits for its first screen. */
export async function openGame(data?: TwoLivesData, path = '') {
  const fetcher = serveTwoLives(data);
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  window.location.hash = `#/sim/two-lives${path}`;
  render(<App />);
  await screen.findByRole('heading', { level: 1, name: path ? 'How this works' : 'born title' });
  return fetcher;
}

export const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
export const title = () => screen.getByRole('heading', { level: 1 }).textContent;
export const goTo = (hash: string) => act(() => void (window.location.hash = hash));

export const UNSAID = ['sad', 'love', 'father', 'friend'];
export const ORDER = ['born', 'afternoon', 'sad', 'work', 'love', 'child', 'now', 'chest', 'father', 'friend', 'partner'];

/** Gives the first answer to every moment before `until` (or to all of them). Unsaid moments get these wishes, "The same" by default. */
export function playTo(until?: string, wishes: Record<string, string> = {}) {
  for (const id of ORDER) {
    if (id === until) return;
    press(`${id} answer 1`);
    press(UNSAID.includes(id) ? (wishes[id] ?? 'The same') : /^(Next|See both lives)$/);
  }
}
