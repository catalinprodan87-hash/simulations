// @vitest-environment node
/*
 * Where the money goes: the bills, what each child costs, the money of a year, and a plan for saving. All of them are splits of what the
 * model counts once. More lives than in a normal run: LIVES=5000 npx vitest run tests/life/money.test.ts
 */
import { describe, expect, it } from 'vitest';
import { FUTURE_IDS, type Year } from '../../src/data/years';
import { actionCosts, cardNotes, optionsIn, planOutlook, raiseOutlook } from '../../src/life/actions';
import { ahead, liveTo, withoutAction } from '../../src/life/engine';
import { childCostId, moneyOf, planSaves, savingsAfter, spareOf } from '../../src/life/engine/money';
import { newRun, type Kid } from '../../src/life/engine/state';
import { step } from '../../src/life/engine/step';
import { start } from '../../src/life/engine/view';
import { luck, shareBelow } from '../../src/life/luck';
import type { LifeNumber } from '../../src/data/schema';
import { SAVE_PLANS, type Bills, type Character, type EventKind, type Flow, type Life, type LifeView, type SavePlan, type YearRecord } from '../../src/life/types';
import { savedWords } from '../../src/life/words';
import { shortCosts } from '../../src/life/shortCosts';
import { anyone, choicesOf } from './anyone';
import { STRONG } from './oddsNumbers';
import { CALM, flatContext, person, testContext } from './testNumbers';

const LIVES = Number(process.env.LIVES ?? 500);
type Over = NonNullable<Parameters<typeof flatContext>[0]>;
/** Children cost more as they grow, so that a wrong age shows. */
const AGES: Over = { 'cost.child0to5': 20, 'cost.child6to14': 35, 'cost.child15to18': 50 };
const contexts = Object.fromEntries(FUTURE_IDS.map((f) => [f, testContext(f, { ...STRONG, ...AGES })])) as Record<(typeof FUTURE_IDS)[number], ReturnType<typeof testContext>>;
const calm = (over: Over = {}) => flatContext({ ...CALM, ...over });
const live = (c: Partial<Character>, ctx = calm(), choices = {}, year: Year = 2040, plans?: Life['plans'], seed = 'x') => liveTo({ character: person(c), seed, ...(plans ? { plans } : {}) }, ctx, choices, year);
const texts = (r: YearRecord) => r.events.map((e) => e.text);

const OPTIONS: SavePlan[] = [...SAVE_PLANS, 'usual'];
/** A plan in about one year of four. */
function plansOf(seed: string): NonNullable<Life['plans']> {
  const plans: NonNullable<Life['plans']> = {};
  for (let y = 2026; y < 2040; y++) if (luck(seed, 'plans', y) < 0.25) plans[y] = OPTIONS[Math.floor(luck(seed, 'whichPlan', y) * OPTIONS.length)];
  return plans;
}
/** Random lives with random changes, each with every year. A plain throw is much faster than an assertion for each year. */
function each(planned: boolean, check: (r: YearRecord, before: YearRecord | undefined, life: Life) => void) {
  for (let k = 0; k < LIVES; k++) {
    const seed = `money${k}`;
    const life: Life = { character: anyone(seed), seed, ...(planned ? { plans: plansOf(seed) } : {}) };
    const ctx = contexts[FUTURE_IDS[k % 3]];
    const years = liveTo(life, ctx, choicesOf(life, ctx), 2040);
    years.forEach((r, i) => check(r, years[i - 1], life));
  }
}
/** What luck brings, always with a "Why?". `action`: trying for a child and none is born. */
const CHANCE: EventKind[] = ['jobLost', 'jobFound', 'stillOut', 'firstJob', 'partnerJobLost', 'partnerJobFound', 'partnerStillOut', 'ill', 'partnerIll', 'separated', 'metPartner', 'childBorn', 'parentDied', 'parentNeedsHelp', 'partnerDied', 'childStudies'];
/** Sentences of those kinds that tell what follows from something, and no luck. */
const FOLLOWS = /^(You begin to look for work|You no longer|You can no longer|After a year of it|The daily help|Your (partner stops|mother still|father still)|In this life|.*still stud)/;
const must = (ok: boolean, what: string, at: unknown) => {
  if (!ok) throw new Error(`${what}: ${JSON.stringify(at)}`);
};
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
const basicsOf = (b: Bills) => sum([b.food, b.home, b.services, b.clothes, b.health, b.culture, b.building]);
const energyOf = (b: Bills) => sum([b.heating, b.electricity, b.gas]);
const inOf = (f: Flow) => f.income + f.fromSavings + (f.fromFamily ?? 0) + f.borrowed + f.without;
const outOf = (f: Flow) => f.costs + f.oneOff + f.paidBack + (f.interest ?? 0) + f.saved + f.extras;

