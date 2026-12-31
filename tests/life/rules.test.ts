// @vitest-environment node
// Rules of the model that came out of its first independent review, each checked where nothing else happens.
import { describe, expect, it } from 'vitest';
import { FUTURE_IDS, type Year } from '../../src/data/schema';
import { actionCosts, actionWhy, optionsIn } from '../../src/life/actions';
import { liveTo } from '../../src/life/engine';
import { finding } from '../../src/life/engine/chances';
import { benefitFor } from '../../src/life/engine/money';
import { newRun, type State } from '../../src/life/engine/state';
import { step } from '../../src/life/engine/step';
import { start, viewOf } from '../../src/life/engine/view';
import { moneyOf } from '../../src/life/engine/money';
import { describe as describeMeter, score } from '../../src/life/meters';
import type { ActionId } from '../../src/life/numbers';
import type { Character, Choices, LifeContext, YearRecord } from '../../src/life/types';
import { CALM, TEST_VALUES, flatContext, person, testContext } from './testNumbers';

type Over = Parameters<typeof flatContext>[0];
const calm = (over: Over = {}) => flatContext({ ...CALM, ...over });
const live = (c: Partial<Character>, ctx: LifeContext = calm(), choices: Choices = {}, year = 2040, seed = 'x') => liveTo({ character: person(c), seed }, ctx, choices, year);
const seeds = (n: number) => Array.from({ length: n }, (_, k) => `r${k}`);
const texts = (years: YearRecord[]) => years.flatMap((r) => r.events.map((e) => e.text));
const mid = (id: keyof typeof TEST_VALUES) => TEST_VALUES[id][1];
const near = (hits: number, cases: number, expected: number) => expect(Math.abs(hits / cases - expected), `${hits} of ${cases}, expected ${expected}`).toBeLessThan(4 * Math.sqrt((expected * (1 - expected)) / cases));
const reason = (c: Partial<Character>, id: string, ctx = calm(), choices: Choices = {}, year = 2026) => optionsIn({ character: person(c), seed: 'x' }, ctx, choices, year).find((o) => o.id === id)!.reason;

describe('finding work', () => {
  const run = newRun(person(), calm({ 'jobFind.year': 50, 'jobFind.later': 20, 'jobFind.firstJob': 70, 'jobFind.over50': 0.5 }), 'x', false);
  const s = start(run);
  it('has one chance after losing a job, one for a first job and one after a year without work', () => {
    expect(finding(run, { ...s, search: 'lost', monthsOut: 0 }).chance).toBeCloseTo(0.5, 10);
    expect(finding(run, { ...s, search: 'first', monthsOut: 0 }).chance).toBeCloseTo(0.7, 10);
    for (const search of ['lost', 'first', 'new'] as const) expect(finding(run, { ...s, search, monthsOut: 12 }).chance).toBeCloseTo(0.2, 10);
    expect(finding(run, { ...s, age: 50, search: 'first', monthsOut: 0 }).chance).toBeCloseTo(0.35, 10);
    expect(finding(run, { ...s, stopped: true }).chance).toBe(0);
  });

  it('changes at twelve months, in the middle of a calendar year too', () => {
    const half = finding(run, { ...s, search: 'lost', monthsOut: 6 });
    expect(half.chance).toBeCloseTo(1 - Math.sqrt(0.5) * Math.sqrt(0.8), 10);
    // The wait fits the chance: luck just below it finds work just before the year ends.
    expect(half.wait(half.chance)).toBeCloseTo(1, 8);
    expect(half.wait(1 - Math.sqrt(0.5))).toBeCloseTo(0.5, 8);
  });

  it('gives the shares of people out for one and two years that the numbers imply', () => {
    const ctx = calm({ 'jobFind.year': 50, 'jobFind.later': 20 });
    const out = [1, 2, 3].map((years) => seeds(2000).filter((seed) => live({ work: 'looking', lastWork: 'office', pay: 0 }, ctx, {}, 2026 + years, seed).every((r) => r.view.work.status === 'out')).length);
    near(out[0], 2000, 0.5);
    near(out[1], 2000, 0.5 * 0.8);
    near(out[2], 2000, 0.5 * 0.8 * 0.8);
  });
});

describe('pensions', () => {
  it('the rise of 2027 is law already: no year without a rise before 2028', () => {
    const years = live({ age: 72, work: 'retired', pay: 500 }, calm({ 'pay.pensionFrozen': 100, 'cost.inflation': 4 }));
    expect(years[1].view.work.pay).toBeCloseTo(500, 8);
    expect(years[2].view.work.pay).toBeCloseTo(500 / 1.04, 8);
    expect(years.map((r) => r.events.some((e) => e.kind === 'pensionFrozen')).indexOf(true)).toBe(2);
  });
});

