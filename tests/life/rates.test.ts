// @vitest-environment node
// What happens in thousands of simulated lives must match the numbers put in. The tolerance follows from the number of cases.
import { describe, expect, it, vi } from 'vitest';
import { newRun, type State } from '../../src/life/engine/state';
import { step } from '../../src/life/engine/step';
import { start } from '../../src/life/engine/view';
import { FUTURE_IDS } from '../../src/data/schema';
import { conceiveChance, lossChance } from '../../src/life/engine/chances';
import { payGrowth } from '../../src/life/engine/growth';
import { WORK_KINDS, type Character, type LifeContext } from '../../src/life/types';
import { TEST_VALUES, flatContext, oldTenure, person, testContext } from './testNumbers';

// These play thousands of lives: a busy machine needs longer than the usual 5 seconds.
vi.setConfig({ testTimeout: 120_000 });

const LIVES = 3000;
/** Within 4 standard errors of the expected share. */
function near(hits: number, cases: number, expected: number, what: string) {
  const tolerance = 4 * Math.sqrt((expected * (1 - expected)) / cases);
  expect(Math.abs(hits / cases - expected), `${what}: ${(100 * hits) / cases}% of ${cases}, expected ${100 * expected}%`).toBeLessThan(tolerance);
}
const mid = (id: keyof typeof TEST_VALUES) => TEST_VALUES[id][1];
/** Office work, like most kinds, is not public. */
const riskOfPrivate = mid('jobLoss.base') * mid('jobLoss.private');
const averageExposure = WORK_KINDS.reduce((sum, k) => sum + mid(`exposure.${k}`), 0) / WORK_KINDS.length;

/** Runs lives year by year; `count` sees the state before and after each year and answers whether it applied and happened. */
function rate(c: Character, ctx: LifeContext, ordinary: boolean, count: (before: State, after: State) => boolean | null, years = 14, lives = LIVES) {
  let hits = 0;
  let cases = 0;
  for (let k = 0; k < lives; k++) {
    const run = newRun(c, ctx, `rate${k}`, ordinary);
    const s = start(run);
    for (let y = 0; y < years && s.alive; y++) {
      const before = { ...s };
      s.lostJob = s.childBorn = s.separated = false;
      step(run, s, undefined, undefined);
      const hit = count(before, s);
      if (hit === null) continue;
      cases++;
      if (hit) hits++;
    }
  }
  return [hits, cases] as const;
}

