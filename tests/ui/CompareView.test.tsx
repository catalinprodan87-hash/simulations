import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { CompareView } from '../../src/ui/CompareView';
import { makeData } from './makeData';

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
  it('shows one column per future with its likelihood, and one shared reasoning disclosure', async () => {
    const user = userEvent.setup();
    setup();
    const cols = screen.getAllByRole('region');
    expect(cols).toHaveLength(3);
    expect(within(cols[0]).getByRole('heading', { name: 'Boom title' })).toBeInTheDocument();
    expect(cols[0]).toHaveTextContent('40% likely');
    expect(cols[1]).toHaveTextContent('35% likely');
    expect(cols[2]).toHaveTextContent('25% likely');
    cols.forEach((c) => expect(c).toHaveTextContent('speculative'));
    expect(screen.getAllByRole('button', { name: /Why these likelihoods/ })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: /Why these likelihoods/ }));
    expect(screen.getByText('Plain-English reasoning for odds')).toBeInTheDocument();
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
    const { onLevelChange } = setup();
    await user.click(screen.getByRole('button', { name: 'Bucharest' }));
    expect(onLevelChange).toHaveBeenCalledWith('bucharest');
    expect(screen.getByRole('link', { name: 'Explore this year' })).toHaveAttribute('href', '/sim/mini/explore?year=2030&level=world');
    expect(screen.getByRole('link', { name: /^Back to/ })).toHaveAttribute('href', '/sim/mini');
  });
});
