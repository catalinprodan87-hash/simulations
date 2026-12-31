/*
 * The part of the balance report about the chains of release 5: whether every chance still averages its published rate, and what long
 * chains of luck come to, beside real shares for Romania. It only counts: nothing here judges a result or changes a rule.
 */
import { CHANCES, EDUCATIONS, type Chance, type Education } from '../src/life/factors';
import { deathChance, deathRisks, dyingChance, finding, illShare, illnessChance, lossChance, separationChance, studyChance } from '../src/life/engine/chances';
import { CHILD_GROWN, LAST, newRun, type Run, type State } from '../src/life/engine/state';
import { step } from '../src/life/engine/step';
import { start } from '../src/life/engine/view';
import { chanceOf } from '../src/life/odds';
import { pathOf, worldOf } from '../src/life/worlds';
import type { Character, LifeContext, LifeNumbers } from '../src/life/types';

/** The same numbers with every answer counting for nothing: a chance worked out with these is the published rate of that year's world. */
export const unmoved = (numbers: LifeNumbers): LifeNumbers =>
  Object.fromEntries(Object.entries(numbers).map(([id, n]) => [id, id.startsWith('odds.') ? { ...n, low: 1, mid: 1, high: 1 } : n])) as LifeNumbers;

export const BANDS = ['under 35', '35 to 54', '55 and over'] as const;
const bandOf = (age: number) => (age < 35 ? 0 : age < 55 ? 1 : 2);

/** `chance`: the chances of those years added up; `published`: the same with no answer counted. Their ratio is what matters. */
type Sum = { cases: number; chance: number; published: number };
const sum = (): Sum => ({ cases: 0, chance: 0, published: 0 });
type Sums = Record<Chance, Sum[]>;
const sums = () => Object.fromEntries((Object.keys(CHANCES) as Chance[]).map((c) => [c, BANDS.map(sum)])) as Sums;

const add = (to: Sum[], age: number, chance: number, published: number) => {
  if (!(published > 0)) return;
  const s = to[bandOf(age)];
  s.cases++;
  s.chance += chance;
  s.published += published;
};

export type Count = { hits: number; cases: number };
const count = (): Count => ({ hits: 0, cases: 0 });
const tally = (c: Count, hit: boolean) => {
  c.cases++;
  if (hit) c.hits++;
};

export type Chains = {
  /** In 2026 only, and over all the years lived. */
  atStart: Sums;
  lived: Sums;
  /** Years 2027 to 2040 of everyone: owes money beyond a home loan; struggles with a debt; lives on less than the basic costs. */
  owes: Count;
  struggles: Count;
  short: Count;
  /** Lives that reach 2040: owed money three years in a row or more, at some time. */
  longDebt: Count;
  /** Lives that had a job in 2026, were under 50 and reach 2040: lost a job once or more, twice or more, three times or more. */
  lost: [Count, Count, Count];
  /** One year to the next: with a job, then out of work and looking; out of work, then with a job. */
  toOut: Count;
  toWork: Count;
  /** Years with a child under 18 at home: no partner; no partner and not in the parents' home. In 2026 and after. */
  lone: Record<'start' | 'later', { alone: Count; ownHome: Count }>;
  /** Couples: how many times the usual chance of separating, on average, in years of each kind. */
  apart: Record<'lostJob' | 'noLostJob' | 'fellIll' | 'notFellIll', Sum>;
  /** Long-lasting illness by schooling, at 45 to 64, in the years after 2026. */
  ill: Record<Education, Count>;
};

const counts = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, count()])) as Record<K, Count>;
const emptyChains = (): Chains => ({
  atStart: sums(), lived: sums(), owes: count(), struggles: count(), short: count(), longDebt: count(), lost: [count(), count(), count()], toOut: count(), toWork: count(),
  lone: { start: { alone: count(), ownHome: count() }, later: { alone: count(), ownHome: count() } },
  apart: { lostJob: sum(), noLostJob: sum(), fellIll: sum(), notFellIll: sum() },
  ill: counts(EDUCATIONS),
});

const higher = (a: Education | undefined, b: Education | undefined) => (a === undefined ? b : b === undefined ? a : EDUCATIONS[Math.min(EDUCATIONS.indexOf(a), EDUCATIONS.indexOf(b))]);

/** Each chance of the coming year, as the game works it out and with no answer counted. */
function chancesOf(run: Run, plain: Run, s: State, into: Sums) {
  if (s.status === 'working') add(into.loseJob, s.age, lossChance(run, s), lossChance(plain, s));
  if (s.status === 'out' && !s.stopped) add(into.findJob, s.age, finding(run, s).chance, finding(plain, s).chance);
  if (!s.ill) add(into.ill, s.age, illnessChance(run, s), illnessChance(plain, s));
  // Against the published rate itself: what an illness does to it is part of what the answers move.
  add(into.die, s.age, dyingChance(run, s), deathChance(run, run.c.gender, s.age));
  if (s.partner) add(into.separate, s.age, separationChance(run, s), separationChance(plain, s));
  for (const k of [...s.kids, ...s.away]) {
    if (k.age !== CHILD_GROWN - 1) continue;
    add(into.study, s.age, studyChance(run, higher(s.education, k.theirs), k.school), studyChance(plain, higher(s.education, k.theirs), k.school));
  }
}

