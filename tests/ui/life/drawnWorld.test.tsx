/* A life in a drawn world on the screens: what is said of the world, that nothing gives away what comes, and the page of 2040. */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { clearSimulationCache, loadSimulation } from '../../../src/data/load';
import { FUTURE_IDS, YEARS, type FutureId } from '../../../src/data/years';
import type { LifeNumberId } from '../../../src/life/numbers';
import { beginLife, clearSession, getSession, updateSession, type LifeSession } from '../../../src/life/session';
import { pathOf } from '../../../src/life/worlds';
import { LifeScreen } from '../../../src/ui/life/LifeScreen';
import { sharesInWords, worldName, worldTitle } from '../../../src/ui/worldName';
import { drawnContext, person, testLifeData } from '../../life/testNumbers';
import { serveFiles } from './fromDisk';

const ID = 'mankind-2040';
const MOVES: Partial<Record<LifeNumberId, number>> = {
  'world.drift': 0.8, 'world.recessionRate': 10, 'world.recessionUnemployment': 35, 'world.recessionGdp': -6, 'world.recessionYears': 3, 'world.energyRate': 8, 'world.energyPrice': 20, 'world.energyYears': 3,
};
const TITLES = { 'ai-boom': 'AI Boom', fractured: 'Fractured World', managed: 'Managed Transition' };
const futures = FUTURE_IDS.map((id) => ({ id, title: TITLES[id] }));

