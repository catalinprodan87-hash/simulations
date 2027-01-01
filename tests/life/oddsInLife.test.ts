// @vitest-environment node
// Where the odds of factors.ts come into a life: each chance times its factor once, what a life learns on the way, and "Why?".
import { describe, expect, it, vi } from 'vitest';
import type { Year } from '../../src/data/years';
import { optionsIn } from '../../src/life/actions';
import { hundred, liveTo, oddsNow } from '../../src/life/engine';
import { dyingChance, finding, illNow, illnessChance, lossChance, partnerDyingChance, partnerIllnessChance, partnerLossChance, separationChance, studyChance } from '../../src/life/engine/chances';
import { learn } from '../../src/life/engine/money';
import { stateAt } from '../../src/life/engine/run';
import { newRun, type State } from '../../src/life/engine/state';
import { newTrail } from '../../src/life/engine/why';
import { separate, step } from '../../src/life/engine/step';
import { start } from '../../src/life/engine/view';
import type { Start } from '../../src/life/factors';
import { factorOf, type Known } from '../../src/life/odds';
import type { Character, Life, LifeContext } from '../../src/life/types';
import { pathOf } from '../../src/life/worlds';
import { anyone, choicesOf } from './anyone';
import { ODDS, STRONG } from './oddsNumbers';
import { CALM, drawnContext, flatContext, person, testContext } from './testNumbers';

vi.setConfig({ testTimeout: 60_000 });

type Over = NonNullable<Parameters<typeof flatContext>[0]>;
const strong = (over: Over = {}) => flatContext({ ...STRONG, ...over });
/** Odds that make no difference. */
const NO_ODDS = Object.fromEntries(Object.keys(ODDS).map((id) => [id, 1])) as Over;
/** So rare that it happens to nobody here, but there is a chance to look at. */
const RARE = { 'jobLoss.base': 0.001, 'jobLoss.private': 1, 'separation.under40': 0.001, 'separation.over40': 0.001 } as const;
const quiet = (over: Over = {}) => flatContext({ ...STRONG, ...CALM, ...over });
const at = (c: Partial<Character>, ctx: LifeContext, seed = 'x', ordinary = false) => {
  const run = newRun(person(c), ctx, seed, ordinary);
  return { run, s: start(run) };
};
type At = ReturnType<typeof at>;
const couple = { partner: true, partnerPay: 1100, partnerAge: 36 } as const;

/** How many times as likely it is for someone who told this as for the same person who told nothing. */
const times = (chance: (x: At) => number, told: Start, c: Partial<Character> = {}) => chance(at({ ...c, start: told }, strong())) / chance(at(c, strong()));

