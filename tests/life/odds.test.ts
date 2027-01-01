// @vitest-environment node
// The factor that makes one person's odds differ from another's: over everybody of an age the published rate has to come back.
import { describe, expect, it, vi } from 'vitest';
import { CHANCES, FACTORS, type Chance, type Factor } from '../../src/life/factors';
import { luck } from '../../src/life/luck';
import { chanceOf, dyingOf, factorOf, factorSteps, type Known } from '../../src/life/odds';
import type { Gender, LifeNumbers } from '../../src/life/types';
import { ODDS, OF_CHILDREN, STRONG, WEDDINGS, childFrom, drawnFrom, higher, unmarriedWith } from './oddsNumbers';
import { testContext } from './testNumbers';

vi.setConfig({ testTimeout: 60_000 });

const { numbers } = testContext('managed', { ...STRONG, ...WEDDINGS });
const ALL = Object.keys(CHANCES) as Chance[];
const GENDERS: Gender[] = ['woman', 'man', 'other'];
const AGES = [28, 45, 70];
const at = (known: Partial<Known>): Known => ({ age: 45, gender: 'woman', ...known });
/** What is left of the answers when only some are given. */
const only = (known: Known, keep: (f: Factor, k: number) => boolean): Known =>
  Object.fromEntries(Object.entries(known).filter(([f]) => f === 'age' || f === 'gender' || f === 'ofTwo' || keep(f as Factor, Object.keys(FACTORS).indexOf(f)))) as Known;

describe('over everybody', () => {
  it('every chance is the published one when every kind of person is counted by their share, whatever part of the answers is known', () => {
    /** Every combination of levels of the first factors of a chance, with its probability. */
    const everybody = (chance: Chance, asked: readonly Factor[], age: number, gender: Gender) => {
      const share = (id: string) => numbers[id as keyof LifeNumbers].mid / 100;
      const band = age < 35 ? '.under35' : age < 55 ? '.35to54' : '.55plus';
      const p = (f: Factor, level: string, e: string): number => {
        const { given, levels } = FACTORS[f];
        const sexes = gender === 'other' ? ['.woman', '.man'] : [`.${gender}`];
        const groups = {
          none: [''], age: [f === 'education' && chance === 'loseJob' ? `${band}.working` : band], education: [`.${e}`], ageEducation: [`${band}.${e}`],
          genderEducation: sexes.map((g) => `${g}.${e}`), ageGenderEducation: sexes.map((g) => `${band}${g}.${e}`),
        }[given];
        const of = (l: string) => groups.reduce((sum, g) => sum + share(`share.${f}.${l}${g}`), 0) / groups.length;
        return level === levels[0] ? 1 - levels.slice(1).reduce((sum, l) => sum + of(l), 0) : of(level);
      };
      // A child has one parent or two, of whom the higher schooling counts.
      const { levels } = FACTORS.education;
      const alone = levels.map((e) => p('education', e, e));
      const homes: { part: number; known: Partial<Known>; by: number[] }[] = OF_CHILDREN.includes(chance)
        ? [
            { part: share('share.home.parted'), known: {}, by: alone },
            { part: 1 - share('share.home.parted'), known: { ofTwo: true }, by: levels.map((e, l) => share('couple.sameSchooling') * alone[l] + (1 - share('couple.sameSchooling')) * alone.reduce((sum, a, j) => sum + alone.reduce((s, b, k) => s + (higher(levels[j], levels[k]) === e ? a * b : 0), 0), 0)) },
          ]
        : [{ part: 1, known: {}, by: alone }];
      let total = 0;
      for (const home of homes) for (const education of levels) {
        const walk = (k: number, weight: number, known: Known): number => {
          const f = asked[k];
          if (!f) return weight * factorOf(numbers, chance, known);
          if (f === 'education') return walk(k + 1, weight, { ...known, education });
          // The years together go with being married or not: how common they are among these couples.
          const among = (level: string) => {
            if (f !== 'together' || !known.married) return 1;
            const no = unmarriedWith(level, AGES.indexOf(age)) / 100;
            return (known.married === 'no' ? no : 1 - no) / p('married', known.married, education);
          };
          return FACTORS[f].levels.reduce((sum, level) => sum + walk(k + 1, weight * p(f, level, education) * among(level), { ...known, [f]: level }), 0);
        };
        total += walk(0, home.part * home.by[levels.indexOf(education)], { age, gender, ...home.known });
      }
      return total;
    };
    for (const chance of ALL)
      for (const age of AGES)
        for (const gender of GENDERS) {
          const { factors } = CHANCES[chance];
          for (const asked of [factors, factors.slice(1), factors.slice(0, 2), factors.slice(-1)]) expect(everybody(chance, asked, age, gender), `${chance} ${asked}`).toBeCloseTo(1, 9);
        }
  });
});

