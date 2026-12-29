import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { clearSession, updateSession, getSession } from '../../src/life/session';
import { liveALife } from './aLife';
import { makeData } from './makeData';
import { SimEntry } from '../../src/ui/SimEntry';
import { ComingSoon, NotFound } from '../../src/ui/ComingSoon';
import { loadSimulation } from '../../src/data/load';
import type { SimulationData } from '../../src/data/schema';

vi.mock('../../src/data/load', () => ({ loadSimulation: vi.fn() }));
const load = vi.mocked(loadSimulation);

/** Boom and Fractured get their own assumption ids; Managed shares Boom's. */
function distinctData(): SimulationData {
  const d = makeData();
  d.manifest.futures[1].likelihood.assumption = 'a-frac';
  d.assumptions.push({ id: 'a-frac', theme: 'meta', futures: ['fractured'], text: 't', reasoning: 'Fractured own reasoning' });
  return d;
}

beforeEach(() => load.mockImplementation(async () => makeData()));

const renderEntry = () =>
  render(
    <MemoryRouter initialEntries={['/sim/mankind-2040']}>
      <Routes>
        <Route path="/sim/:id" element={<SimEntry />} />
      </Routes>
    </MemoryRouter>,
  );

const stubPhone = (matches: boolean) =>
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches, media: q, addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, onchange: null, dispatchEvent: () => false,
  }));
afterEach(() => vi.unstubAllGlobals());