describe('each chance has its factor, once', () => {
  const { numbers } = strong();
  const f = (chance: Parameters<typeof factorOf>[1], known: Partial<Known>) => factorOf(numbers, chance, { age: 35, gender: 'woman', ...known });

  it('losing the job: schooling, contract and years in it', () => {
    const own = ({ run, s }: At) => lossChance(run, s);
    expect(times(own, { education: 'low', contract: 'temporary', tenure: 0 })).toBeCloseTo(f('loseJob', { education: 'low', contract: 'temporary', tenure: 'under1' }), 9);
    expect([0, 1, 4, 5, 30].map((tenure) => times(own, { tenure }))).toEqual((['under1', '1to4', '1to4', '5plus', '5plus'] as const).map((tenure) => expect.closeTo(f('loseJob', { tenure }), 9)));
    // What it does not hang on.
    expect(times(own, { smoking: 'daily', debts: 0, married: 'no', together: 1 }, couple)).toBe(1);
  });

  it("a partner's: theirs, and not the reader's", () => {
    const of = (chance: Parameters<typeof factorOf>[1], known: Partial<Known>) => factorOf(numbers, chance, { age: 36, ...known });
    expect(times(({ run, s }) => partnerLossChance(run, s), { partnerEducation: 'low', partnerContract: 'temporary', education: 'high', contract: 'self', tenure: 9 }, couple)).toBeCloseTo(of('loseJob', { education: 'low', contract: 'temporary' }), 9);
    expect(times(({ run, s }) => partnerIllnessChance(run, s), { partnerEducation: 'low', education: 'high', smoking: 'daily' }, couple)).toBeCloseTo(of('ill', { education: 'low' }), 9);
    // Where nobody told theirs, the reader's says something about it.
    expect(times(({ run, s }) => partnerIllnessChance(run, s), { education: 'low', smoking: 'daily' }, couple)).toBeCloseTo(of('ill', { livesWith: 'low' }), 9);
    expect(of('ill', { livesWith: 'low' })).toBeGreaterThan(1.02);
    expect(of('ill', { livesWith: 'low' })).toBeLessThan(of('ill', { education: 'low' }));
    const dies = times(({ run, s }) => partnerDyingChance(run, s), { partnerEducation: 'high', smoking: 'daily' }, couple);
    expect(dies).toBe(times(({ run, s }) => partnerDyingChance(run, s), { partnerEducation: 'high' }, couple));
    // A little lower than by schooling alone: with a degree they are also less often ill (oddsDying.test.ts).
    expect(dies / of('die', { education: 'high' })).toBeLessThan(1);
    expect(dies / of('die', { education: 'high' })).toBeGreaterThan(0.85);
  });

  it('finding work: on the pace, so that the chance stays one', () => {
    const c = { work: 'looking', pay: 0, lastWork: 'office' } as const;
    const chance = ({ run, s }: At) => finding(run, s).chance;
    expect(chance(at({ ...c, start: { education: 'low' } }, strong()))).toBeCloseTo((numbers['jobFind.year'].mid / 100) * f('findJob', { education: 'low' }), 9);
    expect(chance(at({ ...c, start: { education: 'high' } }, strong({ 'jobFind.year': 95 })))).toBeCloseTo(0.98, 9);
  });

  it('illness and dying: habits, mood and childhood by the gender of the reader', () => {
    const ill: Start = { education: 'middle', smoking: 'daily', alcohol: 'heavy', sport: 'little', sleep: 'short', mood: 'low', childhood: 'hard' };
    for (const gender of ['woman', 'man', 'other'] as const) {
      expect(times(({ run, s }) => illnessChance(run, s), { ...ill, lonely: 'yes' }, { gender })).toBeCloseTo(factorOf(numbers, 'ill', { age: 35, gender, ...ill } as Known), 9);
      const told: Start = { ...ill, lonely: 'yes' };
      const dies = (sick: boolean | undefined) => {
        const x = at({ gender, start: told, ...(sick === undefined ? {} : { ill: sick }) }, strong());
        return dyingChance(x.run, x.s);
      };
      // Once by these answers: where illness is told, it is that much more than somebody as ill with none of them.
      const fine: Start = { education: 'middle', smoking: 'never', alcohol: 'little', sport: 'little', lonely: 'no' };
      const y = at({ gender, start: fine, ill: true }, strong());
      expect(dies(true) / dyingChance(y.run, y.s)).toBeCloseTo(ODDS['odds.die.smoking.daily'] * ODDS['odds.die.alcohol.heavy'] * ODDS['odds.die.lonely.yes'], 9);
      // Where it is not told, it is as likely as with these answers.
      const sick = illNow(y.run, { age: 35, gender, ...told } as Known);
      expect(dies(undefined)).toBeCloseTo(sick * dies(true)! + (1 - sick) * dies(false)!, 12);
      expect(sick).toBeGreaterThan(illNow(y.run, { age: 35, gender }));
    }
  });

  it('exercise counts once: as an answer, or as what studies say of beginning with it', () => {
    const base = numbers['act.sport.illness'].mid;
    const chance = (told: Start, begins: boolean) => {
      const { run, s } = at({ start: told }, strong());
      s.sport = begins;
      return illnessChance(run, s);
    };
    // Who did not say stays the average, and beginning takes off only what studies call its effect.
    expect(chance({}, true) / chance({}, false)).toBeCloseTo(1 + base / 100, 9);
    expect(chance({ sport: 'little' }, true) / chance({ sport: 'little' }, false)).toBeCloseTo(1 + base / 100, 9);
    // No study was found for what beginning does to dying, so it moves nothing, up or down.
    const dying = (told: Start, begins: boolean) => {
      const { run, s } = at({ start: told }, strong());
      s.sport = begins;
      return dyingChance(run, s);
    };
    for (const told of [{}, { sport: 'little' }, { education: 'high' }] as Start[]) expect(dying(told, true)).toBe(dying(told, false));
    const sport = (told: Start) => optionsIn({ character: person({ start: told }), seed: 'x' }, quiet(), {}, 2026).find((o) => o.id === 'sport')!;
    expect(sport({ sport: 'often' })).toMatchObject({ possible: false, reason: 'You already exercise every week.' });
    expect([sport({ sport: 'little' }).possible, sport({}).possible]).toEqual([true, true]);
  });

  it('separating: the couple, whether one of them is out of work, and debts', () => {
    const chance = ({ run, s }: At) => separationChance(run, s);
    const told: Start = { education: 'middle', married: 'no', together: 3, closeness: 'tense' };
    const usual = numbers['separation.under40'].mid / 100;
    const known = { education: 'middle', married: 'no', together: 'under5', closeness: 'tense' } as const;
    expect(chance(at({ ...couple, start: told }, strong()))).toBeCloseTo(usual * f('separate', { ...known, jobless: 'no' }), 9);
    expect(chance(at({ ...couple, work: 'looking', pay: 0, start: told }, strong()))).toBeCloseTo(usual * f('separate', { ...known, jobless: 'yes' }), 9);
    const x = at({ ...couple, start: told }, strong());
    x.s.partnerOut = true;
    learn(x.run, x.s);
    expect(chance(x)).toBeCloseTo(usual * f('separate', { ...known, jobless: 'yes' }), 9);
    x.s.debts = 'yes';
    expect(chance(x)).toBeCloseTo(usual * f('separate', { ...known, jobless: 'yes', debts: 'yes' }), 9);
  });

  it('separating: a couple of whom neither works or looks for work is not known to have or lack work', () => {
    const retired = { ...couple, work: 'retired', age: 70, partnerAge: 70 } as const;
    const both = at(retired, strong());
    expect([both.s.partnerRetired, both.s.jobless]).toEqual([true, undefined]);
    const usual = numbers['separation.over40'].mid / 100;
    expect(separationChance(both.run, both.s)).toBeCloseTo(usual * factorOf(numbers, 'separate', { age: 70 }), 12);
    // One of them works, or looks: known again.
    expect(at({ ...retired, partnerAge: 50 }, strong()).s.jobless).toBe(false);
    expect(at({ ...retired, age: 50, work: 'office' }, strong()).s.jobless).toBe(false);
    expect(at({ ...retired, age: 50, work: 'looking', pay: 0 }, strong()).s.jobless).toBe(true);
    // Somebody on their own is no couple.
    expect(at({}, strong()).s.jobless).toBe(undefined);
    Object.assign(both.s, { status: 'out', stopped: true });
    learn(both.run, both.s);
    expect(both.s.jobless).toBe(undefined);
  });

  it('a child who goes on to study: the higher education of the two parents, and how they do at school', () => {
    const ctx = quiet({ 'grown.study': 40 });
    const LIVES = 5000;
    const { run } = at({}, ctx);
    const cases: [Start, Known['education'], Known['school']][] = [
      [{ education: 'low', partnerEducation: 'high', school: ['badly', 'well'] }, 'high', 'badly'],
      [{ education: 'middle', partnerEducation: 'low', school: [null, 'badly'] }, 'middle', undefined],
      [{ partnerEducation: 'low', school: ['well', null] }, 'low', 'well'],
      [{}, undefined, undefined],
    ];
    for (const [told, education, school] of cases) {
      const { education: own, partnerEducation: other } = told;
      const expected = studyChance(run, { own, other, two: true }, school);
      // Compared with the higher schooling of any two parents; where only one told theirs, the other's stays open.
      expect(expected).toBeCloseTo(0.4 * factorOf(numbers, 'study', { age: 45, school, ...(own && other ? { education, ofTwo: true } : { ofTwo: own ?? other ?? true }) }), 9);
      let hits = 0;
      for (let k = 0; k < LIVES; k++) {
        const x = at({ ...couple, age: 45, partnerAge: 45, children: [18, 6], start: told }, ctx, `study${k}`);
        step(x.run, x.s, undefined, undefined);
        hits += +(x.s.grown[0].does === 'student');
      }
      expect(Math.abs(hits / LIVES - expected), JSON.stringify(told)).toBeLessThan(4 * Math.sqrt((expected * (1 - expected)) / LIVES));
    }
  });

  it('a child of a reader who lives without a partner is compared with the schooling of one parent, also when a partner comes later', () => {
    const { run, s } = at({ age: 45, children: [18], start: { education: 'low' } }, quiet({ 'grown.study': 40 }));
    expect(s.kids[0]).toMatchObject({ two: false, theirs: undefined });
    const alone = studyChance(run, { own: 'low', other: undefined, two: s.kids[0].two }, undefined);
    expect(alone).toBeCloseTo(0.4 * factorOf(numbers, 'study', { age: 45, education: 'low' }), 9);
    // Of two parents the other one may have more.
    expect(studyChance(run, { own: 'low', other: undefined, two: true }, undefined)).toBeGreaterThan(alone);
    const pair = at({ ...couple, children: [3] }, quiet()).s;
    expect(pair.kids[0].two).toBe(true);
  });

  it('and it happens that often in lives', () => {
    const ctx = strong({ 'jobLoss.base': 4, 'separation.under40': 3, 'illness.30to44': 3 });
    const c = { ...couple, start: { education: 'low', contract: 'temporary', tenure: 2, smoking: 'daily', mood: 'low', married: 'no', closeness: 'tense', together: 2 } } as const;
    const LIVES = 12_000;
    const first = at(c, ctx, 'x', true);
    const expected = { lost: lossChance(first.run, first.s), ill: illnessChance(first.run, first.s), separated: separationChance(first.run, first.s), dead: dyingChance(first.run, first.s) };
    const count = { lost: 0, ill: 0, separated: 0, dead: 0 };
    for (let k = 0; k < LIVES; k++) {
      const { run, s } = at(c, ctx, `often${k}`, true);
      step(run, s, undefined, undefined);
      count.lost += +s.lostJob;
      count.ill += +s.ill;
      count.separated += +s.separated;
      count.dead += +!s.alive;
    }
    // Whose partner died that year did not separate: hardly any at this age.
    for (const what of ['lost', 'ill', 'dead', 'separated'] as const) expect(Math.abs(count[what] / LIVES - expected[what]), what).toBeLessThan(4 * Math.sqrt((expected[what] * (1 - expected[what])) / LIVES) + 0.0005);
  });
});

