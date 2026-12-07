import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, vi } from 'vitest';
import { loadSimulation, SimulationNotFoundError } from '../../src/data/load';
import type { SimulationData } from '../../src/data/schema';
import { About, AboutScreen } from '../../src/ui/About';
import { makeData } from './makeData';

vi.mock('../../src/data/load', async (original) => ({
  ...(await original<typeof import('../../src/data/load')>()),
  loadSimulation: vi.fn(),
}));
const load = vi.mocked(loadSimulation);
afterEach(() => vi.clearAllMocks());

function fixture(): SimulationData {
  const data = makeData();
  data.sources.push({ id: 's2', title: 'Unused report', publisher: 'Nobody', year: 2021, url: 'https://example.org/unused' });
  data.sources.push({ id: 's3', title: 'Reality source', publisher: 'Stats office', year: 2025, url: 'https://example.org/real' });
  data.assumptions.push({
    id: 'd1',
    theme: 'driver',
    futures: ['ai-boom', 'fractured', 'managed'],
    text: 'AI keeps improving',
    reasoning: 'Compute keeps growing',
  });
  data.realityCheck = [
    { year: 2027, level: 'world', indicator: 'happiness', simulated: { 'ai-boom': 1, fractured: 1, managed: 1 }, actual: 1, confidence: 'estimate', source: 's3' },
    { year: 2027, level: 'world', indicator: 'gdp', simulated: { 'ai-boom': 1, fractured: 1, managed: 1 }, actual: 1, confidence: 'estimate', source: 's3' },
  ];
  data.baseline = {
    year: 2026,
    values: [{ level: 'world', indicator: 'happiness', unit: '/10', value: 5, confidence: 'estimate', source: 's1' }],
  };
  return data;
}

