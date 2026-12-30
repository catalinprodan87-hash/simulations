// @vitest-environment node
// Illness and dying: the published death rates, split between people with a long-lasting illness and people without one.
import { describe, expect, it } from 'vitest';
import { liveTo } from '../../src/life/engine';
import { deathChance, deathRisks, dyingChance, illDeathIds, illnessChance, illShare } from '../../src/life/engine/chances';
import { newRun, type Run } from '../../src/life/engine/state';
import { step } from '../../src/life/engine/step';
import { start } from '../../src/life/engine/view';
import type { LifeContext, Gender } from '../../src/life/types';
import { CALM, TEST_VALUES, flatContext, person, testContext } from './testNumbers';

const mid = (id: keyof typeof TEST_VALUES) => TEST_VALUES[id][1];
const runOf = (over: Parameters<typeof person>[0] = {}, ctx: LifeContext = flatContext(), seed = 'x', ordinary = true): Run => newRun(person(over), ctx, seed, ordinary);
const GENDERS: Gender[] = ['woman', 'man'];

describe('the split of the published death rate', () => {
  it('at every age both groups together give the rate, and ill people die as much more often as published', () => {
    const run = runOf();
    for (const g of GENDERS) {
      for (let age = 18; age <= 104; age++) {
        const { all, well, ill } = deathRisks(run, g, age);
        const p = illShare(run, g, age);
        expect(all).toBe(deathChance(run, g, age));
        expect(p * ill + (1 - p) * well).toBeCloseTo(all, 12);
        expect(ill / well).toBeCloseTo(mid(age < 65 ? 'death.illUnder65' : 'death.ill65plus'), 10);
      }
    }
  });

  it('nobody dies more than surely, and the rate still holds', () => {
    const run = runOf({}, flatContext({ 'death.woman80plus': 900, 'death.ill65plus': 5, 'illness.60plus': 1 }));
    const { all, well, ill } = deathRisks(run, 'woman', 85);
    const p = illShare(run, 'woman', 85);
    expect(ill).toBe(1);
    expect(well).toBeGreaterThan(0);
    expect(p * ill + (1 - p) * well).toBeCloseTo(all, 12);
  });

  it('with the same risk for everyone it is the published rate', () => {
    const run = runOf({}, flatContext({ 'death.illUnder65': 1, 'death.ill65plus': 1 }));
    for (const age of [30, 64, 65, 90]) expect(deathRisks(run, 'man', age).well).toBeCloseTo(deathChance(run, 'man', age), 14);
  });

  it('the share of ill people rises with every year of age, more for women, and is not stepped where the published groups end', () => {
    const run = runOf();
    expect(illShare(run, 'man', 16)).toBe(0.01);
    for (const g of GENDERS) for (let age = 17; age < 100; age++) {
      const step = illShare(run, g, age) - illShare(run, g, age - 1);
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(0.05);
    }
    for (const age of [30, 50, 80]) expect(illShare(run, 'woman', age)).toBeGreaterThan(illShare(run, 'man', age));
  });

  it('adds up the yearly rates it is given, year by year', () => {
    const run = runOf({}, flatContext({ 'illness.under30': 0.08, 'illness.30to44': 0.15, 'illness.45to59': 1.75, 'illness.60plus': 5.2, 'illness.women': 1.1 }));
    // The shares the researcher gives for these rates.
    for (const [age, share] of [[18, 1.2], [30, 2.1], [45, 4.3], [55, 19.8], [64, 40.7], [65, 43.8], [75, 67], [85, 80.7]]) {
      expect(50 * (illShare(run, 'woman', age) + illShare(run, 'man', age)), `at ${age}`).toBeCloseTo(share, 0);
    }
  });

  it('names the ratio of the age and the yearly rates that were added up until then', () => {
    expect([30, 31, 64, 65].map(illDeathIds)).toEqual([
      ['death.illUnder65', 'illness.under30', 'illness.women'],
      ['death.illUnder65', 'illness.under30', 'illness.30to44', 'illness.women'],
      ['death.illUnder65', 'illness.under30', 'illness.30to44', 'illness.45to59', 'illness.60plus', 'illness.women'],
      ['death.ill65plus', 'illness.under30', 'illness.30to44', 'illness.45to59', 'illness.60plus', 'illness.women'],
    ]);
  });
});