describe('what a life learns', () => {
  const years = (c: Partial<Character>, ctx: LifeContext, n: number) => {
    const { run, s } = at(c, ctx);
    const seen: State[] = [{ ...s }];
    for (let i = 0; i < n; i++) {
      step(run, s, undefined, undefined);
      seen.push({ ...s });
    }
    return seen;
  };

  it('years in the job pass, and begin again with a new one, whose contract nobody knows', () => {
    const calm = years({ start: { tenure: 3, contract: 'temporary' } }, quiet(), 4);
    expect(calm.map((s) => s.jobYears)).toEqual([3, 4, 5, 6, 7]);
    expect(calm.every((s) => s.contract === 'temporary')).toBe(true);
    for (const told of [{ tenure: 9, contract: 'temporary' }, {}] as const) {
      const again = years({ start: told }, quiet({ 'jobLoss.base': 98, 'jobLoss.private': 1, 'jobFind.year': 98, 'jobFind.later': 98 }), 6).slice(1).filter((s) => s.lostJob && s.status === 'working');
      expect(again.length).toBeGreaterThan(1);
      for (const s of again) expect([s.jobYears, s.contract, s.jobFrom]).toEqual([0, undefined, 'life']);
    }
    // Unknown until a job begins in this life.
    expect(years({}, quiet(), 3).map((s) => s.jobYears)).toEqual([null, null, null, null]);
  });

  it('years nobody told are at least those lived here, for a job of 2026, a partner\'s and a couple; what begins here is known', () => {
    const [ctx, plain] = [quiet(RARE), quiet({ ...RARE, ...NO_ODDS })];
    const { run, s } = at(couple, ctx);
    const usual = newRun(run.c, plain, 'x', false);
    const { numbers } = ctx;
    const jobless = s.jobless ? 'yes' : 'no';
    for (let i = 0; i <= 7; i++) {
      expect([s.jobYears, s.partnerJobYears, s.coupleYears]).toEqual([null, null, null]);
      expect(lossChance(run, s) / lossChance(usual, s)).toBeCloseTo(factorOf(numbers, 'loseJob', { age: s.age, atLeast: i }), 9);
      expect(partnerLossChance(run, s) / partnerLossChance(usual, s)).toBeCloseTo(factorOf(numbers, 'loseJob', { age: s.partnerAge, atLeast: i }), 9);
      expect(separationChance(run, s) / separationChance(usual, s)).toBeCloseTo(factorOf(numbers, 'separate', { age: s.age, jobless, debts: s.debts, atLeast: i }), 9);
      step(run, s, undefined, undefined);
      // Nothing happens to them here.
      expect([s.lostJob, s.separated, s.partnerOut]).toEqual([false, false, false]);
    }
    // A partner met here has a job of which nobody knows the years; it is then at least as old as the couple, whose years are known.
    Object.assign(s, { partnerFrom: s.i - 2, coupleYears: 2 });
    expect(partnerLossChance(run, s) / partnerLossChance(usual, s)).toBeCloseTo(factorOf(numbers, 'loseJob', { age: s.partnerAge, atLeast: 2 }), 9);
    expect(separationChance(run, s) / separationChance(usual, s)).toBeCloseTo(factorOf(numbers, 'separate', { age: s.age, jobless, debts: s.debts, together: 'under5' }), 9);
    // A new job of either is in its first year.
    Object.assign(s, { jobYears: 0, partnerJobYears: 0 });
    for (const chance of [lossChance, partnerLossChance]) expect(chance(run, s) / chance(usual, s)).toBeCloseTo(factorOf(numbers, 'loseJob', { age: chance === lossChance ? s.age : s.partnerAge, tenure: 'under1' }), 9);
  });

  it('"Why?" tells the years seen here as what the life showed, not as an answer', () => {
    const life: Life = { character: person(couple), seed: 'x' };
    const steps = (id: string, year: Year) => oddsNow(life, quiet(RARE), {}, year).find((o) => o.id === id)!.why.steps.filter((w) => /in the job|together/.test(w.what)).map(({ what, from }) => [what, from]);
    expect(steps('loseJob', 2026)).toEqual([]);
    expect(steps('loseJob', 2028)).toEqual([['at least two years in the job', 'life']]);
    expect(steps('partnerLosesJob', 2034)).toEqual([['five years or more in the job', 'life']]);
    expect(steps('separate', 2034)).toEqual([['at least eight years together', 'life']]);
  });

  it('after years without work the first year in a job is a first year, in which it is easier to lose', () => {
    const { run, s } = at({ work: 'looking', lastWork: 'office', pay: 0, start: { education: 'low', tenure: 12, contract: 'permanent' } }, quiet({ 'jobFind.year': 0, 'jobFind.later': 0 }));
    expect([s.jobYears, s.contract]).toEqual([null, undefined]);
    for (let i = 0; i < 4; i++) step(run, s, undefined, undefined);
    expect([s.status, lossChance(run, s)]).toEqual(['out', 0]);
    const find = newRun(run.c, quiet({ 'jobLoss.base': 5, 'jobLoss.private': 1, 'jobFind.later': 98, 'odds.findJob.education.low': 1, 'odds.findJob.education.middle': 1 }), 'x', false);
    step(find, s, undefined, undefined);
    expect([s.status, s.jobYears]).toEqual(['working', 0]);
    expect(lossChance(find, s)).toBeCloseTo(0.05 * factorOf(find.ctx.numbers, 'loseJob', { age: s.age, education: 'low', tenure: 'under1' }), 9);
  });

  it('a partner who leaves takes their answers along, and a new one is unknown, together from none', () => {
    const c = { ...couple, start: { partnerEducation: 'low', partnerContract: 'temporary', partnerIll: true, together: 12, married: 'yes', closeness: 'tense' } } as const;
    const { run, s } = at(c, quiet({ 'ordinary.partnerUnder40': 98, 'ordinary.partnerOver40': 98 }));
    expect([s.partnerIll, s.partnerHealthTold, s.coupleYears]).toEqual([true, true, 12]);
    step(run, s, undefined, undefined);
    expect(s.coupleYears).toBe(13);
    separate(run, s, 36, undefined);
    const unknown = { partnerEducation: undefined, partnerContract: undefined, partnerJobYears: null, partnerHealthTold: false, married: undefined, closeness: undefined };
    expect(s).toMatchObject({ partner: false, partnerIll: false, coupleYears: null, ...unknown });
    for (let i = 0; i < 3 && !s.partner; i++) step(run, s, undefined, undefined);
    expect(s).toMatchObject({ partner: true, partnerIll: false, coupleYears: 0, ...unknown, married: 'no' });
    step(run, s, undefined, undefined);
    expect(s.coupleYears).toBe(1);
  });

  it("a partner's years in a job are known only once it began in this life", () => {
    const { run, s } = at({ ...couple, start: { partnerContract: 'temporary' } }, quiet());
    expect([s.partnerJobYears, s.partnerContract]).toEqual([null, 'temporary']);
    s.partnerOut = true;
    const find = newRun(run.c, quiet({ 'jobFind.year': 98, 'jobFind.later': 98 }), 'x', false);
    step(find, s, undefined, undefined);
    expect([s.partnerOut, s.partnerJobYears, s.partnerContract]).toEqual([false, 0, undefined]);
    step(find, s, undefined, undefined);
    expect(s.partnerJobYears).toBe(1);
  });

  it('a partner who is ill in 2026 is shown so, and dies as often as the ill do', () => {
    const chance = (told: Start) => partnerDyingChance(at({ ...couple, start: told }, strong()).run, at({ ...couple, start: told }, strong()).s);
    expect(chance({ partnerIll: true })).toBeGreaterThan(chance({}));
    expect(chance({ partnerIll: false })).toBeLessThan(chance({}));
    const people = (told: Start) => liveTo({ character: person({ ...couple, start: told }), seed: 'x' }, quiet(), {}, 2026)[0].view.people.find((p) => p.role === 'partner')!;
    expect([people({ partnerIll: true }).ill, people({ partnerIll: false }).ill ?? false]).toEqual([true, false]);
  });

  it('someone who retires has no job to lose, and an answer about a job that they do not have counts for nothing', () => {
    const all = years({ age: 63, start: { tenure: 20, contract: 'permanent', education: 'low' } }, quiet(), 6);
    expect(all.at(-1)!.status).toBe('retired');
    expect(lossChance(newRun(person(), strong(), 'x', false), all.at(-1)!)).toBe(0);
    expect(at({ age: 70, work: 'retired', start: { tenure: 20, contract: 'self' } }, strong()).s).toMatchObject({ jobYears: null, contract: undefined });
  });

  it('whoever ends their studies here has a degree', () => {
    const done = years({ age: 20, work: 'student', pay: 0, home: 'parents', start: { education: 'middle' } }, quiet(), 12);
    expect(done[0].education).toBe('middle');
    expect(done.find((s) => s.status !== 'student')!.education).toBe('high');
  });

  describe('debts they struggle with', () => {
    const ctx = quiet({ 'loan.debtRate': 0, 'cost.inflation': 0, 'loan.debtLimit': 60 });

    it('are those that the money left each month would not pay back in five years', () => {
      // 6,000 in sixty months are 100 a month.
      const level = (left: number, told: Start | undefined, savings = 0) => {
        const { run, s } = at({ savings, ...(told ? { start: told } : {}) }, ctx);
        // A pay that leaves this much.
        const now = liveTo({ character: run.c, seed: 'x' }, ctx, {}, 2026)[0].view.money.left;
        s.pay += left - now;
        learn(run, s);
        return s.debts;
      };
      expect([level(99, { debts: 6000 }), level(101, { debts: 6000 })]).toEqual(['yes', 'no']);
      // What they have saved pays it first; and who owes nothing has none.
      expect([level(1, { debts: 6000 }, 6000), level(1, { debts: 0 }), level(-50, { debts: 0 })]).toEqual(['no', 'no', 'no']);
      // Unknown in 2026 for whoever did not say and owes nothing. A year later the life itself shows that they have none.
      expect(level(-50, undefined)).toBe(undefined);
      expect(years({ savings: 20_000 }, ctx, 2).map((s) => s.debts)).toEqual([undefined, 'no', 'no']);
    });

    it('begin with a debt they cannot pay back and end when it is gone', () => {
      const poor = years({ savings: 0, pay: 350 }, quiet({ 'loan.debtLimit': 6 }), 2);
      expect(poor.map((s) => s.debts)).toEqual([undefined, 'yes', 'yes']);
      expect(poor[1].debtsFrom).toBe('life');
      const back = years({ start: { debts: 100_000 }, savings: 0, pay: 2000, home: 'own' }, ctx, 14);
      expect(back[0]).toMatchObject({ savings: -100_000, debts: 'yes', debtsFrom: 'you' });
      expect(back.at(-1)!).toMatchObject({ debts: 'no', debtsFrom: 'life' });
    });
  });

  it('how lonely they said they are sets where closeness to friends begins', () => {
    const ctx = quiet({ 'friends.start': [40, 55, 70] });
    const level = (told?: Start) => liveTo({ character: person(told ? { start: told } : {}), seed: 'x' }, ctx, {}, 2026)[0].view.levels.friends;
    expect(level({ lonely: 'no' }) - level()).toBeCloseTo(15, 6);
    expect(level() - level({ lonely: 'yes' })).toBeCloseTo(15, 6);
    expect(level({})).toBe(level());
  });
});

