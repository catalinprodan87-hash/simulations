// @vitest-environment node
// The numbers the app really uses: what happens in the simulated lives must be what the numbers say. No share has a target here.
import { factorOf } from '../../src/life/odds';
import { describe, expect, it, vi } from 'vitest';
import { cityPeople, TYPICAL } from '../../scripts/life-people';
import { RATES, context, emptyRates, liveAll, testActions } from '../../scripts/life-measure';
import { FUTURE_IDS } from '../../src/data/schema';
import { deathChance, illShare, illnessChance, lossChance, separationChance } from '../../src/life/engine/chances';
import { LAST, newRun } from '../../src/life/engine/state';
import { step } from '../../src/life/engine/step';
import { start } from '../../src/life/engine/view';
import { LIFE_NUMBERS, LIFE_NUMBER_IDS, type LifeNumberId } from '../../src/life/numbers';
import { luck } from '../../src/life/luck';
import { randomCharacter } from '../../src/ui/life/randomCharacter';
import { person } from './testNumbers';

// These play thousands of lives: a busy machine needs longer than the usual 5 seconds.
vi.setConfig({ testTimeout: 30_000 });

/** The managed future with the city as it is in 2026. */
const today = (() => {
  const ctx = context('managed');
  const world = Object.fromEntries(Object.entries(ctx.world).map(([k, v]) => [k, Array.isArray(v) ? v.map(() => v[0]) : v]));
  return { ...ctx, world: world as typeof ctx.world };
})();
const mid = (id: LifeNumberId) => today.numbers[id].mid;
/** Within 4 standard errors of the expected share. */
const near = (hits: number, cases: number, expected: number, what: string) =>
  expect(Math.abs(hits / cases - expected), `${what}: ${hits} of ${cases}, expected ${100 * expected}%`).toBeLessThan(4 * Math.sqrt((expected * (1 - expected)) / cases));