describe('a partner of whom only the schooling of the other one is known', () => {
  const like = numbers['couple.sameSchooling'].mid / 100;
  const { levels } = FACTORS.education;
  const sharesAt = (age: number, work: string) => {
    const [middle, low] = levels.slice(1).map((l) => numbers[`share.education.${l}.${age < 35 ? 'under35' : age < 55 ? '35to54' : '55plus'}${work}` as keyof LifeNumbers].mid / 100);
    return [1 - middle - low, middle, low];
  };
  /** Theirs is the same for a part of all couples, and anybody's for the others. */
  const theirs = (shares: number[], own: number) => shares.map((v, e) => like * +(e === own) + (1 - like) * v);

  it('is somewhere between the two: as alike as the number says, and over all couples the chance stays the published one', () => {
    for (const chance of ['loseJob', 'findJob', 'ill', 'die'] as const) for (const age of AGES) {
      const shares = sharesAt(age, chance === 'loseJob' ? '.working' : '');
      const of = (known: Partial<Known>) => factorOf(numbers, chance, { age, ...known });
      const by = levels.map((livesWith) => of({ livesWith }));
      levels.forEach((_, own) => expect(by[own], `${chance} ${age} ${own}`).toBeCloseTo(theirs(shares, own).reduce((sum, v, e) => sum + v * of({ education: levels[e] }), 0), 9));
      expect(shares.reduce((sum, v, own) => sum + v * by[own], 0)).toBeCloseTo(1, 9);
      expect(new Set(by.map((v) => v.toFixed(6))).size).toBe(3);
      // What is known of them counts alone.
      if (chance !== 'loseJob') expect(chanceOf(numbers, chance, { age, livesWith: 'low' }, 0.9, 0.95)).toBeLessThanOrEqual(0.95);
    }
  });

  it('the same for dying, where illness counts too', () => {
    const dying = { all: 0.02, ill: 0.3, times: 3 };
    for (const ill of [undefined, true, false]) {
      const of = (known: Partial<Known>) => dyingOf(numbers, { age: 70, ...known }, ill, dying);
      const shares = sharesAt(70, '');
      const by = levels.map((livesWith) => of({ livesWith }));
      expect(by[2]).toBeGreaterThan(by[0]);
      if (ill === undefined) {
        levels.forEach((_, own) => expect(by[own]).toBeCloseTo(theirs(shares, own).reduce((sum, v, e) => sum + v * of({ education: levels[e] }), 0), 9));
        expect(shares.reduce((sum, v, own) => sum + v * by[own], 0)).toBeCloseTo(0.02, 9);
      }
    }
  });
});

