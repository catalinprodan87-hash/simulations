// @vitest-environment node
// Who pays for the children after a separation, wherever they live, and that the parts of the month add up.
import { describe, expect, it } from 'vitest';
import { liveTo } from '../../src/life/engine';
import { moneyOf, savingsAfter } from '../../src/life/engine/money';
import { newRun, type Grown, type State } from '../../src/life/engine/state';
import { separate, step } from '../../src/life/engine/step';
import { start, viewOf } from '../../src/life/engine/view';
import { actionWhy } from '../../src/life/actions';
import type { Character, LifeContext, LifeEvent } from '../../src/life/types';
import { CALM, flatContext, person, testContext } from './testNumbers';

const calm = (over: Parameters<typeof flatContext>[0] = {}) => flatContext({ ...CALM, ...over });
const COSTS = { 'cost.adult': 400, 'grown.study': 100, 'grown.studyYears': 9, 'grown.studyCost': 65, 'grown.studyCostAway': 125, 'separation.oneChild': 20, 'separation.twoChildren': 30, 'rent.family': 0, 'cost.child0to5': 40, 'cost.child6to14': 40, 'cost.child15to18': 40 } as const;

/** A separation in 2026 of a couple with these children; those named in `away` had moved out before. */
function part(c: Partial<Character>, ctx: LifeContext, away: number[] = [], change?: (s: State) => void) {
  const run = newRun(person({ partner: true, partnerPay: 900, ...c }), ctx, 'x', false);
  const s = start(run);
  s.grown = s.grown.map((g): Grown => (away.includes(g.n) ? { ...g, lives: 'own' } : g));
  change?.(s);
  const said: LifeEvent[] = [];
  separate(run, s, 40, (kind, turning, text, refs, who) => void said.push({ kind, turning, text, refs, ...(who ? { who } : {}) }));
  const m = moneyOf(run, s, 0);
  expect(m.income - m.home - m.energy - m.living).toBeCloseTo(m.left, 6);
  return { run, s, m, said, text: said[0].text, owed: s.grown.map((g) => g.owed) };
}

