import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FUTURE_IDS, type FutureId, type SimulationData, type Year } from '../../../src/data/schema';
import { liveTo } from '../../../src/life/engine';
import type { LivesClient } from '../../../src/life/livesClient';
import { IF_EVENTS, type AndIf, type IfResult, type LifeContext } from '../../../src/life/types';
import { AndIfView, type AndIfProps } from '../../../src/ui/life/AndIf';
import { person, testContext, testSim } from '../../life/testNumbers';
import { makeData } from '../makeData';

const sim = { ...testSim, manifest: makeData().manifest } as SimulationData;
const contexts = Object.fromEntries(FUTURE_IDS.map((f) => [f, testContext(f)])) as Record<FutureId, LifeContext>;
const who = person({ partner: true, partnerPay: 900, parents: { mother: 'unknown' }, matters: ['money', 'family', 'health'] });
const life = { character: who, seed: 'x' };

const years = (from: number) => Array.from({ length: 2041 - from }, (_, k) => (from + k) as Year);

function result(over: Partial<IfResult> = {}, from = 2030): IfResult {
  const line = (a: number, b: number) => years(from).map((year) => ({ year, with: a, without: b }));
  return {
    lives: 83,
    why: 'In 17 of the 100 lives you have no job then.',
    middle: { money: line(120, 640), family: line(45, 65), health: line(100, 100), work: line(80, 90) },
    tally: { helped: 4, little: 20, hurt: 59 },
    byMatter: { money: { helped: 3, little: 10, hurt: 70 }, family: { helped: 0, little: 83, hurt: 0 } },
    wealth: -24_000,
    after: [{ text: 'You have work at the start of 2031.', count: 61, without: 74, refs: [{ number: 'jobFind.year' }] }],
    ...over,
  };
}

type Ask = LivesClient['andIf'];
function fake(andIf: Ask = async (_f, _l, _c, _n, q) => result({}, q.year)) {
  return { andIf: vi.fn(andIf) } as unknown as LivesClient & { andIf: ReturnType<typeof vi.fn> };
}

const where = vi.fn();
const close = vi.fn();
beforeEach(() => {
  where.mockReset();
  close.mockReset();
});

function show(client: LivesClient, over: Partial<AndIfProps> = {}) {
  const now = over.now ?? (2027 as Year);
  return render(
    <AndIfView sim={sim} client={client} contexts={contexts} life={life} future="fractured" choices={{}} now={now} lived={liveTo(life, contexts.fractured, {}, now).map((r) => r.view)} onWhere={where} onClose={close} {...over} />,
  );
}

const dialog = () => screen.getByRole('dialog', { name: 'And if?' });
const words = () => dialog().textContent!.replace(/\s+/g, ' ');
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const event = (name: string) => button(name);
const yearBox = () => screen.getByRole('combobox', { name: 'In which year' });
const go = () => button('Show what follows');
const LABELS = [
  'You lose your job', 'Your partner loses their job', 'You fall ill for a long time', 'Your partner falls ill for a long time',
  'A parent of yours starts needing help every day', 'You and your partner separate', 'You meet someone and move in together', 'Your partner dies',
];

async function ask(label = 'You lose your job', year = 2030) {
  const user = userEvent.setup();
  await user.selectOptions(yearBox(), String(year));
  await user.click(event(label));
  await user.click(go());
  return user;
}