describe('moving abroad', () => {
  const there = { 'act.abroad.typicalPay': 2000, 'act.abroad.payPass': 50, 'act.abroad.paySpread': 0, 'act.abroad.job': 100 } satisfies Over;
  const median = mid('pay.countryAverage');

  it('pay there is the typical pay, moved by part of how far own pay is from the median in Romania', () => {
    for (const factor of [0.6, 1, 2.25]) {
      const [, year] = live({ pay: median * factor }, calm(there), { 2026: 'abroad' });
      expect(year.view.work).toMatchObject({ status: 'working' });
      expect(year.view.work.pay).toBeCloseTo(2000 * Math.sqrt(factor), 6);
    }
    const [low, high] = [-20, 30].map((v) => live({ pay: median }, calm({ ...there, 'act.abroad.paySpread': v }), { 2026: 'abroad' })[1].view.work.pay);
    expect([low, high]).toEqual([expect.closeTo(1600, 6), expect.closeTo(2600, 6)]);
  });

  it('pay, energy and housing there stay as they are in 2026, whatever happens here', () => {
    const grown = testContext('managed', { ...CALM, ...there, 'pay.growthPass': 100 });
    const pay = live({ pay: median }, grown, { 2030: 'abroad' }).map((r) => r.view.work.pay);
    const gdp = grown.world.gdpPerPerson;
    expect(pay[4]).toBeCloseTo((median * gdp[4]) / gdp[0], 6);
    pay.slice(5).forEach((v) => expect(v).toBeCloseTo(2000, 6));
    const away = live({ pay: median }, grown, { 2030: 'abroad' }).slice(5).map((r) => [r.view.home.cost, r.view.money.energy]);
    away.forEach((v) => expect(v).toEqual(away[0]));
    expect(away[0][0]).toBeCloseTo(mid('act.abroad.rent') * grown.world.rent[0], 6);
  });

  it('pay there grows by its own number, for the reader and a partner, also in the years before the move', () => {
    const ctx = testContext('managed', { ...CALM, ...there, 'act.abroad.payGrowth': 2, 'pay.growthPass': 100, 'jobLoss.base': 0 });
    const years = live({ pay: median, partner: true, partnerPay: median }, ctx, { 2030: 'abroad' });
    years.slice(5).forEach((r, k) => {
      expect(r.view.work.pay).toBeCloseTo(2000 * 1.02 ** (k + 5), 6);
      expect(r.view.household.partnerPay).toBeCloseTo(2000 * 1.02 ** (k + 5), 6);
    });
  });

  it('someone who stays on the median here as pay grows gets the typical pay whenever they move', () => {
    const grown = testContext('managed', { ...CALM, ...there, 'pay.growthPass': 100 });
    for (const [year, k] of [[2026, 1], [2030, 5], [2037, 12]] as const)
      expect(live({ pay: median * 1.44 }, grown, { [year]: 'abroad' })[k].view.work.pay).toBeCloseTo(2400, 6);
  });

  it('unemployment benefit there is higher in the same proportion as pay', () => {
    const run = newRun(person(), calm(there), 'x', false);
    const s = start(run);
    expect(benefitFor(run, s, 5000)).toBe(mid('pay.benefit'));
    expect(benefitFor(run, { ...s, abroad: true }, 5000)).toBeCloseTo((mid('pay.benefit') * 2000) / median, 9);
  });

  it('with work found in the first months the whole year is paid, and the sentence says so', () => {
    const c = { pay: median, savings: 20000 };
    const [, year] = live(c, calm({ ...there, 'cost.savedShare': 100 }), { 2026: 'abroad' });
    expect(texts([year])).toEqual([`You move to western Europe, for about €2,800, and start work there for about €2,000 a month.`]);
    expect(year.view.money.savings).toBeCloseTo(20000 + 12 * year.view.money.left - mid('act.abroad.cost'), 4);
  });

  it('as many as the number says have work at once; the others, and nobody who studied or was out of work, look like anyone who lost a job', () => {
    const ctx = calm({ ...there, 'act.abroad.job': 60, 'jobFind.year': 0.0001, 'jobFind.firstJob': 100, 'jobFind.later': 100 });
    for (const c of [{}, { work: 'student', pay: 200, age: 19 }, { work: 'looking', lastWork: 'office', pay: 0 }] as Partial<Character>[]) {
      const years = seeds(1500).map((seed) => live({ savings: 9000, ...c }, ctx, { 2026: 'abroad' }, 2027, seed)[1]);
      near(years.filter((r) => r.view.work.status === 'working').length, 1500, 0.6);
      const out = years.find((r) => r.view.work.status === 'out')!;
      expect(texts([out])[0]).toBe('You move to western Europe, for about €2,800, and look for work there.');
      expect(out.view.work.pay).toBe(0);
    }
  });

  it('a partner finds work there with the same chance and has a pay of their own', () => {
    const years = seeds(1500).map((seed) => live({ partner: true, partnerPay: median, savings: 9000 }, calm({ ...there, 'act.abroad.job': 60, 'jobFind.year': 0.0001 }), { 2026: 'abroad' }, 2027, seed)[1].view);
    const working = years.filter((v) => v.household.partnerPay > 0);
    near(working.length, 1500, 0.6);
    working.forEach((v) => expect(v.household.partnerPay).toBeCloseTo(2000, 6));
    near(years.filter((v) => v.household.partnerPay > 0 && v.work.status === 'working').length, 1500, 0.36);
  });

  it('housing there is the average rent in Bucharest times the number, whatever the reader pays today', () => {
    const ctx = calm({ ...there, 'act.abroad.rent': 1.2 });
    const [average] = ctx.world.rent;
    for (const c of [{}, { homePay: 200 }, { home: 'parents' }] as Partial<Character>[]) expect(live(c, ctx, { 2026: 'abroad' })[1].view.home.cost).toBeCloseTo(1.2 * average, 6);
  });

  it('an owner lets the flat for part of a usual rent and goes on paying for it', () => {
    const ctx = calm({ ...there, 'act.abroad.letFlat': 40, 'act.abroad.rent': 1 });
    const rent = live({}, ctx)[0].view.home.cost;
    const [, tenant] = live({ pay: median }, ctx, { 2026: 'abroad' });
    const [, owner] = live({ pay: median, home: 'own' }, ctx, { 2026: 'abroad' });
    expect(owner.view.money.income - tenant.view.money.income).toBeCloseTo(0.4 * rent, 6);
    expect(owner.view.money.home - tenant.view.money.home).toBeCloseTo(mid('cost.ownHome'), 6);
    // Back home the flat is their own again and brings in nothing.
    const back = live({ pay: median, home: 'own', savings: 20000 }, ctx, { 2026: 'abroad', 2028: 'back' }, 2029)[3].view;
    expect(back.money).toMatchObject({ home: mid('cost.ownHome'), income: back.work.pay });
    const said = (home: Character['home']) => actionCosts('abroad', live({ home }, ctx)[0].view, ctx).text;
    expect(said('own')).toContain('letting your flat here');
    expect(said('rent')).not.toContain('letting');
  });

  it('the change in safety that comes from the border stays the same as here', () => {
    const ctx = testContext('managed', { ...CALM, 'safety.savings': 0 });
    const [here, away] = [{}, { 2026: 'abroad' }].map((choices) => live({}, ctx, choices as Choices).map((r) => r.view.levels.safety));
    expect(away).toEqual(here);
    expect(new Set(here).size).toBeGreaterThan(1);
  });

  it('nobody over 60 moves at the rate of the others', () => {
    const rate = (age: number) => {
      let moved = 0;
      for (let k = 0; k < 1500; k++) {
        const run = newRun(person({ age, work: 'retired', pay: 500, savings: 9000 }), calm({ 'ordinary.abroadOver40': 40, 'ordinary.abroadOver60': 10 }), `a${k}`, true);
        const s: State = start(run);
        step(run, s, undefined, undefined);
        moved += +s.abroad;
      }
      return moved;
    };
    near(rate(59), 1500, 0.4);
    near(rate(60), 1500, 0.1);
  });
});