describe('the bills', () => {
  it('add up to the month', () => {
    let [seen, none] = [0, 0];
    each(false, ({ view: { money: m, home } }) => {
      if (!m.bills) {
        must(home.tenure === 'parents' && !home.wasParents, 'no bills', home);
        return void none++;
      }
      must(home.tenure !== 'parents' || home.wasParents === true, 'bills with parents', home);
      seen++;
      const own = m.living - (m.childrenCost ?? 0) - (m.studyCost ?? 0) - (m.maintenanceOut ?? 0) - (m.helpPaid ?? 0);
      must(Math.abs(basicsOf(m.bills) - own) < 0.01, 'basic costs', m);
      must(Math.abs(energyOf(m.bills) - m.energy) < 0.01, 'energy', m);
      must(Object.values(m.bills).every((v) => v >= 0), 'a bill below zero', m.bills);
    });
    expect(seen).toBeGreaterThan(5 * LIVES);
    expect(none).toBeGreaterThan(LIVES / 2);
  }, 120_000);

  it('insulation takes from the heating', () => {
    const lived = (cut: number) => live({ home: 'own', savings: 20_000 }, calm({ 'act.insulate.energy': -cut }), { 2026: 'insulate' }, 2027).map((r) => r.view.money.bills!);
    const [before, after] = lived(20);
    expect([after.electricity, after.gas]).toEqual([before.electricity, before.gas]);
    // 20% of a bill of 85, all of it off the 34 for heating.
    expect(before.heating).toBeCloseTo(34, 8);
    expect(after.heating).toBeCloseTo(17, 8);
    // Someone who saves more than the heating takes: nothing is left of it, and the rest comes off the other two alike.
    const [, none] = lived(70);
    expect(none.heating).toBe(0);
    expect(energyOf(none)).toBeCloseTo(0.3 * 85, 8);
    expect(none.electricity / none.gas).toBeCloseTo(3, 8);
  });

  it('a budget and life abroad change every bill alike, and are left out with parents', () => {
    const [before, after] = live({}, calm({ 'act.save.keepsUp': 100, 'act.save.cut': -10 }), { 2026: 'save' }, 2027).map((r) => r.view.money.bills!);
    expect(after.food).toBeCloseTo(0.9 * before.food, 8);
    expect(after.culture).toBeCloseTo(0.9 * before.culture, 8);
    expect(after.heating).toBeCloseTo(before.heating, 8);
    const [, there] = live({ savings: 20_000 }, calm({ 'act.abroad.living': 1.5 }), { 2026: 'abroad' }, 2027).map((r) => r.view.money.bills!);
    expect(there.food).toBeCloseTo(1.5 * before.food, 8);
    expect(there.gas).toBeCloseTo(1.5 * before.gas, 8);
    expect(live({ home: 'parents', parents: { mother: 60 } }, calm(), {}, 2026)[0].view.money).not.toHaveProperty('bills');
  });
});

