import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, vi } from 'vitest';
import { loadSimulation, SimulationNotFoundError } from '../../src/data/load';
import type { Archetype } from '../../src/data/schema';
import { SampleLives, SampleLivesScreen } from '../../src/ui/SampleLives';
import { makeData } from './makeData';

vi.mock('../../src/data/load', async (original) => ({
  ...(await original<typeof import('../../src/data/load')>()),
  loadSimulation: vi.fn(),
}));
const load = vi.mocked(loadSimulation);

const fut = (job: string) => ({
  snapshot: { job, incomeBand: 'upper-middle' as const, home: 'A flat', family: 'Two kids', health: 'Good', happiness: 7 },
  path: [
    { year: 2030, text: 'Step one' },
    { year: 2035, text: 'Step two' },
  ],
});
const archetype: Archetype = {
  id: 'office-b',
  ageBand: '30-44',
  jobFamily: 'office',
  place: 'bucharest',
  label: 'Office worker',
  futures: { 'ai-boom': fut('Boom job'), fractured: fut('Fractured job'), managed: fut('Managed job') },
};

function setup(archetypes: Archetype[] = [archetype]) {
  const data = makeData();
  data.archetypes = archetypes;
  render(
    <MemoryRouter>
      <SampleLives id="mini" data={data} />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

async function fill(user: ReturnType<typeof userEvent.setup>, age: string, work: string, place: string) {
  await user.click(screen.getByRole('radio', { name: age }));
  await user.click(screen.getByRole('radio', { name: work }));
  await user.click(screen.getByRole('radio', { name: place }));
  await user.click(screen.getByRole('button', { name: 'Show my 2040' }));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('SampleLives', () => {
  it('offers the three questions with an en dash in age bands', () => {
    setup();
    expect(within(screen.getByRole('group', { name: 'Your age today' })).getByRole('radio', { name: '30–44' })).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Your work' })).getByRole('radio', { name: 'Office and admin' })).toBeInTheDocument();
    const place = screen.getByRole('group', { name: 'Where you live' });
    expect(within(place).getByRole('radio', { name: 'Bucharest' })).toBeInTheDocument();
    expect(within(place).getByRole('radio', { name: 'Romania, outside Bucharest' })).toBeInTheDocument();
    expect(within(place).getByRole('radio', { name: 'Elsewhere in the world' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('shows no results until all three questions are answered', async () => {
    const user = setup();
    await user.click(screen.getByRole('radio', { name: '30–44' }));
    await user.click(screen.getByRole('radio', { name: 'Bucharest' }));
    await user.click(screen.getByRole('button', { name: 'Show my 2040' }));
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('keeps an acronym at the start of a label, and says where for the world', async () => {
    const user = setup([{ ...archetype, id: 'world-30-44-tech', jobFamily: 'tech', place: 'world', label: 'IT project manager' }]);
    await fill(user, '30–44', 'Tech and IT', 'Elsewhere in the world');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Someone like you: IT project manager, aged 30–44 today, elsewhere in the world' }),
    ).toBeInTheDocument();
  });

  it('labels the results as speculative, not a forecast', async () => {
    const user = setup();
    await fill(user, '30–44', 'Office and admin', 'Bucharest');
    expect(screen.getByText(/^Speculative:/)).toHaveTextContent('not a forecast');
  });

  it('shows 3 future columns after submit, with focus on the results heading', async () => {
    const user = setup();
    await fill(user, '30–44', 'Office and admin', 'Bucharest');
    const heading = screen.getByRole('heading', { level: 2, name: 'Someone like you: office worker, aged 30–44 today, in Bucharest' });
    expect(heading).toHaveFocus();
    const cols = screen.getAllByRole('listitem').filter((li) => li.classList.contains('you__col'));
    expect(cols).toHaveLength(3);
    expect(cols[0]).toHaveTextContent('Boom title');
    expect(cols[1]).toHaveTextContent('Fractured title');
    expect(cols[2]).toHaveTextContent('Managed title');
    expect(cols[0]).toHaveTextContent('Boom job');
    expect(cols[0]).toHaveTextContent('7 out of 10');
    expect(cols[0]).toHaveTextContent('Upper-middle income');
    expect(cols[0]).toHaveTextContent('2035');
    expect(within(cols[0]).getByRole('link', { name: /Explore this future/ })).toHaveAttribute('href', '/sim/mini/explore?future=ai-boom');
    expect(screen.queryByText(/so this is the closest/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Mini home' })).toHaveAttribute('href', '/sim/mini');
  });

  it('says it is the closest match, and what differs, when nothing matches exactly', async () => {
    const user = setup();
    await fill(user, '60+', 'Farming', 'Romania, outside Bucharest');
    const note = screen.getByText(/so this is the closest/);
    expect(note).toHaveTextContent('age (you chose 60+)');
    expect(note).toHaveTextContent('work (you chose Farming)');
    expect(note).toHaveTextContent('place (you chose Romania, outside Bucharest)');
  });

  it('does not fetch or touch storage after submit', async () => {
    const user = setup();
    const f = vi.spyOn(globalThis, 'fetch');
    const spies = (['getItem', 'setItem', 'removeItem', 'clear', 'key'] as const).map((m) => vi.spyOn(Storage.prototype, m));
    await fill(user, '30–44', 'Office and admin', 'Bucharest');
    expect(f).not.toHaveBeenCalled();
    spies.forEach((s) => expect(s).not.toHaveBeenCalled());
  });
});

describe('SampleLivesScreen', () => {
  it('gives each result column its future\'s tone, by position', async () => {
    const user = setup();
    await fill(user, '30–44', 'Office and admin', 'Bucharest');
    const cols = screen.getAllByRole('listitem').filter((li) => li.classList.contains('you__col'));
    expect(cols.map((c) => c.getAttribute('data-tone'))).toEqual(['1', '2', '3']);
  });

  it('shows the form when the simulation has archetypes', async () => {
    const data = makeData();
    data.archetypes = [archetype];
    load.mockResolvedValue(data);
    render(
      <MemoryRouter initialEntries={['/sim/mini/samples']}>
        <Routes>
          <Route path="/sim/:id/samples" element={<SampleLivesScreen />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('group', { name: 'Your age today' })).toBeInTheDocument();
  });

  it('falls back to coming soon when there are no archetypes', async () => {
    load.mockResolvedValue(makeData());
    render(
      <MemoryRouter initialEntries={['/sim/mini/samples']}>
        <Routes>
          <Route path="/sim/:id/samples" element={<SampleLivesScreen />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('Sample lives are coming soon.')).toBeInTheDocument();
  });

  it('shows the not-found alert when the simulation is missing', async () => {
    load.mockRejectedValue(new SimulationNotFoundError('nope'));
    render(
      <MemoryRouter initialEntries={['/sim/nope/samples']}>
        <Routes>
          <Route path="/sim/:id/samples" element={<SampleLivesScreen />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/Check the link/);
  });
});

describe('Sample lives: what the page is', () => {
  it('is titled "Sample lives", says these are written lives and links to the life you live yourself', () => {
    setup([archetype, { ...archetype, id: 'other' }]);
    expect(screen.getByRole('heading', { level: 1, name: 'Sample lives' })).toBeInTheDocument();
    expect(screen.getByText(/These are 2 written lives, also for Romania and the world/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Live your 2040' })).toHaveAttribute('href', '/sim/mini/you');
  });
});
