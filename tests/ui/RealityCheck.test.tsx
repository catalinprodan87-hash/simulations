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
  confidence: 'estimate',
  source: 's1',
  note: 'Baseline note.',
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
  it('gives each future column its tone, by position', () => {
    setup([row()]);
    const item = screen.getByRole('listitem');
    const cols = Array.from(item.querySelectorAll('.reality__future'));
    expect(cols.map((c) => c.getAttribute('data-tone'))).toEqual(['1', '2', '3']);
  });

  it('renders a row with indicator, level, year, actual with source, simulated per future and a text badge', () => {
    setup([row({ actual: 5.44, simulated: { 'ai-boom': 5.44, fractured: 9, managed: 5.9 } })]);
    const item = screen.getByRole('listitem');
    expect(item).toHaveTextContent('Happiness');
    expect(item).toHaveTextContent('World');
    expect(item).toHaveTextContent('2026');
    expect(item).toHaveTextContent('Published figure');
    expect(item).not.toHaveTextContent(/Actual/);
    expect(item).toHaveTextContent('Estimate');
    expect(item).toHaveTextContent('Baseline note.');
    expect(item).toHaveTextContent('5.44');
    expect(item).toHaveTextContent('World Happiness Report');
    expect(item).toHaveTextContent('Boom title');
    expect(item).toHaveTextContent('Fractured title');
    expect(item).toHaveTextContent('Managed title');
    expect(within(item).getByText('Close')).toBeInTheDocument();
    expect(within(item).getByText('Off')).toBeInTheDocument();
    expect(within(item).getByText('Way off')).toBeInTheDocument();
  });
  it('links to How this works near the top', () => {
    setup([row()]);
    const link = screen.getByRole('link', { name: 'How this works' });
    expect(link).toHaveAttribute('href', '/sim/mini/about');
    expect(screen.getByRole('heading', { level: 1 }).compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(link.compareDocumentPosition(screen.getByRole('list')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('shows a (source id) in a note as a short source link, not the raw id', () => {
    setup([row({ note: 'See (source s1) for more.' })]);
    const note = document.querySelector('.reality__note')!;
    expect(note.textContent).toBe('See (WHR, 2024) for more.');
    expect(note.querySelector('a')).toHaveAttribute('title', 'World Happiness Report');
  });
  it('the source title is a link to the source in a new tab', () => {
    setup([row()]);
    const link = screen.getByRole('link', { name: /^World Happiness Report ?\(opens in a new tab\)$/ });
    expect(link).toHaveAttribute('href', 'https://example.org');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
  it('the list has an explicit role and the badge reads after a spoken comma', () => {
    setup([row({ simulated: { 'ai-boom': 5, fractured: 5, managed: 5 } })]);
    expect(screen.getByRole('list')).toHaveAttribute('role', 'list');
    const dd = screen.getByText('Boom title').closest('div')!.querySelector('dd')!;
    expect(dd.textContent).toBe('5 /10, Close');
  });
  it('shows no badge for a missing value', () => {
    setup([row({ simulated: { 'ai-boom': undefined as unknown as number, fractured: 5, managed: 5 } })]);
    expect(screen.getAllByText(/Close/)).toHaveLength(2);
  });
  it('shows no badge in any column when the published figure is not a number', () => {
    setup([row({ actual: Number.NaN })]);
    expect(screen.queryByText(/^(Close|Off|Way off)$/)).toBeNull();
    expect(document.body.textContent).not.toMatch(/NaN/);
  });
  it('shows the launch notice when every row is 2026', () => {
    setup([row()]);
    expect(
      screen.getByText('Starts in 2027: 2026 is the starting point, built from published figures, so the simulation matches it by design.'),
    ).toBeInTheDocument();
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
    expect(await screen.findByRole('alert')).toHaveTextContent(/Check the link/);
    expect(screen.getByRole('alert')).not.toHaveTextContent(/manifest/);
    expect(screen.getByRole('heading', { level: 1, name: 'Simulation not found' })).toBeInTheDocument();
  });
});