describe('why a change comes up now', () => {
  const why = (id: 'abroad' | 'remote', c: Partial<Character>, ctx = calm(), choices: Choices = {}, year = 2026) => {
    const { view } = live(c, ctx, choices).find((r) => r.view.year === year)!;
    return { ...actionWhy(id, view, ctx, year as 2026), view };
  };
  it('quotes pay in western Europe only to people who can work', () => {
    for (const c of [{}, { work: 'student', pay: 200 }, { work: 'looking', pay: 0 }] as Partial<Character>[])
      expect(why('abroad', c).text).toBe('A Romanian who works full time in western Europe typically gets about €2,100 net a month, in euros of 2026.');
    const retired = why('abroad', { age: 72, work: 'retired', pay: 500 });
    expect(retired.text).toBe('Your €500 a month would stay the same in western Europe, where basic costs are about 1.5 times as high.');
    expect(retired.refs).toEqual([{ number: 'act.abroad.living' }]);
    expect(why('abroad', { age: 72, work: 'retired', pay: 0 }).text).toBe('Basic costs in western Europe are about 1.5 times as high as here.');
    const ill = why('abroad', {}, calm({ 'illness.30to44': 100, 'illness.stopWork': 100 }), {}, 2028);
    expect(ill.view.work).toMatchObject({ status: 'out', chance: 0 });
    expect(ill.text).toMatch(/^Your €540 a month would stay the same/);
    // And so it is: the pension does not change with the move.
    const [before, after] = live({ age: 72, work: 'retired', pay: 500, savings: 9000 }, calm(), { 2026: 'abroad' });
    expect([after.view.abroad, after.view.work.pay]).toEqual([true, before.view.work.pay]);
  });

  it('quotes the trip to work in Bucharest only to people who live there', () => {
    expect(why('remote', {}).text).toMatch(/^The average trip to work from Titan takes \d+ minutes each way\.$/);
    const away = why('remote', { savings: 9000 }, calm({ 'act.abroad.job': 100 }), { 2026: 'abroad' }, 2027);
    expect(away.view).toMatchObject({ abroad: true, work: { status: 'working' } });
    expect(away.text).toBe('People who work from home part of the week do so about 2.5 days a week.');
    expect(away.refs).toEqual([{ number: 'act.remote.days' }]);
  });
});