describe('what a child costs', () => {
  it('each child costs what the household pays for them', () => {
    let [children, paysIn, away, study] = [0, 0, 0, 0];
    each(false, ({ view: { money: m, people } }) => {
      const costs = people.filter((p) => p.role === 'child').map((p) => p.cost!);
      must(costs.every(Number.isFinite), 'a child without a cost', people);
      must(people.every((p) => p.role === 'child' || p.cost === undefined), 'a cost for someone else', people);
      must(Math.abs(sum(costs) - (m.childrenCost ?? 0) - (m.studyCost ?? 0) - (m.maintenanceOut ?? 0)) < 0.01, 'the children together', { m, people });
      children += costs.length;
      paysIn += costs.filter((c) => c < 0).length;
      study += +!!m.studyCost;
      away += people.filter((p) => p.role === 'child' && p.lives === 'otherParent' && p.cost! > 0).length;
    });
    for (const n of [children, paysIn, away, study]) expect(n).toBeGreaterThan(10);
  }, 120_000);

  it('a child costs by age', () => {
    expect([0, 5, 6, 14, 15, 18].map(childCostId)).toEqual(['cost.child0to5', 'cost.child0to5', 'cost.child6to14', 'cost.child6to14', 'cost.child15to18', 'cost.child15to18']);
    const of = (age: number) => {
      const run = newRun(person({ age: 45, children: [age] }), calm({ ...AGES, 'cost.adult': 400 }), 'x', false);
      return moneyOf(run, start(run), 0).children;
    };
    expect([5, 6, 14, 15, 18].map(of).map(Math.round)).toEqual([80, 140, 140, 200, 200]);
  });

  it('children who live with their other parent share the maintenance, whatever their age', () => {
    const run = newRun(person({ age: 45, children: [16, 4] }), calm({ 'separation.twoChildren': 30 }), 'x', false);
    const s = start(run);
    s.away = s.kids.map((k): Kid => ({ ...k, owed: true }));
    s.kids = [];
    const m = moneyOf(run, s, 0);
    expect(m.living - m.basics).toBeCloseTo(0.3 * m.own, 8);
    expect(m.children).toBe(0);
  });

  it('the ages at which it changes say by how much', () => {
    const ctx = calm({ ...AGES, 'cost.adult': 400, 'child.hoursWoman': 0 });
    const years = live({ age: 38, pay: 2500, children: [4] }, ctx, {}, 2040);
    const at = (age: number) => years[age - 4];
    expect(texts(at(6))).toEqual(['Your child reaches the age of school, and your costs go up by about €60 a month.']);
    expect(at(6).events[0].refs).toEqual([{ number: 'cost.adult' }, { number: 'cost.child0to5' }, { number: 'cost.child6to14' }]);
    expect(texts(at(15))).toEqual(['Your child reaches the age of high school, and your costs go up by about €60 a month.', 'Your child sits the exam after eight classes and has to choose a high school.']);
    expect(at(15).view.money.living - at(14).view.money.living).toBeCloseTo(60, 8);
    // Two of the same age at once, and less where it gets cheaper.
    expect(texts(live({ age: 38, pay: 2500, children: [5, 5] }, ctx, {}, 2027)[1])).toEqual(['Your children reach the age of school, and your costs go up by about €120 a month.']);
    expect(texts(live({ age: 38, pay: 2500, children: [14, 9] }, calm({ 'cost.adult': 400, 'cost.child6to14': 40, 'cost.child15to18': 30 }), {}, 2027)[1])).toEqual(['One of your children reaches the age of high school, and your costs go down by about €40 a month.', 'Your child of 15 sits the exam after eight classes and has to choose a high school.']);
    // Under €5, and at 18, where the cost stays the same, there is nothing to say.
    expect(texts(live({ age: 38, pay: 2500, children: [5] }, calm({ 'cost.adult': 400, 'cost.child0to5': 40, 'cost.child6to14': 41 }), {}, 2027)[1])).toEqual(['Your child reaches the age of school.']);
    expect(texts(live({ age: 45, pay: 2500, children: [17] }, calm(AGES), {}, 2027)[1]).join()).toMatch(/^Your child turns 18, and you have about \d+ more free hours a week, because no hours of care are counted from that age on\.$/);
  });

  it('the card of a child says what one costs at each age', () => {
    const view = live({}, calm(), {}, 2026)[0].view;
    const ctx = calm({ ...AGES, 'cost.adult': 400 });
    expect(actionCosts('child', view, ctx).text).toMatch(/^About €80 a month in basic costs until the child is 6, €140 until 15 and €200 until 19, and hours of care: /);
    expect(shortCosts('child', view, ctx)).toBe('€80 a month at first, and hours of care');
    expect(actionCosts('child', view, calm({ 'cost.adult': 400, 'cost.child0to5': 40, 'cost.child6to14': 40, 'cost.child15to18': 40 })).text).toMatch(/^About €160 a month in basic costs, and hours of care: /);
  });
});