describe('the factor', () => {
  it('is 1 for whoever told nothing, and with the neutral numbers for everybody', () => {
    const neutral = testContext('managed').numbers;
    for (const chance of ALL)
      for (const age of AGES) {
        expect(factorOf(numbers, chance, { age })).toBe(1);
        expect(factorOf(neutral, chance, drawnFrom('x', age, 'man'))).toBe(1);
      }
  });

  it('moves the way the numbers say: schooling, years in the job, the contract, and each other one', () => {
    const f = (chance: Chance, known: Partial<Known>) => factorOf(numbers, chance, at(known));
    expect(f('loseJob', { education: 'high' })).toBeLessThan(f('loseJob', { education: 'middle' }));
    expect(f('loseJob', { education: 'middle' })).toBeLessThan(f('loseJob', { education: 'low' }));
    expect(f('loseJob', { tenure: '5plus' })).toBeLessThan(f('loseJob', { tenure: '1to4' }));
    expect(f('loseJob', { tenure: '1to4' })).toBeLessThan(f('loseJob', { tenure: 'under1' }));
    expect(f('loseJob', { contract: 'permanent' })).toBeLessThan(f('loseJob', { contract: 'temporary' }));
    expect(f('findJob', { education: 'high' })).toBeGreaterThan(f('findJob', { education: 'low' }));
    // With everything else known, two people who differ in one answer differ by its relative risk, and by nothing else: once, not twice.
    for (const chance of ALL) {
      const base = Object.fromEntries(CHANCES[chance].factors.map((x) => [x, FACTORS[x].levels[0]]));
      for (const factor of CHANCES[chance].factors)
        for (const level of FACTORS[factor].levels.slice(1)) {
          const ratio = f(chance, { ...base, [factor]: level }) / f(chance, base);
          expect(ratio, `${chance} ${factor} ${level}`).toBeCloseTo((ODDS as Record<string, number>)[`odds.${chance}.${factor}.${level}`] ?? (ODDS as Record<string, number>)[`odds.${chance}.${factor}.${level}.woman`], 9);
        }
    }
  });

  it('an answer says something about an education that is not known, and nothing when it is', () => {
    // Exactly: P(education | hard childhood) times what each education brings, compared with the average.
    const [high, middle, low] = [0.35, 0.48, 0.17];
    const rest = (e: number) => {
      const known = (['high', 'middle', 'low'] as const)[e];
      return factorOf(numbers, 'ill', at({ education: known, childhood: 'hard' }));
    };
    const weights = [high * 0.12, middle * 0.28, low * 0.55];
    const expected = weights.reduce((sum, w, e) => sum + w * rest(e), 0) / weights.reduce((a, b) => a + b);
    expect(factorOf(numbers, 'ill', at({ childhood: 'hard' }))).toBeCloseTo(expected, 9);
    // More than its own relative risk: those who grew up poor more often have little schooling.
    expect(factorOf(numbers, 'ill', at({ childhood: 'hard' })) / factorOf(numbers, 'ill', at({ childhood: 'fine' }))).toBeGreaterThan(1.25);
  });

  it('leaves out what is not listed for a chance, and follows age and gender where the shares do', () => {
    expect(factorOf(numbers, 'loseJob', at({ smoking: 'daily', debts: 'yes' }))).toBe(1);
    // More men smoke, so a man who smokes is nearer to the average of men than a woman who does is to that of women.
    expect(factorOf(numbers, 'die', at({ smoking: 'daily', gender: 'man' }))).toBeLessThan(factorOf(numbers, 'die', at({ smoking: 'daily', gender: 'woman' })));
    expect(factorOf(numbers, 'loseJob', at({ tenure: 'under1', age: 28 }))).toBeLessThan(factorOf(numbers, 'loseJob', at({ tenure: 'under1', age: 60 })));
    // Left out is as for another gender.
    expect(factorOf(numbers, 'die', { age: 45, smoking: 'daily' })).toBe(factorOf(numbers, 'die', { age: 45, gender: 'other', smoking: 'daily' }));
  });

  it('years nobody knows, but of which some were seen here, leave only what fits them: a job held for 3 years is no first year', () => {
    // By hand, at 40 in a job: 58% five years or more, 30% one to four (7.5% for each of the years), 12% less than one.
    const by = (left: number[]) => (left[0] * 1 + left[1] * 1.8 + left[2] * 3.6) / (left[0] + left[1] + left[2]);
    const all = by([0.58, 0.3, 0.12]);
    const job = [0, 1, 2, 3, 4, 5, 20].map((atLeast) => factorOf(numbers, 'loseJob', { age: 40, atLeast }));
    expect(job).toEqual([1, by([0.58, 0.3, 0]) / all, by([0.58, 0.225, 0]) / all, by([0.58, 0.15, 0]) / all, by([0.58, 0.075, 0]) / all, 1 / all, 1 / all].map((v) => expect.closeTo(v, 9)));
    expect(job[5]).toBeCloseTo(factorOf(numbers, 'loseJob', { age: 40, tenure: '5plus' }), 12);
    // A couple under 35: 60% under five years (12% a year), 35% five to fourteen (3.5% a year), 5% more.
    // Unmarried ones part 2.2 times as often, and there are more of them in the first five years.
    const lifted = (level: string) => 1 + (1.2 * unmarriedWith(level, 0)) / 100;
    const two = (left: number[]) => left[0] * 1 * lifted('15plus') + left[1] * 1.6 * lifted('5to14') + left[2] * 2.4 * lifted('under5');
    const couple = (atLeast: number) => factorOf(numbers, 'separate', { age: 30, atLeast });
    expect(couple(2)).toBeCloseTo(two([0.05, 0.35, 0.36]) / 0.76 / two([0.05, 0.35, 0.6]), 9);
    expect(couple(7)).toBeCloseTo(two([0.05, 0.28, 0]) / 0.33 / two([0.05, 0.35, 0.6]), 9);
    expect(couple(15)).toBeCloseTo(factorOf(numbers, 'separate', { age: 30, together: '15plus' }), 12);
    // Whoever knows the years needs no guess, and the other chances have no years.
    expect(factorOf(numbers, 'loseJob', { age: 40, tenure: 'under1', atLeast: 3 })).toBe(factorOf(numbers, 'loseJob', { age: 40, tenure: 'under1' }));
    expect(factorOf(numbers, 'ill', at({ education: 'low', atLeast: 3 }))).toBe(factorOf(numbers, 'ill', at({ education: 'low' })));
  });

  it('it is the average of those whose years are known: over everybody it stays the usual chance, also at the limit', () => {
    const YEARS = { under1: [0, 1], '1to4': [1, 5], '5plus': [5, 30], under5: [0, 5], '5to14': [5, 15], '15plus': [15, 40] } as const;
    for (const [chance, f] of [['loseJob', 'tenure'], ['separate', 'together']] as const)
      for (const [usual, limit] of [[0.02, 0.98], [0.6, 0.98]]) {
        const people = Array.from({ length: 20_000 }, (_, k) => drawnFrom(`least${k}`, 30, 'woman', chance === 'loseJob', CHANCES[chance].factors)).map((p, k) => {
          const [from, to] = YEARS[p[f]!];
          return { p, years: from + Math.floor(luck(`${k}`, 'years', 2026) * (to - from)) };
        });
        for (const atLeast of [1, 3, 8]) {
          const those = people.filter((x) => x.years >= atLeast);
          const known = those.map(({ p }) => chanceOf(numbers, chance, p, usual, limit));
          const mean = known.reduce((a, b) => a + b) / known.length;
          const error = Math.sqrt(known.reduce((sum, v) => sum + (v - mean) ** 2, 0)) / known.length;
          expect(Math.abs(chanceOf(numbers, chance, { age: 30, gender: 'woman', atLeast }, usual, limit) - mean), `${chance} ${usual} ${atLeast}`).toBeLessThan(4 * error + 1e-9);
        }
      }
  });

  it('still says something where the shares know nobody with such an answer', () => {
    const none = testContext('managed', { ...STRONG, 'share.married.no.35to54': 0, 'share.debts.yes.high': 0, 'share.debts.yes.middle': 0, 'share.debts.yes.low': 0 }).numbers;
    expect(factorOf(none, 'separate', at({ married: 'no' }))).toBeCloseTo(2.2, 6);
    for (const chance of ALL) for (const education of [undefined, 'low'] as const) expect(factorOf(none, chance, at({ education, debts: 'yes', married: 'no' }))).toBeGreaterThan(0);
  });

  it('takes the risk of the own gender where women and men have one each, and the average of the two for another gender', () => {
    const low = (gender: Gender) => factorOf(numbers, 'die', at({ gender, education: 'low' })) / factorOf(numbers, 'die', at({ gender, education: 'high' }));
    const plain = testContext('managed', { 'odds.die.education.low.woman': 1.5, 'odds.die.education.low.man': 2.5 }).numbers;
    const alone = (gender: Gender) => factorOf(plain, 'die', at({ gender, education: 'low' })) / factorOf(plain, 'die', at({ gender, education: 'high' }));
    expect([alone('woman'), alone('man'), alone('other')]).toEqual([expect.closeTo(1.5, 9), expect.closeTo(2.5, 9), expect.closeTo(2, 9)]);
    expect(low('man')).toBeGreaterThan(low('woman'));
    const ids = (gender: Gender) => factorSteps(numbers, 'die', at({ gender, education: 'low' }))[0].ids.filter((id) => id.startsWith('odds.'));
    expect(ids('man')).toEqual(['odds.die.education.middle.man', 'odds.die.education.low.man']);
    expect(ids('other')).toHaveLength(4);
  });

  it('a chance that would pass its limit stops there, and the surplus goes to the others: on average it stays the usual one', () => {
    let reached = 0;
    for (const chance of ALL) {
      const factors: readonly Factor[] = CHANCES[chance].factors;
      for (const [usual, limit] of [[0.02, 1], [0.24, 1], [0.65, 1], [0.6, 0.98], [0.9, 0.98]]) {
        const drawn = (tag: string, many: number) => Array.from({ length: many }, (_, k) => (OF_CHILDREN.includes(chance) ? childFrom(`${tag}${k}`, 70, GENDERS[k % 3], factors).known : drawnFrom(`${tag}${k}`, 70, GENDERS[k % 3], chance === 'loseJob', factors)));
        const people = drawn('limit', 8000);
        for (const keep of [() => true, (f: Factor) => f !== 'education']) {
          const off = (group: Known[]) => {
            const all = group.map((p) => chanceOf(numbers, chance, only(p, keep), usual, limit));
            expect(all.every((v) => v >= 0 && v <= limit + 1e-12)).toBe(true);
            reached += +all.some((v) => v >= limit - 1e-9);
            return [Math.abs(all.reduce((a, b) => a + b) / all.length - usual), (4 * Math.sqrt(all.reduce((sum, v) => sum + (v - usual) ** 2, 0))) / all.length + 1e-9];
          };
          let [far, allowed] = off(people);
          // So far off by luck about once in all these comparisons. Three times as many other people tell luck from a fault.
          if (far >= allowed) [far, allowed] = off(drawn('again', 24_000));
          expect(far, `${chance} ${usual}`).toBeLessThan(allowed);
        }
        expect(chanceOf(numbers, chance, { age: 70 }, usual, limit)).toBeCloseTo(usual, 9);
      }
    }
    expect(reached).toBeGreaterThan(5);
    // Below the limit it is the factor and nothing else; at it or above, the limit.
    const known = at({ education: 'low', smoking: 'daily' });
    expect(chanceOf(numbers, 'die', known, 0.01)).toBe(0.01 * factorOf(numbers, 'die', known));
    expect([chanceOf(numbers, 'die', known, 1.2), chanceOf(numbers, 'die', known, 0)]).toEqual([1, 0]);
  });

  it('told step by step it is the same factor, with the numbers behind each step', () => {
    for (let k = 0; k < 300; k++) {
      const known = only(drawnFrom(`steps${k}`, AGES[k % 3], GENDERS[k % 2]), (_, n) => luck(`${k}`, `tells${n}`, 2026) < 0.7);
      for (const chance of ALL) {
        const steps = factorSteps(numbers, chance, known);
        expect(steps.map((s) => s.factor)).toEqual(CHANCES[chance].factors.filter((f) => known[f] !== undefined));
        expect(steps.reduce((product, s) => product * s.times, 1)).toBeCloseTo(factorOf(numbers, chance, known), 9);
        for (const s of steps) expect(s.ids.length > 0 && s.ids.every((id) => id in numbers), s.factor).toBe(true);
      }
    }
    // Years that are only partly known are a step too, and none while nothing is.
    const least = (atLeast: number) => factorSteps(numbers, 'loseJob', { age: 40, education: 'low', atLeast });
    expect([0, 1, 3, 9].map((y) => least(y).map((s) => s.what))).toEqual([['ten classes or fewer at school'], ...['at least one year in the job', 'at least three years in the job', 'five years or more in the job'].map((t) => ['ten classes or fewer at school', t])]);
    expect(factorSteps(numbers, 'separate', { age: 30, atLeast: 6 }).map((s) => s.what)).toEqual(['at least six years together']);
    expect(least(3).reduce((product, s) => product * s.times, 1)).toBeCloseTo(factorOf(numbers, 'loseJob', { age: 40, education: 'low', atLeast: 3 }), 9);
    const { ids } = factorSteps(numbers, 'die', at({ education: 'low', smoking: 'daily', gender: 'man' }))[1];
    expect(ids).toEqual(['odds.die.smoking.stopped', 'odds.die.smoking.daily', 'share.smoking.stopped.35to54.man.low', 'share.smoking.daily.35to54.man.low']);
  });
});
