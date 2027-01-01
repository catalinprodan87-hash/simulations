/*
 * What the balance report counts of release 6: how couples get on and whether they marry or part, how children do at school, who feels
 * low and who has hardly any money beyond the basics. Nothing here judges a result: it only counts, beside what was published for the same people.
 */
import { EDUCATIONS, type Education } from '../src/life/factors';
import { schoolingOf, separationChance } from '../src/life/engine/chances';
import { CHILD_GROWN, LAST, coupleAge, higherOf, newRun, type Run, type State } from '../src/life/engine/state';
import { step } from '../src/life/engine/step';
import { start } from '../src/life/engine/view';
import { shareIn, weddingId } from '../src/life/odds';
import type { Character, LifeContext } from '../src/life/types';
import type { Rate } from './life-measure';

const rate = (): Rate => ({ cases: 0, expected: 0, hits: 0 });
const each = <K extends string, V>(keys: readonly K[], value: () => V) => Object.fromEntries(keys.map((k) => [k, value()])) as Record<K, V>;
const add = (r: Rate, hit: boolean, expected = 0) => {
  r.cases++;
  r.expected += expected;
  if (hit) r.hits++;
};

/** By the average age of the two, as the published rates are. */
export const COUPLE_AGES = ['under 40', '40 and over'] as const;
export const COUPLES = ['all', 'close', 'tense', 'break', 'married', 'unmarried', 'baby', 'noBaby'] as const;
export const ADULT_AGES = ['under 35', '35 to 54', '55 and over'] as const;
const adultAge = (age: number) => ADULT_AGES[age < 35 ? 0 : age < 55 ? 1 : 2];
export const PUPIL_AGES = ['7 to 10', '11 to 15', '16 to 18'] as const;
/** The ages of the published table of low moods, and its figures: rarely or never happy, Romania, the average of 2018 and 2022, by schooling (`eurostat-happy-ro-2022`). */
export const MOOD_AGES = ['under 25', '25 to 34', '35 to 49', '50 to 64', '65 to 74', '75 and over'] as const;
const UNHAPPY: Record<(typeof MOOD_AGES)[number], Record<Education, number>> = {
  'under 25': { high: 0.9, middle: 7.25, low: 7.8 }, '25 to 34': { high: 7.15, middle: 8.9, low: 10.65 }, '35 to 49': { high: 6.6, middle: 10.2, low: 20.15 },
  '50 to 64': { high: 8.9, middle: 14.55, low: 23.05 }, '65 to 74': { high: 15.05, middle: 18.55, low: 24 }, '75 and over': { high: 21.5, middle: 23.85, low: 29.15 },
};
const moodAge = (age: number) => MOOD_AGES[[25, 35, 50, 65, 75].filter((from) => age >= from).length];
const pupilAge = (age: number) => PUPIL_AGES[age < 11 ? 0 : age < 16 ? 1 : 2];
/** Births and weddings are set beside a year that is known, so only the first years count: later the people played are older than the city. */
export const FIRST_YEARS = 5;