/** `lives` 0: the chances of 2026 only. */
export function chainsOf(people: readonly Character[], ctx: LifeContext, lives: number): Chains {
  const all = emptyChains();
  const numbers = unmoved(ctx.numbers);
  people.forEach((c, who) => {
    for (let k = 0; k < Math.max(1, lives); k++) {
      const run = newRun(c, ctx, `report${who}-${k}`, true);
      const plain: Run = { ...run, ctx: { ...run.ctx, numbers } };
      const s = start(run);
      const working = s.status === 'working' && s.age < 50;
      let [owing, longest, losses, lostLately, illLately] = [0, 0, 0, 0, 0];
      const household = (when: 'start' | 'later') => {
        if (!s.kids.some((kid) => kid.age < 18)) return;
        tally(all.lone[when].alone, !s.partner);
        tally(all.lone[when].ownHome, !s.partner && s.tenure !== 'parents');
      };
      household('start');
      chancesOf(run, plain, s, all.atStart);
      if (lives === 0) continue;
      while (s.alive && s.i < LAST) {
        chancesOf(run, plain, s, all.lived);
        if (s.partner) {
          const times = separationChance(run, s);
          const usual = separationChance(plain, s);
          for (const kind of [lostLately > 0 ? 'lostJob' : 'noLostJob', illLately > 0 ? 'fellIll' : 'notFellIll'] as const) {
            all.apart[kind].cases++;
            all.apart[kind].chance += times;
            all.apart[kind].published += usual;
          }
        }
        const before = { status: s.status, ill: s.ill, abroad: s.abroad };
        s.lostJob = s.separated = false;
        step(run, s, undefined, undefined);
        if (!s.alive) break;
        // A job lost and found again within the year counts too.
        if (s.lostJob) losses++;
        lostLately = s.lostJob ? 3 : lostLately - 1;
        illLately = s.ill && !before.ill ? 3 : illLately - 1;
        // A move abroad or back is left out: the job that ends with it is not lost.
        const stayed = before.abroad === s.abroad;
        if (stayed && before.status === 'working' && s.status !== 'retired') tally(all.toOut, s.status === 'out' && !s.stopped && !s.leftForCare);
        if (stayed && before.status === 'out' && s.status !== 'retired') tally(all.toWork, s.status === 'working');
        const owes = s.savings < -5;
        owing = owes ? owing + 1 : 0;
        longest = Math.max(longest, owing);
        tally(all.owes, owes);
        tally(all.struggles, s.debts === 'yes');
        tally(all.short, s.short);
        household('later');
        if (s.age >= 45 && s.age < 65 && s.education) tally(all.ill[s.education], s.ill);
      }
      if (!s.alive) continue;
      tally(all.longDebt, longest >= 3);
      if (working) all.lost.forEach((c, n) => tally(c, losses > n));
    }
  });
  return all;
}

/**
 * Years left at 30, and the share with a long-lasting illness from 45 to 64 (%), by schooling, as the game's own chances give them for someone who told only their schooling and whether they are ill:
 * the share who are ill grows by the chance of falling ill with that schooling, and each group dies at its own rate. The city's air of 2026.
 */
export function byChances(ctx: LifeContext, gender: 'woman' | 'man', education: Education): { years: number; ill: number } {
  const run = newRun({ gender, age: 30, work: 'office', pay: 1000, partner: false, partnerPay: 0, children: [], place: 'titan', home: 'own', savings: 0, matters: ['health'] }, ctx, 'years', true);
  const known = (age: number) => ({ age, gender, education });
  // The usual yearly chance at this age, read from the shares it adds up to.
  const usual = (age: number) => {
    const [a, b] = [illShare(run, gender, age), illShare(run, gender, age + 1)];
    return (b - a) / (1 - a);
  };
  let ill = illShare(run, gender, 16);
  for (let age = 16; age < 30; age++) ill += (1 - ill) * chanceOf(ctx.numbers, 'ill', known(age), usual(age));
  let [alive, years, middleAged, middleIll] = [1, 0, 0, 0];
  for (let age = 30; age < 109 && alive > 1e-6; age++) {
    const risks = deathRisks(run, gender, age);
    const well = chanceOf(ctx.numbers, 'die', known(age), risks.well);
    const sick = chanceOf(ctx.numbers, 'die', known(age), risks.ill);
    if (age >= 45 && age < 65) {
      middleAged += alive;
      middleIll += alive * ill;
    }
    const died = (1 - ill) * well + ill * sick;
    years += alive * (1 - died / 2);
    alive *= 1 - died;
    const still = ill * (1 - sick);
    const rest = (1 - ill) * (1 - well);
    ill = (still + rest * chanceOf(ctx.numbers, 'ill', known(age), usual(age))) / (still + rest);
  }
  return { years, ill: (100 * middleIll) / middleAged };
}

export type Worlds = { worlds: number; recession: number; falls: number; energy: number };

/** Of `count` drawn worlds: with a recession after 2026, with a year in which output per person falls, and with an energy crisis. */
export function worldsOf(ctx: LifeContext, count: number): Worlds {
  const out = { worlds: count, recession: 0, falls: 0, energy: 0 };
  for (let k = 0; k < count; k++) {
    const path = pathOf(ctx, `world${k}`);
    const gdp = worldOf(ctx, path).gdpPerPerson;
    out.recession += +path.recession.begins.some(Boolean);
    out.energy += +path.energy.begins.some(Boolean);
    out.falls += +gdp.some((v, i) => i > 0 && v < gdp[i - 1]);
  }
  return out;
}

