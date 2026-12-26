import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { CompareView } from '../../src/ui/CompareView';
import { makeData } from './makeData';

type D = ReturnType<typeof makeData>;
/** Add a world-level indicator with one value per future (ai-boom, fractured, managed) for 2030. */
function addIndicator(d: D, id: string, vals: [number, number, number]) {
  d.manifest.indicators.push({ id, label: `Extra ${id}`, unit: 'u', theme: 'economy' });
  (['ai-boom', 'fractured', 'managed'] as const).forEach((f, i) =>
    d.futures[f].indicators.push({ level: 'world', indicator: id, unit: 'u', values: { '2030': { value: vals[i], confidence: 'projection' } } }),
  );
}

function setup(over: { level?: 'world' | 'romania' | 'bucharest'; year?: number; mutate?: (d: ReturnType<typeof makeData>) => void } = {}) {
  const data = makeData();
  // Make jobs differ so there are 2 real differences at world 2030.
  data.futures['ai-boom'].indicators.find((s) => s.indicator === 'jobs')!.values['2030'].value = 190;
  over.mutate?.(data);
  const onYearChange = vi.fn();
  const onLevelChange = vi.fn();
  render(
    <MemoryRouter>
      <CompareView id="mini" data={data} year={over.year ?? 2030} level={over.level ?? 'world'} onYearChange={onYearChange} onLevelChange={onLevelChange} />
    </MemoryRouter>,
  );
  return { data, onYearChange, onLevelChange };
}