describe('the money of a year', () => {
  it('every euro of the year is somewhere', () => {
    const used: Record<keyof Flow, number> = { income: 0, costs: 0, oneOff: 0, paidBack: 0, interest: 0, saved: 0, extras: 0, fromSavings: 0, fromFamily: 0, borrowed: 0, without: 0 };
    const from = { you: 0, life: 0, world: 0, choice: 0 };
    const told: Partial<Record<EventKind, number>> = {};
    let [whys, atLimit] = [0, 0];
    const paysIn = (r: YearRecord) => r.view.people.some((p) => (p.cost ?? 0) < 0);
    each(true, (year, before, life) => {
      const { flow, view } = year;
      must((flow === undefined) === (before === undefined), 'a year without its money', view.year);
      if (!flow) return;
      must(Math.abs(inOf(flow) - outOf(flow)) < 0.5, 'the year does not add up', flow);
      for (const [key, v] of Object.entries(flow) as [keyof typeof used, number][]) {
        // Only grown children at home can make a household cost less than nothing: they pay in more than all of it.
        must(v >= 0 || (key === 'costs' && (paysIn(year) || paysIn(before!))), `${key} below zero`, flow);
        used[key] += +(v > 0);
      }
      must(flow.saved + flow.extras === 0 || flow.fromSavings + (flow.fromFamily ?? 0) + flow.borrowed + flow.without === 0, 'saved and short in one year', flow);
      // Family gives only where the reader said that they could, and before anybody lends.
      must(!flow.fromFamily || life.character.start?.help === true, 'help that nobody spoke of', flow);
      must(!(flow.interest && flow.paidBack), 'paid back while the debt stands still', flow);
      // "Why?" is the chance itself: the usual rate times every step, and no other.
      for (const { kind, turning, text, why } of year.events) {
        must(why !== undefined || !CHANCE.includes(kind) || FOLLOWS.test(text) || (kind === 'separated' && (!turning || [year.action, ...(year.also ?? [])].some((a) => a?.id === 'separate'))), `${kind}: luck without a "Why?"`, text);
        must(why === undefined || CHANCE.includes(kind) || /You try for a child/.test(text), `${kind}: a "Why?" where nothing was drawn`, text);
        if (!why) continue;
        const said = why.steps.reduce((product, step) => product * step.times, why.usual);
        must(why.usual >= 0 && why.usual <= 100 && why.chance >= 0 && why.chance <= 100, `${kind}: no chance`, why);
        // A chance ends at its limit, 98 of 100 or all of them; two that are told together each had their own.
        const both = /all of whom|both in one year/.test(why.who);
        const limited = said > why.chance && (why.chance >= 98 - 1e-9 || (both && said >= 98 * (why.chance / 100)));
        if (Math.abs(said - why.chance) >= 0.01) must(limited, `${kind}: the steps are not the chance`, why);
        atLimit += +limited;
        whys += 1;
        must(why.who.length > 0 && why.refs.length > 0 && why.steps.every((step) => step.what.length > 0 && step.refs.length > 0), `${kind}: words or numbers missing`, why);
        why.steps.forEach((step) => (from[step.from] += 1));
        told[kind] = (told[kind] ?? 0) + 1;
      }
    });
    for (const [key, n] of Object.entries(used)) expect(n, key).toBeGreaterThan(20);
    for (const [key, n] of Object.entries(from)) expect(n, key).toBeGreaterThan(20);
    for (const kind of CHANCE) expect(told[kind], kind).toBeGreaterThan(5);
    expect(atLimit / whys).toBeLessThan(0.1);
  }, 120_000);

  it('and moves the savings by what it says', () => {
    const run = newRun(person(), calm({ 'loan.debtRate': 0, 'cost.inflation': 0, 'loan.debtLimit': 6, 'loan.maxShare': 40 }), 'x', false);
    for (const savings of [-3000, -100, 0, 2000, 50_000])
      for (const surplus of [-9000, -300, 0, 500, 9000])
        for (const oneOff of [0, 700]) {
          const { savings: after, short, paidBack, interest, saved, extras, fromSavings, fromFamily, borrowed } = savingsAfter(run, savings, surplus, oneOff, 1000, 12_000);
          const at = JSON.stringify({ savings, surplus, oneOff });
          expect(after, at).toBeCloseTo(savings + paidBack + saved - fromSavings - borrowed, 6);
          expect(surplus - oneOff + fromSavings + fromFamily + borrowed + short, at).toBeCloseTo(paidBack + interest + saved + extras, 6);
          expect(fromFamily, at).toBe(0);
        }
  });

  it('interest that no bank lends any more is paid by going without', () => {
    const run = newRun(person(), calm({ 'loan.debtRate': 10, 'cost.inflation': 0, 'loan.debtLimit': 1 }), 'x', false);
    // They owe the most that is lent; a year of interest is 100, and 200 are missing. Nothing of the debt is paid back: it stands still.
    const none = { short: 0, paidBack: 0, interest: 0, saved: 0, extras: 0, fromSavings: 0, fromFamily: 0, borrowed: 0 };
    expect(savingsAfter(run, -1000, -200, 0, 0, 12_000)).toEqual({ ...none, savings: -1000, short: 300, interest: 100 });
    // The same where something is left each year, but not enough for the interest; and with enough for it, only what goes off the debt is paid back.
    expect(savingsAfter(run, -1000, 60, 0, 0, 12_000)).toEqual({ ...none, savings: -1000, interest: 60 });
    const enough = savingsAfter(run, -1000, 160, 0, 0, 12_000);
    expect(enough).toMatchObject({ paidBack: 160, interest: 0 });
    expect(enough.savings).toBeCloseTo(-940, 8);
  });

  describe('family or friends who could help', () => {
    const ctx = calm({ 'loan.debtRate': 0, 'cost.inflation': 0, 'support.given': [500, 600, 700] });
    const run = (help?: boolean) => newRun(person(help === undefined ? {} : { start: { help } }), ctx, 'x', false);
    const most = run(true).hidden('support.given');

    it('give what savings do not cover, up to what theirs can, before anything is borrowed or gone without', () => {
      expect(savingsAfter(run(true), 1000, -1200, 0, 0, 12_000)).toMatchObject({ savings: 0, fromSavings: 1000, fromFamily: 200, borrowed: 0, short: 0 });
      const more = savingsAfter(run(true), 0, -1000, 0, 100, 12_000);
      expect(more).toMatchObject({ fromFamily: most, short: 100 });
      expect(more.borrowed).toBeCloseTo(900 - most, 8);
      expect(savingsAfter(run(true), 5000, -1000, 0, 0, 12_000).fromFamily).toBe(0);
    });

    it('and nobody does where the reader said no, or did not say', () => {
      for (const help of [false, undefined]) expect(savingsAfter(run(help), 0, -1000, 0, 0, 12_000)).toMatchObject({ fromFamily: 0, borrowed: 1000 });
    });

    it('is one draw for life, in every bad year, and shows itself only where it was all of it', () => {
      const poor = { work: 'looking', pay: 0, savings: 0, start: { help: true } } as const;
      const hard = calm({ 'jobFind.year': 0, 'jobFind.later': 0, 'support.given': [500, 600, 700] });
      const years = live(poor, hard, {}, 2030);
      const own = newRun(person(poor), hard, 'x', false).own('support.given');
      expect(years.slice(1).map((y) => y.flow!.fromFamily)).toEqual(Array(4).fill(own));
      // Told where it begins, with its number.
      const told = years.map((y) => y.events.filter((e) => e.refs.some((x) => 'number' in x && x.number === 'support.given')).length);
      expect(told).toEqual([0, 1, 0, 0, 0]);
      expect(texts(years[1]).join(' ')).toMatch(/family or friends gave you about €\d+/);
      const little = run(true);
      savingsAfter(little, 0, -100, 0, 0, 12_000);
      expect(little.seen.size).toBe(0);
      savingsAfter(little, 0, -5000, 0, 0, 12_000);
      expect(little.seen.get('support.given')).toBe(most);
    });
  });

  it('a side business that costs more than comes in is a cost, not an income below zero', () => {
    const years = live({ work: 'looking', pay: 0, savings: 9000 }, calm({ 'act.side.income': -50, 'act.side.closes': 0, 'jobFind.year': 0, 'jobFind.later': 0 }), { 2026: 'side' }, 2028);
    for (const { flow } of years.slice(1)) {
      expect(flow!.income).toBe(0);
      expect(inOf(flow!)).toBeCloseTo(outOf(flow!), 6);
    }
  });
});