export type Memory = {
  /** Couple-years begun, and those in which the two parted. `expected`: the game's own chance. */
  apart: Record<(typeof COUPLES)[number], Record<(typeof COUPLE_AGES)[number], Rate>>;
  /** Parted within three years, by how the two got on in the first of them. */
  within3: Record<'close' | 'tense' | 'break', Rate>;
  /** Couples at the start of a year, 2027 to 2040; `expected`: the published share. */
  couples: Record<'tense' | 'break' | 'outside', Rate>;
  unmarried: Record<(typeof ADULT_AGES)[number], Rate>;
  /** Unmarried couples, and those who marry in the year; new couples, and those who marry as they move in. */
  weddings: Record<(typeof ADULT_AGES)[number] | 'atOnce', Rate>;
  /** Adults in the first years, and those of them who marry. */
  marry: Rate;
  /** Feels low, by age and schooling; `expected`: the published share of that group. */
  low: Record<(typeof ADULT_AGES)[number], Record<Education, Rate>>;
  low30to64: Rate;
  /** `expected`: the published table, for people of the same ages and schooling. */
  lowByAge: Record<(typeof MOOD_AGES)[number], Rate>;
  lowBySpare: Record<'little' | 'enough', Record<Education, Rate>>;
  /** Hardly any money beyond the basics, 25 to 59 and not studying. */
  little: Record<Education, Rate>;
  littleAll: Rate;
  /** Children, by the schooling of their parents (the higher of two). */
  school: Record<Education, { badly: Rate; middling: Rate }>;
  /** Those who were 14 or younger in 2026 and turned 19 since: left school without finishing it, and went on to study. */
  left: Record<Education, Rate>;
  studies: Record<Education, Rate>;
  /** Young people of 15 to 19 in the first years, and those who will be a parent for the first time. */
  births: Rate;
  birthsBy: Record<Education, Rate>;
  bullied: Record<(typeof PUPIL_AGES)[number], Rate>;
  skips: Rate;
};

export const emptyMemory = (): Memory => ({
  apart: each(COUPLES, () => each(COUPLE_AGES, rate)),
  within3: each(['close', 'tense', 'break'], rate),
  couples: each(['tense', 'break', 'outside'], rate),
  unmarried: each(ADULT_AGES, rate), weddings: each([...ADULT_AGES, 'atOnce'], rate), marry: rate(),
  low: each(ADULT_AGES, () => each(EDUCATIONS, rate)), low30to64: rate(), lowByAge: each(MOOD_AGES, rate), lowBySpare: each(['little', 'enough'], () => each(EDUCATIONS, rate)),
  little: each(EDUCATIONS, rate), littleAll: rate(),
  school: each(EDUCATIONS, () => ({ badly: rate(), middling: rate() })), left: each(EDUCATIONS, rate), studies: each(EDUCATIONS, rate),
  births: rate(), birthsBy: each(EDUCATIONS, rate), bullied: each(PUPIL_AGES, rate), skips: rate(),
});

/** Of the year just lived. `b`: a copy of the state before it. */
function countAdult(m: Memory, run: Run, b: State, s: State) {
  const { numbers } = run.ctx;
  if (b.partner) {
    const age = COUPLE_AGES[coupleAge(b) < 40 ? 0 : 1];
    const chance = separationChance(run, b);
    const kinds: (typeof COUPLES)[number][] = ['all', ...(b.closeness ? [b.closeness] : []), ...(b.married ? [b.married === 'yes' ? 'married' as const : 'unmarried' as const] : []), b.kids.some((k) => k.age < 3) ? 'baby' : 'noBaby'];
    for (const k of kinds) add(m.apart[k][age], s.separated, chance);
  }
  if (!s.alive) return;
  const same = b.partner && s.partner && b.partnerN === s.partnerN;
  const weds = s.partner && s.married === 'yes' && (same ? b.married === 'no' : true);
  if (same && b.married === 'no') add(m.weddings[adultAge(b.age)], weds, run.n(weddingId(b.age)) / 100);
  if (s.partner && !same) add(m.weddings.atOnce, weds, run.n('moment.wedAtOnce') / 100);
  if (s.i <= FIRST_YEARS) add(m.marry, weds);
  if (s.partner) {
    const shares = shareIn(numbers, 'closeness', { age: s.age });
    if (s.closeness) {
      add(m.couples.tense, s.closeness === 'tense', shares[1]);
      add(m.couples.break, s.closeness === 'break', shares[2]);
    }
    if (s.outside) add(m.couples.outside, s.outside === 'yes', shareIn(numbers, 'outside', { age: s.age })[1]);
    if (s.married) add(m.unmarried[adultAge(s.age)], s.married === 'no', shareIn(numbers, 'married', { age: s.age })[1]);
  }
  if (!s.education) return;
  const { education } = s;
  if (s.mood) {
    const low = s.mood === 'low';
    const published = shareIn(numbers, 'mood', { age: s.age, education })[1];
    add(m.low[adultAge(s.age)][education], low, published);
    const unhappy = UNHAPPY[moodAge(s.age)][education] / 100;
    add(m.lowByAge[moodAge(s.age)], low, unhappy);
    if (s.age >= 30 && s.age < 65) add(m.low30to64, low, unhappy);
    if (s.spare) add(m.lowBySpare[s.spare][education], low);
  }
  if (s.spare && s.age >= 25 && s.age < 60 && s.status !== 'student') {
    const published = shareIn(numbers, 'spare', { age: s.age, education })[1];
    add(m.little[education], s.spare === 'little', published);
    add(m.littleAll, s.spare === 'little', published);
  }
}