describe('what the reader tells about home and health', () => {
  it('an entered rent follows the rents of the city, without a family extra, until they move', () => {
    const ctx = testContext('managed', { ...CALM, 'act.smaller.rent': -20 });
    const { rent } = ctx.world;
    const c = { homePay: 300, children: [3], pay: 2000, savings: 5000 };
    live(c, ctx).forEach((r, i) => expect(r.view.home.cost).toBeCloseTo((300 * rent[i]) / rent[0], 6));
    expect(live(c, ctx, { 2026: 'smaller' })[1].view.home.cost).toBeCloseTo((0.8 * 300 * rent[1]) / rent[0], 6);
    const usual = live({ ...c, homePay: undefined }, ctx, {}, 2030)[4].view.home.cost;
    const movedBack = live({ ...c, savings: 20000 }, ctx, { 2026: 'abroad', 2028: 'back' }, 2030)[4].view.home.cost;
    expect(movedBack).toBeCloseTo(usual, 6);
  });

  it("today's loan: what is left is what the payment pays off in the years left, and never more than the price allows", () => {
    const ctx = calm({ 'loan.yearsLeft': 10, 'loan.rate': 6, 'loan.leftToday': 40, 'loan.deposit': 15 });
    const price = mid('price.titan');
    const owed = (v: YearRecord['view']) => (1 - v.home.owned / 100) * price;
    const factor = (1 - 1.005 ** -120) / 0.005;
    const typical = live({ home: 'loan' }, ctx)[0].view;
    expect(owed(typical)).toBeCloseTo(0.4 * price, 4);
    expect((typical.home.cost - mid('cost.ownHome')) * factor).toBeCloseTo(0.4 * price, 4);
    const entered = live({ home: 'loan', homePay: 300 }, ctx);
    expect(entered[0].view.home.cost).toBeCloseTo(300 + mid('cost.ownHome'), 6);
    expect(owed(entered[0].view)).toBeCloseTo(300 * factor, 4);
    expect(entered.findIndex((r) => r.view.home.tenure === 'own')).toBe(10);
    expect(owed(live({ home: 'loan', homePay: 5000 }, ctx)[0].view)).toBeCloseTo(0.85 * price, 4);
    // Near the last age a bank allows, fewer years are left: the payment stays and less is owed.
    const old = live({ home: 'loan', age: 67, pay: 2000 }, ctx)[0].view;
    expect(old.home.cost).toBeCloseTo(typical.home.cost, 6);
    expect(owed(old)).toBeLessThan(0.2 * price);
  });

  it('someone who is ill today is ill from the start; without an answer nobody is', () => {
    const ctx = flatContext({ ...CALM, 'illness.30to44': 100 });
    const ill = live({ ill: true }, ctx);
    expect(ill.every((r) => r.view.health.ill)).toBe(true);
    expect(ill.flatMap((r) => r.events).some((e) => e.kind === 'ill')).toBe(false);
    // The pay they told us is the pay they have.
    expect(ill[1].view.work.pay).toBeCloseTo(1200, 6);
    for (const c of [{}, { ill: undefined }, { ill: false }]) expect(live(c, ctx)[0].view.health.ill).toBe(false);
  });
});