describe('a plan for saving', () => {
  const bare = ({ view: { money: { plan: _p, saves: _s, ...money }, ...view }, ...r }: YearRecord) => ({ ...r, view: { ...view, money } });
  const c = { pay: 2500, home: 'own' } as const;

  it('holds until the next one', () => {
    const [one, two] = ([{ 2027: 50 }, { 2027: 50, 2030: 0 }] as const).map((plans) => live(c, contexts.managed, {}, 2040, plans));
    expect(one.map((r) => r.view.money.plan)).toEqual(['usual', ...Array(14).fill(50)]);
    expect(two.map((r) => r.view.money.plan)).toEqual(['usual', 50, 50, 50, ...Array(11).fill(0)]);
    expect(two.slice(0, 4)).toEqual(one.slice(0, 4));
    // In 2030 the plan is new and the money is the same; it works on the year that leads to 2031.
    expect(bare(two[4])).toEqual(bare(one[4]));
    expect(two[5].view.money.savings).not.toBeCloseTo(one[5].view.money.savings, 0);
    expect(two.slice(5).every((r) => r.flow!.saved === 0)).toBe(true);
  });

  it('saves what it says up to the usual share, and of a larger plan what is kept, but never less than usual', () => {
    expect(planSaves('usual', 22, 40)).toBe(22);
    // No larger than usual: kept, whatever becomes of larger plans.
    expect([planSaves(0, 22, 40), planSaves(0, 0, 40), planSaves(25, 30, 5), planSaves(25, 25, 5)]).toEqual([0, 0, 25, 25]);
    // Larger than usual: a part of it, and at least the usual share.
    expect([planSaves(50, 6, 40), planSaves(25, 22, 40), planSaves(50, 22, 90)]).toEqual([20, 22, 45]);
    // Draws above the 90th of 100 can lie above 100.
    expect([planSaves('usual', 130, 40), planSaves(75, 6, 140), planSaves(75, 130, 5)]).toEqual([100, 75, 75]);
  });

  it('a larger plan never saves less than a smaller one', () => {
    for (let u = 0; u <= 120; u += 5)
      for (let k = 0; k <= 120; k += 5) {
        const saved = SAVE_PLANS.map((p) => planSaves(p, u, k));
        expect(saved, `${u} ${k}`).toEqual([...saved].sort((a, b) => a - b));
        expect(saved.every((v, i) => v <= SAVE_PLANS[i])).toBe(true);
      }
    // And in lives, with the same luck.
    for (let k = 0; k < 40; k++) {
      const shares = SAVE_PLANS.map((p) => live(c, contexts.managed, {}, 2027, { 2026: p }, `more${k}`)[1].flow!).map((f) => f.saved / Math.max(1e-9, f.saved + f.extras));
      for (let n = 1; n < shares.length; n++) expect(shares[n], `more${k}`).toBeGreaterThanOrEqual(shares[n - 1] - 1e-9);
    }
  });

  it('is what a life saves, by its own draws', () => {
    const shareOf = ({ saved, extras }: Flow) => (100 * saved) / (saved + extras);
    const met = { usual: 0, small: 0, kept: 0, atLeast: 0 };
    for (let k = 0; k < 60; k++) {
      const seed = `kept${k}`;
      const run = newRun(person(c), contexts.managed, seed, false);
      const [u, kept] = [run.own('cost.savedShare'), run.own('plan.kept')];
      for (const plan of OPTIONS) {
        const should = planSaves(plan, u, kept);
        for (const { flow } of live(c, contexts.managed, {}, 2030, { 2026: plan }, seed).slice(1)) if (flow!.saved + flow!.extras > 1) expect(shareOf(flow!)).toBeCloseTo(should, 8);
        met[plan === 'usual' ? 'usual' : plan <= u ? 'small' : should > u ? 'kept' : 'atLeast']++;
      }
    }
    for (const [what, n] of Object.entries(met)) expect(n, what).toBeGreaterThan(5);
  });

  it('changes no other luck, and "as usual" is a life without a plan', () => {
    for (let k = 0; k < 60; k++) {
      const seed = `same${k}`;
      const life: Life = { character: anyone(seed), seed };
      const ctx = contexts[FUTURE_IDS[k % 3]];
      const plain = liveTo(life, ctx, {}, 2040);
      expect(liveTo({ ...life, plans: { 2026: 'usual' } }, ctx, {}, 2040)).toEqual(plain);
      // What follows from the money may differ: a debt, a home kept at a separation, and in which sentence the pay of a year is told, which
      // depends on whether there is other news. The pay itself is compared, and so is all that luck alone decides.
      const luckOnly = (years: YearRecord[]) => years.map((r) => [r.view.work, r.view.health, r.view.people.map(({ id, age, does, pay }) => [id, age, does, pay]), r.events.filter((e) => !['debt', 'balance', 'income', 'separated', 'quiet'].includes(e.kind)).map((e) => e.text)]);
      expect(luckOnly(liveTo({ ...life, plans: { 2026: 75, 2031: 25 } }, ctx, {}, 2040)), seed).toEqual(luckOnly(plain));
    }
  });

  it('is what the year on show says becomes of the money left', () => {
    const ctx = calm({ 'plan.kept': [20, 60, 95], 'cost.savedShare': [1, 2, 3] });
    const drawn = newRun(person(c), ctx, 'x', false);
    const [kept, usual] = [drawn.own('plan.kept'), drawn.own('cost.savedShare')];
    const saves = (plans?: Life['plans'], year: Year = 2027) => live(c, ctx, {}, year, plans).map((r) => r.view.money.saves);
    expect(saves()).toEqual([{ share: 2, known: false, back: 0 }, { share: usual, known: true, back: 0, usual }]);
    expect(saves({ 2026: 50 })).toEqual([{ share: 30, known: false, back: 0 }, { share: expect.closeTo(kept / 2, 8), known: true, back: 0 }]);
    // What becomes of a plan to save nothing is known from the start.
    expect(saves({ 2026: 0 })).toEqual([{ share: 0, known: true, back: 0 }, { share: 0, known: true, back: 0 }]);
    // How much they keep is never told from another plan: a new one shows the middle until it has been lived with.
    expect(saves({ 2026: 50, 2027: 75 }, 2028).slice(1)).toEqual([{ share: 45, known: false, back: 0 }, { share: expect.closeTo(0.75 * kept, 8), known: true, back: 0 }]);
    expect(saves({ 2026: 50, 2027: 75, 2028: 50 }, 2028)[2]).toEqual({ share: expect.closeTo(kept / 2, 8), known: true, back: 0 });
    // A plan kept in full says only that they can save this much, not how much more they would save as usual.
    const able = calm({ 'plan.kept': [20, 60, 95], 'cost.savedShare': [30, 31, 32] });
    expect(live(c, able, {}, 2027, { 2026: 25 })[1].view.money.saves).toEqual({ share: 25, known: true, back: 0 });
    // Nor what they save as usual, while only their plan has shown itself.
    expect(saves({ 2026: 50, 2027: 'usual' })[1]).toEqual({ share: 2, known: false, back: 0 });
  });

  it('before it is chosen, what it can bring is said from the numbers and what has shown itself', () => {
    const ctx = calm({ 'plan.kept': [5, 40, 90], 'cost.savedShare': [0, 6, 22] });
    const first = live(c, ctx, {}, 2026)[0].view;
    expect(planOutlook(first, ctx, 'usual')).toEqual({ low: 0, middle: 6, high: 22 });
    expect(planOutlook(first, ctx, 0)).toEqual({ low: 0, middle: 0, high: 0 });
    // Nobody has shown yet what they save as usual, nor what they keep of a plan: of many people with luck of their own, one in ten is
    // below the low end and one in ten above the high one.
    const people = Array.from({ length: 6000 }, (_, k) => newRun(person(c), ctx, `outlook${k}`, false));
    for (const plan of [25, 50, 75] as const) {
      const { low, middle, high } = planOutlook(first, ctx, plan);
      const saved = people.map((run) => planSaves(plan, run.hidden('cost.savedShare'), run.hidden('plan.kept')));
      const part = (of: (v: number) => boolean) => saved.filter(of).length / saved.length;
      expect(middle).toBe(0.4 * plan);
      for (const [end, below, upTo] of [[low, 0.1, 0.1], [high, 0.9, 0.9]] as const) {
        expect(part((v) => v < end - 0.01), `${plan} ${end}`).toBeLessThan(below + 0.02);
        expect(part((v) => v <= end + 0.01), `${plan} ${end}`).toBeGreaterThan(upTo - 0.02);
      }
    }
    const later = live(c, ctx, {}, 2027)[1].view;
    const usual = newRun(person(c), ctx, 'x', false).own('cost.savedShare');
    expect(planOutlook(later, ctx, 'usual')).toEqual({ low: usual, middle: usual, high: usual });
    expect(planOutlook(later, ctx, 50)).toEqual({ low: planSaves(50, usual, 5), middle: planSaves(50, usual, 40), high: planSaves(50, usual, 90) });
    // The middle is what the year on show says once the plan is made, and what it brought is what stands there afterwards.
    const [, planned, lived] = live(c, ctx, {}, 2028, { 2027: 50 });
    expect(planned.view.money.saves).toMatchObject({ share: planOutlook(later, ctx, 50).middle });
    expect(planOutlook(lived.view, ctx, 50).high).toBe(lived.view.money.saves.share);
    // Two people alike in all that has shown itself read the same, whatever they will keep.
    const others = Array.from({ length: 30 }, (_, k) => live(c, ctx, {}, 2026, undefined, `o${k}`)[0].view);
    expect(new Set(others.map((v) => JSON.stringify(planOutlook(v, ctx, 50)))).size).toBe(1);
  });

  it('a reason that speaks of saving follows the plan, with its number', () => {
    const buy = (plans?: Life['plans'], year: Year = 2026) => optionsIn({ character: person({ pay: 2500, savings: 0 }), seed: 'x', ...(plans ? { plans } : {}) }, calm({ 'plan.kept': 60, 'cost.savedShare': 5 }), {}, year).find((o) => o.id === 'buy')!;
    expect(buy().saving).toBe('In the middle, 5% of what is left each month is saved, and the rest counts as spent on other things.');
    expect(buy({ 2026: 50 }).saving).toBe('You plan to save half of what is left each month. People differ in how much of a plan they keep; in the middle, about 30% is really saved, and the rest counts as spent on other things.');
    expect(buy({ 2026: 25 }, 2027).saving).toBe('You plan to save a quarter of what is left each month, and about 15% is really saved. The rest counts as spent on other things.');
    expect(buy({ 2026: 0 }).saving).toBe('You plan to save nothing of what is left each month: it counts as spent on other things.');
    const refs = (o: ReturnType<typeof buy>) => o.reasonRefs!.flatMap((r) => ('number' in r ? [r.number] : [])).filter((id) => id === 'cost.savedShare' || id === 'plan.kept');
    expect([buy(), buy({ 2026: 75 }), buy({ 2026: 0 })].map(refs)).toEqual([['cost.savedShare'], ['cost.savedShare', 'plan.kept'], []]);
    expect(savedWords({ share: 0.2, known: true }, 75)).toBe('You plan to save three quarters of what is left each month, and less than 1% is really saved. The rest counts as spent on other things.');
    expect(savedWords({ share: 0, known: true }, 25)).toBe('You plan to save a quarter of what is left each month, and nothing is really saved. It counts as spent on other things.');
  });

  it('stands in the 100 lives, and a later one does not', () => {
    const life: Life = { character: person({ pay: 2500 }), seed: 'x', plans: { 2027: 75, 2033: 0 } };
    const views = (l: Life) => {
      const { from } = withoutAction(l, contexts.managed, {}, 2028);
      return Array.from({ length: 5 }, (_, k): LifeView[] => ahead(from, k, undefined));
    };
    const all = views(life);
    expect(all.flat().every((v) => v.money.plan === 75)).toBe(true);
    expect(views({ ...life, plans: { 2027: 75 } })).toEqual(all);
    expect(views({ ...life, plans: {} })).not.toEqual(all);
  });
});

