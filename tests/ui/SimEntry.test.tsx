import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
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

describe('SimEntry', () => {
  it('shows the three big buttons with the right routes', async () => {
    renderEntry();
    expect(await screen.findByRole('heading', { level: 1, name: 'Mini' })).toBeInTheDocument();
    const watch = screen.getByRole('button', { name: /Watch a future/ });
    expect(watch).toHaveTextContent('▶ Watch a future');
    expect(watch).toHaveAccessibleName(/^Watch a future/);
    expect(watch).toHaveTextContent('Story mode: a guided story through one of three futures');
    expect(screen.getByRole('link', { name: /Explore freely/ })).toHaveAttribute('href', '/sim/mankind-2040/explore');
    expect(screen.getByRole('link', { name: /Your 2040/ })).toHaveAttribute('href', '/sim/mankind-2040/you');
    expect(screen.getByRole('link', { name: /Compare the futures/ })).toHaveAttribute('href', '/sim/mankind-2040/compare');
    expect(screen.getByRole('link', { name: /Reality check/ })).toHaveAttribute('href', '/sim/mankind-2040/reality');
    expect(screen.getByRole('link', { name: /Back to all simulations/ })).toHaveAttribute('href', '/');
  });

  it('"Watch a future" offers the 3 futures with likelihood, speculative, and one shared reasoning toggle', async () => {
    renderEntry();
    await userEvent.click(await screen.findByRole('button', { name: /Watch a future/ }));
    const boom = screen.getByRole('link', { name: /Boom title.*40% likely.*Speculative/ });
    expect(boom).toHaveAttribute('href', '/sim/mankind-2040/story/ai-boom');
    expect(screen.getByRole('link', { name: /Fractured title/ })).toHaveAttribute('href', '/sim/mankind-2040/story/fractured');
    expect(screen.getByRole('link', { name: /Managed title/ })).toHaveAttribute('href', '/sim/mankind-2040/story/managed');
    expect(screen.getAllByText('Speculative')).toHaveLength(3);
    const toggles = screen.getAllByRole('button', { name: /Why these likelihoods\?/ });
    expect(toggles).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /Why .* is \d+% likely/ })).toBeNull();
    await userEvent.click(toggles[0]);
    expect(screen.getByText(/Plain-English reasoning for odds/)).toBeVisible();
  });

  it('links to How this works under the big buttons, and from the shared reasoning', async () => {
    renderEntry();
    const link = await screen.findByRole('link', { name: 'How this works: sources, assumptions and how sure each number is' });
    expect(link).toHaveAttribute('href', '/sim/mankind-2040/about');
    await userEvent.click(screen.getByRole('button', { name: /Watch a future/ }));
    const more = screen.getByRole('link', { name: 'More on how this works', hidden: true });
    expect(more).toHaveAttribute('href', '/sim/mankind-2040/about');
    expect(more).not.toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: /Why these likelihoods\?/ }));
    expect(more).toBeVisible();
  });

  it('with distinct assumptions each future has its own toggle and reasoning', async () => {
    load.mockImplementation(async () => distinctData());
    renderEntry();
    await userEvent.click(await screen.findByRole('button', { name: /Watch a future/ }));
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
    const watch = await screen.findByRole('button', { name: /Watch a future/ });
    expect(document.getElementById(watch.getAttribute('aria-controls') ?? '')).not.toBeVisible();
    await userEvent.click(watch);
    expect(watch).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('entry-futures')).toBeVisible();
    const why = screen.getByRole('button', { name: /Why these likelihoods\?/ });
    const target = () => document.getElementById(why.getAttribute('aria-controls') ?? '');
    expect(target()).not.toBeVisible();
    await userEvent.click(why);
    expect(target()).toBeVisible();
    await userEvent.click(why);
    expect(why).toHaveAttribute('aria-expanded', 'false');
    expect(target()).not.toBeVisible();
    await userEvent.click(watch);
    expect(watch).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('entry-futures')).not.toBeVisible();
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
  it('you: honest message and explore link', () => {
    at('/sim/mankind-2040/you', '/sim/:id/you', <ComingSoon kind="you" />);
    expect(screen.getByText('Your 2040 is coming soon.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore/ })).toHaveAttribute('href', '/sim/mankind-2040/explore');
  });
  it('not found: message and link to the entry screen', () => {
    at('/sim/mankind-2040/zzz', '/sim/:id/*', <NotFound />);
    expect(screen.getByText('Page not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Simulation home/ })).toHaveAttribute('href', '/sim/mankind-2040');
  });
});