function setup(data = fixture()) {
  render(
    <MemoryRouter>
      <About id="mini" data={data} />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

describe('About', () => {
  it('has the h1, the way back, and the five headings in order', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1, name: 'How this works' })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('link', { name: 'Mini home' })).toHaveAttribute('href', '/sim/mini');
    const h2 = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(h2).toEqual(['What you are looking at', 'How sure is each number?', 'The assumptions', 'Sources', 'Keeping it honest']);
  });

  it('reads the title, years, levels and number of futures from the manifest', () => {
    setup();
    expect(screen.getByText(/Mini shows three possible futures for 2026 to 2040, at three levels: the world, Romania and Bucharest\./)).toBeInTheDocument();
    expect(screen.getByText(/They are not forecasts/)).toBeInTheDocument();
  });

  it('shows the three confidence badges with definitions and counts that add up', () => {
    const data = fixture();
    setup(data);
    const section = screen.getByRole('heading', { name: 'How sure is each number?' }).closest('section')!;
    for (const [label, cls] of [['Projection', 'projection'], ['Estimate', 'estimate'], ['Speculative', 'speculative']]) {
      const badge = within(section).getByText(label, { selector: '.badge' });
      expect(badge).toHaveClass('badge', `badge--${cls}`);
    }
    expect(section).toHaveTextContent('Taken from, or read between the points of, a published forecast. The source is named.');
    expect(section).toHaveTextContent('Worked out from real data with a simple, stated method.');
    expect(section).toHaveTextContent('A reasoned assumption about the future, explained below.');
    // fixture: 135 projection + 29 speculative + 1 baseline estimate = 165
    expect(section).toHaveTextContent('165 numbers: 82% projection, 1% estimate, 18% speculative.');
    const counts = [...section.querySelectorAll('[data-count]')].map((e) => Number(e.getAttribute('data-count')));
    expect(counts).toEqual([135, 1, 29]);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(165);
  });

  it('groups assumptions by theme, Main drivers first and open, others closed, with future titles', async () => {
    const user = setup();
    const groups = [...document.querySelectorAll('details.about__theme')];
    expect(groups.map((g) => g.querySelector('summary')!.textContent)).toEqual(['Main drivers', 'Economy', 'Meta']);
    expect(groups[0]).toHaveAttribute('open');
    expect(groups[1]).not.toHaveAttribute('open');
    const drivers = within(groups[0] as HTMLElement);
    expect(drivers.getByText('AI keeps improving')).toBeVisible();
    expect(drivers.getByText(/Applies to: Boom title, Fractured title, Managed title/)).toBeInTheDocument();
    expect(screen.getByText('Growth stays strong')).not.toBeVisible();
    await user.click(within(groups[1] as HTMLElement).getByText('Economy'));
    expect(screen.getByText('Growth stays strong')).toBeVisible();
    expect(within(groups[1] as HTMLElement).getByText(/Applies to: Boom title$/)).toBeVisible();
  });

  it('keeps the reasoning behind a nested "Why" disclosure', async () => {
    const user = setup();
    expect(screen.getByText('Compute keeps growing')).not.toBeVisible();
    const why = within(screen.getByText('AI keeps improving').closest('li')!).getByText('Why');
    await user.click(why);
    expect(screen.getByText('Compute keeps growing')).toBeVisible();
  });

  it('lists cited sources most used first, with publisher, year and "used for N numbers"', () => {
    setup();
    const list = screen.getByRole('list', { name: 'Sources used' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    // s1: happiness 3 x 15 + 1 baseline = 46; s3: 2 reality rows.
    expect(items[0]).toHaveTextContent('World Happiness Report');
    expect(items[0]).toHaveTextContent('WHR');
    expect(items[0]).toHaveTextContent('2024');
    expect(items[0]).toHaveTextContent('used for 46 numbers');
    expect(within(items[0]).getByRole('link', { name: 'World Happiness Report' })).toHaveAttribute('target', '_blank');
    expect(items[1]).toHaveTextContent('Reality source');
    expect(items[1]).toHaveTextContent('used for 2 numbers');
  });

  it('puts sources that no value cites under "Also consulted (N)"', async () => {
    const user = setup();
    const summary = screen.getByText('Also consulted (1)');
    expect(screen.getByText('Unused report')).not.toBeVisible();
    await user.click(summary);
    expect(screen.getByText('Unused report')).toBeVisible();
    expect(screen.getByText(/Nobody/)).toBeVisible();
  });

  it('says "used for 1 number" in the singular', () => {
    const data = fixture();
    data.realityCheck = [data.realityCheck[0]];
    setup(data);
    expect(screen.getByText(/used for 1 number$/)).toBeInTheDocument();
  });

  it('links to the reality check and the map credits, and states the privacy promise', () => {
    setup();
    expect(screen.getByRole('link', { name: 'Reality check' })).toHaveAttribute('href', '/sim/mini/reality');
    expect(screen.getByText(/runs entirely in your browser: nothing you enter is stored or sent/)).toBeInTheDocument();
    const os = screen.getByRole('link', { name: 'OpenFreeMap' });
    expect(os).toHaveAttribute('href', 'https://openfreemap.org');
    expect(os).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('link', { name: 'OpenMapTiles' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'OpenStreetMap contributors' })).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
  });
});

describe('AboutScreen', () => {
  const route = (id: string) => (
    <MemoryRouter initialEntries={[`/sim/${id}/about`]}>
      <Routes>
        <Route path="/sim/:id/about" element={<AboutScreen />} />
      </Routes>
    </MemoryRouter>
  );

  it('loads the simulation and shows the page', async () => {
    load.mockResolvedValue(fixture());
    render(route('mini'));
    expect(screen.getByText('Loading the simulation…')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 2, name: 'Sources' })).toBeInTheDocument();
  });

  it('shows the not-found alert and a heading for it', async () => {
    load.mockRejectedValue(new SimulationNotFoundError('nope'));
    render(route('nope'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Check the link/);
    expect(screen.getByRole('heading', { level: 1, name: 'Simulation not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Simulation home' })).toHaveAttribute('href', '/sim/nope');
  });

  it('shows the failed-download alert', async () => {
    load.mockRejectedValue(new TypeError('Failed to fetch'));
    render(route('mini'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Check your connection/);
  });
});
