// The Money panel as a reader finds it, in the lives in which it is easy to get wrong. The caller lives the life again on every change of a plan, as here.
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { SimulationData } from '../../../src/data/schema';
import { liveTo } from '../../../src/life/engine';
import { beginLife, clearSession, getSession, updateSession, useSession, type LifeSession } from '../../../src/life/session';
import type { Character, Life, LifeContext, Names, PersonId } from '../../../src/life/types';
import { MapCard } from '../../../src/ui/life/MapCard';
import { MoneyPanel } from '../../../src/ui/life/MoneyPanel';
import { PersonCard } from '../../../src/ui/life/PersonCard';
import type { WhereAsked } from '../../../src/ui/life/Where';
import { whereItGoes } from '../../../src/ui/life/lifeWords';
import { CALM, flatContext, person, testContext } from '../../life/testNumbers';

const ID = 'mankind-2040';
const calm = flatContext({ ...CALM, 'cost.savedShare': [1, 6, 20], 'plan.kept': [5, 40, 90] });
beforeEach(() => clearSession(ID));

const onWhere = vi.fn<(asked: WhereAsked) => void>();
type How = { ctx?: LifeContext; /** Without them the plan cannot be set. */ bare?: boolean; names?: Names; level?: 3 | 5 };

function Panel({ ctx = calm, bare, names = {}, level }: How) {
  const session = useSession(ID);
  const records = liveTo(session.life!, ctx, session.choices, session.looking ?? session.year);
  return <MoneyPanel lived={records.map((r) => r.view)} records={records} character={session.life!.character} names={names} session={session} onWhere={onWhere} level={level} {...(bare ? {} : { simId: ID, ctx })} />;
}

function show(over: Partial<Character> = {}, session: Partial<LifeSession> = {}, how: How = {}, seed = 'x') {
  beginLife(ID, { character: person(over), seed }, 'managed');
  updateSession(ID, session);
  return render(<Panel {...how} />);
}
const table = (name: RegExp) => screen.getByRole('table', { name });
const month = () => table(/^Money in a month/);
/** Every row of a table by its name, as a number; a cost is below zero. */
const rows = (of: HTMLElement) => within(of).getAllByRole('row').map((r) => [within(r).getByRole('rowheader').textContent!, Number(within(r).getByRole('cell').textContent!.replace(/[€,+]/g, '').replace('−', '-'))] as const);
const values = (of: HTMLElement) => Object.fromEntries(rows(of));
const part = (name: string) => screen.getByRole('region', { name });
const plan = (name: RegExp) => within(part('What you do with it')).getByRole('radio', { name });

/** The bars all grow from the same edge: their widths compare as the amounts beside them do. */
function expectBarsToScale() {
  const bars = within(month()).getAllByRole('row').filter((r) => r.querySelector('.money__bar')).map((r) => ({
    wide: parseFloat(r.querySelector<HTMLElement>('.money__bar')!.style.width), cost: Number(within(r).getByRole('cell').textContent!.replace(/[−€,]/g, '')),
  }));
  expect(bars.length).toBeGreaterThan(0);
  const most = Math.max(...bars.map((b) => b.cost));
  for (const b of bars) expect(b.wide).toBeCloseTo((100 * b.cost) / most, 3);
}