describe('living with parents, and costs that cannot be paid', () => {
  const reasonIn = (c: Partial<Character>, ctx: LifeContext, choices: Choices = {}, year: Year = 2026) => optionsIn({ character: person(c), seed: 'x' }, ctx, choices, year).find((o) => o.id === 'moveOut')!.reason;

  it('an adult with their parents pays one amount for everything', () => {
    const ctx = calm({ 'cost.withParents': 210, 'cost.adult': 400, 'cost.child0to5': 40 });
    const { money, home } = live({ home: 'parents', age: 24 }, ctx)[0].view;
    expect(money).toMatchObject({ home: 0, energy: 0, living: 210, left: 990 });
    expect(home.cost).toBe(0);
    expect(live({ home: 'parents', partner: true, partnerPay: 800, children: [2] }, ctx)[0].view.money.living).toBeCloseTo(2 * 210 + 160, 6);
  });

  it("moving out alone is the reader's decision: it never happens unasked", () => {
    const ctx = calm({ 'ordinary.leaveParents': 100, 'cost.adult': 400 });
    expect(live({ home: 'parents', age: 25 }, ctx).every((r) => r.view.home.tenure === 'parents')).toBe(true);
  });

  it('moving out is paid from what the rent leaves, not from what living with parents leaves', () => {
    // Whoever has just enough for the rent has little over in a year, however much was left at their parents' home.
    let refused = 0;
    let moved = 0;
    for (let pay = 700; pay <= 1600; pay += 10) {
      for (const savings of [0, 200, 450]) {
        const c: Partial<Character> = { home: 'parents', age: 30, pay, savings };
        const why = optionsIn({ character: person(c), seed: 'x' }, calm(), {}, 2026).find((o) => o.id === 'moveOut')!.reason;
        if (why?.startsWith('Moving')) {
          refused++;
          expect(why).toMatch(/^Moving out costs about €500, (€\d+|a little) more than your savings and what you would have left in a year after rent\.$/);
        } else if (why === undefined) {
          moved++;
          const [, after] = live(c, calm(), { 2026: 'moveOut' }, 2027);
          expect(after.action?.result).toBe('worked');
          expect(after.view.money.savings, `${pay} ${savings}`).toBeGreaterThanOrEqual(-1e-6);
          expect(after.events.some((e) => e.kind === 'debt'), `${pay} ${savings}`).toBe(false);
        }
      }
    }
    expect(refused).toBeGreaterThan(5);
    expect(moved).toBeGreaterThan(50);
  });

  it('someone who can pay for a flat can move out to one: usual rent, own costs, and the price of a move', () => {
    const ctx = calm({ 'cost.adult': 400 });
    const c: Partial<Character> = { home: 'parents', age: 25, savings: 3000 };
    expect(reasonIn(c, ctx)).toBeUndefined();
    const [before, after] = live(c, ctx, { 2026: 'moveOut' });
    const usual = live({}, ctx)[1].view;
    expect(after.action).toEqual({ id: 'moveOut', result: 'worked' });
    expect(after.view.home.tenure).toBe('rent');
    expect(after.view.money).toMatchObject({ home: usual.money.home, energy: usual.money.energy, living: usual.money.living, oneOff: mid('act.smaller.cost') });
    expect(texts([after])).toEqual(["You move out of your parents' home and rent a flat for about €490 a month."]);
    expect(actionCosts('moveOut', before.view, ctx).text).toBe('About €500 to move, then about €490 a month in rent, and energy and basic costs of your own.');
    expect(actionWhy('moveOut', before.view, ctx, 2026).text).toBe(`Living with your parents costs you about €${mid('cost.withParents')} a month.`);
  });

  it('what living with parents costs is said without the children, whose costs go on after a move', () => {
    const own = mid('cost.withParents');
    const why = (c: Partial<Character>, choices: Choices = {}, year: Year = 2026) => {
      const { view } = live({ home: 'parents', age: 30, savings: 3000, ...c }, calm({ 'act.save.keepsUp': 100, 'act.save.cut': [-10, -10, -10] }), choices, year).at(-1)!;
      return actionWhy('moveOut', view, calm(), year).text;
    };
    expect(why({ children: [4, 7] })).toBe(`Living with your parents costs you about €${own} a month.`);
    expect(why({ children: [4], partner: true, partnerPay: 800 })).toBe(`Living with your parents costs you about €${2 * own} a month.`);
    expect(why({ children: [4] }, { 2026: 'save' }, 2027)).toBe(why({}, { 2026: 'save' }, 2027));
  });

  it('moving out names the city rent among its sources, and the rent for a family when there is one', () => {
    const rent = { indicator: 'avgRentEur', level: 'bucharest' };
    for (const children of [[], [4]]) {
      const [before, after] = live({ home: 'parents', age: 30, savings: 3000, pay: 2000, children }, calm(), { 2026: 'moveOut' }, 2027);
      for (const refs of [after.events[0].refs, actionCosts('moveOut', before.view, calm()).refs]) {
        expect(refs).toContainEqual(rent);
        expect(refs.some((r) => 'number' in r && r.number === 'rent.family')).toBe(children.length > 0);
      }
    }
  });

  it('says plainly why moving out is not possible', () => {
    const ctx = calm({ 'cost.adult': 400 });
    // Pay that covers the costs with their parents, but not a flat of their own.
    for (const c of [{ pay: 900 }, { work: 'student', pay: 200, age: 19 }, { work: 'looking', pay: 200 }] as Partial<Character>[])
      expect(reasonIn({ home: 'parents', age: 25, savings: 3000, ...c }, ctx)).toMatch(/^You would be about €\d+ short each month after rent, energy and basic costs\.$/);
    expect(reasonIn({}, ctx)).toBe('This is for people who live with their parents.');
    expect(reasonIn({ home: 'parents', savings: 9000 }, ctx, { 2026: 'abroad' }, 2027)).toBe('You live abroad now.');
  });

  it('in a year with a new partner the move is told once', () => {
    const [, year] = live({ home: 'parents', age: 25 }, calm({ 'ordinary.partnerUnder40': 100 }));
    expect(texts([year])).toHaveLength(1);
    expect(texts([year])[0]).toMatch(/^You meet someone and move in together in a rented flat/);
  });

  it('the sentence never says that more is missing than the basic costs, and the shortage stays visible', () => {
    const years = live({ pay: 0, work: 'looking', homePay: 1500, savings: 0 }, calm({ 'jobFind.year': 0, 'jobFind.later': 0, 'cost.adult': 380 }));
    const told = texts(years).filter((t) => t.includes('basic costs'));
    expect(told[0]).toBe('Over the last year what came in was not enough: nothing was left for basic costs of about €380 a month.');
    years.forEach((r) => expect(r.view.money.left).toBeLessThan(-1800));
    const less = texts(live({ pay: 1000, savings: 0, homePay: 700 }, calm({ 'loan.debtLimit': 0, 'cost.adult': 380, 'cost.energy': 100 }))).filter((t) => t.includes('basic costs'));
    expect(less).toEqual(['Over the last year what came in was not enough: you lived on about €180 a month less than basic costs.']);
  });
});