describe('whether little is left for more than the basics', () => {
  const told = (c: Partial<Character>, line: number, plan?: SavePlan) => {
    const run = newRun(person(c), calm({ 'spare.line': line }), 'x', false);
    const s = start(run);
    if (plan !== undefined) s.plan = plan;
    const first = spareOf(run, s);
    step(run, s, undefined, undefined);
    return { run, s, first, now: spareOf(run, s) };
  };

  it('is the extras of the year just paid, for each adult and month, and not known before one is', () => {
    for (const c of [{ pay: 1200 }, { pay: 3000, partner: true, partnerPay: 1500, partnerAge: 36 }] as Partial<Character>[]) {
      const { s, first } = told(c, 0);
      expect(first).toBeUndefined();
      const [, year] = live(c, calm({ 'spare.line': 0 }), {}, 2027);
      expect(s.extras).toBeCloseTo(year.flow!.extras, 8);
      const each = s.extras! / 12 / (c.partner ? 2 : 1);
      expect(each).toBeGreaterThan(50);
      expect([told(c, each - 1).now, told(c, each + 1).now]).toEqual(['enough', 'little']);
    }
  });

  it('is little for a small income, and for a large plan for saving too', () => {
    const line = 60;
    expect([told({ pay: 500, savings: 0 }, line).now, told({ pay: 500, savings: 20_000 }, line).now]).toEqual(['little', 'little']);
    const { s } = told({ pay: 1200 }, line, 0);
    const between = s.extras! / 12 - 1;
    expect(told({ pay: 1200 }, between, 0).now).toBe('enough');
    expect(told({ pay: 1200 }, between, 75).now).toBe('little');
  });

  it('shows nothing that the life has not shown', () => {
    const { run, s } = told({ pay: 1200 }, 60);
    const before = [...run.seen.entries()];
    spareOf(run, s);
    expect([...run.seen.entries()]).toEqual(before);
  });
});

