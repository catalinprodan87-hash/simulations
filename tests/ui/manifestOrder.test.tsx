import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { loadSimulation } from '../../src/data/load';
import { initialTimeline } from '../../src/sim/timeline';
import { CompareView } from '../../src/ui/CompareView';
import { IndicatorChart } from '../../src/ui/IndicatorChart';
import { RealityCheck } from '../../src/ui/RealityCheck';
import { SimEntry } from '../../src/ui/SimEntry';
import { StoryPlayer } from '../../src/ui/StoryPlayer';
import { Timeline } from '../../src/ui/Timeline';
import { SampleLives } from '../../src/ui/SampleLives';
import { makeReversedData } from './makeData';

vi.mock('../../src/data/load', () => ({ loadSimulation: vi.fn() }));
vi.mock('../../src/ui/MapView', () => ({ MapView: () => null })); // it needs WebGL

/* The manifest decides the order and the colours of the futures, on every screen: here it lists them the other way round. */
const data = makeReversedData();
const TITLES = ['Managed title', 'Fractured title', 'Boom title'];
const tones = (els: ArrayLike<Element>) => Array.from(els).map((el) => el.getAttribute('data-tone'));

describe('futures in manifest order', () => {
  it('the bands and the split bar agree in order, size and colour', async () => {
    vi.mocked(loadSimulation).mockResolvedValue(data);
    const entry = render(
      <MemoryRouter initialEntries={['/sim/mini']}>
        <Routes>
          <Route path="/sim/:id" element={<SimEntry />} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { level: 3, name: 'Watch a future' });
    const bands = [...document.querySelectorAll<HTMLElement>('.band__link')];
    expect(bands.map((b) => b.querySelector('.band__title')!.textContent)).toEqual(TITLES);
    const seen = bands.map((b) => [b.getAttribute('data-tone'), b.style.getPropertyValue('--pct')]);
    entry.unmount();

    render(<Timeline data={data} state={initialTimeline()} dispatch={vi.fn()} />, { wrapper: MemoryRouter });
    const segs = within(screen.getByRole('group', { name: 'Future' })).getAllByRole('button');
    expect(segs.map((s) => s.querySelector('.split__title')!.textContent)).toEqual(['Managed', 'Fractured', 'Boom']);
    expect(segs.map((s) => [s.getAttribute('data-tone'), s.style.flexGrow])).toEqual(seen);
    expect(seen).toEqual([['1', '25'], ['2', '35'], ['3', '40']]);
  });

  it('the Compare columns', () => {
    render(<CompareView id="mini" data={data} year={2030} level="world" onYearChange={vi.fn()} onLevelChange={vi.fn()} />, { wrapper: MemoryRouter });
    const cols = screen.getAllByRole('region');
    expect(cols.map((c) => within(c).getByRole('heading', { level: 2 }).textContent)).toEqual(TITLES);
    expect(tones(cols)).toEqual(['1', '2', '3']);
  });

  it('the chart: its legend and its lines', () => {
    const { container } = render(<IndicatorChart data={data} indicatorId="happiness" level="world" future="ai-boom" year={2030} />);
    const legend = within(screen.getByRole('list', { name: 'Legend' })).getAllByRole('listitem');
    expect(legend.map((l) => l.textContent)).toEqual(TITLES);
    expect(tones(legend)).toEqual(['1', '2', '3']);
    expect(tones(container.querySelectorAll('[data-series]'))).toEqual(['1', '2', '3']);
  });

  it('the Reality check rows', () => {
    const row = { level: 'world' as const, indicator: 'happiness', year: 2027, actual: 5, source: 's1', confidence: 'projection' as const, simulated: { 'ai-boom': 5, fractured: 6, managed: 7 } };
    const { container } = render(<RealityCheck id="mini" data={{ ...data, realityCheck: [row] }} />, { wrapper: MemoryRouter });
    expect([...container.querySelectorAll('.reality__future dt')].map((d) => d.textContent)).toEqual(TITLES);
    expect(tones(container.querySelectorAll('.reality__future'))).toEqual(['1', '2', '3']);
  });

  it('the futures offered at the end of a story', () => {
    const d = makeReversedData();
    const scene = { year: 2026, level: 'world' as const, camera: { center: [10, 20] as [number, number], zoom: 2 }, narration: 'One.', focusIndicators: [], focusCharacters: [], durationMs: 5000 };
    d.futures.fractured.story = { future: 'fractured', title: 'Story', scenes: [scene] };
    const { container } = render(<StoryPlayer id="mini" data={d} future="fractured" />, { wrapper: MemoryRouter });
    fireEvent.click(screen.getByRole('button', { name: 'Next scene' }));
    expect(screen.getAllByRole('link', { name: /^Watch / }).map((l) => l.textContent)).toEqual([expect.stringContaining('Managed title'), expect.stringContaining('Boom title')]);
    expect(tones(container.querySelectorAll('.story__watch'))).toEqual(['1', '3']);
  });

  it('the Sample lives columns', () => {
    const life = { snapshot: { job: 'Clerk', incomeBand: 'upper-middle' as const, home: 'A flat', family: 'Two', health: 'Good', happiness: 7 }, path: [{ year: 2030, text: 'Step' }] };
    const archetype = { id: 'office-b', ageBand: '30-44' as const, jobFamily: 'office' as const, place: 'bucharest' as const, label: 'Office worker', futures: { 'ai-boom': life, fractured: life, managed: life } };
    const { container } = render(<SampleLives id="mini" data={{ ...data, archetypes: [archetype] }} />, { wrapper: MemoryRouter });
    for (const name of ['30–44', 'Office and admin', 'Bucharest']) fireEvent.click(screen.getByRole('radio', { name }));
    fireEvent.click(screen.getByRole('button', { name: 'Show my 2040' }));
    const cols = [...container.querySelectorAll('.you__col')];
    expect(cols.map((c) => c.querySelector('h3')!.textContent)).toEqual(TITLES);
    expect(tones(cols)).toEqual(['1', '2', '3']);
  });
});