describe('the question', () => {
  it('offers every event in its order, none preselected, and only years after the present one', () => {
    const client = fake();
    show(client, { now: 2027 });
    const list = screen.getByRole('list', { name: 'What could happen' });
    const items = within(list).getAllByRole('listitem').map((li) => li.textContent!);
    expect(items).toHaveLength(IF_EVENTS.length);
    items.forEach((text, k) => expect(text.startsWith(LABELS[k])).toBe(true));
    for (const b of within(list).queryAllByRole('button')) expect(b.getAttribute('aria-pressed')).toBe('false');
    expect(within(yearBox()).getAllByRole('option').map((o) => o.textContent)).toEqual(years(2028).map(String));
    expect(screen.queryByRole('button', { name: 'Show what follows' })).toBeNull();
    expect(client.andIf).not.toHaveBeenCalled();
    expect(words()).toContain('These are 100 lives like yours from 2027 on. What will happen in your own life is not shown.');
    expect(words()).toContain('Nothing here changes your life.');
  });

  it('what cannot happen stays in the list and says why instead of a button', () => {
    show(fake(), { now: 2027 });
    // The next year, with a partner: nobody new moves in.
    const list = screen.getByRole('list', { name: 'What could happen' });
    const item = within(list).getAllByRole('listitem')[6];
    expect(item.textContent).toContain('You meet someone and move in together');
    expect(item.textContent).toContain('You already have a partner.');
    expect(within(item).queryByRole('button')).toBeNull();
  });

  it('is filled in from own words, and not yet asked', () => {
    const client = fake();
    show(client, { fill: { event: 'separate', year: 2031 } });
    expect(event('You and your partner separate').getAttribute('aria-pressed')).toBe('true');
    expect((yearBox() as HTMLSelectElement).value).toBe('2031');
    expect(go()).toBeTruthy();
    expect(client.andIf).not.toHaveBeenCalled();
  });

  it('a year that cannot be asked gives way to the next one', () => {
    show(fake(), { fill: { event: 'loseJob', year: 2025 } });
    expect((yearBox() as HTMLSelectElement).value).toBe('2028');
  });

  it('in the last year there is one year to ask, and after it none', () => {
    const { unmount } = show(fake(), { now: 2039 });
    expect(within(yearBox()).getAllByRole('option').map((o) => o.textContent)).toEqual(['2040']);
    unmount();
    show(fake(), { now: 2040 });
    expect(words()).toContain('2040 is the last year of this life.');
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('list', { name: 'What could happen' })).toBeNull();
  });
});

