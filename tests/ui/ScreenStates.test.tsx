import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSimulation, SimulationNotFoundError } from '../../src/data/load';
import { CompareScreen } from '../../src/ui/CompareView';
import { ExploreScreen } from '../../src/ui/ExploreScreen';
import { RealityCheckScreen } from '../../src/ui/RealityCheck';
import { StoryScreen } from '../../src/ui/StoryScreen';
import { SampleLivesScreen } from '../../src/ui/SampleLives';
import { ComingSoon } from '../../src/ui/ComingSoon';
import { makeData } from './makeData';

vi.mock('../../src/data/load', async (original) => ({
  ...(await original<typeof import('../../src/data/load')>()),
  loadSimulation: vi.fn(),
}));
vi.mock('../../src/ui/MapView', () => ({ MapView: () => <section aria-label="Living map" /> }));
const load = vi.mocked(loadSimulation);

const SCREENS: [string, string, string, React.ReactElement][] = [
  ['explore', '/sim/mini/explore', '/sim/:id/explore', <ExploreScreen />],
  ['compare', '/sim/mini/compare', '/sim/:id/compare', <CompareScreen />],
  ['story', '/sim/mini/story/ai-boom', '/sim/:id/story/:future', <StoryScreen />],
  ['samples', '/sim/mini/samples', '/sim/:id/samples', <SampleLivesScreen />],
  ['reality', '/sim/mini/reality', '/sim/:id/reality', <RealityCheckScreen />],
];
const at = (url: string, path: string, el: React.ReactElement) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path={path} element={el} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  load.mockReset();
});

describe.each(SCREENS)('%s: back link and h1 in every state', (_n, url, path, el) => {
  it('while loading: an h1 and the "Simulation home" link', () => {
    load.mockReturnValue(new Promise(() => {}));
    at(url, path, el);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Simulation home' })).toHaveAttribute('href', '/sim/mini');
  });
  it('on error: an h1, the alert and the "Simulation home" link', async () => {
    load.mockImplementation(() => Promise.reject(new SimulationNotFoundError('mini')));
    at(url, path, el);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Simulation not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Simulation home' })).toHaveAttribute('href', '/sim/mini');
  });
});

describe('Compare loading', () => {
  it('names itself "Compare futures"', () => {
    load.mockReturnValue(new Promise(() => {}));
    at('/sim/mini/compare', '/sim/:id/compare', <CompareScreen />);
    expect(screen.getByRole('heading', { level: 1, name: 'Compare futures' })).toBeInTheDocument();
  });
});

describe('Sample lives and Coming soon', () => {
  it('use "<title> home" once loaded', async () => {
    load.mockResolvedValue(makeData());
    at('/sim/mini/samples', '/sim/:id/samples', <SampleLivesScreen />);
    expect(await screen.findByRole('link', { name: 'Mini home' })).toHaveAttribute('href', '/sim/mini');
    expect(screen.queryByRole('link', { name: 'Back to the start' })).toBeNull();
  });
  it('ComingSoon uses the shared back link', () => {
    at('/sim/mini/story/ai-boom', '/sim/:id/story/:future', <ComingSoon kind="story" />);
    expect(screen.getByRole('link', { name: 'Simulation home' })).toHaveAttribute('href', '/sim/mini');
  });
});