beforeEach(() => {
  clearSession(ID);
  clearSimulationCache();
  serveFiles();
  const real = fetch;
  vi.stubGlobal('fetch', (url: string) => (url.endsWith('/life.json') ? Promise.resolve(new Response(JSON.stringify(testLifeData(MOVES)), { headers: { 'Content-Type': 'application/json' } })) : real(url)));
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

const ctx = drawnContext(MOVES);
/** A world in which this holds. */
function seedWith(fits: (path: ReturnType<typeof pathOf>) => boolean): string {
  for (let k = 0; ; k++) if (fits(pathOf(ctx, `s${k}`))) return `s${k}`;
}
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

async function live(seed: string, session: Partial<LifeSession> = {}, future: FutureId | 'drawn' = 'drawn', world?: string) {
  beginLife(ID, { character: person(), seed, ...(world ? { world } : {}) }, future);
  updateSession(ID, session);
  const shown = render(
    <MemoryRouter initialEntries={[`/sim/${ID}/you`]}>
      <Routes>
        <Route path="/sim/:id/you" element={<LifeScreen />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByRole('group', { name: /Map of/ }, { timeout: 5000 });
  return shown;
}

describe('the names of a world', () => {
  it('are those of the written futures, or a drawn world', () => {
    expect(worldName(futures, 'managed')).toBe('Managed Transition');
    expect(worldName(futures, 'drawn')).toBe('a drawn world');
    expect(worldTitle(futures, 'drawn')).toBe('A drawn world');
    expect(sharesInWords(futures, { 'ai-boom': 0.4, fractured: 0.35, managed: 0.25 })).toBe('40% AI Boom, 35% Fractured World and 25% Managed Transition');
    expect(sharesInWords(futures, { 'ai-boom': 0.698, fractured: 0.3, managed: 0.002 })).toBe('70% AI Boom and 30% Fractured World');
    expect(sharesInWords(futures, { 'ai-boom': 0.001, fractured: 0.997, managed: 0.002 })).toBe('almost only Fractured World');
  });
});

describe('a year in a drawn world', () => {
  it('has a name and a colour of its own, and says what its numbers are a mix of', async () => {
    const seed = seedWith((p) => p.recession.begins[4] && !p.energy.begins[4]);
    const { container } = await live(seed, { year: 2030 });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('2030, A drawn world');
    expect(container.querySelector('main')).toHaveAttribute('data-tone', '0');
    // The recession is told on the card, without opening anything.
    expect(within(screen.getByRole('list', { name: 'In this world' })).getByText(/recession begins\./)).toBeInTheDocument();
    press('More about 2030');
    const panel = screen.getByTestId('life-sheet');
    const { weights } = pathOf(ctx, seed);
    const { manifest } = await loadSimulation(ID);
    expect(panel).toHaveTextContent(`This is a drawn world: nobody knows where it goes. In 2030 its numbers are a mix of the written futures: ${sharesInWords(manifest.futures, weights[4])}.`);
    fireEvent.click(within(panel).getByRole('button', { name: /^Where does this come from\?.*recession begins/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent('This world is drawn. In 2030 its numbers are a mix of the three written futures');
    expect(screen.getByRole('dialog')).toHaveTextContent('In the three written futures:');
    // No finer than the numbers it is a mix of.
    const value = within(screen.getByRole('dialog')).getByText(/^Unemployment, Bucharest/).nextElementSibling!;
    expect(value).toHaveTextContent(/^\d+(\.\d)?%/);
  });

  it('looks the same up to a year whatever comes after it', async () => {
    // Two worlds cannot share their years by chance, so the same life is seen at 2029 and, looking back, from 2040.
    const seed = seedWith((p) => p.recession.begins.some((b, i) => b && i > 4) && !p.recession.begins.slice(0, 4).some(Boolean));
    const early = await live(seed, { year: 2029 });
    press('More about 2029');
    const words = () => [...screen.getByTestId('life-sheet').querySelectorAll('.news, .year__crises')].map((e) => e.textContent);
    const first = words();
    expect(first.length).toBeGreaterThan(0);
    early.unmount();
    clearSession(ID);
    await live(seed, { year: 2040, stage: 'year', looking: 2029 });
    press('More about 2029');
    expect(words()).toEqual(first);
    expect(screen.queryByText(/drawn to head for/)).toBeNull();
  });

  it('shows nothing of a drawn world in a written future', async () => {
    const { container } = await live('a', { year: 2030 }, 'managed');
    expect(container.querySelector('main')).not.toHaveAttribute('data-tone', '0');
    press('More about 2030');
    expect(document.body).not.toHaveTextContent(/drawn world|nobody knows/i);
    expect(screen.queryByRole('list', { name: 'In this world' })).toBeNull();
  });
});

describe('2040 of a drawn world', () => {
  const end = { year: 2040, stage: 'end' } as const;

  it('says which course it took, in words, a picture and numbers beside the three futures', async () => {
    const seed = seedWith((p) => p.recession.begins.filter(Boolean).length === 1 && !p.energy.begins.some(Boolean));
    const path = pathOf(ctx, seed);
    await live(seed, end);
    const course = screen.getByRole('heading', { name: 'The course this world took' }).closest('section')!;
    expect(course).toHaveTextContent('In 2026 its numbers were a mix of the written futures by how likely each is: 40% AI Boom');
    expect(course).toHaveTextContent(`From the start it was drawn to head for ${TITLES[path.heading]}`);
    expect(course).toHaveTextContent(`A recession began in ${YEARS[path.recession.begins.indexOf(true)]}. No energy crisis came on top.`);
    expect(within(course).getByRole('img', { name: /^The shares of the three futures\. 2026: 40% AI Boom/ })).toBeInTheDocument();
    const table = within(course).getByRole('table');
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toHaveLength(4);
    expect(within(table).getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['Unemployment', 'At its highest', 'Pay since 2026', 'Average rent a month', 'Energy prices, 2026 = 100']);
    // It stands in the story of the life as well, in its own year.
    const began = YEARS[path.recession.begins.indexOf(true)];
    const story = screen.getByRole('heading', { name: 'Your story' }).closest('section')!;
    expect(within(story).getByText('A recession begins.').closest('li')).toHaveTextContent(String(began));
    // The same life in this world and the three futures.
    const lives = within(screen.getByRole('region', { name: 'Your 2040 in each future' })).getByRole('table');
    const columns = within(lives).getAllByRole('columnheader');
    expect(columns).toHaveLength(4);
    expect(columns[0]).toHaveTextContent('This world');
  });

  it('goes on in another drawn world, with new luck in the same world, or in a written future', async () => {
    const seed = 's1';
    await live(seed, end);
    press('Replay in another drawn world');
    const first = getSession(ID).life!;
    expect(getSession(ID)).toMatchObject({ future: 'drawn', year: 2026, life: { seed } });
    expect(first.world).toBeTruthy();
    act(() => updateSession(ID, end));
    fireEvent.click(await screen.findByRole('button', { name: /new luck/i }));
    expect(getSession(ID).life!.seed).not.toBe(seed);
    expect(getSession(ID).life!.world).toBe(first.world);
    act(() => updateSession(ID, end));
    fireEvent.click(await screen.findByRole('button', { name: 'Replay in Managed Transition' }));
    expect(getSession(ID).future).toBe('managed');
  });

  it('is offered from a written future too', async () => {
    await live('s1', end, 'managed');
    expect(screen.queryByRole('heading', { name: 'The course this world took' })).toBeNull();
    press('Replay in a drawn world');
    expect(getSession(ID)).toMatchObject({ future: 'drawn', life: { seed: 's1' } });
    expect(getSession(ID).life!.world).toBeUndefined();
  });
});
