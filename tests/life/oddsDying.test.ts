// @vitest-environment node
// Illness and dying hang on the same answers: all kinds of people, ill and well, together die as often as is published, and are ill as often.
import { describe, expect, it } from 'vitest';
import { deathChance, deathRisks, dyingWith, illNow, illShare } from '../../src/life/engine/chances';
import { newRun } from '../../src/life/engine/state';
import { CHANCES, FACTORS, OLD, groupsAt, shareId, type Factor } from '../../src/life/factors';
import type { Known } from '../../src/life/odds';
import type { Gender, LifeContext } from '../../src/life/types';
import { STRONG } from './oddsNumbers';
import { person, testContext } from './testNumbers';

const GENDERS: Gender[] = ['woman', 'man', 'other'];
const AGES = [20, 40, 64, 65, 79, 80, 95];
const ASKED = [...new Set<Factor>([...CHANCES.ill.factors, ...CHANCES.die.factors])];
const runOf = (ctx: LifeContext) => newRun(person(), ctx, 'x', true);

/** Every kind of person of this age and gender by these answers, with how common it is. The shares are read here by themselves. */
function everybody({ numbers }: LifeContext, age: number, gender: Gender): { share: number; known: Known }[] {
  const shareOf = (f: Factor, level: string, education: 'high' | 'middle' | 'low'): number => {
    const groups = groupsAt(FACTORS[f].given, { age, gender, education });
    const of = (l: string) => groups.reduce((sum, g) => sum + numbers[shareId(f, l, g)].mid, 0) / groups.length / 100;
    const others = FACTORS[f].levels.slice(1);
    return others.includes(level as never) ? of(level) : 1 - others.reduce((sum, l) => sum + of(l), 0);
  };
  return FACTORS.education.levels.flatMap((education) =>
    ASKED.filter((f) => f !== 'education').reduce(
      (kinds, f) => kinds.flatMap((k) => FACTORS[f].levels.map((level) => ({ share: k.share * shareOf(f, level, education), known: { ...k.known, [f]: level } }))),
      [{ share: shareOf('education', education, education), known: { age, gender, education } as Known }],
    ),
  );
}

describe('illness and dying together', () => {
  const ctx = testContext('managed', STRONG);
  const run = runOf(ctx);

  it.each(AGES.flatMap((age) => GENDERS.map((gender) => [age, gender] as const)))('%i, %s: as many are ill and die as published, whatever part of the answers is known, and whether or not they said if they are ill', (age, gender) => {
    const kinds = everybody(ctx, age, gender);
    expect(kinds.reduce((sum, k) => sum + k.share, 0)).toBeCloseTo(1, 12);
    const [all, sick] = [deathChance(run, gender, age), illShare(run, gender, age)];
    for (const told of [ASKED, [], ['education'], ['smoking', 'mood'], ASKED.slice(1)] as Factor[][]) {
      const some = (k: Known): Known => ({ age, gender, ...Object.fromEntries(told.map((f) => [f, k[f]])) });
      let [ill, unsaid, said] = [0, 0, 0];
      for (const { share, known } of kinds) {
        const k = some(known);
        // Who is ill goes by all that is so, not only by what was told.
        const p = illNow(run, known);
        ill += share * illNow(run, k);
        unsaid += share * dyingWith(run, k, undefined);
        said += share * (p * dyingWith(run, k, true) + (1 - p) * dyingWith(run, k, false));
      }
      expect(ill / sick, `ill, ${told}`).toBeCloseTo(1, 9);
      expect(unsaid / all, `not said, ${told}`).toBeCloseTo(1, 9);
      expect(said / all, `said, ${told}`).toBeCloseTo(1, 9);
    }
  });

  it('a habit multiplies the risk once, the same for the ill and the well, and the ill die as many times as often as published', () => {
    for (const ill of [true, false]) {
      const base: Known = { age: 50, gender: 'man', education: 'middle', smoking: 'never', alcohol: 'little', sport: 'little', lonely: 'no' };
      const of = (more: Partial<Known>, sick = ill) => dyingWith(run, { ...base, ...more }, sick);
      expect(of({ smoking: 'daily' }) / of({})).toBeCloseTo(2.3, 9);
      expect(of({ lonely: 'yes', alcohol: 'heavy' }) / of({})).toBeCloseTo(1.3 * 1.4, 9);
      expect(of({}, true) / of({}, false)).toBeCloseTo(ctx.numbers['death.illUnder65'].mid, 9);
      // Another number from 80 years.
      const at = (age: number) => of({ age, smoking: 'daily' }) / of({ age });
      expect([at(OLD - 1), at(OLD)]).toEqual([expect.closeTo(2.3, 9), expect.closeTo(1.5, 9)]);
    }
  });

  it('who tells habits that make people ill is ill more often, and dies more often without saying so', () => {
    for (const gender of GENDERS) {
      const [low, high] = [{ education: 'low', mood: 'low', smoking: 'daily' }, { education: 'high', mood: 'fine', smoking: 'never' }].map((k) => ({ age: 55, gender, ...k }) as Known);
      const usual = illShare(run, gender, 55);
      expect(illNow(run, low)).toBeGreaterThan(usual);
      expect(illNow(run, high)).toBeLessThan(usual);
      // Low mood moves illness only; dying moves with it.
      expect(dyingWith(run, { age: 55, gender, mood: 'low' }, undefined)).toBeGreaterThan(deathChance(run, gender, 55));
    }
  });

  it('nobody dies more than surely, and everybody together still as often as published', () => {
    const hard = testContext('managed', { ...STRONG, 'death.man90plus': 700 });
    const sure = runOf(hard);
    const all = deathChance(sure, 'man', 92);
    let [sum, reached] = [0, 0];
    for (const { share, known } of everybody(hard, 92, 'man')) {
      const p = illNow(sure, known);
      const [ill, well] = [dyingWith(sure, known, true), dyingWith(sure, known, false)];
      expect(Math.max(ill, well)).toBeLessThanOrEqual(1);
      reached += +(ill === 1);
      sum += share * (p * ill + (1 - p) * well);
    }
    expect(reached).toBeGreaterThan(0);
    expect(sum / all).toBeCloseTo(1, 9);
  });

  it('without odds it is the published rate and its split, to the last digit', () => {
    const plain = runOf(testContext('managed'));
    const risks = deathRisks(plain, 'woman', 70);
    const known: Known = { age: 70, gender: 'woman', smoking: 'daily', education: 'low' };
    expect([undefined, true, false].map((ill) => dyingWith(plain, known, ill))).toEqual([risks.all, risks.ill, risks.well]);
    expect(illNow(plain, known)).toBe(illShare(plain, 'woman', 70));
  });
});