describe('the month', () => {
  it('shows what comes in, every cost in its group, and what is left; a bar is as long as its amount', () => {
    show();
    const v = values(month());
    for (const name of ['Rent', 'Heating', 'Electricity', 'Hot water and gas', 'Food', 'Water and building charges', 'Transport, phone, internet, services', 'Things for the home, hygiene', 'Culture and holidays', 'Clothes and shoes', 'Health']) expect(v[name], name).toBeLessThan(0);
    expect(v['Comes in'] + v.Housing + v.Energy + v['Basic costs']).toBe(v.Left);
    expect(v['Comes in'] + v['All basic costs']).toBe(v.Left);
    expect(v.Heating + v.Electricity + v['Hot water and gas']).toBe(v.Energy);
    expect(v.Family).toBeUndefined();
    expectBarsToScale();
  });

  it('a full house: a loan, two children at home, one who studies elsewhere, and a parent in care', () => {
    const ctx = flatContext({ ...CALM, 'grown.study': 100, 'grown.studyYears': 6, 'act.payCare.cost': 450, 'help.now85plus': 100, 'grown.leave19to24': 100 });
    show({ home: 'loan', partner: true, partnerPay: 1300, pay: 2200, children: [18, 9, 3], parents: { mother: 88 }, savings: 30_000 }, { year: 2028, choices: { 2026: 'payCare' } }, { ctx, names: { child1: 'Ana' } });
    const v = values(month());
    expect(Object.keys(v)).toEqual(expect.arrayContaining(['Your own income', 'Your partner’s income', 'Loan payment and upkeep', 'Family', 'Ana (studies elsewhere)', 'Your child, 11', 'Your child, 5', 'Daily help for your mother']));
    expect(v['Ana (studies elsewhere)'] + v['Your child, 11'] + v['Your child, 5'] + v['Daily help for your mother']).toBe(v.Family);
    expect(v['Comes in'] + v.Housing + v.Energy + v['Basic costs'] + v.Family).toBe('Left' in v ? v.Left : -v.Short);
    expectBarsToScale();
  });

  it('five children each have a line and a history of their own', () => {
    show({ children: [16, 12, 7, 3, 0], pay: 2600, partner: true, partnerPay: 1500 }, { year: 2029 });
    const family = rows(month()).filter(([name]) => name.startsWith('Your child'));
    expect(family.map(([name]) => name)).toEqual(['Your child, 19', 'Your child, 15', 'Your child, 10', 'Your child, 6', 'Your child, 3'].map((n, i) => (i === 0 ? expect.stringMatching(/^Your child, 19/) : n)));
    expect(part('What your children cost').querySelectorAll('li details')).toHaveLength(5);
  });

  it('with parents: one amount, no bill, and it says so', () => {
    show({ home: 'parents', age: 22, pay: 800 });
    const v = values(month());
    expect(Object.keys(v)).toEqual(['Comes in', 'What you pay at home', 'All basic costs', 'Left']);
    expect(screen.getByText(/You pay one amount at home/)).toBeInTheDocument();
    expectBarsToScale();
  });

  it('abroad: says whose money it is, and that the split is that of Bucharest', () => {
    show({ savings: 30_000 }, { year: 2028, choices: { 2026: 'abroad' } }, { ctx: flatContext({ ...CALM, 'act.abroad.job': 100, 'act.abroad.returns': 0 }) });
    expect(screen.getByText('You live abroad: this is the money of your life there.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Where does this come from\? ?Money in a month/ }));
    const asked = onWhere.mock.lastCall![0];
    expect(asked.lines!.join(' ')).toContain('None were found for life abroad');
    expect(asked.refs).toEqual(expect.arrayContaining([{ number: 'bill.food' }, { number: 'bill.gas' }, { number: 'act.abroad.living' }]));
  });

  it('short every month: what is short, where it comes from, and nothing said to be saved', () => {
    show({ pay: 400, savings: 8000 }, { year: 2027 });
    const v = values(month());
    expect(v.Short).toBeGreaterThan(0);
    expect(v['Comes in'] + v['All basic costs']).toBe(-v.Short);
    expect(screen.getByText('What is missing comes out of your savings.')).toBeInTheDocument();
    expect(screen.queryByText(/^Of this/)).not.toBeInTheDocument();
    const last = values(table(/^The twelve months before 2027/));
    expect(last['Taken from savings']).toBeGreaterThan(0);
    expect(last.Saved).toBeUndefined();
  });
});

describe('the plan', () => {
  it('is left out until the caller gives what it needs', () => {
    show({}, {}, { bare: true });
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(month()).toBeInTheDocument();
  });

  it('offers five ways with what each comes to, and the choice moves the life from this year on', () => {
    show({ pay: 2000 }, { year: 2028 });
    expect(within(part('What you do with it')).getAllByRole('radio').map((r) => (r as HTMLInputElement).value)).toEqual(['usual', '0', '25', '50', '75']);
    expect(plan(/^As usual/)).toBeChecked();
    expect(plan(/^Nothing €0 €[\d,]+ more a month for extras, €[\d,]+ in all\.$/)).not.toBeChecked();
    expect(plan(/^Half about €[\d,]+ a month, most people between €[\d,]+ and €[\d,]+ (Gives up €[\d,]+ a month of extras; €[\d,]+ is left for them|€[\d,]+ a month is left for extras)\.$/)).not.toBeChecked();
    fireEvent.click(plan(/^Half/));
    expect(getSession(ID).life!.plans).toEqual({ 2028: 50 });
    expect(plan(/^Half/)).toBeChecked();
    expect(screen.getByText(/^Of this, about €[\d,]+ is saved.* Your plan is to save half, and people keep only part of a plan\. This uses the numbers in the middle, [\d.]+%; your own shows once a year with this plan has ended with money left\.$/)).toBeInTheDocument();
    fireEvent.click(plan(/^As usual/));
    expect(getSession(ID).life!.plans).toBeUndefined();
    expect(screen.getByText(/It holds until 2040, or until you change it\. People keep only part of a plan: in the middle, 40%/)).toHaveTextContent('goes on things beyond basic costs, such as repairs, a car or holidays, which the game does not follow');
  });

  it('calls no plan better', () => {
    show({ pay: 2000 });
    expect(part('What you do with it').textContent).not.toMatch(/\b(better|best|good|bad|should|recommend|wise|only €)\b/i);
  });

  it('in a year already lived it is told, and cannot be changed', () => {
    show({ pay: 2000 }, { year: 2030, looking: 2028 });
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(part('What you do with it')).toHaveTextContent('In 2028 you saved as usual, without a plan. A year already lived can’t be changed.');
  });

  it('a plan of a later year is told, as after a replay', () => {
    beginLife(ID, { character: person({ pay: 2000 }), seed: 'x' }, 'managed');
    updateSession(ID, { life: { ...getSession(ID).life!, plans: { 2033: 0 } } });
    render(<Panel />);
    expect(screen.getByText(/It holds until 2033, when your plan from before takes over: nothing\./)).toBeInTheDocument();
  });

  it('with nothing left: one line, and the plan for later years without amounts', () => {
    show({ pay: 400, savings: 0 }, { year: 2027 });
    expect(part('What you do with it')).toHaveTextContent('Nothing is left in a month of 2027, so there is nothing to save now.');
    const later = screen.getByText('Plan for later years').closest('details')!;
    expect(later).not.toHaveAttribute('open');
    expect(later.querySelector('fieldset')!.textContent).not.toContain('€');
    fireEvent.click(later.querySelector('input[value="50"]')!);
    expect(getSession(ID).life!.plans).toEqual({ 2027: 50 });
  });

  it('a debt has its part first', () => {
    show({ pay: 1600, savings: -2400 });
    expect(part('What you do with it')).toHaveTextContent(/What you owe is paid back first, about €200 a month\. The amounts are parts of the €[\d,]+ left after that\./);
    expect(screen.getByText(/^Of this, about €200 pays back what you owe/)).toBeInTheDocument();
    expect(screen.getByText(/You owe €2,400\./)).toBeInTheDocument();
  });

  describe('says what it takes from going out, hobbies and holidays', () => {
    const option = (name: RegExp) => plan(name).closest('label')!.textContent!.replace(/\s+/g, ' ');
    const euro = (text: string, before: RegExp) => Number(before.exec(text)![1].replace(',', ''));
    /** What is left each month for someone with this pay. */
    const leftOf = (over: Partial<Character>) => liveTo({ character: person(over), seed: 'x' }, calm, {}, 2026)[0].view.money.left;
    const line = (amount: number) => flatContext({ ...CALM, 'cost.savedShare': [1, 6, 20], 'plan.kept': [5, 40, 90], 'spare.line': amount, 'odds.low.spare.little': 1.4 });

    it('beside what each plan saves, next to saving as usual', () => {
      show({ pay: 2000 });
      const usual = euro(option(/^As usual/), /€([\d,]+) a month is left for extras\./);
      for (const name of [/^A quarter/, /^Half/, /^Three quarters/]) {
        const text = option(name);
        // What is given up and what is left add up to what the usual saving leaves.
        expect(euro(text, /Gives up €([\d,]+) a month of extras/) + euro(text, /€([\d,]+) is left for them\./)).toBe(usual);
      }
      const none = option(/^Nothing/);
      expect(euro(none, /€([\d,]+) in all\./) - euro(none, /€([\d,]+) more a month for extras/)).toBe(usual);
      expect(part('What you do with it')).toHaveTextContent('Extras are going out, hobbies, holidays and whatever else is not a basic cost. What a plan gives up is compared with saving as usual.');
    });

    it('says which plans leave so little that low mood begins more often, with the source', () => {
      const left = leftOf({ pay: 2000 });
      show({ pay: 2000 }, {}, { ctx: line(left * 0.75) });
      const said = screen.getByText(/low mood begins/);
      expect(said).toHaveTextContent(/^For an adult with less than about €[\d,]+ a month for extras, low mood begins about 1\.4 times as often\. With “Three quarters” you would have less than that\.$/);
      fireEvent.click(screen.getByRole('button', { name: /^Where does this come from\? ?A plan for saving$/ }));
      const asked = onWhere.mock.lastCall![0];
      expect(asked.refs).toEqual(expect.arrayContaining([{ number: 'spare.line' }, { number: 'odds.low.spare.little' }]));
      expect(asked.lines!.join(' ')).toContain('The studies are about people who have little money');
    });

    it('counts for each adult, and is silent where no plan comes under the line or the reader left low mood out', () => {
      const two = { pay: 2000, partner: true, partnerPay: 900 };
      const left = leftOf(two);
      const { unmount } = show(two, {}, { ctx: line((left / 2) * 0.75) });
      expect(screen.getByText(/low mood begins/)).toHaveTextContent(/each of you would have less than that\.$/);
      unmount();
      const quiet = show({ pay: 2000 }, {}, { ctx: line(10) });
      expect(screen.queryByText(/low mood/)).toBeNull();
      quiet.unmount();
      show({ pay: 2000, leaveOut: ['lowMood'] }, {}, { ctx: line(leftOf({ pay: 2000 }) * 0.75) });
      expect(screen.queryByText(/low mood/)).toBeNull();
    });
  });

  it('2040 has nothing left to plan', () => {
    show({ pay: 2000 }, { year: 2040, stage: 'end' });
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'What you do with it' })).not.toBeInTheDocument();
  });

  it('the sentence under the month follows the plan that holds, also once it is known', () => {
    const at = (plans: Life['plans'], year: number, ctx = calm) =>
      whereItGoes(liveTo({ character: person({ pay: 2000 }), seed: 'x', plans }, ctx, {}, year).at(-1)!.view);
    expect(at({ 2026: 0 }, 2026)).toBe('Of this, nothing is saved and all of it counts as spent on other things. Your plan is to save nothing.');
    expect(at({ 2026: 75 }, 2026)).toMatch(/Your plan is to save three quarters, and people keep only part of a plan\./);
    expect(at({ 2026: 75 }, 2027)).toMatch(/counts as spent on other things\. Your plan is to save three quarters\.$/);
    // So much of the plan was kept that what they save without one has not shown itself.
    expect(at({ 2026: 50, 2028: 'usual' }, 2028, flatContext({ ...CALM, 'cost.savedShare': [1, 6, 20], 'plan.kept': 90 }))).toMatch(/This uses the share in the middle, 6%; your own shows once a year without a plan has ended with money left\.$/);
  });
});