describe('free time and habits', () => {
  it('hours free from being out of work or too ill to work are no gain; those of retirement are', () => {
    const free = (c: Partial<Character>, over: Over) => live(c, calm(over), {}, 2027).map((r) => [r.view.free, score('time', r.view)!]);
    const [[a, scoreA], [b, scoreB]] = free({ age: 40 }, { 'jobLoss.base': 98, 'jobFind.year': 0 });
    expect(b).toBeGreaterThan(a + 30);
    expect(scoreB).toBeCloseTo(scoreA, 6);
    const ill = free({ age: 40 }, { 'illness.30to44': 98, 'illness.stopWork': 100 });
    expect(ill[1][1]).toBeCloseTo(ill[0][1], 6);
    const retired = free({ age: 64, gender: 'man' }, {});
    expect(retired[1][1]).toBeGreaterThan(retired[0][1] + 30);
  });

  it('family evenings, a club and exercise go on for as long as people keep them up', () => {
    const ctx = calm({ 'act.together.keepsUp': 60, 'act.club.keepsUp': 60, 'act.sport.keepsUp': 60, 'act.habit.keepsLater': 80 });
    for (const [id, stop] of [['together', 'keeping'], ['club', 'going to'], ['sport', 'running']] as const) {
      const lives = seeds(1500).map((seed) => live({}, ctx, { 2026: id }, 2029, seed));
      const kept = lives.filter((l) => l[1].action!.result === 'worked');
      near(kept.length, 1500, 0.6);
      const stopsIn = (y: number) => kept.filter((l) => l[y].events.some((e) => e.text.startsWith(`You stop ${stop}`)));
      expect(stopsIn(1)).toEqual([]);
      near(stopsIn(2).length, kept.length, 0.2);
      near(stopsIn(3).length, kept.length - stopsIn(2).length, 0.2);
    }
  });

  it('a family evening keeps its closeness while it goes on, and it fades after', () => {
    const over = { 'act.together.keepsUp': 100, 'act.together.family': 8, 'level.fade': 50 };
    const family = (keepsLater: number) => live({}, calm({ ...over, 'act.habit.keepsLater': keepsLater }), { 2026: 'together' }, 2031).map((r) => r.view.levels.family - mid('family.start'));
    expect(family(100)).toEqual([0, 8, 8, 8, 8, 8]);
    expect(family(0)).toEqual([0, 8, 8, 4, 2, 1]);
    expect(reason({}, 'together', calm({ ...over, 'act.habit.keepsLater': 100 }), { 2026: 'together' }, 2028)).toBe('You already do this.');
  });
});

describe('a new partner', () => {
  it('has work as often as adults do, with pay spread over a kind of work', () => {
    const ctx = calm({ 'ordinary.partnerUnder40': 100, 'ordinary.partnerWorks': 70, 'pay.womenGap': 0 });
    const met = seeds(2000).map((seed) => live({}, ctx, {}, 2027, seed)[1]);
    const working = met.filter((r) => r.view.household.partnerPay > 0);
    near(working.length, 2000, 0.7);
    expect(met.find((r) => r.view.household.partnerPay === 0)!.events[0].text).toBe('You meet someone and move in together; they have no paid work today.');
    // More different amounts than the eight middle ones, and as many above the highest as the numbers say.
    expect(new Set(working.map((r) => Math.round(r.view.household.partnerPay))).size).toBeGreaterThan(300);
    // Only IT reaches such pay, for one in ten of those who do it.
    near(working.filter((r) => r.view.household.partnerPay > TEST_VALUES['pay.tech'][2]).length, working.length, 0.1 / 8);
  });

  it('comes at other rates from 40 and from 60', () => {
    const ctx = calm({ 'ordinary.partnerUnder40': 60, 'ordinary.partnerOver40': 40, 'ordinary.partnerOver60': 10 });
    for (const [age, share] of [[39, 0.6], [40, 0.4], [59, 0.4], [60, 0.1]] as const) near(seeds(1500).filter((seed) => live({ age }, ctx, {}, 2027, seed)[1].view.household.partner).length, 1500, share);
  });
});