describe('CompareView', () => {
  it('gives the columns tones 1, 2 and 3', () => {
    setup();
    expect(screen.getAllByRole('region').map((c) => c.getAttribute('data-tone'))).toEqual(['1', '2', '3']);
  });

  it('shows one column per future with its likelihood, and one shared reasoning disclosure', async () => {
    const user = userEvent.setup();
    setup();
    const cols = screen.getAllByRole('region');
    expect(cols).toHaveLength(3);
    expect(within(cols[0]).getByRole('heading', { name: 'Boom title' })).toBeInTheDocument();
    expect(cols[0]).toHaveTextContent('40% likely');
    expect(cols[1]).toHaveTextContent('35% likely');
    expect(cols[2]).toHaveTextContent('25% likely');
    cols.forEach((c) => expect(c).toHaveTextContent('Speculative'));
    expect(screen.getAllByRole('button', { name: /Why these likelihoods/ })).toHaveLength(1);
    const toggle = screen.getByRole('button', { name: /Why these likelihoods/ });
    const target = () => document.getElementById(toggle.getAttribute('aria-controls') ?? '');
    expect(target()).not.toBeNull();
    expect(target()).not.toBeVisible();
    await user.click(toggle);
    expect(target()).toBeVisible();
    expect(screen.getByText('Plain-English reasoning for odds')).toBeVisible();
    expect(within(target()!).getByRole('link', { name: 'More on how this works' })).toHaveAttribute('href', '/sim/mini/about');
    cols.forEach((c) => expect(within(c).getByText('Speculative')).toHaveClass('badge', 'badge--speculative'));
  });

  it('passes the future on to Explore, and leaves it out when there is none', () => {
    const data = makeData();
    render(
      <MemoryRouter>
        <CompareView id="mini" data={data} year={2030} level="world" future="managed" onYearChange={vi.fn()} onLevelChange={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Explore this year' })).toHaveAttribute('href', '/sim/mini/explore?year=2030&level=world&future=managed');
  });

  it("shows each future's first headline for the level and year", () => {
    setup();
    const cols = screen.getAllByRole('region');
    expect(cols[1]).toHaveTextContent('fractured world 2030 headline 1');
  });

  it('highlights the top differences with a text label', () => {
    setup();
    const col = screen.getAllByRole('region')[0];
    expect(within(col).getAllByText('Big difference')).toHaveLength(2);
    const jobs = within(col).getByRole('button', { name: /Jobs index/ }).closest('li')!;
    expect(jobs).toHaveTextContent('Big difference');
    expect(jobs.className).toContain('compare__row--big');
    // gdp is not a top difference (missing in one future) and is not a key indicator here.
    expect(within(col).queryByRole('button', { name: /GDP per person/ })).toBeNull();
  });

  it('shows "no data" and never NaN for a missing value', () => {
    setup({
      mutate: (d) => {
        delete d.futures.fractured.indicators.find((s) => s.indicator === 'happiness')!.values['2030'];
      },
    });
    const col = screen.getAllByRole('region')[1];
    const btn = within(col).getByRole('button', { name: /Happiness.*no data/ });
    expect(btn).toHaveTextContent('—');
    expect(document.body.textContent).not.toContain('NaN');
  });

  it('shows one shared character update per future, and the picker lists shared characters', () => {
    setup();
    expect(screen.getByRole('combobox')).toHaveValue('maria');
    screen.getAllByRole('region').forEach((c) => expect(c).toHaveTextContent('Maria in 2030: story'));
  });

  it('marks a death only in the futures where the person has died by that year', () => {
    setup({
      mutate: (d) => {
        d.futures.fractured.characters = [{ ...d.futures.fractured.characters[0], diedYear: 2029 }];
      },
    });
    const [boom, fractured] = screen.getAllByRole('region');
    expect(within(fractured).getByRole('heading', { name: 'Maria Ionescu, died 2029' })).toBeInTheDocument();
    expect(within(boom).getByRole('heading', { name: 'Maria Ionescu' })).toBeInTheDocument();
  });

  it('omits characters that are not in all three futures', () => {
    setup({
      mutate: (d) => {
        d.futures.managed.characters = [];
      },
    });
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('opens the indicator chart with all three futures', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(within(screen.getAllByRole('region')[2]).getByRole('button', { name: /Happiness/ }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelectorAll('[data-series]')).toHaveLength(3);
  });

  it('reports year and level changes, and links to Explore with both', async () => {
    const user = userEvent.setup();
    const { onLevelChange, onYearChange } = setup();
    await user.click(screen.getByRole('button', { name: 'Bucharest' }));
    expect(onLevelChange).toHaveBeenCalledWith('bucharest');
    fireEvent.change(screen.getByRole('slider', { name: 'Year' }), { target: { value: '2031' } });
    expect(onYearChange).toHaveBeenCalledWith(2031);
    expect(screen.getByRole('link', { name: 'Explore this year' })).toHaveAttribute('href', '/sim/mini/explore?year=2030&level=world');
    expect(screen.getByRole('link', { name: 'Mini home' })).toHaveAttribute('href', '/sim/mini');
  });

  it('puts the highlight in the spoken name of the value button', () => {
    setup();
    const col = screen.getAllByRole('region')[0];
    expect(within(col).getByRole('button', { name: /^Jobs index \(big difference\), Boom title: 190 %, open chart$/ })).toBeInTheDocument();
    expect(within(col).getByRole('button', { name: /^Happiness \(big difference\), Boom title/ })).toBeInTheDocument();
  });

  it('flags only the top 3 differences per column', () => {
    setup({
      mutate: (d) => {
        addIndicator(d, 'x1', [10, 20, 30]);
        addIndicator(d, 'x2', [10, 11, 12]);
        addIndicator(d, 'x3', [10, 10.5, 11]);
      },
    });
    // 5 indicators differ (happiness, jobs, x1, x2, x3); only 3 are flagged in every column.
    screen.getAllByRole('region').forEach((col) => expect(within(col).getAllByText('Big difference')).toHaveLength(3));
  });

  it('lists highlighted rows first by spread, then the other key indicators in manifest order', () => {
    setup({
      mutate: (d) => {
        addIndicator(d, 'x1', [10, 20, 30]); // spread 0.67, the largest
        addIndicator(d, 'x2', [10, 10.2, 10.4]); // small
      },
    });
    const col = screen.getAllByRole('region')[0];
    const names = within(col)
      .getAllByRole('button')
      .map((b) => b.querySelector('.indicator__label')?.textContent);
    // x1 (0.67), jobs (0.53), happiness (0.27) are flagged, in that order; x2 is not flagged and not a key indicator.
    expect(names).toEqual(['Extra x1', 'Jobs index', 'Happiness']);
  });

  it('keeps unflagged key indicators after the flagged ones', () => {
    setup({
      mutate: (d) => {
        // gdp is not in KEY_INDICATORS; use a key indicator id with no difference.
        d.manifest.indicators.push({ id: 'unemployment', label: 'Unemployment', unit: '%', theme: 'economy' });
        (['ai-boom', 'fractured', 'managed'] as const).forEach((f) =>
          d.futures[f].indicators.push({ level: 'world', indicator: 'unemployment', unit: '%', values: { '2030': { value: 5, confidence: 'projection' } } }),
        );
      },
    });
    const col = screen.getAllByRole('region')[0];
    const names = within(col).getAllByRole('button').map((b) => b.querySelector('.indicator__label')?.textContent);
    expect(names).toEqual(['Jobs index', 'Happiness', 'Unemployment']);
  });

  it('keeps characters from other levels out of the picker', () => {
    setup({
      mutate: (d) => {
        for (const f of ['ai-boom', 'fractured', 'managed'] as const) {
          d.futures[f].characters = [...d.futures[f].characters, { ...d.futures[f].characters[0], id: 'ioana', name: 'Ioana Pop', level: 'romania' }];
        }
      },
    });
    const options = within(screen.getByRole('combobox')).getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['Maria Ionescu']);
  });

  it('says so when no one appears in all three futures at this level', () => {
    setup({
      mutate: (d) => {
        d.futures.managed.characters = [];
      },
    });
    expect(screen.getByText('No one appears in all three futures at this level.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('gives each column its own reasoning when the futures cite different assumptions', async () => {
    const user = userEvent.setup();
    setup({
      mutate: (d) => {
        d.assumptions.push({ id: 'a-like2', theme: 'meta', futures: ['fractured'], text: 't', reasoning: 'Second reasoning' });
        d.manifest.futures[1].likelihood.assumption = 'a-like2';
      },
    });
    expect(screen.queryByRole('button', { name: /Why these likelihoods/ })).toBeNull();
    const cols = screen.getAllByRole('region');
    cols.forEach((c) => expect(within(c).getByRole('button', { name: /Why this likelihood\?/ })).toBeInTheDocument());
    await user.click(within(cols[1]).getByRole('button', { name: /Why this likelihood\?/ }));
    expect(within(cols[1]).getByText('Second reasoning')).toBeInTheDocument();
    expect(within(cols[0]).queryByText('Second reasoning')).toBeNull();
  });

  it('each column reasoning ends with a link to How this works, hidden until it is opened', async () => {
    const user = userEvent.setup();
    setup({
      mutate: (d) => {
        d.assumptions.push({ id: 'a-like2', theme: 'meta', futures: ['fractured'], text: 't', reasoning: 'Second reasoning' });
        d.manifest.futures[1].likelihood.assumption = 'a-like2';
      },
    });
    const cols = screen.getAllByRole('region');
    for (const col of cols) {
      const link = within(col).getByRole('link', { name: 'More on how this works', hidden: true });
      expect(link).toHaveAttribute('href', '/sim/mini/about');
      expect(link).not.toBeVisible();
    }
    await user.click(within(cols[1]).getByRole('button', { name: /Why this likelihood\?/ }));
    expect(within(cols[1]).getByRole('link', { name: 'More on how this works' })).toBeVisible();
    expect(within(cols[0]).getByRole('link', { name: 'More on how this works', hidden: true })).not.toBeVisible();
  });
});