describe('"Why?"', () => {
  it('tells the steps: the usual rate, what they told, and what the life and the city brought', () => {
    const ctx = testContext('ai-boom', { ...STRONG, ...CALM, 'jobLoss.base': 10, 'jobLoss.aiPass': 40, 'jobFind.year': 0 });
    const life: Life = { character: person({ start: { education: 'low', contract: 'temporary', tenure: 2 } }), seed: 'why' };
    const { why } = liveTo(life, ctx, {}, 2040).flatMap((r) => r.events).find((e) => e.kind === 'jobLost')!;
    expect(why).toMatchObject({ who: 'employees of 30 to 49', usual: 10 });
    const what = why!.steps.map((x) => x.what);
    expect(what).toEqual(expect.arrayContaining(['a job in the private sector', 'ten classes or fewer at school', 'a temporary contract', 'unemployment this year', 'what machines do in this kind of work']));
    expect(new Set(why!.steps.map((x) => x.from))).toEqual(new Set(['you', 'world']));
  });

  it('says whose schooling it is where a child goes on to study, and never that exercising little was chosen', () => {
    const words = (parents: Parameters<typeof studyChance>[1]) => {
      const why = newTrail();
      studyChance(at({}, strong()).run, parents, undefined, why);
      return why.steps.map((w) => w.what);
    };
    expect(words({ own: 'low', other: 'high', two: true })).toEqual(['a parent with a university degree']);
    expect(words({ own: 'low', other: 'middle', two: true })).toEqual(['parents with high school or a trade at most']);
    expect(words({ own: 'low', other: 'low', two: true })).toEqual(['parents with ten classes or fewer at school']);
    expect(words({ own: undefined, other: 'middle', two: true })).toEqual(['a parent with high school or a trade']);
    expect(words({ own: 'low', other: undefined, two: false })).toEqual(['a parent with ten classes or fewer at school']);
    expect(words({ own: undefined, other: undefined, two: true })).toEqual([]);
    const from = (told: Start) => {
      const { run, s } = at({ start: told }, strong());
      const why = newTrail();
      illnessChance(run, Object.assign(s, { sport: true }), why);
      return why.steps.filter((w) => w.what === 'exercise little').map((w) => w.from);
    };
    expect([from({}), from({ sport: 'little' })]).toEqual([[], ['you']]);
  });

  it('is not made for the 100 lives', () => {
    expect(JSON.stringify(hundred(person({ start: { education: 'low' } }), strong()))).not.toContain('"why"');
  });

  it('of someone who told nothing holds no answer; and every step is short, with no blame in it', () => {
    const words = new Set<string>();
    const ctx = testContext('fractured', STRONG);
    const steps = (life: Life) => liveTo(life, ctx, choicesOf(life, ctx), 2040).flatMap((r) => r.events.flatMap((e) => e.why?.steps ?? []));
    const about = (id: string, x: { refs: readonly object[] }) => x.refs.some((r) => 'number' in r && String(r.number).startsWith(id));
    for (let k = 0; k < 150; k++) {
      const { start: _told, ...plain } = anyone(`words${k}`);
      for (const x of steps({ character: anyone(`words${k}`), seed: `w${k}` })) words.add(x.what);
      // Whether one of a couple is out of work is told by the first questions.
      for (const x of steps({ character: plain, seed: `w${k}` })) if (x.from === 'you') expect(about('odds.', x) && !about('odds.separate.jobless', x), x.what).toBe(false);
    }
    expect(words.size).toBeGreaterThan(25);
    for (const w of words) {
      expect(w.length, w).toBeLessThan(60);
      expect(w).not.toMatch(/fault|because you|should|unfortunately|—|undefined/i);
    }
  });
});