describe('smaller rules', () => {
  it('what is missing for a flat is said, also when both amounts round to the same', () => {
    const ctx = calm();
    const say = (savings: number) => optionsIn({ character: person({ savings, pay: 3000 }), seed: 'x' }, ctx, {}, 2026).find((o) => o.id === 'buy')!.reason;
    const own = 1000 * Number(/€(\d+),\d00/.exec(say(0)!)![1]) + Number(/€\d+,(\d00)/.exec(say(0)!)![1]);
    expect(say(0)).toMatch(/and have no savings\.$/);
    // The exact amount lies within €50 of the rounded one.
    const near = Array.from({ length: 101 }, (_, k) => own - 50 + k).map(say).filter((r) => r?.startsWith('You need'));
    expect(near.length).toBeGreaterThan(0);
    near.forEach((r) => expect(r).toMatch(/, (€\d+|a little) more than you have saved\.$/));
    expect(near.join()).not.toContain('€0');
  });

  it('a refusal for lack of savings says what becomes of the money left each month: the usual share, then the own one', () => {
    const saving = (choices: Choices, year: Year, id: ActionId, over: Partial<Character>, share = 6) =>
      optionsIn({ character: person({ savings: 0, ...over }), seed: 'x' }, calm({ 'cost.savedShare': share }), choices, year).find((o) => o.id === id)!;
    const rest = 'of what is left each month is saved, and the rest counts as spent on other things.';
    expect(saving({}, 2026, 'buy', { pay: 3000 })).toMatchObject({ possible: false, saving: `In the middle, 6% ${rest}` });
    expect(saving({}, 2028, 'buy', { pay: 3000 })).toMatchObject({ possible: false, saving: `About 6% ${rest}` });
    expect(saving({}, 2028, 'buy', { pay: 3000 }, 0)).toMatchObject({ saving: 'None of what is left each month is saved: it counts as spent on other things.' });
    // Other reasons have nothing to do with savings.
    expect(saving({}, 2026, 'sell', { pay: 3000 })).not.toHaveProperty('saving');
    // The news of the year says only why it was not possible.
    const [, year] = live({ savings: 0, pay: 3000 }, calm(), { 2026: 'buy' }, 2027);
    expect(year.events.find((e) => e.kind === 'action')!.text).toMatch(/and have no savings\.$/);
  });

  it('a choice that was not possible names its year and stops the play', () => {
    const [, , year] = live({ home: 'rent' }, calm(), { 2027: 'sell' }, 2028);
    expect(year.events).toEqual([expect.objectContaining({ kind: 'action', turning: true, text: 'What you chose in 2027 was not possible: you need to own your home first.' })]);
  });

  it('a few cents missing is not "€0 short"', () => {
    const [{ view }] = live({});
    const left = (v: number) => ({ ...view, abroad: false, money: { ...view.money, left: v } });
    expect(describeMeter('money', left(-0.3)).main).toBe('About €0 left each month');
    expect(describeMeter('money', left(-3)).main).toBe('About €5 short each month');
    expect(actionWhy('save', left(-0.3), calm(), 2026).text).toBe('You have about €0 left each month.');
    expect(actionWhy('back', left(-0.3), calm(), 2026).text).toBe('Abroad you have about €0 left each month.');
  });

  it('debt is told in one correct sentence', () => {
    const told = [500, 900].flatMap((homePay) => live({ work: 'services', pay: 500, savings: 0, homePay }, calm(), {}, 2030)).flatMap((r) => r.events.filter((e) => e.kind === 'debt').map((e) => e.text));
    expect(told).toHaveLength(2);
    expect(told[0]).toMatch(/^Over the last year what came in was not enough: you lived on about €[\d,]+ a month less than basic costs, and you now owe about €[\d,]+\.$/);
    expect(told[1]).toMatch(/^Over the last year what came in was not enough: nothing was left for basic costs of about €[\d,]+ a month, and you now owe about €[\d,]+\.$/);
  });

  it('full-time pay never falls below the minimum wage, which grows with average pay', () => {
    const over = { ...CALM, 'pay.minimum': 520, 'pay.growthPass': 100, 'pay.yearLuck': [-30, 0, 5] as [number, number, number] };
    for (const f of FUTURE_IDS) {
      const ctx = testContext(f, over);
      const gdp = ctx.world.gdpPerPerson;
      const floor = (i: number) => (520 * gdp[i]) / gdp[0];
      const lives = seeds(100).map((seed) => live({ pay: 530, work: 'services', savings: 20000, partner: true, partnerPay: 540 }, ctx, {}, 2040, seed));
      lives.flat().forEach((r) => {
        const i = r.view.year - 2026;
        expect(r.view.work.pay).toBeGreaterThanOrEqual(floor(i) - 1e-6);
        expect(r.view.household.partnerPay).toBeGreaterThanOrEqual(floor(i) - 1e-6);
      });
      expect(lives.some((l) => Math.abs(l[5].view.work.pay - floor(5)) < 1e-6)).toBe(true);
    }
    // Someone who earns less than a full-time minimum today works fewer hours or is paid otherwise: that stays as they told us.
    expect(live({ pay: 260 }, calm({ 'pay.minimum': 520 }), {}, 2030).map((r) => r.view.work.pay)).toEqual(Array(5).fill(260));
  });

  it('nobody starts a small business once retired, for want of figures; one already running goes on', () => {
    const ctx = calm({ 'act.side.closes': 0, 'act.side.income': [180, 180, 180] });
    const why = (c: Partial<Character>, choices: Choices = {}, year: Year = 2026) => optionsIn({ character: person(c), seed: 'x' }, ctx, choices, year).find((o) => o.id === 'side')!;
    const none = 'No figures were found for people who start one after they retire.';
    for (const age of [58, 70, 90]) expect(why({ age, work: 'retired', pay: 600, savings: 20000 })).toMatchObject({ possible: false, reason: none });
    for (const c of [{ age: 60 }, { age: 60, work: 'looking', pay: 200 }, { age: 20, work: 'student', pay: 300 }] as Partial<Character>[]) expect(why({ savings: 20000, ...c }).possible).toBe(true);

    const old: Partial<Character> = { age: 62, gender: 'man', savings: 20000 };
    const years = live(old, ctx, { 2026: 'side' }, 2033);
    const retired = years.filter((r) => r.view.work.status === 'retired');
    expect(retired.length).toBeGreaterThan(1);
    retired.forEach((r) => expect([r.view.work.side, r.view.money.side]).toEqual([true, 180]));
    expect(why(old, {}, 2033).reason).toBe(none);
  });

  it('someone past retirement age is not told that they reach it', () => {
    const told = texts(live({ age: 70, pay: 2400 }, calm(), {}, 2027));
    expect(told).toEqual(['You are past retirement age, and in this model your working life ends now, with a pension of about €1,080 a month.']);
    expect(texts(live({ age: 64, gender: 'man', pay: 2400 }, calm(), {}, 2027))).toEqual(['You reach retirement age, and your pension is about €1,080 a month.']);
  });

  it('the reason why a man of 45 cannot try for a child names the rule about his partner', () => {
    const c = { partner: true, partnerPay: 800, age: 45 };
    expect(reason({ ...c, gender: 'man' }, 'child')).toBe('In this model a child needs a mother under 45, and your partner is counted as 45.');
    expect(reason({ ...c, gender: 'man', partnerAge: 46 }, 'child')).toBe('In this model a child needs a mother under 45, and your partner is 46.');
    expect(reason({ ...c, gender: 'man', partnerAge: 44 }, 'child')).toBeUndefined();
    expect(reason({ ...c, gender: 'other', partnerAge: 47 }, 'child')).toBe('In this model a child needs a mother under 45, and for the two of you the average of your ages counts.');
    expect(reason(c, 'child')).toBe('In this model it needs an age under 45.');
  });

  it('parents of 90 and over die at their own rate', () => {
    const ctx = calm({ 'parents.motherOlder': 30, 'parents.fatherOlder': 30, 'death.woman90plus': 300, 'death.man90plus': 300 });
    const gone = (age: number) => seeds(1500).filter((seed) => texts(live({ age, parents: { mother: 'unknown' } }, ctx, {}, 2027, seed)).includes('Your mother dies.')).length;
    expect(gone(59)).toBe(0);
    near(gone(60), 1500, 0.3);
  });
});

