import { vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Panel } from '../../src/ui/Panel';
import { IndicatorChart } from '../../src/ui/IndicatorChart';
import { FigureCard } from '../../src/ui/FigureCard';
import type { TimelineState } from '../../src/sim/timeline';
import { makeData } from './makeData';

const data = makeData();
const state: TimelineState = { future: 'ai-boom', year: 2030, level: 'world', playing: false, speed: 1 };

describe('Panel', () => {
  it('shows the heading and the 3 headlines for the current future, level and year', () => {
    render(<Panel data={data} state={state} />);
    expect(screen.getByRole('heading', { level: 2, name: '2030: World' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Headlines' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    items.forEach((li) => expect(li.textContent).toContain('ai-boom world 2030'));
  });

  it('lists indicators for the level in manifest order, with unit and a trend arrow', () => {
    render(<Panel data={data} state={state} />);
    const buttons = screen.getAllByRole('button', { name: /open chart/ });
    expect(buttons.map((b) => b.querySelector('.tile__label')?.textContent)).toEqual(['Happiness', 'GDP per person', 'Jobs index']);
    expect(screen.queryByText('Metro network')).toBeNull();
    const jobs = screen.getByRole('button', { name: /Jobs index/ });
    expect(jobs).toHaveTextContent('90');
    expect(jobs).toHaveTextContent('%');
    expect(jobs).toHaveTextContent('→');
  });

  it('exposes value, unit, trend word and "no data" in the accessible names', () => {
    render(<Panel data={data} state={state} />);
    expect(screen.getByRole('button', { name: /^Jobs index.*90.*%.*steady.*open chart$/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^GDP per person.*—.*no data.*open chart$/ })).toBeInTheDocument();
  });

  it('gives every tile with a value a confidence chip', () => {
    render(<Panel data={data} state={state} />);
    const tiles = screen.getAllByRole('button', { name: /open chart/ });
    const withValue = tiles.filter((b) => !/no data/.test(b.textContent ?? ''));
    expect(withValue.length).toBeGreaterThan(0);
    withValue.forEach((b) => expect(b.querySelector('.chip')).not.toBeNull());
  });

  it('moves focus into the sheet, keeps Tab inside it and returns focus to the opener on close', async () => {
    const user = userEvent.setup();
    render(<Panel data={data} state={state} />);
    const opener = screen.getByRole('button', { name: /Happiness/ });
    await user.click(opener);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveFocus();
    const close = within(dialog).getByRole('button', { name: 'Close' });
    await user.tab();
    expect(close).toHaveFocus();
    await user.tab();
    expect(within(dialog).getByRole('link', { name: /^World Happiness Report ?\(opens in a new tab\)$/ })).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus(); // wraps round: Tab never leaves the sheet
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });

  it('closes the chart when its indicator is not listed at the new level', async () => {
    const { rerender } = render(<Panel data={data} state={{ ...state, level: 'bucharest' }} />);
    await userEvent.click(screen.getByRole('button', { name: /Metro network/ }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    rerender(<Panel data={data} state={{ ...state, level: 'world' }} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('moves focus to the panel heading when the chart closes because its indicator vanished', async () => {
    const { rerender } = render(<Panel data={data} state={{ ...state, level: 'bucharest' }} />);
    await userEvent.click(screen.getByRole('button', { name: /Metro network/ }));
    rerender(<Panel data={data} state={{ ...state, level: 'world' }} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('heading', { level: 2 })).toHaveFocus();
  });

  it('shows "no data for <Level>" instead of an empty axis when no future has values', () => {
    const empty = makeData();
    for (const f of Object.values(empty.futures)) f.indicators = f.indicators.map((s) => (s.indicator === 'happiness' ? { ...s, values: {} } : s));
    const { container } = render(<IndicatorChart data={empty} indicatorId="happiness" level="world" future="ai-boom" year={2030} />);
    expect(container).toHaveTextContent('— no data for World');
    expect(container.querySelector('svg')).toBeNull();
  });

  it('shows the trend arrows up, down and flat against the previous year', () => {
    const at = (year: number) => {
      const { unmount } = render(<Panel data={data} state={{ ...state, year }} />);
      const text = screen.getByRole('button', { name: /Jobs index/ }).textContent;
      unmount();
      return text;
    };
    expect(at(2027)).toContain('→');
    expect(at(2028)).toContain('↑');
    expect(at(2029)).toContain('↓');
  });

  it('shows an em dash and "no data", never NaN, for a missing value', () => {
    const { container } = render(<Panel data={data} state={state} />);
    const gdp = screen.getByRole('button', { name: /GDP per person/ });
    expect(gdp).toHaveTextContent('—');
    expect(gdp).toHaveTextContent('no data');
    expect(container.textContent).not.toContain('NaN');
  });

  it('shows "no data" for an indicator absent from the current future', () => {
    render(<Panel data={data} state={{ ...state, future: 'managed' }} />);
    expect(screen.getByRole('button', { name: /GDP per person/ })).toHaveTextContent('no data');
  });

  it('opens a chart with 3 series, the confidence label and the source title on tap', async () => {
    render(<Panel data={data} state={state} />);
    await userEvent.click(screen.getByRole('button', { name: /Happiness/ }));
    const dialog = screen.getByRole('dialog', { name: /Happiness/ });
    expect(dialog.querySelectorAll('[data-series]')).toHaveLength(3);
    expect(within(dialog).getByText('Projection')).toBeInTheDocument();
    expect(within(dialog).getByText('World Happiness Report')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the assumption text when the point has only an assumption, and leaves a gap for a missing point', async () => {
    render(<Panel data={data} state={{ ...state, future: 'fractured' }} />);
    await userEvent.click(screen.getByRole('button', { name: /GDP per person/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Speculative')).toBeInTheDocument();
    expect(within(dialog).getByText('Growth stays strong')).toBeInTheDocument();
    // The ai-boom line has a gap at 2030, so it is drawn as two separate segments.
    expect(dialog.querySelectorAll('[data-series="ai-boom"] path')).toHaveLength(2);
  });

  it('lists characters with this year\'s update and opens a card with the life year by year', async () => {
    render(<Panel data={data} state={state} />);
    expect(screen.getByText('Maria in 2030: story')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Maria Ionescu/ }));
    const dialog = screen.getByRole('dialog', { name: /Maria Ionescu/ });
    expect(within(dialog).getByText(/Age 44/)).toBeInTheDocument();
    expect(within(dialog).getByText('Nurse', { exact: false })).toBeInTheDocument();
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(15);
    expect(within(dialog).getByText('Maria in 2040: story')).toBeInTheDocument();
    expect(dialog.querySelector('[aria-current="true"]')).toHaveTextContent('2030');
  });

  it('shows someone who has died with their death year and age at death, in the list and on the card', async () => {
    const d = makeData();
    d.futures['ai-boom'].characters = [{ ...d.futures['ai-boom'].characters[0], diedYear: 2028 }];
    render(<Panel data={d} state={state} />);
    const person = screen.getByRole('button', { name: /Maria Ionescu/ });
    expect(person).toHaveTextContent('Maria Ionescu, died 2028 aged 42');
    await userEvent.click(person);
    const dialog = screen.getByRole('dialog', { name: /Maria Ionescu/ });
    expect(within(dialog).getByText(/Died in 2028, aged 42/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/Age 44/)).toBeNull();
  });

  it('opens the character a map tap chose, and reports the close', async () => {
    const onCharacterChange = vi.fn();
    render(<Panel data={data} state={state} characterId="maria" onCharacterChange={onCharacterChange} />);
    const dialog = screen.getByRole('dialog', { name: /Maria Ionescu/ });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(onCharacterChange).toHaveBeenCalledWith(undefined);
  });

  it('keeps a parent-held chart open across a new Panel (the phone and desktop layouts swap Panels), and reports open and close', async () => {
    const onChartChange = vi.fn();
    const first = render(<Panel data={data} state={state} chartId={undefined} onChartChange={onChartChange} />);
    await userEvent.click(screen.getByRole('button', { name: /Happiness/ }));
    expect(onChartChange).toHaveBeenLastCalledWith('happiness');
    first.unmount();
    // The layout switched: a fresh Panel gets the chart from the parent and shows it straight away.
    render(<Panel data={data} state={state} chartId="happiness" onChartChange={onChartChange} />);
    const dialog = screen.getByRole('dialog', { name: /Happiness/ });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(onChartChange).toHaveBeenLastCalledWith(undefined);
  });

  it('reports a parent-held chart closed when its indicator is not listed at the new level', () => {
    const onChartChange = vi.fn();
    render(<Panel data={data} state={state} chartId="metro" onChartChange={onChartChange} />);
    expect(onChartChange).toHaveBeenCalledWith(undefined);
  });
});

describe('IndicatorChart axis', () => {
  const withValues = (value: number | ((y: number) => number)) => {
    const d = makeData();
    for (const f of Object.values(d.futures))
      f.indicators = f.indicators.map((s) =>
        s.indicator === 'happiness'
          ? { ...s, values: Object.fromEntries(Object.keys(s.values).map((y) => [y, { ...s.values[y], value: typeof value === 'number' ? value : value(Number(y)) }])) }
          : s,
      );
    return d;
  };
  const ticks = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('.chart__tick')).map((t) => t.textContent).filter((t) => !/^20\d\d$/.test(t ?? ''));

  it('uses compact tick labels for a large series', () => {
    const d = withValues((y) => 8_000_000_000 + (y - 2026) * 50_000_000);
    const { container } = render(<IndicatorChart data={d} indicatorId="happiness" level="world" future="ai-boom" year={2030} />);
    const t = ticks(container);
    expect(t).toEqual(['8B', '8.7B']);
    expect(container.textContent).not.toContain('8,000,000,000');
  });

  it('anchors the first and last year labels inside the chart', () => {
    const { container } = render(<IndicatorChart data={makeData()} indicatorId="happiness" level="world" future="ai-boom" year={2030} />);
    const years = Array.from(container.querySelectorAll('.chart__tick')).filter((t) => /^20\d\d$/.test(t.textContent ?? ''));
    expect(years.find((t) => t.textContent === '2026')?.getAttribute('text-anchor')).toBe('start');
    expect(years.find((t) => t.textContent === '2040')?.getAttribute('text-anchor')).toBe('end');
  });

  it('a flat series of zeros has no negative tick', () => {
    const { container } = render(<IndicatorChart data={withValues(0)} indicatorId="happiness" level="world" future="ai-boom" year={2030} />);
    const t = ticks(container);
    expect(t).toEqual(['0', '1']);
    expect(t.some((x) => x?.startsWith('-'))).toBe(false);
  });
});

describe('IndicatorChart lone points', () => {
  it('draws a marker for a point whose neighbours are both missing', () => {
    const d = makeData();
    // Keep only 2027 and 2031 (odd index, none current) for ai-boom gdp: each is isolated.
    for (const f of Object.values(d.futures))
      f.indicators = f.indicators.map((s) =>
        s.indicator === 'gdp'
          ? { ...s, values: Object.fromEntries(Object.entries(s.values).filter(([y]) => y === '2027' || y === '2031')) }
          : s,
      );
    const { container } = render(<IndicatorChart data={d} indicatorId="gdp" level="world" future="ai-boom" year={2040} />);
    expect(container.querySelectorAll('[data-series="ai-boom"] circle')).toHaveLength(2);
  });
});

describe('FigureCard', () => {
  it('labels the profile as a generated example, not a real person', () => {
    render(<FigureCard ageBand="30-44" jobFamily="office" mood="ok" />);
    expect(screen.getByText(/generated example/i)).toBeInTheDocument();
    expect(screen.getByText(/not a real person/i)).toBeInTheDocument();
  });

  it('shows readable labels, never the raw keys', () => {
    render(<FigureCard ageBand="30-44" jobFamily="office" mood="ok" />);
    expect(screen.getByText('Aged 30–44, office and admin, feeling ok')).toBeInTheDocument();
    expect(screen.queryByText(/30-44/)).toBeNull();
  });

  it('labels the keys only the population mix uses', () => {
    render(<FigureCard ageBand="0-17" jobFamily="child" mood="low" />);
    expect(screen.getByText('Aged 0–17, a child, feeling low')).toBeInTheDocument();
  });

  it('says which year the profile describes', () => {
    render(<FigureCard ageBand="60+" jobFamily="retired" mood="good" year={2033} />);
    expect(screen.getByText(/built from 2033 statistics/i)).toBeInTheDocument();
  });

  it('falls back to the raw key for an unknown label', () => {
    render(<FigureCard ageBand="60+" jobFamily="astronaut" mood="good" />);
    expect(screen.getByText('Aged 60+, astronaut, feeling good')).toBeInTheDocument();
  });
});