describe('a student who had moved out before the separation', () => {
  const ctx = (stay: number, pays: number) => calm({ ...COSTS, 'separation.childrenStayWoman': stay, 'separation.pays': pays });
  const student = { children: [21] };

  // The number is about the mother: a man has the children when they do not stay with her.
  it.each([['woman', 100, 0], ['man', 0, 100]] as const)('%s: whoever has the children pays for the studies, and the other parent pays maintenance or none', (gender, withReader, withOther) => {
    const one = (stay: number, pays: number) => part({ ...student, gender }, ctx(stay, pays), [1]);

    const mine = one(withReader, 100);
    expect([mine.m.study, mine.m.maintenance].map(Math.round)).toEqual([500, 180]);
    expect(mine.text).toBe('You and your partner separate; you go on paying for your child who studies and has a home of their own, and your former partner pays towards their costs.');
    expect(mine.said[0].who).toEqual(['partner1', 'child1']);
    expect(mine.said[0].refs).toContainEqual({ number: 'grown.studyCostAway' });

    const mineAlone = one(withReader, 0);
    expect([mineAlone.m.study, mineAlone.m.maintenance].map(Math.round)).toEqual([500, 0]);
    expect(mineAlone.text).toBe('You and your partner separate; you go on paying for your child who studies and has a home of their own, and no maintenance is paid.');

    const theirs = one(withOther, 100);
    expect(Math.round(theirs.m.study)).toBe(0);
    expect(theirs.m.living - theirs.m.basics).toBeCloseTo(0.2 * theirs.m.own, 6);
    expect(theirs.text).toBe('You and your partner separate; your former partner goes on paying for your child who studies and has a home of their own, and you pay towards their costs.');

    const theirsAlone = one(withOther, 0);
    expect([theirsAlone.m.study, Math.round(theirsAlone.m.living - theirsAlone.m.basics)]).toEqual([0, 0]);
    expect(theirsAlone.text).toBe('You and your partner separate; your former partner goes on paying for your child who studies and has a home of their own, and no maintenance is paid.');
  });

  it('nothing differs from one at home but where they live: the same who pays, until the same age', () => {
    for (const stay of [0, 100])
      for (const pays of [0, 100]) {
        const [home, away] = [part(student, ctx(stay, pays)), part(student, ctx(stay, pays), [1])];
        expect(away.owed).toEqual(home.owed);
        expect(away.s.grown[0].ex).toBe(home.s.grown[0].ex);
        expect(away.m.study > 0).toBe(home.m.children > 0);
      }
    // Past 26 no maintenance is owed, and the one who has the children still pays for the studies.
    const old = part({ children: [26] }, ctx(100, 100), [1], (s) => void (s.grown = s.grown.map((g) => ({ ...g, does: 'student' as const, until: 30 }))));
    expect([old.m.study, old.m.maintenance].map(Math.round)).toEqual([500, 0]);
    expect(old.text).toBe('You and your partner separate; you go on paying for your child who studies and has a home of their own.');
  });

  it('together with children at home: one draw for all, and one sentence', () => {
    const both = part({ children: [21, 8] }, ctx(100, 100), [1]);
    expect(both.text).toBe('You and your partner separate; the child you have together at home lives mostly with you, you go on paying for the one who studies and has a home of their own, and your former partner pays towards their costs.');
    expect(Math.round(both.m.maintenance)).toBe(270);
    expect(both.said[0].who).toEqual(['partner1', 'child1', 'child2']);
    const gone = part({ children: [21, 8] }, ctx(0, 100), [1]);
    expect(gone.text).toBe('You and your partner separate; the child you have together at home lives mostly with your partner, your former partner goes on paying for the one who studies and has a home of their own, and you pay towards their costs.');
    expect(gone.m.living - gone.m.basics).toBeCloseTo(0.3 * gone.m.own, 6);
    expect([gone.m.children, gone.m.study]).toEqual([0, 0]);
  });

  it('one who works in a home of their own costs nobody anything, and is not spoken of', () => {
    const c = calm({ ...COSTS, 'grown.study': 0, 'grown.work19to24': 100, 'separation.pays': 100 });
    expect(part(student, c, [1]).text).toBe('You and your partner separate.');
  });

  it('one who studies abroad costs nothing now; once they are back the same rule holds', () => {
    const c = calm({ ...COSTS, 'separation.childrenStayWoman': 100, 'separation.pays': 100, 'act.abroad.returns': 100 });
    const { run, s, text, m } = part(student, c, [1], (x) => void (x.grown = x.grown.map((g) => ({ ...g, there: true }))));
    expect(text).toBe('You and your partner separate.');
    expect([m.study, m.maintenance]).toEqual([0, 0]);
    const said: LifeEvent[] = [];
    step(run, s, undefined, said);
    expect(said.find((e) => e.kind === 'childAbroad')!.text).toBe('Your child moves back to Romania, your costs go up by about €500 a month, and their other parent pays about €180 a month towards their costs.');
    expect(Math.round(moneyOf(run, s, 0).maintenance)).toBe(180);
  });
});

describe('maintenance and someone without an income', () => {
  const ctx = (stay: number) => calm({ ...COSTS, 'separation.childrenStayWoman': stay, 'separation.pays': 100 });
  it('a former partner without one pays nothing, and that is said', () => {
    const { text, m } = part({ children: [8], partnerPay: 0 }, ctx(100));
    expect(text).toBe('You and your partner separate; your child lives mostly with you, and your former partner has no income to pay maintenance from.');
    expect(m.maintenance).toBe(0);
  });
  it('a reader without one pays once there is an income', () => {
    const { text, m, run, s } = part({ children: [8], work: 'looking', pay: 0 }, ctx(0));
    expect(text).toBe('You and your partner separate; your child lives mostly with your partner, and you pay towards their costs once you have an income.');
    expect(m.living - m.basics).toBe(0);
    Object.assign(s, { status: 'working', pay: 1000 });
    const later = moneyOf(run, s, 0);
    expect(later.living - later.basics).toBeCloseTo(200, 6);
    expect(part({ children: [8], age: 70, work: 'retired', pay: 0 }, ctx(0)).text).toBe('You and your partner separate; your child lives mostly with your partner, and you have no income to pay maintenance from.');
  });
});

