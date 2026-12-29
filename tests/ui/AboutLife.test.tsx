import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, vi } from 'vitest';
import { loadLife, type LifeBundle } from '../../src/data/load';
import type { LifeNumber } from '../../src/data/schema';
import { CLEAR_GAP } from '../../src/life/suggest';
import { About } from '../../src/ui/About';
import { COMPARED, PLAYED, REPORT_DATE } from '../../src/ui/lifeCompared';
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
  it('says in plain words what is chosen, what is chance and how the lives are counted, as the model does it now', () => {
    setup();
    const text = section().textContent!;
    for (const said of [
      'You make the decisions: moving out of your parents’ home, changing job, buying or selling a home, having a child, moving abroad and the other changes.',
      'Chance does the rest: losing a job and finding one, a long-lasting illness, meeting a partner, separating, and deaths around you.',
      'Rents, energy prices and the job market come from the city numbers of the future you choose.',
      'The same choices can end differently.',
      'When studies end you look for your first job.',
      'The chance of finding work is different for a first job, in the first year after losing a job, and after a year without one.',
      'At the legal retirement age work ends. The first pension is a share of your last pay.',
      'in some years it is not raised',
      'Pay follows the city, changes with your age and moves up or down with your own luck each year. It grows most under 30 and hardly at all from 45.',
      'If you are single, you may meet someone and move in together. A new partner is your age and has no children.',
      'If you live with your parents, you pay one amount a month for your share of everything.',
      'You can move out to a rented flat when what comes in would cover it. Meeting a partner also moves you out.',
      'If you move abroad, your household goes with you. Some adults have a job there from the start; the others look for one.',
      'Life abroad uses one average for western Europe.',
      'You start in Titan, with the rent or loan payment you give, or a usual one.',
      'If you study and live with your parents, they pay what you are short of each month.',
      'If you say you have a long-lasting illness, you start with it. If you would rather not say, the game assumes you have none.',
      '“Another gender” uses the average of women and men, because the statistics have no better number.',
      'You do not die in the life you play.',
      'These lives also make ordinary decisions, as often as people do, and can die. The app says how many did.',
      'How often a couple in them has a child follows the woman’s age and the children the couple already has.',
      'with the change and without it, with the same luck',
      `A change is suggested only when it helps at least ${CLEAR_GAP} more of the 100 lives than it hurts.`,
      'It is a possible life, not advice.',
      'Nothing you enter leaves the page.',
    ])
      expect(text).toContain(said);
    expect(text).not.toContain('Everyone starts without');
  });

  it('says what a life leaves out, grouped, with the longer list behind a disclosure', async () => {
    const user = setup();
    const left = screen.getByRole('heading', { level: 2, name: 'What a life leaves out' }).closest('section')!;
    expect(within(left).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Money', 'Work', 'Home', 'Family and health', 'The city and the future',
      'Chances that are the same for everyone, though in life they differ',
    ]);
    for (const line of [
      'A long-lasting illness does not change the chance of dying.',
      'Moving abroad follows age only, not children or a home.',
      'Finding a partner follows age only, not gender or children at home.',
      'Separating is as likely with children as without.',
      'Starting a small business once you are retired: no figures were found. One that already runs goes on.',
      'What living on your own means to you, beyond money.',
      'How often the 100 lives move out of their parents’ home or buy a home does not follow age.',
      'All private work has the same basic chance of losing the job, apart from how much of it machines may do.',
    ])
      expect(within(left).getByText(line)).toBeVisible();
    expect(within(left).getByText('Help from family to buy a home, gifts and inheritance.')).toBeVisible();
    const more = within(left).getByText('Costs and rents abroad stay as they are in 2026.');
    expect(more).not.toBeVisible();
    await user.click(within(left).getByText('More that is left out'));
    expect(more).toBeVisible();
  });

  it('compares the played people with published figures, also where they do not fit', () => {
    setup();
    const compared = screen.getByRole('heading', { level: 2, name: 'Compared with real figures' }).closest('section')!;
    expect(compared).toHaveTextContent(`${PLAYED} people who together resemble the adults of Bucharest and Ilfov`);
    expect(compared).toHaveTextContent(`Counted on ${REPORT_DATE}`);
    const rows = within(compared).getAllByRole('listitem');
    expect(rows).toHaveLength(COMPARED.length);
    COMPARED.forEach((c, i) => {
      expect(rows[i]).toHaveTextContent(c.what);
      expect(rows[i]).toHaveTextContent(`In the game: Boom ${c.game[0]}, Fractured ${c.game[1]}, Managed ${c.game[2]}`);
      expect(rows[i]).toHaveTextContent(`Known: ${c.known}`);
      expect(rows[i]).toHaveTextContent(c.verdict);
    });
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