describe('the answer', () => {
  it('asks the client once, waits, and says how many lives count and why the others do not', async () => {
    let tell!: (r: IfResult) => void;
    const client = fake(() => new Promise((go) => (tell = go)));
    show(client);
    await ask();
    expect(client.andIf).toHaveBeenCalledTimes(1);
    expect(client.andIf).toHaveBeenCalledWith('fractured', life, {}, 2027, { event: 'loseJob', year: 2030 });
    expect(screen.getByRole('status').textContent).toContain('Living 100 lives like yours…');
    await act(async () => tell(result()));
    expect(screen.getByRole('status').textContent).toContain('83 of the 100 lives count.');
    expect(words()).toContain('In 17 of the 100 lives you have no job then.');
  });

  it('gives numbers of lives for better, the same and worse, in total and for each matter, and no percentage of lives', async () => {
    show(fake());
    await ask();
    await screen.findByText('83 of the 100 lives count.');
    const together = screen.getByRole('listitem', { name: 'Everything that matters to you, together' });
    expect(together.textContent).toContain('With it, better in 4 of 83 lives, about the same in 20, worse in 59.');
    expect(screen.getByRole('listitem', { name: 'Money' }).textContent).toContain('better in 3 of 83 lives, about the same in 10, worse in 70.');
    expect(screen.getByRole('listitem', { name: 'Health' }).textContent).toContain('Does not apply in any of these lives.');
    expect(words()).toContain('You have work at the start of 2031.');
    expect(words()).toContain('61 of 83 lives');
    expect(words()).toContain('Without it: 74 of 83.');
    expect(words()).toContain('With it, on average about €24,000 less by 2040 in savings and home together, after loans.');
    expect(screen.getByRole('list', { name: 'Better or worse' }).textContent).not.toContain('%');
  });

  it('draws the middle life with and without it for what matters, each with its numbers as a table', async () => {
    show(fake());
    await ask();
    await screen.findByText('83 of the 100 lives count.');
    const tables = dialog().querySelectorAll('table');
    expect(tables).toHaveLength(3);
    const money = screen.getByRole('table', { name: /Money left each month/, hidden: true });
    const rows = within(money).getAllByRole('row', { hidden: true });
    expect(rows).toHaveLength(12);
    expect(rows[0].textContent).toBe('YearWith itWithout it');
    expect(rows[1].textContent).toBe('2030€120€640');
    expect(screen.getByRole('table', { name: /Family/, hidden: true }).textContent).toContain('Fairly closeClose');
    expect(screen.getByRole('table', { name: /Health/, hidden: true }).textContent).toContain('No long illness');
    // Work was not picked as something that matters.
    expect(screen.queryByRole('table', { name: /Work/, hidden: true })).toBeNull();
    for (const svg of dialog().querySelectorAll('svg')) expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(words()).toContain('The same with it and without it, every year.');
  });

  it('asks where the numbers come from', async () => {
    show(fake());
    const user = await ask();
    await user.click(await screen.findByRole('button', { name: /Where does this come from/ }));
    const asked = where.mock.calls[0][0];
    expect(asked.title).toBe('And if? You lose your job in 2030');
    expect(asked.refs).toContainEqual({ number: 'jobFind.year' });
    expect(asked.refs).toContainEqual({ number: 'jobLoss.base' });
    expect(asked.lines.join(' ')).toContain('all other luck stays');
  });

  it('with few lives says so and shows only the counts of what followed', async () => {
    show(fake(async () => result({ lives: 7, why: 'In 93 of the 100 lives you have no job then.' })));
    await ask();
    await screen.findByText('Only 7 of the 100 lives, too few to compare.');
    expect(words()).toContain('61 of 7 lives');
    expect(screen.queryByRole('list', { name: 'Better or worse' })).toBeNull();
    expect(dialog().querySelector('table')).toBeNull();
    expect(words()).not.toContain('by 2040 in savings');
  });

  it('with no life at all says why, and nothing else', async () => {
    show(fake(async () => result({ lives: 0, why: 'In 100 of the 100 lives you have no job then.', after: [] })));
    await ask();
    await screen.findByText('Only 0 of the 100 lives, too few to compare.');
    expect(words()).toContain('In 100 of the 100 lives you have no job then.');
    expect(words()).not.toContain('What followed');
    expect(dialog().querySelector('table')).toBeNull();
  });

  it('a failure says so, and can be tried again', async () => {
    let fail = true;
    const client = fake(async () => {
      if (fail) throw new Error('no');
      return result();
    });
    show(client);
    const user = await ask();
    await screen.findByText('The 100 lives could not be calculated.');
    fail = false;
    await user.click(button('Try again'));
    await screen.findByText('83 of the 100 lives count.');
    expect(client.andIf).toHaveBeenCalledTimes(2);
  });

  it('a changed question takes the answer away, and a late one for the old question is not shown', async () => {
    const told: { q: AndIf; tell: (r: IfResult) => void }[] = [];
    const client = fake((_f, _l, _c, _n, q) => new Promise((tell) => told.push({ q, tell })));
    show(client);
    const user = await ask('You lose your job', 2030);
    await user.selectOptions(yearBox(), '2031');
    expect(words()).not.toContain('Living 100 lives like yours…');
    await user.click(go());
    await act(async () => told[0].tell(result({ lives: 11 })));
    expect(words()).not.toContain('11 of the 100 lives');
    expect(words()).toContain('Living 100 lives like yours…');
    await act(async () => told[1].tell(result({ lives: 90 }, 2031)));
    await screen.findByText('90 of the 100 lives count.');
    await user.click(event('You fall ill for a long time'));
    expect(words()).not.toContain('90 of the 100 lives');
  });
});

describe('on the 2040 page', () => {
  const records = liveTo(life, contexts.fractured, {}, 2040);

  it('shows the own life with it beside the life as it was', async () => {
    show(fake(async () => result({}, 2030)), { now: 2026, own: records });
    expect(words()).toContain('These are 100 lives like yours from 2026 on.');
    expect(words()).not.toContain('is not shown');
    await ask('You fall ill for a long time', 2030);
    const own = await screen.findByRole('region', { name: 'Your own life with it' });
    const health = within(own).getByRole('listitem', { name: 'Health' });
    expect(health.textContent).toContain('With itA long-lasting illness');
    expect(health.textContent).toContain('As it wasNo long-lasting illness');
  });

  it('during a life there is no such part', async () => {
    show(fake());
    await ask();
    await screen.findByText('83 of the 100 lives count.');
    expect(screen.queryByRole('region', { name: 'Your own life with it' })).toBeNull();
  });
});