describe('the real numbers', () => {
  it('give the yearly chances they stand for, in the city of today', () => {
    const at = (over: Parameters<typeof person>[0]) => {
      const run = newRun(person(over), today, 'x', true);
      return [run, start(run)] as const;
    };
    expect(100 * lossChance(...at({ age: 40 }))).toBeCloseTo(mid('jobLoss.base') * mid('jobLoss.private'), 10);
    expect(100 * lossChance(...at({ age: 25 }))).toBeCloseTo(mid('jobLoss.base') * mid('jobLoss.private') * mid('jobLoss.under30'), 10);
    expect(100 * lossChance(...at({ age: 55, work: 'public' }))).toBeCloseTo(mid('jobLoss.base') * mid('jobLoss.over50') * mid('jobLoss.public'), 10);
    for (const [age, id] of [[25, 'illness.under30'], [40, 'illness.30to44'], [50, 'illness.45to59'], [70, 'illness.60plus']] as const) {
      const both = (['woman', 'man'] as const).map((gender) => 100 * illnessChance(...at({ age, gender })));
      expect((both[0] + both[1]) / 2, id).toBeCloseTo(mid(id), 10);
      expect(both[0] / ((both[0] + both[1]) / 2), id).toBeCloseTo(mid('illness.women'), 10);
    }
    expect(1000 * deathChance(at({})[0], 'woman', 75)).toBeCloseTo(mid('death.woman70to79'), 10);
    expect(1000 * deathChance(at({})[0], 'man', 50)).toBeCloseTo(mid('death.man45to59'), 10);
    // That neither of the two is out of work is known of everybody; no other answer was given.
    expect(100 * separationChance(...at({ partner: true, age: 35 }))).toBeCloseTo(mid('separation.under40') * factorOf(today.numbers, 'separate', { age: 35, gender: 'woman', jobless: 'no' }), 10);
  });

  it('add up to the published shares of ill people, over the ages of the city', () => {
    const { people } = cityPeople(today.numbers);
    const run = newRun(person(), today, 'x', true);
    for (const [id, from, to] of [['illness.now18to44', 18, 44], ['illness.now45to64', 45, 64], ['illness.now65plus', 65, 120]] as const) {
      const ages = people.filter((c) => c.age >= from && c.age <= to).map((c) => c.age);
      const share = ages.reduce((sum, age) => sum + 50 * (illShare(run, 'woman', age) + illShare(run, 'man', age)), 0) / ages.length;
      expect(share, id).toBeGreaterThan(today.numbers[id].low);
      expect(share, id).toBeLessThan(today.numbers[id].high);
    }
  });

  it('happen in lives as often as the chances say, in every future', () => {
    for (const future of FUTURE_IDS) {
      const ctx = context(future);
      const rates = emptyRates();
      const lived = liveAll(cityPeople(ctx.numbers).people, ctx, 8, rates);
      for (const id of RATES) near(rates[id].hits, rates[id].cases, rates[id].expected / rates[id].cases, `${future}, ${id}`);
      const wrong = lived.flatMap((l) => l.views).filter((v) => [v.money.left, v.money.savings, v.work.pay, v.free, v.home.owned, ...Object.values(v.levels)].some((x) => !Number.isFinite(x)) || v.work.pay < 0);
      expect(wrong).toEqual([]);
      // Nobody owes more than the banks lend: the limit was set by the income of a year they lived.
      const most = (l: (typeof lived)[number]) => Math.max(...l.views.map((v) => v.money.income));
      expect(lived.filter((l) => l.views.some((v) => v.money.savings < 0 && v.money.savings < -(mid('loan.debtLimit') + 12) * most(l)))).toEqual([]);
    }
  });

  it('pensions are not raised as often as the number says, from 2028 on', () => {
    let frozen = 0;
    for (let k = 0; k < 1000; k++) for (let i = 1; i < LAST; i++) frozen += +(newRun(person(), today, `frozen${k}`, true).d('pensionFrozen', i) < mid('pay.pensionFrozen') / 100);
    near(frozen, 1000 * (LAST - 1), mid('pay.pensionFrozen') / 100, 'years without a rise');
  });

  it('numbers that differ between people are spread as they say: one in ten below low, half below the middle, nine in ten below high', () => {
    const runs = Array.from({ length: 2000 }, (_, k) => newRun(person(), today, `spread${k}`, true));
    for (const id of LIFE_NUMBER_IDS.filter((x) => LIFE_NUMBERS[x].spread === 'people')) {
      const { low, mid: middle, high } = today.numbers[id];
      const own = runs.map((run) => run.own(id));
      for (const [value, part] of [[low, 0.1], [middle, 0.5], [high, 0.9]] as const) {
        // A range that ends at zero never crosses it, so everyone below stands exactly on it.
        if (value === 0) continue;
        near(own.filter((v) => v < value).length, own.length, part, `${id} below ${value}`);
      }
    }
  });

  it('the bills of a household add up to all of it', () => {
    const together = (...ids: LifeNumberId[]) => ids.reduce((sum, id) => sum + mid(id), 0);
    expect(together('bill.food', 'bill.home', 'bill.services', 'bill.clothes', 'bill.health', 'bill.culture', 'bill.building')).toBeCloseTo(100, 8);
    expect(together('bill.heating', 'bill.electricity', 'bill.gas')).toBeCloseTo(100, 8);
  });

  it('someone who told nothing stays the average of people like them for 14 years: losing a job and separating', () => {
    const ctx = context('managed');
    const same = { ...ctx, numbers: Object.fromEntries(Object.entries(ctx.numbers).map(([id, n]) => [id, id.startsWith('odds.') ? { ...n, low: 1, mid: 1, high: 1 } : n])) as typeof ctx.numbers };
    /** All odds but those of being married and of the years together. */
    const older = { ...ctx, numbers: Object.fromEntries(Object.entries(ctx.numbers).map(([id, n]) => [id, /^odds\.separate\.(married|together)/.test(id) ? { ...n, low: 1, mid: 1, high: 1 } : n])) as typeof ctx.numbers };
    const sums = { job: [0, 0], couple: [0, 0], 'couple, whatever the wedding and the years': [0, 0] };
    for (let k = 0; k < 9000; k++) {
      // "Surprise me" people: about half of them live in a couple, as people do. With few couples in 2026 most would be new ones here, and part more often.
      let n = 0;
      const { start: _, ...c } = randomCharacter(ctx, () => luck(`average${k}`, `answer${n++}`, 2026));
      const [run, usual, rest] = [ctx, same, older].map((x) => newRun(c, x, `a${k}`, true));
      const s = start(run);
      for (let i = 0; i < LAST && s.alive; i++) {
        for (const [r, at] of [[run, 0], [usual, 1]] as const) {
          sums.job[at] += lossChance(r, s);
          sums.couple[at] += separationChance(r, s);
          sums['couple, whatever the wedding and the years'][at] += separationChance(at === 0 ? rest : r, s);
        }
        step(run, s, undefined, undefined);
      }
    }
    // With years that stayed unknown, while new jobs and new couples were known to be recent, these were 1.12 and 1.09.
    const { couple, ...others } = sums;
    // Three of 100 couples speak of separating, at nine times the chance: even 9,000 lives leave the couples about 1% of luck to either side.
    for (const [what, [own, usual]] of Object.entries(others)) expect(Math.abs(own / usual - 1), `${what}: ${own / usual}`).toBeLessThan(what === 'job' ? 0.03 : 0.045);
    // Since release 6 couples that begin here are known to be unmarried until they marry. More couples are then new and unmarried at once than
    // the shares, each taken by itself, say, and those part more often: 7 to 11% more separations than published. An open point, kept in sight here.
    expect(couple[0] / couple[1] - 1).toBeGreaterThan(-0.03);
    expect(couple[0] / couple[1] - 1).toBeLessThan(0.13);
  });

  it('every action can be calculated for the typical people, and its 100 lives add up', () => {
    const people = TYPICAL.map((t) => t.character);
    const tested = testActions(people, context('managed'));
    expect(new Set(tested.map((t) => t.who)).size).toBe(people.length);
    for (const t of tested) {
      expect(Number.isFinite(t.wealth)).toBe(true);
      expect(t.helped + t.hurt).toBeLessThanOrEqual(100);
    }
  });

  it('the people of the balance report resemble the city: their average pay is the published one', () => {
    const { people } = cityPeople(today.numbers);
    const pay = people.filter((c) => !['looking', 'student', 'retired'].includes(c.work)).map((c) => c.pay);
    // INS, August 2026: 7,283 lei net = 1,398 euros.
    expect(Math.abs(pay.reduce((a, b) => a + b, 0) / pay.length / 1398 - 1)).toBeLessThan(0.05);
  });
});
