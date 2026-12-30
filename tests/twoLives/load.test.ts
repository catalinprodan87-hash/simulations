import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clearTwoLivesCache, loadTwoLives } from '../../src/twoLives/load';
import type { TwoLivesData } from '../../src/twoLives/schema';
import { makeTwoLives } from './makeTwoLives';

function serve(data: TwoLivesData, status = 200) {
  const { sources, assumptions, ...life } = data;
  const files: Record<string, unknown> = { 'life.json': life, 'sources.json': sources, 'assumptions.json': assumptions };
  const fetchMock = vi.fn(async (url: string) => new Response(JSON.stringify(files[url.split('/').at(-1)!]), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
beforeEach(clearTwoLivesCache);
afterEach(() => vi.unstubAllGlobals());

it('loads the three files once', async () => {
  const fetchMock = serve(makeTwoLives());
  expect(await loadTwoLives()).toEqual(makeTwoLives());
  await loadTwoLives();
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(fetchMock.mock.calls.map(([url]) => url)).toContain(`${import.meta.env.BASE_URL}simulations/two-lives/life.json`);
});

it('a failed load rejects, and the next call tries again', async () => {
  serve(makeTwoLives(), 500);
  await expect(loadTwoLives()).rejects.toThrow('life.json');
  serve(makeTwoLives());
  await expect(loadTwoLives()).resolves.toEqual(makeTwoLives());
});

it('a file of the wrong shape rejects', async () => {
  serve(makeTwoLives((d) => void (d.moments[0].title = '')));
  await expect(loadTwoLives()).rejects.toThrow('life.json');
});