describe('what is said of maintenance that ends', () => {
  const kid = (over: Partial<Grown>, others: number[] = []) => {
    const run = newRun(person({ children: [25, ...others] }), calm({ ...COSTS, 'grown.study': 0 }), 'x', false);
    const s = start(run);
    s.grown = s.grown.map((g) => (g.n === 1 ? { ...g, does: 'student' as const, until: 30, ...over } : g));
    const said: LifeEvent[] = [];
    step(run, s, undefined, said);
    return said.filter((e) => e.kind === 'childStudies').map((e) => e.text);
  };
  it('at 26 it is said once', () => {
    expect(kid({ ex: 1000 })).toEqual(['Your child still studies at 26, and the €200 a month that their other parent paid towards their costs ends.']);
    expect(kid({ ex: 1000 }, [8])).toEqual(['Your child of 26 still studies, and the €200 a month that their other parent paid towards their costs ends.']);
    expect(kid({ owed: true, lives: 'otherParent' })).toEqual(['Your child still studies at 26, and maintenance for them ends, and your costs go down by about €240 a month.']);
  });
});

describe('what grown children pay in', () => {
  const three: Partial<Character> = { age: 55, children: [25, 23, 21], home: 'own' };
  const ctx = calm({ ...COSTS, 'grown.study': 0, 'grown.work19to24': 100, 'grown.work25to29': 100, 'grown.homeCost': -45 });
  it('is counted in full, also when it is more than the basic costs, and the parts add up', () => {
    const run = newRun(person(three), ctx, 'x', false);
    const s = start(run);
    const m = moneyOf(run, s, 0);
    expect(m.children).toBeCloseTo(-540, 6);
    expect(m.basics).toBeCloseTo(400 - 540, 6);
    const v = viewOf(run, s).money;
    expect(v.income - v.home - v.energy - v.living).toBeCloseTo(v.left, 6);
    expect(v.living - v.childrenCost!).toBeCloseTo(400, 6);
  });
  it('the sentence about living with parents names what the reader pays, not what the children pay in', () => {
    const c = calm({ ...COSTS, 'grown.study': 0, 'grown.work19to24': 100, 'grown.work25to29': 100, 'grown.homeCost': -45, 'cost.withParents': 200 });
    const run = newRun(person({ ...three, home: 'parents' }), c, 'x', false);
    expect(actionWhy('moveOut', viewOf(run, start(run)), c, 2026).text).toBe('Living with your parents costs you about €200 a month.');
  });
  it('a year short of money never saves less than nothing on basic costs', () => {
    const c = calm({ ...COSTS, 'grown.study': 0, 'grown.work19to24': 100, 'grown.work25to29': 100, 'grown.homeCost': -45, 'loan.debtLimit': 1 });
    const years = liveTo({ character: person({ ...three, work: 'looking', pay: 0, home: 'rent', homePay: 900, savings: 0 }), seed: 'x' }, c, {}, 2032);
    for (const { view, events } of years) {
      expect(Number.isFinite(view.money.savings)).toBe(true);
      for (const e of events) expect(e.text).not.toMatch(/about €0|than basic costs/);
    }
    const run = newRun(person(three), c, 'x', false);
    expect(savingsAfter(run, 0, -1000, 0, 0, 12_000)).toEqual({ savings: -1000, short: 0, paidBack: 0, saved: 0, extras: 0, fromSavings: 0, fromFamily: 0, borrowed: 1000, interest: 0 });
  });
  it('adds up in every life of every future', () => {
    for (let k = 0; k < 150; k++) {
      const c = person({ age: 48, gender: k % 2 ? 'woman' : 'man', partner: true, partnerPay: k % 3 ? 900 : 0, children: [24, 20, 17], home: (['rent', 'own', 'parents'] as const)[k % 3], parents: { mother: 74 } });
      for (const { view: { money: m, work } } of liveTo({ character: c, seed: `k${k}` }, testContext((['ai-boom', 'fractured', 'managed'] as const)[k % 3], { 'separation.over40': 15 }), {}, 2040)) {
        expect(m.income - m.home - m.energy - m.living).toBeCloseTo(m.left, 6);
        const own = m.living - (m.childrenCost ?? 0) - (m.studyCost ?? 0) - (m.helpPaid ?? 0) - (m.maintenanceOut ?? 0);
        expect(own).toBeGreaterThan(0);
        if (work.pay === 0) expect(m.maintenanceOut ?? 0).toBe(0);
      }
    }
  });
});