describe('the odds of the year ahead', () => {
  const ctx = testContext('managed', STRONG);

  it('are the ones that the year then draws, from the same steps', () => {
    let seen = 0;
    const kinds = { loseJob: 'jobLost', ill: 'ill', separate: 'separated', partnerLosesJob: 'partnerJobLost', findJob: 'jobFound' } as const;
    for (let k = 0; k < 250; k++) {
      const life: Life = { character: anyone(`odds${k}`), seed: `odds${k}` };
      for (const r of liveTo(life, ctx, {}, 2040).slice(1)) {
        if (!r.events.some((e) => e.why)) continue;
        for (const { id, why } of oddsNow(life, ctx, {}, (r.view.year - 1) as Year)) {
          const event = r.events.find((e) => e.kind === kinds[id] && e.why);
          if (!event) continue;
          expect(event.why, `${life.seed} ${r.view.year} ${id}`).toEqual(why);
          seen++;
        }
      }
    }
    expect(seen).toBeGreaterThan(150);
  });

  it('name only what can happen to them', () => {
    const ids = (c: Partial<Character>, year: Year = 2026) => oddsNow({ character: person(c), seed: 'x' }, ctx, {}, year).map((o) => o.id);
    expect(ids({})).toEqual(['loseJob', 'ill']);
    expect(ids(couple)).toEqual(['loseJob', 'ill', 'separate', 'partnerLosesJob']);
    expect(ids({ partner: true, partnerPay: 0, work: 'looking', pay: 0 })).toEqual(['findJob', 'ill', 'separate']);
    expect(ids({ work: 'retired', age: 70, ill: true })).toEqual([]);
    expect(ids(couple, 2040)).toEqual([]);
    for (const o of oddsNow({ character: person(couple), seed: 'x' }, ctx, {}, 2026)) expect(o.name).toMatch(/^[A-Z][a-z -]+$/);
  });

  it('give away nothing that has not shown itself: with other luck, the same odds', () => {
    const c = { ...couple, savings: 0, start: { education: 'low', debts: 4000, help: true, tenure: 0 } } as const;
    const first = oddsNow({ character: person(c), seed: 'a' }, ctx, {}, 2026);
    for (let k = 0; k < 40; k++) expect(oddsNow({ character: person(c), seed: `other${k}` }, ctx, {}, 2026)).toEqual(first);
  });

  it('give away nothing of a drawn world: they rest on what can be expected of the year, not on what it brings', () => {
    const drawn = drawnContext({ ...STRONG, 'world.recessionRate': 6, 'world.recessionUnemployment': 80, 'world.recessionYears': 2 });
    const seeds = Array.from({ length: 400 }, (_, k) => `w${k}`);
    const begins = (s: string) => pathOf(drawn, s).recession.begins;
    const calm = seeds.filter((s) => !begins(s).slice(0, 6).some(Boolean));
    const [hit, spared] = [calm.find((s) => begins(s)[6])!, calm.find((s) => !begins(s)[6])!];
    const life = (world: string): Life => ({ character: person(couple), seed: 'x', world });
    // The two have been alike up to 2031; one of them has a recession in 2032.
    const same = life(hit);
    const { run, state } = stateAt(same, drawn, {}, 2031);
    const told = oddsNow(same, drawn, {}, 2031).find((o) => o.id === 'loseJob')!;
    expect(told.why.chance).toBeCloseTo(100 * lossChance(run.soon!, state), 9);
    expect(told.why.chance).toBeLessThan(100 * lossChance(run, state) * 0.95);
    // It is also what the screen of that year says, and the steps multiply up to it.
    expect(told.why.chance).toBeCloseTo(liveTo(same, drawn, {}, 2031).at(-1)!.view.work.lossRisk!, 9);
    expect(told.why.steps.reduce((p, x) => p * x.times, told.why.usual)).toBeCloseTo(told.why.chance, 9);
    for (const year of [2026, 2031] as const) expect(oddsNow(life(hit), drawn, {}, year)).toEqual(oddsNow(life(spared), drawn, {}, year));
  });
});

describe('looking for a better-paid job and finding none', () => {
  it('says nothing about pay going on when the old job is lost that year', () => {
    const texts = (over: Over) => liveTo({ character: person(), seed: 'x' }, quiet({ 'act.raise.works': 0, 'jobFind.year': 0, ...over }), { 2026: 'raise' }, 2027)[1].events.map((e) => e.text);
    const lost = texts({ 'jobLoss.base': 98, 'jobLoss.private': 1 });
    expect(lost.slice(0, 2)).toEqual(['You look for a better-paid job and find none.', expect.stringMatching(/^You lose your job/)]);
    expect(texts({})[0]).toMatch(/^You look for a better-paid job and find none this year; pay in your old job goes on, now about €/);
  });
});
