import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Panel } from '../../src/ui/Panel';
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
    const names = screen.getAllByRole('button', { name: /Open chart/ }).map((b) => b.getAttribute('aria-label'));
    expect(names).toEqual(['Open chart: Happiness', 'Open chart: GDP per person', 'Open chart: Jobs index']);
    expect(screen.queryByText('Metro network')).toBeNull();
    const jobs = screen.getByRole('button', { name: /Jobs index/ });
    expect(jobs).toHaveTextContent('90');
    expect(jobs).toHaveTextContent('%');
    expect(jobs).toHaveTextContent('→');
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
});

describe('FigureCard', () => {
  it('labels the profile as a generated example, not a real person', () => {
    render(<FigureCard ageBand="30-44" jobFamily="Care work" mood="hopeful" />);
    expect(screen.getByText(/generated example/i)).toBeInTheDocument();
    expect(screen.getByText(/not a real person/i)).toBeInTheDocument();
    expect(screen.getByText(/30-44/)).toBeInTheDocument();
    expect(screen.getByText(/Care work/)).toBeInTheDocument();
  });
});
