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
  // Input order (s3 before s1) differs from usage order (s1 is cited far more often), so sorting is really tested.
  data.sources.unshift({ id: 's3', title: 'Reality source', publisher: 'Stats office', year: 2025, url: 'https://example.org/real' });
  data.assumptions.push({
    id: 'd1',
    theme: 'driver',
    futures: ['ai-boom', 'fractured', 'managed'],
    text: 'AI keeps improving',
    reasoning: 'Compute keeps growing, see [s1] and [unknown-id].',
  });
  data.assumptions.push({ id: 'b1', theme: 'baseline', futures: ['ai-boom'], text: 'Starting guess about something', reasoning: 'Reasoned from nearby data' });
  data.assumptions.push({ id: 'p1', theme: 'economy', futures: ['ai-boom', 'managed'], text: 'Two of three', reasoning: 'because two' });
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
  it('has the h1, the way back, and the eight headings in order', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1, name: 'How this works' })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('link', { name: 'Mini home' })).toHaveAttribute('href', '/sim/mini');
    const h2 = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(h2).toEqual(['What you are looking at', 'How a life is calculated', 'What a life leaves out', 'Compared with real figures', 'How sure is each number?', 'The assumptions', 'Sources', 'Keeping it honest']);
  });

  it('reads the title, years, levels and number of futures from the manifest, and says what the starting point is', () => {
    setup();
    expect(screen.getByText(/Mini shows three possible futures for 2026 to 2040, at three levels: the world, Romania and Bucharest\./)).toBeInTheDocument();
    expect(screen.getByText(/built from published data up to 2026 and a stated set of assumptions/)).toBeInTheDocument();
    expect(screen.getByText(/They are not forecasts/)).toBeInTheDocument();
    expect(screen.getByText(/The 2026 starting point is the same in every future\. Most of it comes from published statistics\. Where no figure is published, it is a labelled estimate or assumption\. From there, each future moves every number year by year, following its own assumptions\./)).toBeInTheDocument();
    expect(screen.getByText('Reality will most likely mix all three. The likelihood next to each future is a rough chance that reality ends up closest to that one, and it is itself a guess.')).toBeInTheDocument();
  });

  it('shows the three confidence badges with definitions and counts, 2026 counted once', () => {
    setup();
    const section = screen.getByRole('heading', { name: 'How sure is each number?' }).closest('section')!;
    for (const [label, cls] of [['Projection', 'projection'], ['Estimate', 'estimate'], ['Speculative', 'speculative']]) {
      expect(within(section).getByText(label, { selector: '.chip' })).toHaveClass('chip', `chip--${cls}`);
    }
    expect(section).toHaveTextContent('Every indicator value in the app carries one of three labels, and so does each future\u2019s likelihood.');
    expect(section).toHaveTextContent('Taken from a published forecast, or filled in between the years it gives. The source is named.');
    expect(section).toHaveTextContent('Worked out from real data with a simple, stated method.');
    expect(section).toHaveTextContent('A reasoned assumption, used where no published figure or forecast exists. Each one links to its reasoning, listed below.');
    expect(section).toHaveTextContent('in this simulation.');
    expect(section).not.toHaveTextContent('numbers here');
    // fixture: 1 baseline value (2026, estimate); later years 126 projection + 27 speculative; the futures' repeated 2026 points are skipped.
    const counts = [...section.querySelectorAll('[data-count]')].map((e) => Number(e.getAttribute('data-count')));
    expect(counts).toEqual([126, 1, 27]);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(154);
    expect(section).toHaveTextContent(
      '154 numbers in all. The 1 number for 2026 is the shared starting point: 1 estimate. The 153 for 2027 to 2040 describe futures that no one can measure yet, so 18% of them are speculative.',
    );
  });

  it('words the summary for several kinds, and drops the starting-point sentence when there is none', () => {
    const noBaseline = fixture();
    noBaseline.baseline = undefined;
    const { unmount } = render(
      <MemoryRouter>
        <About id="mini" data={noBaseline} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/The 11 for 2026 are the shared starting point: 9 projections and 2 speculative, where nothing is published\./)).toBeInTheDocument();
    unmount();
    const none = fixture();
    none.baseline = undefined;
    for (const f of Object.values(none.futures)) for (const s of f.indicators) delete s.values['2026'];
    render(
      <MemoryRouter>
        <About id="mini" data={none} />
      </MemoryRouter>,
    );
    expect(screen.queryByText(/shared starting point/)).toBeNull();
    expect(screen.getByText(/153 numbers in all\./)).toBeInTheDocument();
  });

  it('says "under 1%" rather than 0% for a small non-zero share', () => {
    const data = fixture();
    // Make every later value a projection, then one speculative value among 300 extra projection series.
    for (const f of Object.values(data.futures)) for (const s of f.indicators) for (const p of Object.values(s.values)) p.confidence = 'projection';
    data.futures.fractured.indicators[0].values['2027'].confidence = 'speculative';
    for (let i = 0; i < 20; i++)
      data.futures.managed.indicators.push({
        level: 'world',
        indicator: `x${i}`,
        unit: 'u',
        values: Object.fromEntries(Array.from({ length: 14 }, (_, k) => [String(2027 + k), { value: 1, confidence: 'projection' as const, source: 's1' }])),
      });
    render(
      <MemoryRouter>
        <About id="mini" data={data} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/so under 1% of them are speculative\./)).toBeInTheDocument();
  });

  it('says "more than 99%" for a share that is under 100 but rounds to 100', () => {
    const data = fixture();
    for (const f of Object.values(data.futures)) for (const sr of f.indicators) for (const p of Object.values(sr.values)) p.confidence = 'speculative';
    data.futures.managed.indicators[0].values['2027'].confidence = 'projection';
    for (let i = 0; i < 20; i++)
      data.futures.managed.indicators.push({
        level: 'world',
        indicator: `x${i}`,
        unit: 'u',
        values: Object.fromEntries(Array.from({ length: 14 }, (_, k) => [String(2027 + k), { value: 1, confidence: 'speculative' as const, assumption: 'a1' }])),
      });
    render(
      <MemoryRouter>
        <About id="mini" data={data} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/so more than 99% of them are speculative\./)).toBeInTheDocument();
  });

  it('reads naturally when there is a single number for the later years', () => {
    const one = (confidence: 'projection' | 'speculative') => {
      const data = fixture();
      data.baseline = undefined;
      for (const f of Object.values(data.futures)) f.indicators = [];
      data.futures['ai-boom'].indicators = [
        { level: 'world', indicator: 'happiness', unit: '/10', values: { '2026': { value: 1, confidence: 'projection', source: 's1' }, '2027': { value, confidence, source: 's1' } } },
      ];
      return data;
    };
    const value = 1;
    const { unmount } = render(
      <MemoryRouter>
        <About id="mini" data={one('speculative')} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/The only number for 2027 to 2040 describes a future no one can measure yet, and it is speculative\./)).toBeInTheDocument();
    unmount();
    render(
      <MemoryRouter>
        <About id="mini" data={one('projection')} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/The only number for 2027 to 2040 describes a future no one can measure yet, but it is not speculative\./)).toBeInTheDocument();
  });

  it('says "1 number in all" for a single number', () => {
    const data = fixture();
    data.baseline = undefined;
    for (const f of Object.values(data.futures)) f.indicators = [];
    data.futures['ai-boom'].indicators = [{ level: 'world', indicator: 'happiness', unit: '/10', values: { '2026': { value: 1, confidence: 'projection', source: 's1' } } }];
    render(
      <MemoryRouter>
        <About id="mini" data={data} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/^1 number in all\. The 1 number for 2026 is the shared starting point: 1 projection\.$/)).toBeInTheDocument();
  });

  it('turns [id] and (source id) in an assumption text into short links', () => {
    const data = fixture();
    data.assumptions[0].text = 'Growth stays strong (source s1).';
    setup(data);
    const li = screen.getByText(/^Growth stays strong/, { selector: 'li > p' }).closest('li')!;
    expect(li).toHaveTextContent('Growth stays strong (WHR, 2024).');
    expect(within(li).getByRole('link', { hidden: true })).toHaveAttribute('title', 'World Happiness Report');
  });

  it('shows an [id] in an assumption text as a short source link', () => {
    const data = fixture();
    data.assumptions[0].text = 'Growth stays strong [s1].';
    setup(data);
    const li = screen.getByText(/^Growth stays strong/, { selector: 'li > p' }).closest('li')!;
    expect(li).toHaveTextContent('Growth stays strong (WHR, 2024).');
  });

  it('the hidden hint on "Why" leaves out source tokens', () => {
    const data = fixture();
    data.assumptions[0].text = '[s1] Growth (source s1) stays strong now and more words here';
    setup(data);
    const hints = [...document.querySelectorAll('summary .visually-hidden')].map((e) => e.textContent);
    expect(hints).toContain(': Growth stays strong now and more\u2026');
  });

  it('groups assumptions by theme: Main drivers (open) then the starting point, then the rest, with future titles', async () => {
    const user = setup();
    const groups = [...document.querySelectorAll('details.about__theme')];
    expect(groups.map((g) => g.querySelector(':scope > summary')!.textContent)).toEqual(['Main drivers', 'The starting point', 'Economy', 'Meta']);
    expect(groups[0]).toHaveAttribute('open');
    expect(groups[1]).not.toHaveAttribute('open');
    const drivers = within(groups[0] as HTMLElement);
    expect(drivers.getByText('AI keeps improving')).toBeVisible();
    expect(drivers.getByText('Applies to: all three futures')).toBeInTheDocument();
    expect(screen.getByText('Growth stays strong')).not.toBeVisible();
    await user.click(within(groups[2] as HTMLElement).getByText('Economy'));
    expect(screen.getByText('Growth stays strong')).toBeVisible();
    expect(within(groups[2] as HTMLElement).getByText('Applies to: ‘Boom title’')).toBeVisible();
    expect(within(groups[2] as HTMLElement).getByText('Applies to: ‘Boom title’ and ‘Managed title’')).toBeInTheDocument();
  });

  it('keeps the reasoning behind a nested "Why" disclosure, with a hidden hint of which assumption it is', async () => {
    const user = setup();
    const item = screen.getByText('AI keeps improving').closest('li')!;
    expect(within(item).getByText(/Compute keeps growing/)).not.toBeVisible();
    const why = within(item).getByText('Why');
    expect(why.closest('summary')).toHaveTextContent('Why: AI keeps improving');
    await user.click(why);
    expect(within(item).getByText(/Compute keeps growing/)).toBeVisible();
  });

  it('turns [source-id] tokens in reasoning into source links and leaves unknown tokens as text', () => {
    setup();
    const item = screen.getByText('AI keeps improving').closest('li')!;
    const link = within(item).getByRole('link', { name: 'WHR, 2024: World Happiness Report, WHR (opens in a new tab)', hidden: true });
    expect(link).toHaveAttribute('title', 'World Happiness Report');
    expect(link).toHaveAttribute('href', 'https://example.org');
    expect(item).toHaveTextContent('see (WHR, 2024) and [unknown-id].');
    expect(item).not.toHaveTextContent('[s1]');
  });

  it('lists cited sources most used first (not in file order), with publisher, year and "used for N numbers"', () => {
    setup();
    const list = screen.getByRole('list', { name: 'Sources used' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    // s3 comes first in the data but is cited twice; s1 (happiness 3 x 14 later years + 1 baseline = 43) comes second in the data.
    expect(items.map((i) => i.querySelector('a')!.firstChild!.textContent)).toEqual(['World Happiness Report', 'Reality source']);
    expect(items[0]).toHaveTextContent('WHR, 2024');
    expect(items[0]).toHaveTextContent('used for 43 numbers');
    expect(within(items[0]).getByRole('link', { name: /^World Happiness Report ?\(opens in a new tab\)$/ })).toHaveAttribute('target', '_blank');
    expect(items[1]).toHaveTextContent('used for 2 numbers');
  });

  it('puts sources that no value cites under "Also consulted (N)" with the new description', async () => {
    const user = setup();
    const summary = screen.getByText('Also consulted (1)');
    expect(screen.getByText('Unused report')).not.toBeVisible();
    await user.click(summary);
    expect(screen.getByText('Unused report')).toBeVisible();
    expect(screen.getByText(/Nobody, 2021/)).toBeVisible();
    expect(
      screen.getByText('These are not the main source of any number in the futures. They are cited in notes on single numbers, in the reasoning behind the assumptions, or by the numbers behind a calculated life.'),
    ).toBeVisible();
  });

  it('says "used for 1 number" in the singular', () => {
    const data = fixture();
    data.realityCheck = [data.realityCheck[0]];
    setup(data);
    expect(screen.getByText(/used for 1 number$/)).toBeInTheDocument();
  });

  it('keeps it honest: AI disclosure, invented people, links, newest source year, issue link', () => {
    setup();
    const honest = screen.getByRole('heading', { name: 'Keeping it honest' }).closest('section')!;
    const items = within(honest).getAllByRole('listitem').map((li) => li.textContent);
    expect(items[0]).toBe('The research, numbers, headlines and life stories were produced by an AI model (Claude), working from the sources above and written rules, and checked by automatic data tests. Mistakes are still possible.');
    expect(items[1]).toBe('The people in the stories are invented. Each life is drawn from its place\u2019s statistics, and none is a real person.');
    expect(items[2]).toMatch(/^The Reality check compares/);
    expect(items[3]).toBe('Your 2040 runs entirely in your browser: nothing you enter is sent anywhere, unless you pick a voice that works online to read your life aloud.');
    for (const said of [/only if you press “Save this life on this device”/, /including health and family/, /this browser’s storage/, /Anyone using this browser can open it/, /“Forget the saved life” removes it/]) {
      expect(items[4]).toMatch(said);
    }
    expect(items[5]).toBe('Read aloud uses the voices your browser offers. Some of them work online, so the text being read is sent to the browser\u2019s maker to be spoken. In Your 2040 that text is your life, so only a voice on your device is used there unless you pick one that works online. A voice you choose is remembered only in this browser.');
    expect(items[6]).toMatch(/^The map uses OpenFreeMap/);
    expect(items[7]).toBe('The newest sources are from 2025.');
    expect(items[8]).toMatch(/^Spotted a wrong number or a broken link\? Report it on GitHub/);
    expect(within(honest).getByRole('link', { name: 'Reality check' })).toHaveAttribute('href', '/sim/mini/reality');
    for (const [name, href] of [
      [/^OpenFreeMap/, 'https://openfreemap.org'],
      [/^OpenMapTiles/, 'https://openmaptiles.org'],
      [/^OpenStreetMap contributors/, 'https://www.openstreetmap.org/copyright'],
      [/^Report it on GitHub/, 'https://github.com/catalinprodan87-hash/simulations/issues'],
    ] as const) {
      const link = within(honest).getByRole('link', { name });
      expect(link).toHaveAttribute('href', href);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(link).toHaveTextContent('(opens in a new tab)');
    }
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
