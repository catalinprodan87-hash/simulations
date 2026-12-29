import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, vi } from 'vitest';
import { loadLife, type LifeBundle } from '../../src/data/load';
import type { LifeNumber } from '../../src/data/schema';
import { About } from '../../src/ui/About';
import { makeData } from './makeData';

vi.mock('../../src/data/load', async (original) => ({
  ...(await original<typeof import('../../src/data/load')>()),
  loadLife: vi.fn(),
}));
const load = vi.mocked(loadLife);

const numbers: LifeNumber[] = [
  { id: 'pay.office', low: 700, mid: 1100, high: 1900, confidence: 'estimate', source: 's-life', note: 'n' },
  { id: 'jobLoss.base', low: 2, mid: 3.5, high: 5, confidence: 'speculative', assumption: 'a-life-loss', note: 'n' },
  { id: 'pay.womenGap', low: 2, mid: 4, high: 6, confidence: 'projection', source: 's-life', note: 'n' },
  { id: 'friends.start', low: 40, mid: 50, high: 60, confidence: 'speculative', assumption: 'a-life-loss', note: 'n' },
  { id: 'act.course.cost', low: 200, mid: 400, high: 800, confidence: 'estimate', source: 's-life', note: 'n' },
];
const bundle = { life: { numbers, droppedActions: [] } } as unknown as LifeBundle;

/** The simulation's data, with the life's own source and assumption added to its lists. */
function data() {
  const d = makeData();
  d.sources.push({ id: 's-life', title: 'Household budget survey', publisher: 'INS', year: 2025, url: 'https://example.org/ins' });
  d.assumptions.push({ id: 'a-life-loss', theme: 'life', futures: ['ai-boom', 'fractured', 'managed'], text: 'Job losses stay at the old rate', reasoning: 'No newer figure' });
  return d;
}

const setup = () => {
  render(
    <MemoryRouter>
      <About id="mini" data={data()} />
    </MemoryRouter>,
  );
  return userEvent.setup();
};
const section = () => screen.getByRole('heading', { level: 2, name: 'How a life is calculated' }).closest('section')!;
const open = () => within(section()).getByRole('button', { name: 'Show the numbers behind a life' });

beforeEach(() => {
  load.mockReset();
  load.mockResolvedValue(bundle);
});

describe('How a life is calculated', () => {
  it('says in plain words what is chosen, what is chance and what is left out', () => {
    setup();
    const text = section().textContent!;
    for (const said of [
      'Decisions happen only when you make them.',
      'Chance does the rest: losing a job, illness, separation, deaths around you and prices, at the rates real people meet them.',
      'The same choices can end differently.',
      'You do not die in the game. The 100 lives like yours can, and the app says how many did.',
      'Everyone starts without a long-lasting illness and in Titan.',
      '“Another gender” uses the average of women and men, because the statistics have no better number.',
      'Life abroad uses one average for western Europe.',
      'The result of a change is counted over 100 lives like yours with the same luck, with it and without it.',
      'It is a possible life, not advice.',
      'Nothing you enter leaves the page.',
    ])
      expect(text).toContain(said);
  });

  it('loads the numbers only when the reader asks for them', async () => {
    const user = setup();
    expect(load).not.toHaveBeenCalled();
    expect(open()).toHaveAttribute('aria-expanded', 'false');
    await user.click(open());
    expect(load).toHaveBeenCalledWith('mini');
    expect(open()).toHaveAttribute('aria-expanded', 'true');
  });

  it('lists each number with value, range, label and where it comes from, grouped under readable headings', async () => {
    const user = setup();
    await user.click(open());
    const pay = (await within(section()).findByText('Pay (2)')).closest('details')!;
    expect([...section().querySelectorAll('.lifenum__group > summary')].map((s) => s.textContent)).toEqual([
      'Pay (2)',
      'Losing a job (1)',
      'Closeness to friends (1)',
      'What your own choices cost and change (1)',
    ]);
    await user.click(within(pay).getByText('Pay (2)'));
    const [office, gap] = within(pay).getAllByRole('listitem');
    expect(office).toHaveTextContent('Net full-time pay in Bucharest, office and administration');
    expect(office).toHaveTextContent('1,100 € a month');
    expect(office).toHaveTextContent('Range 700 to 1,900 € a month (how people differ)');
    expect(within(office).getByText('Estimate')).toBeInTheDocument();
    expect(within(office).getByRole('link', { name: /Household budget survey/ })).toHaveAttribute('href', 'https://example.org/ins');
    expect(gap).toHaveTextContent('Range 2 to 6% (how unsure the average is)');

    const friends = within(section()).getByText('Closeness to friends (1)').closest('details')!;
    expect(friends).toHaveTextContent('50 points out of 100');
    const loss = within(section()).getByText('Losing a job (1)').closest('details')!;
    expect(loss).toHaveTextContent('3.5% a year');
    expect(loss).toHaveTextContent('Assumption: Job losses stay at the old rate');
    expect(within(loss).getByText(/No newer figure/)).toBeInTheDocument();
  });

  it('says plainly when the numbers cannot be loaded, and tries again when asked again', async () => {
    load.mockRejectedValueOnce(new Error('life.json missing for simulation "mini"'));
    const user = setup();
    await user.click(open());
    expect(await within(section()).findByRole('alert')).toHaveTextContent('The numbers are not available right now.');
    expect(section()).not.toHaveTextContent('life.json');
    await user.click(open());
    expect(within(section()).queryByRole('alert')).toBeNull();
    await user.click(open());
    expect(await within(section()).findByText('Pay (2)')).toBeInTheDocument();
  });

  it('keeps the sources and assumptions of the whole page working with the new ones in them', () => {
    setup();
    expect(screen.getByRole('list', { name: 'Also consulted', hidden: true })).toHaveTextContent('Household budget survey');
    expect(screen.getByText(/or by the numbers behind a calculated life/)).toBeInTheDocument();
    expect(screen.getByText('Job losses stay at the old rate')).toBeInTheDocument();
  });
});