describe('looking for a better-paid job', () => {
  const n = (low: number, mid: number, high: number) => ({ id: 'act.raise.pay', low, mid, high, confidence: 'estimate', note: 'x' }) as LifeNumber;
  const view = (c: Partial<Character> = {}, ctx = calm(), choices = {}, year: Year = 2026) => live(c, ctx, choices, year).at(-1)!.view;

  it('the share of people below a value is the other side of where the value lies', () => {
    expect(shareBelow(n(-5, 8, 22), 8)).toBeCloseTo(0.5, 6);
    expect(shareBelow(n(-5, 8, 22), -5)).toBeCloseTo(0.1, 6);
    expect(shareBelow(n(-5, 8, 22), 22)).toBeCloseTo(0.9, 6);
    expect(shareBelow(n(0, 6, 22), 0)).toBe(0);
    expect(shareBelow(n(5, 5, 5), 5)).toBe(0);
    expect(shareBelow(n(5, 5, 5), 6)).toBe(1);
  });

  it('says before the choice what it can give, from the numbers', () => {
    const ctx = calm({ 'act.raise.works': [8, 13, 25], 'act.raise.pay': [-3, 3, 20] });
    const outlook = raiseOutlook(view({ pay: 1500 }), ctx);
    expect(outlook).toEqual({ works: 13, middle: expect.closeTo(45, 8), high: expect.closeTo(300, 8), lower: 26 });
    expect(cardNotes('raise', view({ pay: 1500 }), ctx)).toEqual(['Of 100 people who look, about 13 find one within a year. Of 100 who do, compared with what their old job would pay, half get at most €45 a month more, 10 get at least €300 more, and about 26 get less.']);
    expect(actionCosts('raise', view(), ctx).refs).toEqual(expect.arrayContaining([{ number: 'act.raise.works' }, { number: 'act.raise.pay' }]));
  });

  it.each<[string, Partial<Character>, Over, object]>([
    ['in an office', { pay: 1500 }, {}, {}],
    ['on a four-day week, back to five days', { pay: 1500 }, { 'act.fourday.works': 100 }, { 2026: 'fourday' }],
    ['at the minimum wage, under which no pay falls', { pay: 520 }, {}, {}],
    ['abroad, where only a part of it shows', { pay: 1500, savings: 20_000 }, { 'act.abroad.job': 100 }, { 2026: 'abroad' }],
  ])('and that is what comes of it: %s', (_, c, over, choices) => {
    const ctx = calm({ 'act.raise.works': 100, 'act.raise.pay': [-12, 3, 25], 'act.abroad.paySpread': 0, ...over });
    // Three years after the job there began, another can be looked for.
    const year = 2029;
    const now = view(c, ctx, choices, year);
    const outlook = raiseOutlook(now, ctx);
    const changes = Array.from({ length: 1500 }, (_, k) => live(c, ctx, { ...choices, [year]: 'raise' }, year + 1, undefined, `r${k}`).at(-1)!.view.work.pay - now.work.pay).sort((a, b) => a - b);
    expect(100 * changes.filter((d) => d < -0.01).length / 1500).toBeCloseTo(outlook.lower, -1);
    expect(Math.abs(changes[750] - outlook.middle)).toBeLessThan(15);
    expect(Math.abs(changes[1350] - outlook.high)).toBeLessThan(30);
  });

  it('afterwards says the new pay and the difference from what the old job would pay at that moment', () => {
    // Pay grows by 10% that year in any job, and the difference leaves it out.
    const grows = { 'pay.growth30to44': 10, 'act.raise.works': 100 };
    const told = (over: Over, c: Partial<Character> = {}, choices = {}, year: Year = 2026) => texts(live({ pay: 2000, ...c }, calm({ ...grows, ...over }), { ...choices, [year]: 'raise' }, year + 1).at(-1)!)[0];
    expect(told({ 'act.raise.pay': 5 })).toBe('You move to a new employer, for about €2,300 a month, €110 more than your old job would pay now.');
    expect(told({ 'act.raise.pay': -5 })).toBe('You move to a new employer, for about €2,100 a month, €110 less than your old job would pay now.');
    expect(told({ 'act.raise.pay': 0 })).toBe('You move to a new employer, for about €2,200 a month, about what your old job would pay now.');
    expect(told({ 'act.raise.pay': 5 }, { pay: 0 })).toBe('You move to a new employer, at about the pay of your old job.');
    expect(told({ 'act.raise.works': 0 })).toBe('You look for a better-paid job and find none this year; pay in your old job goes on, now about €2,200 a month.');
  });
});
