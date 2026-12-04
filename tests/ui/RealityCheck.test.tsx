import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { clearSimulationCache } from '../../src/data/load';
import type { RealityRow } from '../../src/data/schema';
import { RealityCheck, RealityCheckScreen } from '../../src/ui/RealityCheck';
import { makeData } from './makeData';

const row = (over: Partial<RealityRow> = {}): RealityRow => ({
  year: 2026,
  level: 'world',
  indicator: 'happiness',
  simulated: { 'ai-boom': 5, fractured: 5, managed: 5 },
  actual: 5,
  source: 's1',
  ...over,
});

function setup(rows: RealityRow[]) {
  const data = makeData();
  data.realityCheck = rows;
  render(
    <MemoryRouter>
      <RealityCheck id="mini" data={data} />
    </MemoryRouter>,
  );
}

describe('RealityCheck', () => {
  it('renders a row with indicator, level, year, actual with source, simulated per future and a text badge', () => {
    setup([row({ actual: 5.44, simulated: { 'ai-boom': 5.44, fractured: 9, managed: 5.9 } })]);
    const item = screen.getByRole('listitem');
    expect(item).toHaveTextContent('Happiness');
    expect(item).toHaveTextContent('World');
    expect(item).toHaveTextContent('2026');
    expect(item).toHaveTextContent('5.44');
    expect(item).toHaveTextContent('World Happiness Report');
    expect(item).toHaveTextContent('Boom title');
    expect(item).toHaveTextContent('Fractured title');
    expect(item).toHaveTextContent('Managed title');
    expect(within(item).getByText('Close')).toBeInTheDocument();
    expect(within(item).getByText('Off')).toBeInTheDocument();
    expect(within(item).getByText('Way off')).toBeInTheDocument();
  });
  it('shows the launch notice when every row is 2026', () => {
    setup([row()]);
    expect(screen.getByText('Starts in 2027: the 2026 baseline is real data.')).toBeInTheDocument();
  });
  it('hides the notice when a later row exists, and lists every row', () => {
    setup([row(), row({ year: 2027, indicator: 'gdp' })]);
    expect(screen.queryByText(/Starts in 2027/)).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
  it('shows "no data" instead of NaN for a missing value', () => {
    setup([row({ simulated: { 'ai-boom': undefined as unknown as number, fractured: 5, managed: 5 } })]);
    expect(screen.getByText(/no data/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/NaN/);
  });
  it('says so when there are no rows at all', () => {
    setup([]);
    expect(screen.getByText(/No reality-check rows/)).toBeInTheDocument();
  });
});

describe('RealityCheckScreen error state', () => {
  it('shows an alert and "Simulation not found"', async () => {
    clearSimulationCache();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('Not found', { status: 404 }));
    render(
      <MemoryRouter initialEntries={['/sim/nope/reality']}>
        <Routes>
          <Route path="/sim/:id/reality" element={<RealityCheckScreen />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/manifest/);
    expect(screen.getByRole('heading', { level: 1, name: 'Simulation not found' })).toBeInTheDocument();
  });
});
