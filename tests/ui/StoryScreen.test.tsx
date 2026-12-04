import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSimulation, SimulationNotFoundError } from '../../src/data/load';
import { StoryScreen } from '../../src/ui/StoryScreen';
import { makeData } from './makeData';

vi.mock('../../src/data/load', async (original) => ({
  ...(await original<typeof import('../../src/data/load')>()),
  loadSimulation: vi.fn(),
}));
vi.mock('../../src/ui/MapView', () => ({ MapView: () => <section aria-label="Living map" /> }));

const load = vi.mocked(loadSimulation);
const at = (future: string) =>
  render(
    <MemoryRouter initialEntries={[`/sim/mini/story/${future}`]}>
      <Routes>
        <Route path="/sim/:id/story/:future" element={<StoryScreen />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  load.mockReset();
});

describe('StoryScreen', () => {
  it('says it is loading while the simulation loads', () => {
    load.mockReturnValue(new Promise(() => {}));
    at('ai-boom');
    expect(screen.getByText('Loading the simulation…')).toBeInTheDocument();
  });

  it('shows the same alert and title as the other screens when the load fails', async () => {
    load.mockImplementation(() => Promise.reject(new SimulationNotFoundError('mini')));
    at('ai-boom');
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn't find this simulation/);
    expect(screen.getByRole('heading', { level: 1, name: 'Simulation not found' })).toBeInTheDocument();
  });

  it('a failed download says to check the connection', async () => {
    load.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')));
    at('managed');
    expect(await screen.findByRole('alert')).toHaveTextContent(/Check your connection/);
    expect(screen.getByRole('heading', { level: 1, name: 'Could not load the simulation' })).toBeInTheDocument();
  });

  it('an unknown future keeps today\'s "Unknown future." page, without loading anything', () => {
    at('nope');
    expect(screen.getByRole('heading', { level: 1, name: 'Story mode' })).toBeInTheDocument();
    expect(screen.getByText('Unknown future.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the start' })).toHaveAttribute('href', '/sim/mini');
    expect(load).not.toHaveBeenCalled();
  });

  it('a future with no story keeps the coming-soon page exactly', async () => {
    load.mockResolvedValue(makeData());
    at('managed');
    expect(await screen.findByRole('heading', { level: 1, name: 'Story mode' })).toBeInTheDocument();
    expect(screen.getByText('Story mode is coming soon.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore this future instead' })).toHaveAttribute('href', '/sim/mini/explore?future=managed');
    expect(screen.getByRole('link', { name: 'Back to the start' })).toHaveAttribute('href', '/sim/mini');
  });

  it('a future with a story plays it', async () => {
    const data = makeData();
    data.futures.managed.story = {
      future: 'managed',
      title: 'A calmer road',
      scenes: [
        { year: 2026, level: 'world', camera: { center: [0, 0], zoom: 2 }, narration: 'Hello.', focusIndicators: ['happiness'], focusCharacters: ['maria'], durationMs: 5000 },
      ],
    };
    load.mockResolvedValue(data);
    at('managed');
    expect(await screen.findByRole('heading', { level: 1, name: 'A calmer road' })).toBeInTheDocument();
    expect(screen.queryByText('Story mode is coming soon.')).toBeNull();
  });

  it('a story with no scenes falls back to coming soon rather than a broken player', async () => {
    const data = makeData();
    data.futures.managed.story = { future: 'managed', title: 'Empty', scenes: [] };
    load.mockResolvedValue(data);
    at('managed');
    expect(await screen.findByText('Story mode is coming soon.')).toBeInTheDocument();
  });
});