describe('rates match the numbers put in', () => {
  it('job loss: the average, by age, and in public work', () => {
    const lost = (b: State, a: State) => (b.status === 'working' && b.jobYears !== 0 ? a.lostJob : null);
    near(...rate(person({ age: 31 }), flatContext(), false, lost), riskOfPrivate / 100, 'private work');
    near(...rate(person({ age: 20 }), flatContext(), false, lost, 9), (riskOfPrivate * mid('jobLoss.under30')) / 100, 'under 30');
    near(...rate(person({ age: 50 }), flatContext(), false, lost, 10), (riskOfPrivate * mid('jobLoss.over50')) / 100, 'over 50');
    near(...rate(person({ work: 'education' }), flatContext(), false, lost), (mid('jobLoss.base') * mid('jobLoss.public')) / 100, 'public');
    near(...rate(person({ age: 31 }), flatContext(oldTenure([1.5, 2, 2.8])), false, (b, a) => (b.jobYears === 0 && b.status === 'working' ? a.lostJob : null)), (riskOfPrivate * 2) / 100, 'new job');
  });

  it('job loss rises with unemployment and machines as the numbers say', () => {
    const ctx = flatContext();
    ctx.world.unemployment = ctx.world.unemployment.map((v, i) => (i > 0 ? v * 1.1 : v));
    ctx.world.tasksAutomated = ctx.world.tasksAutomated.map((v, i) => (i > 0 ? v + 10 : v));
    const p = (riskOfPrivate / 100) * (1 + mid('jobLoss.unemploymentPass') / 100) * (1 + (mid('jobLoss.aiPass') / 100) * ((mid('exposure.office') - averageExposure) / 100));
    near(...rate(person({ age: 31 }), ctx, false, (b, a) => (b.status === 'working' && b.jobYears !== 0 ? a.lostJob : null)), p, 'job loss');
  });

  it('over all kinds of work, job loss is the rate the city\'s unemployment implies, and pay grows as the city does', () => {
    for (const f of FUTURE_IDS) {
      const ctx = testContext(f, { 'jobLoss.public': 1, 'jobLoss.private': 1, 'jobLoss.aiPass': 60, 'pay.aiDrag': -20 });
      const runs = WORK_KINDS.map((work) => newRun(person({ age: 31, work }), ctx, 'x', false));
      for (let i = 0; i < 14; i++) {
        const u = ctx.world.unemployment;
        const implied = (mid('jobLoss.base') / 100) * (1 + mid('jobLoss.unemploymentPass') / 100) ** (Math.log(u[i + 1] / u[0]) / Math.log(1.1));
        const risks = runs.map((run) => lossChance(run, { ...start(run), i }));
        expect(risks.reduce((a, b) => a + b) / risks.length).toBeCloseTo(implied, 10);
        if (i > 0) expect(Math.max(...risks)).toBeGreaterThan(Math.min(...risks));
        const growth = WORK_KINDS.map((k) => payGrowth(runs[0], k, i));
        expect(growth.reduce((a, b) => a + b) / growth.length).toBeCloseTo(payGrowth(runs[0], null, i), 10);
      }
    }
  });

  it('finding work within a year', () => {
    const c = person({ work: 'looking', lastWork: 'services', pay: 0, age: 31 });
    near(...rate(c, flatContext(), false, (b, a) => (b.status === 'out' ? a.status === 'working' : null), 1), mid('jobFind.year') / 100, 'finding');
    near(...rate({ ...c, age: 52 }, flatContext(), false, (b, a) => (b.status === 'out' ? a.status === 'working' : null), 1), (mid('jobFind.year') * mid('jobFind.over50')) / 100, 'finding from 50');
  });

  it('having work next year is the chance shown', () => {
    const ctx = flatContext({ 'jobLoss.base': 30, 'jobLoss.private': 1, 'illness.30to44': 0 });
    const [hits, cases] = rate(person({ age: 31 }), ctx, false, (b, a) => (b.status === 'working' && b.jobYears !== 0 ? a.status === 'working' : null), 10);
    const p = 0.3;
    const find = mid('jobFind.year') / 100;
    near(hits, cases, 1 - p * (-find / Math.log(1 - find)), 'work next year');
  });

  it('illness: by age and gender, and stopping work', () => {
    const fell = (b: State, a: State) => (b.ill ? null : a.ill);
    const women = mid('illness.women');
    near(...rate(person({ age: 60 }), flatContext(), false, fell), (mid('illness.60plus') * women) / 100, 'women 60+');
    near(...rate(person({ age: 60, gender: 'man' }), flatContext(), false, fell), (mid('illness.60plus') * (2 - women)) / 100, 'men 60+');
    near(...rate(person({ age: 60, gender: 'other' }), flatContext(), false, fell), mid('illness.60plus') / 100, 'another gender 60+');
    near(...rate(person({ age: 30, gender: 'other' }), flatContext(), false, fell), mid('illness.30to44') / 100, '30 to 44');
    near(...rate(person({ age: 45 }), flatContext({ 'illness.45to59': 20 }), false, (b, a) => (b.status === 'working' && a.ill && !b.ill && !a.lostJob ? a.stopped : null)), mid('illness.stopWork') / 100, 'stopping work');
  });

  it('separation, a partner dying and starting to live with a partner are chance for the reader as for the 100 lives', () => {
    for (const ordinary of [false, true]) {
      const couple = person({ age: 40, partner: true, partnerPay: 900 });
      near(...rate(couple, flatContext(), ordinary, (b, a) => (b.partner ? a.separated : null)), mid('separation.over40') / 100, 'separation from 40');
      near(...rate({ ...couple, age: 25 }, flatContext(), ordinary, (b, a) => (b.partner ? a.separated : null)), mid('separation.under40') / 100, 'separation under 40');
      near(...rate(person({ age: 24 }), flatContext(), ordinary, (b, a) => (b.partner ? null : a.partner)), mid('ordinary.partnerUnder40') / 100, 'partner under 40');
      near(...rate(person({ age: 45 }), flatContext(), ordinary, (b, a) => (b.partner ? null : a.partner)), mid('ordinary.partnerOver40') / 100, 'partner 40 to 59');
      near(...rate(person({ age: 60 }), flatContext(), ordinary, (b, a) => (b.partner ? null : a.partner)), mid('ordinary.partnerOver60') / 100, 'partner from 60');
      const old = person({ age: 80, partner: true, partnerAge: 80, partnerPay: 400, work: 'retired', pay: 500 });
      const dies = (mid('death.man80plus') + mid('death.woman80plus')) / 2000;
      near(...rate(old, flatContext({ 'separation.over40': 0, 'ordinary.partnerOver60': 0 }), ordinary, (b, a) => (b.partner ? !a.partner : null), 10), dies, 'partner dying');
    }
  });

  it('children stay with their mother as often as the data says', () => {
    const c = person({ age: 35, partner: true, partnerPay: 900, children: [6] });
    const ctx = flatContext({ 'separation.under40': 100, 'separation.over40': 100 });
    const stay = (_: State, a: State) => a.kids.length > 0;
    near(...rate(c, ctx, false, stay, 1), mid('separation.childrenStayWoman') / 100, 'with a woman');
    near(...rate({ ...c, gender: 'man' }, ctx, false, stay, 1), 1 - mid('separation.childrenStayWoman') / 100, 'with a man');
  });

  it('parents die at the rates for their age, and are never mentioned when the reader did not say', () => {
    const c = person({ age: 46, parents: { mother: 'unknown', father: 'unknown' } });
    const ctx = flatContext({ 'parents.motherOlder': 24, 'parents.fatherOlder': 24 });
    near(...rate(c, ctx, false, (b, a) => (b.parents.mother ? !a.parents.mother : null), 9), mid('death.woman70to79') / 1000, 'mother');
    near(...rate(c, ctx, false, (b, a) => (b.parents.father ? !a.parents.father : null), 9), mid('death.man70to79') / 1000, 'father');
  });

  it('births in the 100 lives follow the children a couple already has, at home or not', () => {
    const born = (b: State, a: State) => (b.partner ? a.childBorn : null);
    const couple = person({ age: 34, partner: true, partnerPay: 900 });
    const usual = mid('ordinary.birth30to34') / 100;
    near(...rate(couple, flatContext(), true, born, 1), usual * mid('ordinary.birthFirst'), 'the first');
    near(...rate({ ...couple, children: [3] }, flatContext(), true, born, 1), usual * mid('ordinary.birthSecond'), 'the second');
    for (const children of [[3, 6], [1, 3, 6]]) near(...rate({ ...couple, children }, flatContext(), true, born, 1), usual * mid('ordinary.birthThird'), 'a third or later');
    // Grown up: the older one has left the costs of the household.
    const late = flatContext({ 'ordinary.birth35to39': 20 });
    near(...rate({ ...couple, age: 38, children: [10, 19] }, late, true, born, 1), 0.2 * mid('ordinary.birthThird'), 'with one grown up');
    // Living with the other parent since a separation.
    const apart = flatContext({ 'separation.under40': 100, 'separation.childrenStayWoman': 0, 'ordinary.partnerUnder40': 100, 'ordinary.birthUnder30': 20, 'ordinary.birthFirst': 0, 'ordinary.birthSecond': 0, 'ordinary.birthThird': 3 });
    const [hits, cases] = rate({ ...couple, age: 25, children: [3, 5] }, apart, true, (b, a) => (b.partner && b.away.length === 2 ? a.childBorn : null), 4);
    near(hits, cases, 0.6, 'living with their other parent');
    // A child born in these years counts as well.
    const one = flatContext({ 'ordinary.birthUnder30': 100, 'ordinary.birthFirst': 1, 'ordinary.birthSecond': 0 });
    const [again, years] = rate({ ...couple, age: 24 }, one, true, (b, a) => (b.partner && b.kids.length === 1 ? a.childBorn : null), 5);
    expect(years).toBeGreaterThan(LIVES);
    expect(again).toBe(0);
  });

  it('trying for a child works by age alone, whatever children there are', () => {
    const chance = (children: number[]) => {
      const run = newRun(person({ age: 34, partner: true, partnerPay: 900, children }), flatContext(), 'x', true);
      return conceiveChance(run, start(run));
    };
    expect(chance([3, 6])).toBe(chance([]));
    expect(chance([])).toBeCloseTo(mid('conceive.30to34') / 100, 9);
  });

  it("the 100 lives move out of their parents' home as often as the number says, when they could pay for a flat; the reader does not", () => {
    const ctx = flatContext({ 'cost.adult': 400, 'ordinary.partnerUnder40': 0, 'ordinary.buy': 0, 'ordinary.abroadUnder40': 0 });
    const c = person({ age: 25, home: 'parents', savings: 2000 });
    const left = (b: State, a: State) => (b.tenure === 'parents' ? a.tenure === 'rent' : null);
    near(...rate(c, ctx, true, left, 1), mid('ordinary.leaveParents') / 100, 'moving out');
    expect(rate(c, ctx, false, left, 5, 300)[0]).toBe(0);
    expect(rate({ ...c, pay: 700 }, ctx, true, left, 1, 1000)[0]).toBe(0);
  });

  it('the 100 lives: births, ordinary moves and deaths', () => {
    const couple = person({ age: 30, partner: true, partnerPay: 900, savings: 0 });
    const anyFamily = flatContext({ 'ordinary.birthFirst': 1, 'ordinary.birthSecond': 1, 'ordinary.birthThird': 1 });
    near(...rate(couple, anyFamily, true, (b, a) => (b.partner ? a.childBorn : null), 5), mid('ordinary.birth30to34') / 100, 'births 30 to 34');
    near(...rate({ ...couple, age: 40 }, anyFamily, true, (b, a) => (b.partner ? a.childBorn : null), 5), mid('ordinary.birth40to44') / 100, 'births 40 to 44');
    near(...rate(person({ age: 31 }), flatContext(), true, (b, a) => (b.status === 'working' && !b.abroad && !a.abroad ? a.lastMove === b.i : null)), mid('ordinary.jobChange') / 100, 'job change');
    near(...rate(person({ age: 20 }), flatContext(), true, (b, a) => (b.abroad ? null : a.abroad)), mid('ordinary.abroadUnder40') / 100, 'abroad');
    near(...rate(person({ age: 20 }), flatContext({ 'ordinary.abroadUnder40': 100 }), true, (b, a) => (b.abroad ? !a.abroad : null)), mid('act.abroad.returns') / 100, 'back');
    near(...rate(person({ age: 31, savings: 500000 }), flatContext(), true, (b, a) => (b.tenure === 'rent' && !b.abroad && !a.abroad ? a.tenure !== 'rent' : null), 1), mid('ordinary.buy') / 100, 'buying');
    near(...rate(person({ age: 31, savings: 90000, pay: 3000 }), flatContext(), true, (b, a) => (b.abroad || a.abroad || b.i - b.lastCourse < 3 || a.stopped || a.status === 'retired' ? null : a.lastCourse === b.i)), mid('ordinary.course') / 100, 'course');
    for (const [gender, id] of [['woman', 'death.woman60to69'], ['man', 'death.man60to69']] as const) {
      near(...rate(person({ age: 60, gender }), flatContext(), true, (_, a) => !a.alive, 10), mid(id) / 1000, id);
    }
  });

  it('the reader has no child, move or purchase without choosing it, and never dies', () => {
    const c = person({ age: 28, partner: true, partnerPay: 2000, savings: 200000 });
    const ctx = flatContext({ 'ordinary.birthUnder30': 100, 'ordinary.buy': 100, 'ordinary.abroadUnder40': 100, 'ordinary.course': 100, 'ordinary.jobChange': 100, 'death.woman18to29': 1000 });
    const [hits] = rate(c, ctx, false, (_, a) => a.childBorn || a.abroad || a.tenure !== 'rent' || a.trained || a.lastMove >= 0 || !a.alive, 14, 200);
    expect(hits).toBe(0);
  });

  it('the spread of pay among people we know nothing about follows the data', () => {
    const ctx = flatContext({ 'pay.womenGap': 0 });
    const pays = Array.from({ length: LIVES }, (_, k) => start(newRun(person({ work: 'looking', lastWork: 'tech' }), ctx, `p${k}`, false)).pay);
    const [low, middle, high] = TEST_VALUES['pay.tech'];
    ([[low, 0.1], [middle, 0.5], [high, 0.9]] as const).forEach(([v, share]) => near(pays.filter((p) => p < v).length, LIVES, share, `pay below ${v}`));
  });
});