describe('the last year', () => {
  it('has two sides with the same total, only lines that are not zero, and says which months it holds', () => {
    show({ pay: 2000 }, { year: 2028 });
    const v = values(table(/^The twelve months before 2028/));
    expect(v['Where it came from']).toBe(v['Where it went']);
    expect(v['Money came in']).toBe(v['Where it came from']);
    expect(v['All basic costs'] + v.Saved + v['Spent on other things']).toBe(v['Where it went']);
    expect(Object.values(v).every((n) => n > 0)).toBe(true);
    expect(part('The last year')).toHaveTextContent('Interest on savings and debts, the sale or purchase of a home, and what a separation takes are not in it');
  });

  it('names a one-off cost with its own number', () => {
    show({ pay: 2000 }, { year: 2027, choices: { 2026: 'check' } });
    expect(values(table(/^The twelve months/))['One-off costs']).toBe(300);
    fireEvent.click(screen.getByRole('button', { name: /^Where does this come from\? ?The twelve months/ }));
    expect(onWhere.mock.lastCall![0].refs).toContainEqual({ number: 'act.check.cost' });
  });

  it('2026 has none, and no course of years either', () => {
    show();
    expect(screen.queryByRole('region', { name: 'The last year' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Year by year' })).not.toBeInTheDocument();
    expect(document.querySelector('svg')).toBeNull();
  });
});

describe('the years', () => {
  it('the picture is hidden from a screen reader and its numbers stand in a table', () => {
    show({ pay: 1500 }, { year: 2031 });
    expect(document.querySelector('.money__chart')).toHaveAttribute('aria-hidden', 'true');
    const t = document.querySelector<HTMLElement>('.money__scroll table')!;
    const body = [...t.querySelectorAll('tbody tr')].map((r) => [...r.children].map((c) => c.textContent!));
    expect(body.map((r) => r[0])).toEqual(['2026', '2027', '2028', '2029', '2030', '2031']);
    const v = values(month());
    const euro = (n: number) => `€${Math.abs(n).toLocaleString('en-GB')}`;
    expect(body.at(-1)!.slice(1, 4)).toEqual([euro(v['Comes in']), euro(v['All basic costs']), euro(v.Left)]);
  });

  it('a child who has moved out keeps what they cost, with the years', () => {
    const ctx = flatContext({ ...CALM, 'grown.study': 0, 'grown.work19to24': 100, 'grown.homeCost': 10, 'grown.leave19to24': 100 });
    show({ children: [17], pay: 2000 }, { year: 2031 }, { ctx });
    expect(values(month())['Your child, 22']).toBeUndefined();
    const [line] = part('What your children cost').querySelectorAll('li summary');
    expect(line).toHaveTextContent(/^Your child, 22: nothing in 2031; €[\d,]+ in total for 2026 to 20(27|28|29)$/);
  });

  it('without children there is no part about them', () => {
    show({}, { year: 2030 });
    expect(screen.queryByRole('region', { name: 'What your children cost' })).not.toBeInTheDocument();
  });
});

describe('the cards', () => {
  const card = (id: PersonId, year: number, over: Partial<Character>, ctx = calm) => {
    const records = liveTo({ character: person(over), seed: 'x' }, ctx, {}, year);
    render(<PersonCard simId={ID} id={id} records={records} names={{}} onWhere={onWhere} />);
  };

  it('a child: a month now and the total so far, as the panel says it', () => {
    card('child1', 2028, { children: [8], pay: 2000 });
    const text = document.body.textContent!;
    const [, now] = /Costs you about €([\d,]+) a month now\./.exec(text)!;
    const [, total] = /About €([\d,]+) in total for 2026 to 2028\./.exec(text)!;
    // The same month in all three years, as nothing changes in this life.
    expect(Number(total.replace(/,/g, ''))).toBe(36 * Number(now));
    expect(text).toContain('without a bigger home or lost pay');
    fireEvent.click(screen.getByRole('button', { name: /^Where does this come from/ }));
    expect(onWhere.mock.lastCall![0].refs).toEqual(expect.arrayContaining([{ number: 'cost.child6to14' }, { number: 'cost.adult' }]));
  });

  it('a grown child who pays in: said as that, not as a cost', () => {
    card('child1', 2026, { children: [22], pay: 2000 }, flatContext({ ...CALM, 'grown.study': 0, 'grown.work19to24': 100, 'grown.homeCost': -20 }));
    expect(document.body).toHaveTextContent(/Pays in about €\d+ a month more than they cost now\. Paid in €[\d,]+ more than they cost in total for 2026\./);
  });

  it('nobody else has a cost', () => {
    card('partner1', 2028, { partner: true, partnerPay: 900, children: [4] });
    expect(document.body).not.toHaveTextContent(/Costs you|in total/);
  });

  it('the home on the page of 2040: the headings go on below that of the card', () => {
    const character = person({ pay: 2000, children: [3] });
    const records = liveTo({ character, seed: 'x' }, calm, {}, 2040);
    const session = { ...getSession(ID), year: 2040 };
    render(<MapCard inDialog opened="home" lived={records.map((r) => r.view)} records={records} character={character} names={{}} session={session} simId={ID} sim={{ manifest: { futures: [{ id: 'managed' }] } } as unknown as SimulationData} future="managed" onWhere={onWhere} />);
    expect(screen.getAllByRole('heading').map((h) => [h.tagName, h.textContent])).toEqual([['H4', 'Your home in Titan'], ['H5', 'The last year'], ['H5', 'Year by year'], ['H5', 'What your children cost']]);
  });
});

it('every part can be asked where it comes from, by a name of its own', () => {
  show({ children: [4], pay: 2000 }, { year: 2029 }, { ctx: testContext('managed', CALM) });
  const names = screen.getAllByRole('button').map((b) => b.textContent);
  expect(names).toEqual(['Money in a month of 2029', 'A plan for saving', 'The twelve months before 2029', 'Money from 2026 to 2029', 'What your children cost'].map((n) => `Where does this come from? ${n}`));
  for (const b of screen.getAllByRole('button')) {
    fireEvent.click(b);
    expect(onWhere.mock.lastCall![0].refs.length).toBeGreaterThan(0);
  }
});