describe('the parts of a month in the view', () => {
  const at = (c: Partial<Character>, change: (s: State) => void = () => {}) => {
    const run = newRun(person(c), calm({ 'act.side.income': 200, 'separation.oneChild': 20 }), 'x', false);
    const s = start(run);
    change(s);
    return { view: viewOf(run, s).money, money: moneyOf(run, s, s.i) };
  };
  const sum = (m: ReturnType<typeof at>['view'], pay: number, partner = 0) =>
    pay + partner + (m.side ?? 0) + (m.maintenanceIn ?? 0) + (m.parentsHelp ?? 0) + (m.letting ?? 0);

  it('leaves out what a person does not have', () => {
    const { view } = at({ pay: 1000 });
    for (const key of ['side', 'maintenanceIn', 'parentsHelp', 'letting', 'maintenanceOut']) expect(view).not.toHaveProperty(key);
  });

  it('splits other income into its parts, which add up to what comes in', () => {
    const { view, money } = at({ pay: 1000, home: 'own' }, (s) => {
      s.side = true;
      s.abroad = true;
      s.kids = [{ n: 1, born: 0, age: 5, ours: false, ex: 1000, owed: false, there: false, two: false }];
    });
    expect(view.side).toBe(money.side);
    expect(view.maintenanceIn).toBeCloseTo(200, 6);
    expect(view.letting).toBe(money.letting);
    expect(sum(view, money.own)).toBeCloseTo(view.income, 6);
  });

  it('calls what a student is given by their parents help, and what is paid for a child elsewhere maintenance', () => {
    const student = at({ age: 20, work: 'student', lastWork: 'care', home: 'parents', pay: 0 });
    expect(student.view.parentsHelp).toBeCloseTo(student.view.income, 6);
    expect(student.view).not.toHaveProperty('maintenanceIn');

    const away = at({ pay: 1000 }, (s) => void (s.away = [{ n: 1, born: 0, age: 5, ours: false, ex: 0, owed: true, there: false, two: false }]));
    expect(away.view.maintenanceOut).toBeCloseTo(200, 6);
    expect(away.view.living).toBeCloseTo(away.money.basics + 200, 6);
  });
});
