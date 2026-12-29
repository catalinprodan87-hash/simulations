import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, vi } from 'vitest';
import { loadSimulation } from '../../src/data/load';
import { clearSession, updateSession } from '../../src/life/session';
import { AboutScreen } from '../../src/ui/About';
import { BackToLife } from '../../src/ui/BackToLife';
import { CompareScreen } from '../../src/ui/CompareView';
import { ExploreScreen } from '../../src/ui/ExploreScreen';
import { liveALife } from './aLife';
import { makeData } from './makeData';

vi.mock('../../src/data/load', async (original) => ({
  ...(await original<typeof import('../../src/data/load')>()),
  loadSimulation: vi.fn(),
}));
vi.mock('../../src/ui/MapView', () => ({ MapView: () => <section aria-label="Living map" /> }));

beforeEach(() => vi.mocked(loadSimulation).mockResolvedValue(makeData()));
afterEach(() => act(() => clearSession('mini')));

const at = (url: string, path: string, el: React.ReactElement) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path={path} element={el} />
      </Routes>
    </MemoryRouter>,
  );
const back = () => screen.queryByRole('link', { name: 'Back to my life' });

describe('BackToLife', () => {
  it('shows nothing without a life in memory, also when the questions are only half answered', () => {
    updateSession('mini', { stage: 'questions', question: 2 });
    const { container } = at('/', '/', <BackToLife simId="mini" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('links to the life screen while a life is in memory, and goes away when it is cleared', () => {
    liveALife('mini');
    at('/', '/', <BackToLife simId="mini" />);
    expect(back()).toHaveAttribute('href', '/sim/mini/you');
    act(() => clearSession('mini'));
    expect(back()).toBeNull();
  });

  it.each([
    ['Explore', '/sim/mini/explore', '/sim/:id/explore', <ExploreScreen />],
    ['Compare', '/sim/mini/compare', '/sim/:id/compare', <CompareScreen />],
    ['How this works', '/sim/mini/about', '/sim/:id/about', <AboutScreen />],
  ])('stands beside the way home on %s', async (_n, url, path, el) => {
    liveALife('mini');
    at(url, path, el);
    const home = await screen.findByRole('link', { name: 'Mini home' });
    expect(home.parentElement).toContainElement(back());
  });
});

describe('Compare opened from a life', () => {
  it('starts at the year and future in the address', async () => {
    at('/sim/mini/compare?future=fractured&year=2031', '/sim/:id/compare', <CompareScreen />);
    expect(await screen.findByRole('slider', { name: 'Year' })).toHaveValue('2031');
    expect(screen.getByRole('link', { name: 'Explore this year' })).toHaveAttribute('href', '/sim/mini/explore?year=2031&level=world&future=fractured');
  });
});
