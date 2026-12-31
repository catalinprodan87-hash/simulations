import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FUTURE_IDS, type FutureId, type SimulationData, type Year } from '../../../src/data/schema';
import { liveTo } from '../../../src/life/engine';
import type { LivesClient } from '../../../src/life/livesClient';
import { IF_EVENTS, type AndIf, type IfResult, type LifeContext } from '../../../src/life/types';
import { AndIfView, type AndIfProps } from '../../../src/ui/life/AndIf';
import { TIME_OUT_OF_WORK } from '../../../src/ui/life/lifeWords';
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
    left: [{ reason: 'you have no job then', count: 17 }],
    middle: { money: line(120, 640), family: line(45, 65), health: line(100, 100), work: line(80, 90) },
    tally: { helped: 4, little: 20, hurt: 59 },
    byMatter: { money: { helped: 3, little: 10, hurt: 70 }, family: { helped: 0, little: 83, hurt: 0 } },
    wealth: -24_000,
    owned: { lives: 70, more: 0, less: 61, parted: 0 },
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

  it('says so when own words named a year that cannot be asked, until another is picked', async () => {
    const { unmount } = show(fake(), { fill: { event: 'loseJob', year: 2025 } });
    expect(words()).toContain('That year is not ahead of you; 2028 is shown.');
    await userEvent.setup().selectOptions(yearBox(), '2030');
    expect(words()).not.toContain('is shown');
    unmount();
    const late = show(fake(), { fill: { event: 'loseJob', year: 2045 } });
    expect(words()).toContain('This life ends in 2040; 2028 is shown.');
    late.unmount();
    for (const fill of [{ event: 'loseJob' as const, year: 2031 }, { event: 'loseJob' as const }, {}, undefined]) {
      const one = show(fake(), { fill });
      expect(words()).not.toContain('is shown.');
      one.unmount();
    }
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
    expect(words()).toContain('In 17 of the 100 lives, you have no job then.');
  });

  describe('brings the answer into view', () => {
    const scrolled = vi.fn();
    beforeEach(() => {
      scrolled.mockReset();
      Element.prototype.scrollIntoView = function (this: Element, how) { scrolled(this.textContent, how); };
    });
    afterEach(() => {
      delete (Element.prototype as Partial<Element>).scrollIntoView;
      vi.unstubAllGlobals();
    });
    const heading = () => screen.getByRole('heading', { name: 'You lose your job in 2030' });

    it('its heading has the focus, and comes up again once the lives are counted', async () => {
      let tell!: (r: IfResult) => void;
      show(fake(() => new Promise((go) => (tell = go))));
      await ask();
      expect(document.activeElement).toBe(heading());
      expect(scrolled.mock.calls).toEqual([['You lose your job in 2030', { block: 'start', behavior: 'smooth' }]]);
      await act(async () => tell(result()));
      expect(scrolled).toHaveBeenCalledTimes(2);
    });

    it('not when the reader has gone elsewhere meanwhile', async () => {
      let tell!: (r: IfResult) => void;
      show(fake(() => new Promise((go) => (tell = go))));
      await ask();
      act(() => yearBox().focus());
      await act(async () => tell(result()));
      expect(scrolled).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(yearBox());
    });

    it('at once for whoever asked for less motion', async () => {
      vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }));
      show(fake());
      await ask();
      expect(scrolled.mock.calls[0][1]).toEqual({ block: 'start', behavior: 'auto' });
    });
  });

  it('more than one reason why the others do not count is a list, the most frequent first', async () => {
    show(fake(async () => result({ lives: 93, left: [{ reason: 'the life has ended by then', count: 4 }, { reason: 'you have no job then', count: 3 }] })));
    await ask();
    const list = await screen.findByRole('list', { name: 'The other 7 of the 100 lives do not count:' });
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['In 4, the life has ended by then.', 'In 3, you have no job then.']);
  });

  it('what holds in 2040 is of the lives that reach it', async () => {
    show(fake(async () => result({ after: [{ text: 'You live with a partner in 2040.', count: 1, of: 45, without: 12, refs: [] }] })));
    await ask('Your partner dies');
    await screen.findByText('83 of the 100 lives count.');
    expect(words()).toContain('1 of the 45 lives that reach 2040: You live with a partner in 2040. Without it: 12 of 45.');
  });

  it('an average that comes from a few couples who part later without it is explained', async () => {
    show(fake(async () => result({ wealth: 4900, owned: { lives: 45, more: 2, less: 41, parted: 2 } })));
    await ask('Your partner dies');
    await screen.findByText('83 of the 100 lives count.');
    expect(words()).toContain('With it, on average about €4,900 more by 2040 in savings and home together, after loans. Of the 45 lives that reach 2040, it is at least €1,000 more in 2 and at least €1,000 less in 41. In 2 of them the two of you separate later without it, and your home is sold to share what you own; with it, the home stays yours. That large difference in few lives moves the average.');
  });

  it('free hours say how they are counted for people out of work, as on the page of 2040', async () => {
    const line = years(2030).map((year) => ({ year, with: 40, without: 20 }));
    show(fake(async () => result({ middle: { time: line, money: line } })), { life: { ...life, character: { ...who, matters: ['money', 'time'] } } });
    await ask();
    await screen.findByText('83 of the 100 lives count.');
    expect(words().split(TIME_OUT_OF_WORK)).toHaveLength(2);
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
    expect(words()).toContain('With it, on average about €24,000 less by 2040 in savings and home together, after loans. Of the 70 lives that reach 2040, it is at least €1,000 more in none and at least €1,000 less in 61.');
    expect(words()).not.toContain('separate later');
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
    show(fake(async () => result({ lives: 7, left: [{ reason: 'you have no job then', count: 93 }] })));
    await ask();
    await screen.findByText('Only 7 of the 100 lives, too few to compare.');
    expect(words()).toContain('61 of 7 lives');
    expect(screen.queryByRole('list', { name: 'Better or worse' })).toBeNull();
    expect(dialog().querySelector('table')).toBeNull();
    expect(words()).not.toContain('by 2040 in savings');
  });

  it('with no life at all says why, and nothing else', async () => {
    show(fake(async () => result({ lives: 0, left: [{ reason: 'you have no job then', count: 100 }], after: [] })));
    await ask();
    await screen.findByText('Only 0 of the 100 lives, too few to compare.');
    expect(words()).toContain('In 100 of the 100 lives, you have no job then.');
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

  it('from the page of 2040 the 100 lives have no plan for saving either, while the own life keeps it', async () => {
    const planned = { ...life, plans: { 2026: 75 as const, 2031: 0 as const } };
    const client = fake(async () => result({}, 2030));
    const { unmount } = show(client, { now: 2026, life: planned, own: liveTo(planned, contexts.fractured, {}, 2040) });
    expect(words()).toContain('The changes you made are not in them');
    await ask();
    expect(client.andIf).toHaveBeenCalledWith('fractured', { character: life.character, seed: life.seed }, {}, 2026, { event: 'loseJob', year: 2030 });
    unmount();
    // In a year being lived, the plan that stands is part of the life that goes on.
    show(client, { life: planned });
    await ask();
    expect(client.andIf).toHaveBeenLastCalledWith('fractured', planned, {}, 2027, { event: 'loseJob', year: 2030 });
  });

  it('shows the names the reader gave beside the sentences of their own life, and never on someone who comes with the event', async () => {
    const names = { partner1: 'Ana', partner2: 'Radu', mother: 'Elena' };
    const { unmount } = show(fake(async () => result({}, 2030)), { now: 2026, own: records, names });
    await ask('Your partner dies', 2030);
    const own = await screen.findByRole('region', { name: 'Your own life with it' });
    expect(own.textContent).toContain('Ana Your partner dies.');
    unmount();
    const single = { ...life, character: { ...who, partner: false, partnerPay: 0 } };
    show(fake(async () => result({}, 2030)), { now: 2026, life: single, own: liveTo(single, contexts.fractured, {}, 2040), names: { partner1: 'Radu', partner2: 'Radu' } });
    await ask('You meet someone and move in together', 2030);
    const region = await screen.findByRole('region', { name: 'Your own life with it' });
    expect(region.textContent).toMatch(/You meet someone/);
    expect(region.textContent).not.toContain('Radu');
  });

  it('under money says what of the home is theirs in both, when they own one, and nothing about it when they rent', async () => {
    const money = async () => within(await screen.findByRole('region', { name: 'Your own life with it' })).getByRole('listitem', { name: 'Money' }).textContent!;
    const own = { ...life, character: { ...who, home: 'own' as const } };
    const { unmount } = show(fake(async () => result({}, 2030)), { now: 2026, life: own, own: liveTo(own, contexts.fractured, {}, 2040) });
    await ask('You fall ill for a long time', 2030);
    expect((await money()).match(/ in your home/g)).toHaveLength(2);
    unmount();
    show(fake(async () => result({}, 2030)), { now: 2026, own: records });
    await ask('You fall ill for a long time', 2030);
    expect(await money()).not.toContain('home');
  });

  it('says that the changes made are not in the 100 lives, and only when there are any', async () => {
    const SAYS = 'These 100 lives start as you were in 2026. The changes you made are not in them; they are in your own life, shown after them.';
    const { unmount } = show(fake(), { now: 2026, own: records });
    expect(words()).not.toContain('The changes you made');
    unmount();
    const choices = { 2028: 'save' as const };
    show(fake(), { now: 2026, own: liveTo(life, contexts.fractured, choices, 2040), choices });
    expect(words()).toContain(SAYS);
    expect(words()).not.toContain('lives like yours from 2026');
    const user = await ask();
    await user.click(await screen.findByRole('button', { name: /Where does this come from/ }));
    expect(where.mock.calls[0][0].lines[0]).toContain('The 100 lives start as yours was in 2026, without the changes you made since.');
  });

  describe('where nothing differs', () => {
    /** A life with this event by itself in 2030, or without a place for it that year. */
    const seedWhere = (fits: (kinds: string[]) => boolean, c = who) => Array.from({ length: 400 }, (_, k) => ({ character: c, seed: `o${k}` }))
      .find((l) => fits(liveTo(l, contexts.fractured, {}, 2040)[4].events.map((e) => e.kind)))!;
    const own = async (l: typeof life, label: string) => {
      show(fake(async () => result()), { now: 2026, life: l, own: liveTo(l, contexts.fractured, {}, 2040) });
      await ask(label, 2030);
      return (await screen.findByRole('region', { name: 'Your own life with it' })).textContent;
    };

    it('it happens that year anyway', async () => {
      const l = seedWhere((kinds) => kinds.includes('jobLost'));
      expect(await own(l, 'You lose your job')).toBe('Your own life with itIn your own life it happens in 2030 anyway, so nothing differs.');
    });

    it('it has no place that year', async () => {
      const l = Array.from({ length: 400 }, (_, k) => ({ character: who, seed: `o${k}` })).find((x) => liveTo(x, contexts.fractured, {}, 2030)[3].view.work.status === 'out')!;
      expect(await own(l, 'You lose your job')).toBe('Your own life with itIn your own life it has no place in 2030, so nothing differs.');
    });
  });

  it('a parent who needs help and gets it from nobody: says why the numbers are the same', async () => {
    const calm = (choices: AndIfProps['choices']) => {
      const l = Array.from({ length: 400 }, (_, k) => ({ character: { ...who, savings: 60_000 }, seed: `h${k}` }))
        .find((x) => { const m = liveTo(x, contexts.fractured, {}, 2040); return m.at(-1)!.view.people.some((p) => p.id === 'mother' && !p.needsHelp); })!;
      return show(fake(async () => result()), { now: 2026, life: l, choices, own: liveTo(l, contexts.fractured, choices, 2040) });
    };
    const SAYS = 'In this life nobody is counted as giving your mother the help, and no figure was found for what follows from that.';
    const { unmount } = calm({});
    await ask('A parent of yours starts needing help every day', 2030);
    expect((await screen.findByRole('region', { name: 'Your own life with it' })).textContent).toContain(SAYS);
    unmount();
    // Whoever chose to help in 2031 could not, as nobody needed it; with it, they do.
    calm({ 2031: 'care' });
    await ask('A parent of yours starts needing help every day', 2030);
    expect((await screen.findByRole('region', { name: 'Your own life with it' })).textContent).not.toContain('nobody is counted');
  });

  it('during a life there is no such part', async () => {
    show(fake());
    await ask();
    await screen.findByText('83 of the 100 lives count.');
    expect(screen.queryByRole('region', { name: 'Your own life with it' })).toBeNull();
  });
});

