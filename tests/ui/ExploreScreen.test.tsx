import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { memo } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSimulation } from '../../src/data/load';
import { ExploreScreen } from '../../src/ui/ExploreScreen';
import { makeData } from './makeData';

vi.mock('../../src/data/load', async (original) => ({
  ...(await original<typeof import('../../src/data/load')>()),
  loadSimulation: vi.fn(),
}));
const map = vi.hoisted(() => ({ calls: [] as Record<string, any>[] }));
vi.mock('../../src/ui/MapView', () => ({
  MapView: memo(function MapView(props: Record<string, any>) {
    map.calls.push(props);
    return <section aria-label="Living map">{props.children}</section>;
  }),
}));
const load = vi.mocked(loadSimulation);

function Where() {
  const l = useLocation();
  return <output data-testid="where">{l.pathname + l.search}</output>;
}
const where = () => screen.getByTestId('where').textContent ?? '';
const search = () => new URLSearchParams(where().split('?')[1] ?? '');

async function open(url = '/sim/mini/explore') {
  load.mockResolvedValue(makeData());
  render(
    <MemoryRouter initialEntries={[url]}>
      <Where />
      <Routes>
        <Route path="/sim/:id/explore" element={<ExploreScreen />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByRole('group', { name: 'Future' });
}

beforeEach(() => {
  map.calls.length = 0;
  load.mockReset();
});
afterEach(() => vi.useRealTimers());

describe('ExploreScreen keeps its state in the URL', () => {
  it('writes the future, year and level to the URL when they change', async () => {
    await open();
    await userEvent.click(screen.getByRole('button', { name: /Managed title/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Romania' }));
    expect(search().get('future')).toBe('managed');
    expect(search().get('level')).toBe('romania');
    expect(search().get('year')).toBe('2026');
  });

  it('tints the page with the selected future by position, and follows a change', async () => {
    await open('/sim/mini/explore?future=fractured');
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('data-tone', '2');
    await userEvent.click(screen.getByRole('button', { name: /Managed title/ }));
    expect(main).toHaveAttribute('data-tone', '3');
  });

  it('carries the future to Compare', async () => {
    await open('/sim/mini/explore?future=fractured&year=2033&level=romania');
    const link = screen.getByRole('link', { name: 'Compare futures' });
    expect(link.getAttribute('href')).toBe('/sim/mini/compare?future=fractured&year=2033&level=romania');
  });

  it('does not write the year on every tick while playing, but does once playback stops', async () => {
    await open('/sim/mini/explore?year=2030');
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    fireClick(screen.getByRole('button', { name: 'Play' }));
    act(() => void vi.advanceTimersByTime(6500));
    expect(search().get('year')).toBe('2030');
    fireClick(screen.getByRole('button', { name: 'Pause' }));
    expect(Number(search().get('year'))).toBeGreaterThan(2030);
  });

  it('gives the memoised map a stable onZoomLevel across renders', async () => {
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Romania' }));
    await userEvent.click(screen.getByRole('button', { name: /Managed title/ }));
    const fns = new Set(map.calls.map((c) => c.onZoomLevel));
    expect(fns.size).toBe(1);
  });
});

function fireClick(el: HTMLElement) {
  act(() => el.click());
}