describe('who dies', () => {
  it('someone ill has the higher risk, someone well the lower one, and no answer the published rate, also once they fall ill', () => {
    for (const age of [30, 64, 65, 90]) {
      const at = (ill?: boolean) => {
        const run = runOf({ age, ill, work: 'retired', pay: 500 });
        return dyingChance(run, start(run));
      };
      const run = runOf({ age });
      const risks = deathRisks(run, 'woman', age);
      expect([at(true), at(false), at()]).toEqual([risks.ill, risks.well, risks.all]);
      const unsaid = start(run);
      unsaid.ill = true;
      expect(dyingChance(run, unsaid)).toBe(risks.all);
    }
  });

  it('whoever did not say has the published rate in every year of the 100 lives, before and after an illness', () => {
    let after = 0;
    for (let k = 0; k < 200; k++) {
      const run = runOf({ age: 60, gender: 'man', work: 'retired', pay: 600 }, testContext('managed'), `h${k}`);
      const s = start(run);
      while (s.alive && s.i < 14) {
        expect(dyingChance(run, s)).toBe(deathChance(run, 'man', s.age));
        after += +s.ill;
        step(run, s, undefined, undefined);
      }
    }
    expect(after).toBeGreaterThan(200);
  });

  it.each(GENDERS.flatMap((g) => [30, 45, 55, 60, 65, 70, 76].map((age) => [age, g] as const)))('by 2040, %i, %s: as many have died as published without an answer, and with yes and no together', (age, gender) => {
    const ctx = flatContext();
    /** Of 100 people with this answer, how many have died after 14 years: the chances of each year, worked through. */
    const died = (ill?: boolean) => {
      const run = runOf({ age, gender, ill, work: 'retired', pay: 600 }, ctx);
      const at = (year: number, sick: boolean) => ({ ...start(run), age: age + year, ill: sick });
      let [well, sick] = ill ? [0, 100] : [100, 0];
      for (let y = 0; y < 14; y++) {
        const falls = well * (1 - dyingChance(run, at(y, false))) * illnessChance(run, at(y, false));
        sick = sick * (1 - dyingChance(run, at(y, true))) + falls;
        well = well * (1 - dyingChance(run, at(y, false))) - falls;
      }
      return 100 - well - sick;
    };
    const run = runOf({ age, gender }, ctx);
    let alive = 100;
    for (let y = 0; y < 14; y++) alive *= 1 - deathChance(run, gender, age + y);
    const published = 100 - alive;
    expect(died()).toBeCloseTo(published, 8);
    const p = illShare(run, gender, age);
    const mix = p * died(true) + (1 - p) * died(false);
    // A little under it, by 1 in 100 at most: ill people die sooner, so among those still alive fewer are ill than the share that the split of the rate uses.
    expect(mix).toBeLessThanOrEqual(published + 0.05);
    expect(mix).toBeGreaterThan(published - 1.2);
  });

  it.each([[58, 'man'], [68, 'woman'], [82, 'man']] as const)('over thousands of lives of %i, %s: the published rate comes out, and the ratio too', (age, gender) => {
    const ctx = flatContext();
    const lives = 60_000;
    const share = illShare(runOf({}, ctx), gender, age);
    const dead = { ill: 0, well: 0 };
    const all = { ill: 0, well: 0 };
    for (let k = 0; k < lives; k++) {
      // The first part of the lives is ill, as many as the share says.
      const who = k < share * lives ? 'ill' : 'well';
      const run = runOf({ age, gender, work: 'retired', pay: 600, ill: who === 'ill' }, ctx, `d${k}`);
      const s = start(run);
      step(run, s, undefined, undefined);
      all[who]++;
      if (!s.alive) dead[who]++;
    }
    const expected = deathChance(runOf({}, ctx), gender, age);
    const total = (dead.ill + dead.well) / lives;
    // Four standard errors.
    expect(Math.abs(total - expected)).toBeLessThan(4 * Math.sqrt((expected * (1 - expected)) / lives));
    const ratio = dead.ill / all.ill / (dead.well / all.well);
    const k = mid(age < 65 ? 'death.illUnder65' : 'death.ill65plus');
    expect(Math.abs(Math.log(ratio / k))).toBeLessThan(4 * Math.sqrt(1 / dead.ill + 1 / dead.well));
  }, 60_000);

  it('the player never dies, however ill and old', () => {
    const ctx = testContext('fractured', { ...CALM, 'death.woman80plus': 900, 'death.ill65plus': 2.2 });
    for (let k = 0; k < 20; k++) expect(liveTo({ character: person({ age: 90, work: 'retired', pay: 500, ill: true }), seed: `p${k}` }, ctx, {}, 2040)).toHaveLength(15);
  });

  it('illness of the player changes nothing in how partners and parents die', () => {
    for (let k = 0; k < 200; k++) {
      const deaths = [true, false].map((ill) => liveTo({ character: person({ age: 66, work: 'retired', pay: 500, partner: true, partnerPay: 400, parents: { mother: 'unknown', father: 'unknown' }, ill }), seed: `q${k}` }, testContext('managed', { ...CALM, 'death.man60to69': 60, 'death.man70to79': 80 }), {}, 2040)
        .flatMap((r) => r.events.filter((e) => e.kind === 'partnerDied' || e.kind === 'parentDied').map((e) => `${r.view.year} ${e.kind}`)));
      expect(deaths[0]).toEqual(deaths[1]);
    }
  });
});