function countChildren(m: Memory, run: Run, b: State, s: State) {
  const now = new Map([...s.kids, ...s.away, ...s.grown].map((k) => [k.n, k]));
  for (const k of [...b.kids, ...b.away]) {
    const after = now.get(k.n);
    const parents = higherOf(s.education, k.theirs);
    if (!after || !parents) continue;
    const age = k.age + 1;
    if (age >= 15 && !k.baby && !k.expects && s.i <= FIRST_YEARS) for (const r of [m.births, m.birthsBy[parents]]) add(r, after.expects === true, run.n('moment.teenParent') / 100);
    // In the year in which they come to the first age of a memory nobody knows it yet.
    if (age < CHILD_GROWN && after.school) {
      const shares = shareIn(run.ctx.numbers, 'school', schoolingOf({ own: s.education, other: k.theirs, two: k.two }));
      add(m.school[parents].middling, after.school === 'middling', shares[1]);
      add(m.school[parents].badly, after.school === 'badly', shares[2]);
    }
    if (age < CHILD_GROWN && after.bullied) add(m.bullied[pupilAge(age)], after.bullied === 'yes', shareIn(run.ctx.numbers, 'bullied', { age: 45 })[1]);
    if (age < CHILD_GROWN && after.skips) add(m.skips, after.skips === 'yes', shareIn(run.ctx.numbers, 'skips', { age: 45 })[1]);
    if (age === CHILD_GROWN && CHILD_GROWN - s.i <= 14) {
      add(m.left[parents], after.left !== undefined);
      add(m.studies[parents], 'does' in after && after.does === 'student', run.n('grown.study') / 100);
    }
  }
}

/** A child who will have lived all the years from 15 to 18 by 2040. */
const growsUpHere = (c: Character) => c.children.some((a) => a >= CHILD_GROWN - LAST && a <= 14);

/** `lives` lives of everyone; `more` lives of those with a child who grows up in them, in which only the children are counted, because there are few. */
export function memoryOf(people: readonly Character[], ctx: LifeContext, lives: number, more: number): Memory {
  const m = emptyMemory();
  people.forEach((c, who) => {
    const all = growsUpHere(c) ? Math.max(lives, more) : lives;
    for (let k = 0; k < all; k++) {
      const run = newRun(c, ctx, `report${who}-${k}`, true);
      const s = start(run);
      /** The couple at the start of every year, and whether they parted in it. */
      const us: { closeness: State['closeness']; n: number; parted: boolean; still: boolean }[] = [];
      while (s.alive && s.i < LAST) {
        const before = { ...s };
        s.separated = false;
        step(run, s, undefined, undefined);
        if (k < lives) {
          countAdult(m, run, before, s);
          us.push({ closeness: before.partner ? before.closeness : undefined, n: before.partnerN, parted: s.separated, still: s.alive && s.partner && s.partnerN === before.partnerN });
        }
        if (s.alive) countChildren(m, run, before, s);
      }
      us.forEach(({ closeness, n }, i) => {
        if (!closeness || i + 3 > us.length) return;
        const three = us.slice(i, i + 3);
        const gone = three.findIndex((y) => y.n === n && !y.still);
        // A couple that death ended is not counted.
        if (gone < 0 || three[gone].parted) add(m.within3[closeness], gone >= 0);
      });
    }
  });
  return m;
}