describe('SimEntry', () => {
  it('shows the heading, the pair and the links with the right routes', async () => {
    renderEntry();
    expect(await screen.findByRole('heading', { level: 1, name: 'Mini' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Watch a future' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Watch a future/ })).toBeNull();
    expect(screen.getByRole('link', { name: /Explore freely/ })).toHaveAttribute('href', '/sim/mankind-2040/explore');
    expect(screen.getByRole('link', { name: 'Live your 2040' })).toHaveAttribute('href', '/sim/mankind-2040/you');
    expect(screen.getByRole('link', { name: /Sample lives/ })).toHaveAttribute('href', '/sim/mankind-2040/samples');
    expect(screen.getByRole('link', { name: /Compare the futures/ })).toHaveAttribute('href', '/sim/mankind-2040/compare');
    expect(screen.getByRole('link', { name: /Reality check/ })).toHaveAttribute('href', '/sim/mankind-2040/reality');
    expect(screen.getByRole('link', { name: /Back to all simulations/ })).toHaveAttribute('href', '/');
  });

  it('shows each future as a band link, in manifest order, with likelihood and confidence', async () => {
    renderEntry();
    await screen.findByRole('heading', { level: 3, name: 'Watch a future' });
    const bands = document.querySelectorAll('ul.bands > li.band > a.band__link');
    expect(bands).toHaveLength(3);
    expect([...bands].map((b) => b.getAttribute('data-tone'))).toEqual(['1', '2', '3']);
    expect(screen.getByRole('link', { name: /Boom title.*Boom.*40% likely.*Speculative/ })).toHaveAttribute('href', '/sim/mankind-2040/story/ai-boom');
    expect(screen.getByRole('link', { name: /Fractured title.*35% likely.*Speculative/ })).toHaveAttribute('href', '/sim/mankind-2040/story/fractured');
    expect(screen.getByRole('link', { name: /Managed title.*25% likely.*Speculative/ })).toHaveAttribute('href', '/sim/mankind-2040/story/managed');
  });

  it('shows the summary on a wide screen and the tagline on a phone', async () => {
    renderEntry();
    await screen.findByText('Boom summary');
    expect(screen.queryByText('Boom tagline')).toBeNull();
    cleanup();
    stubPhone(true);
    renderEntry();
    await screen.findByText('Boom tagline');
    expect(screen.queryByText('Boom summary')).toBeNull();
  });

  it('has exactly one chip in the "Watch a future" heading row', async () => {
    renderEntry();
    const h = await screen.findByRole('heading', { level: 3, name: 'Watch a future' });
    expect(h.parentElement!.querySelectorAll('.chip')).toHaveLength(1);
    expect(h.parentElement!.querySelector('.chip')).toHaveTextContent('Speculative');
  });

  it('leaves out the description line when it is empty, and shows it otherwise', async () => {
    renderEntry();
    await screen.findByRole('heading', { level: 3, name: 'Watch a future' });
    expect(document.querySelector('.entry__lede')).toBeNull();
    cleanup();
    load.mockImplementation(async () => {
      const d = makeData();
      d.manifest.description = 'A picture, not a prediction.';
      return d;
    });
    renderEntry();
    expect(await screen.findByText('A picture, not a prediction.')).toBeInTheDocument();
  });

  it('with one shared assumption there is one reasoning toggle', async () => {
    renderEntry();
    const toggles = await screen.findAllByRole('button', { name: /Why these likelihoods\?/ });
    expect(toggles).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /Why .* is \d+% likely/ })).toBeNull();
    await userEvent.click(toggles[0]);
    expect(screen.getByText(/Plain-English reasoning for odds/)).toBeVisible();
  });

  it('links to How this works, and from the shared reasoning', async () => {
    renderEntry();
    const link = await screen.findByRole('link', { name: 'How this works: sources, assumptions and how sure each number is' });
    expect(link).toHaveAttribute('href', '/sim/mankind-2040/about');
    const more = screen.getByRole('link', { name: 'More on how this works', hidden: true });
    expect(more).toHaveAttribute('href', '/sim/mankind-2040/about');
    expect(more).not.toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: /Why these likelihoods\?/ }));
    expect(more).toBeVisible();
  });

  it('with distinct assumptions each future has its own toggle and reasoning', async () => {
    load.mockImplementation(async () => distinctData());
    renderEntry();
    await screen.findByRole('heading', { level: 3, name: 'Watch a future' });
    expect(screen.queryByRole('button', { name: /Why these likelihoods\?/ })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Why Fractured title is 35% likely' }));
    expect(screen.getByText('Fractured own reasoning')).toBeVisible();
    expect(within(document.getElementById('why-fractured')!).getByRole('link', { name: 'More on how this works' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Why Boom title is 40% likely' }));
    expect(screen.getAllByText('Plain-English reasoning for odds').filter((e) => !e.hidden)).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Why Managed title is 25% likely' })).toBeInTheDocument();
  });

  it('closing sets aria-expanded false and hides the controlled content; IDREFs always resolve', async () => {
    renderEntry();
    const why = await screen.findByRole('button', { name: /Why these likelihoods\?/ });
    const target = () => document.getElementById(why.getAttribute('aria-controls') ?? '');
    expect(target()).not.toBeVisible();
    await userEvent.click(why);
    expect(target()).toBeVisible();
    await userEvent.click(why);
    expect(why).toHaveAttribute('aria-expanded', 'false');
    expect(target()).not.toBeVisible();
  });
});

const at = (path: string, route: string, el: React.ReactElement) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={route} element={el} />
      </Routes>
    </MemoryRouter>,
  );

describe('SimEntry: the life comes first', () => {
  afterEach(() => act(() => clearSession('mankind-2040')));

  const atEntryWithLife = () =>
    render(
      <MemoryRouter initialEntries={['/sim/mankind-2040']}>
        <Routes>
          <Route path="/sim/:id" element={<SimEntry />} />
          <Route path="/sim/:id/you" element={<p>The life screen</p>} />
        </Routes>
      </MemoryRouter>,
    );

  it('puts "Live your 2040" first, then "Explore the world" with everything else', async () => {
    renderEntry();
    const live = await screen.findByRole('link', { name: 'Live your 2040' });
    expect(live).toHaveAccessibleDescription(
      'Create a character, choose a future, and live 2026 to 2040 in Bucharest, year by year. Change things, or just watch.',
    );
    const world = screen.getByRole('heading', { level: 2, name: 'Explore the world' });
    expect(live.compareDocumentPosition(world) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const name of [/Boom title/, /Explore freely/, /Sample lives/, /Compare the futures/, /Reality check/, /How this works: sources/]) {
      const link = screen.getByRole('link', { name });
      expect(world.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING, String(name)).toBeTruthy();
    }
    expect(screen.queryByRole('button', { name: 'Start a new life' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Back to my life' })).toBeNull();
  });

  it('offers the way back into a life in memory, saying where it is', async () => {
    liveALife('mankind-2040', 'fractured', 2031);
    renderEntry();
    const back = await screen.findByRole('link', { name: 'Back to my life' });
    expect(back).toHaveAttribute('href', '/sim/mankind-2040/you');
    expect(back).toHaveAccessibleDescription('You are in 2031, in Fractured title.');
    expect(screen.queryByRole('link', { name: 'Live your 2040' })).toBeNull();
  });

  it('"Start a new life" asks first, and says what is lost', async () => {
    liveALife('mankind-2040', 'fractured', 2031);
    updateSession('mankind-2040', { choices: { 2027: 'raise', 2029: 'club' }, notes: { 2028: 'adopt a cat' } });
    atEntryWithLife();
    const button = await screen.findByRole('button', { name: 'Start a new life' });
    await userEvent.click(button);
    const dialog = screen.getByRole('dialog', { name: 'Start a new life?' });
    expect(dialog).toHaveTextContent('your character, the years up to 2031, your 2 changes and what you wrote');
    expect(getSession('mankind-2040').life).toBeDefined();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep my life as it is' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button).toHaveFocus();
    expect(getSession('mankind-2040').life).toBeDefined();

    await userEvent.click(button);
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Start a new life' }));
    expect(screen.getByText('The life screen')).toBeInTheDocument();
    expect(getSession('mankind-2040').life).toBeUndefined();
    expect(getSession('mankind-2040').stage).toBe('start');
  });

  it('names only what there is to lose', async () => {
    liveALife('mankind-2040', 'fractured', 2026);
    atEntryWithLife();
    await userEvent.click(await screen.findByRole('button', { name: 'Start a new life' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('You will lose this life: your character and the years up to 2026.');
    expect(dialog).not.toHaveTextContent(/change|wrote/);
  });
});

describe('ComingSoon and NotFound', () => {
  it('story: honest message, explore link with the future, back link', () => {
    at('/sim/mankind-2040/story/managed', '/sim/:id/story/:future', <ComingSoon kind="story" />);
    expect(screen.getByText('Story mode is coming soon.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore this future instead' })).toHaveAttribute('href', '/sim/mankind-2040/explore?future=managed');
    expect(screen.getByRole('link', { name: /Simulation home/ })).toHaveAttribute('href', '/sim/mankind-2040');
  });
  it('story with an unknown future says so and links back to the entry screen', () => {
    at('/sim/mankind-2040/story/nope', '/sim/:id/story/:future', <ComingSoon kind="story" />);
    expect(screen.getByText('Unknown future.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Explore this future instead/ })).toBeNull();
    expect(screen.getAllByRole('link').every((l) => l.getAttribute('href') === '/sim/mankind-2040')).toBe(true);
  });
  it('samples: honest message and explore link', () => {
    at('/sim/mankind-2040/samples', '/sim/:id/samples', <ComingSoon kind="samples" />);
    expect(screen.getByText('Sample lives are coming soon.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore/ })).toHaveAttribute('href', '/sim/mankind-2040/explore');
  });
  it('not found: message and link to the entry screen', () => {
    at('/sim/mankind-2040/zzz', '/sim/:id/*', <NotFound />);
    expect(screen.getByText('Page not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Simulation home/ })).toHaveAttribute('href', '/sim/mankind-2040');
  });
});
