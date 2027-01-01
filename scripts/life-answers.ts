/*
 * What one answer changes, for a few families: the same lives with one answer and with another, counted from the year of the question
 * to 2040. And how often a life is asked anything at all. It only counts: no answer is called better.
 */
import { LAST_YEAR, type Year } from '../src/data/schema';
import { aheadOf, liveTo } from '../src/life/engine';
import { FACTORS } from '../src/life/factors';
import { LAST, type State } from '../src/life/engine/state';
import { step } from '../src/life/engine/step';
import { momentOf, type AnswerId, type AskKey, type MomentId } from '../src/life/moments';
import type { Character, Life, LifeContext, LifeView } from '../src/life/types';
import { TYPICAL } from './life-people';

/** One life from the year of the question on: the state at the start of each year, as long as it lasts. */
type Lived = readonly State[];
/** `child`: the number of the child it is about. */
type Outcome = { text: string; holds: (life: Lived, child: number) => boolean };

const at = (life: Lived, years: number) => life[years];
const end = (life: Lived) => life.find((s) => s.i === LAST);
const childIn = (s: State | undefined, n: number) => s && [...s.kids, ...s.away, ...s.grown].find((k) => k.n === n);
const levels = FACTORS.school.levels as readonly string[];
const marks = (s: State | undefined, n: number) => levels.indexOf(childIn(s, n)?.school ?? '');
/** With the partner they had when they were asked. */
const still = (life: Lived, s: State | undefined) => s?.partner === true && s.partnerN === life[0].partnerN;

const together: Outcome = { text: `The two live together in ${LAST_YEAR}`, holds: (life) => still(life, end(life)) };
const studies: Outcome = { text: 'The child goes on to study', holds: (life, n) => life.some((s) => s.grown.some((g) => g.n === n && g.does === 'student')) };
const leaves = (text: string, years?: number): Outcome => ({ text, holds: (life, n) => life.slice(0, years && years + 1).some((s) => childIn(s, n)?.left !== undefined) });

const typical = (name: string) => TYPICAL.find((t) => t.name === name)!.character;
/** The families are examples: three are among the typical people, and two are not, because none of those fits the question. */
export const QUESTIONS: readonly { family: string; character: Character; moment: MomentId; outcomes: readonly Outcome[] }[] = [
  {
    family: 'Nurse of 38, two children, home loan', character: typical('Nurse of 38, two children, home loan'), moment: 'argueMore',
    outcomes: [
      { text: 'They get on well a year later', holds: (life) => still(life, at(life, 1)) && at(life, 1).closeness === 'close' },
      { text: 'They speak of separating at some time', holds: (life) => life.some((s) => still(life, s) && s.closeness === 'break') },
      together,
      { text: 'The nurse feels low for a year or more', holds: (life) => life.slice(1).some((s) => s.mood === 'low') },
    ],
  },
  {
    family: 'Nurse of 38, two children, home loan', character: typical('Nurse of 38, two children, home loan'), moment: 'bullied',
    outcomes: [
      { text: 'The child is no longer bullied a year later', holds: (life, n) => childIn(at(life, 1), n)?.bullied === 'no' },
      { text: 'The child is bullied three years later', holds: (life, n) => childIn(at(life, 3), n)?.bullied === 'yes' },
      { text: 'The child does badly at school three years later', holds: (life, n) => marks(at(life, 3), n) === 2 },
    ],
  },
  {
    family: 'Driver of 41, one child, owns', character: typical('Driver of 41, one child, owns'), moment: 'marksFall',
    outcomes: [
      { text: 'Better marks a year later', holds: (life, n) => marks(at(life, 1), n) >= 0 && marks(at(life, 1), n) < marks(life[0], n) },
      { text: 'The child does badly at school three years later', holds: (life, n) => marks(at(life, 3), n) === 2 },
      leaves('The child leaves school without finishing it'),
      studies,
    ],
  },
  {
    family: 'Teacher of 47, owns', character: typical('Teacher of 47, owns'), moment: 'skipsSchool',
    outcomes: [
      { text: 'The child goes to school every day again a year later', holds: (life, n) => childIn(at(life, 1), n)?.skips === 'no' },
      leaves('The child leaves school without finishing it'),
      studies,
    ],
  },
  {
    family: 'Lone mother of 36 with ten classes at school, a child of 14, rents', character: { ...typical('Lone mother of 36, shop work, rents'), children: [14], start: { education: 'low' } }, moment: 'wantsToQuit',
    outcomes: [leaves('The child leaves school within the year', 1), leaves('The child leaves school without finishing it'), studies],
  },
  {
    family: 'Unmarried couple of 28 and 29, office and shop work, rents',
    character: { place: 'titan', gender: 'woman', age: 28, work: 'office', pay: 1050, partner: true, partnerAge: 29, partnerPay: 850, children: [], home: 'rent', savings: 5000, matters: ['home', 'family', 'money'], parents: { mother: 54, father: 57 }, start: { married: 'no', together: 3 } },
    moment: 'wedding',
    outcomes: [
      { text: 'They are married a year later', holds: (life) => still(life, at(life, 1)) && at(life, 1).married === 'yes' },
      together,
      { text: `They owe money in ${LAST_YEAR}`, holds: (life) => (end(life)?.savings ?? 0) < -5 },
    ],
  },
];

/** `no answer`: what people do as often as they do it. */
export type Arm = AnswerId | 'none';
export type Answered = {
  family: string;
  moment: MomentId;
  arms: Arm[];
  /** Lives with each answer, and how many different lives the question was found in. */
  lives: number;
  situations: number;
  rows: { text: string; counts: number[]; /** Lives that differ between the first answer and each of the others, either way. */ differ: number[] }[];
  /** Savings in 2040, the middle of those alive. */
  saved: number[];
};

type Situation = { life: Life; year: Year; key: AskKey; child: number };

/** The first year in which this life is asked it, with every answer possible. */
function asked(character: Character, ctx: LifeContext, moment: MomentId, seed: string): Situation | undefined {
  const life: Life = { character, seed };
  for (const { view, asks } of liveTo(life, ctx, {}, 2031)) {
    const ask = asks?.find((a) => a.moment === moment);
    if (ask) return ask.not ? undefined : { life, year: view.year, key: ask.key, child: Number(ask.who?.match(/^child(\d+)$/)?.[1] ?? 0) };
  }
  return undefined;
}

/** `lives` lives for every answer, shared over `situations` lives of this family in which the question came up by 2031. The luck is the same for every answer. */
export function answersTo({ family, character, moment, outcomes }: (typeof QUESTIONS)[number], ctx: LifeContext, lives: number, situations: number): Answered {
  const found: Situation[] = [];
  for (let k = 0; found.length < situations && k < 20_000; k++) {
    const one = asked(character, ctx, moment, `answer${k}`);
    if (one) found.push(one);
  }
  const arms: Arm[] = ['none', ...momentOf(moment).asks!.answers.map((a) => a.id).filter((id) => id !== 'leave')];
  const ways = Math.round(lives / situations);
  const results = arms.map((arm) =>
    found.flatMap(({ life, year, key, child }) => {
      const said: Life = arm === 'none' ? life : { ...life, answers: { [year]: { [key]: arm } } };
      return Array.from({ length: ways }, (_, k) => {
        const { run, state: s } = aheadOf(said, ctx, {}, year, k);
        const lived: State[] = [{ ...s }];
        while (s.alive && s.i < LAST) {
          step(run, s, undefined, undefined);
          if (s.alive) lived.push({ ...s });
        }
        return { holds: outcomes.map((o) => o.holds(lived, child)), saved: end(lived)?.savings };
      });
    }),
  );
  const middle = (list: (number | undefined)[]) => list.flatMap((v) => (v === undefined ? [] : [v])).sort((a, b) => a - b);
  return {
    family, moment, arms, lives: results[0].length, situations: found.length,
    rows: outcomes.map(({ text }, o) => ({
      text,
      counts: results.map((r) => r.filter((l) => l.holds[o]).length),
      differ: results.map((r) => r.filter((l, k) => l.holds[o] !== results[1][k].holds[o]).length),
    })),
    saved: results.map((r) => { const all = middle(r.map((l) => l.saved)); return all[Math.floor(all.length / 2)] ?? NaN; }),
  };
}

/* ---------- how often a life is asked ---------- */

export const ASKED_KINDS: readonly [name: string, test: (v: LifeView) => boolean][] = [
  ['Everyone', () => true],
  ['With a partner and a child under 19', (v) => v.household.partner && v.people.some((p) => p.role === 'child' && p.age < 19)],
  ['With a child under 19, no partner', (v) => !v.household.partner && v.people.some((p) => p.role === 'child' && p.age < 19)],
  ['With a partner, no child under 19', (v) => v.household.partner && !v.people.some((p) => p.role === 'child' && p.age < 19)],
  ['Neither', (v) => !v.household.partner && !v.people.some((p) => p.role === 'child' && p.age < 19)],
];
export type AskedOf = { years: number; questions: number; moments: number; /** Years with no question, one, two or more. */ by: [number, number, number]; noMoment: number; quiet: number; /** What could have been asked and was not, because a year asks two things at most. */ dropped: number };
export type AskedAll = { lives: number; kinds: AskedOf[]; /** Questions of each life, in order of size. */ perLife: number[]; /** The longest row of years without one, of each life. */ longest: number[]; most: number };

/** The reader's own lives, in which nothing is chosen and nothing answered: 2027 to 2039, because the last year asks nothing. */
export function askedOf(people: readonly Character[], ctx: LifeContext, lives: number): AskedAll {
  const kinds = ASKED_KINDS.map((): AskedOf => ({ years: 0, questions: 0, moments: 0, by: [0, 0, 0], noMoment: 0, quiet: 0, dropped: 0 }));
  const perLife: number[] = [];
  const longest: number[] = [];
  let most = 0;
  people.forEach((character, who) => {
    for (let k = 0; k < lives; k++) {
      let [sum, row, rows] = [0, 0, 0];
      for (const { view, events, asks = [] } of liveTo({ character, seed: `asked${who}-${k}` }, ctx, {}, LAST_YEAR).slice(1, -1)) {
        const moments = events.filter((e) => e.kind === 'moment');
        most = Math.max(most, asks.length);
        sum += asks.length;
        row = asks.length === 0 ? row + 1 : 0;
        rows = Math.max(rows, row);
        ASKED_KINDS.forEach(([, test], n) => {
          if (!test(view)) return;
          const of = kinds[n];
          of.years++;
          of.questions += asks.length;
          of.moments += moments.length;
          of.by[Math.min(2, asks.length)]++;
          if (moments.length === 0) of.noMoment++;
          if (events.every((e) => e.kind === 'quiet')) of.quiet++;
          of.dropped += moments.filter((e) => momentOf(e.moment!).asks && !e.turning).length;
        });
      }
      perLife.push(sum);
      longest.push(rows);
    }
  });
  const up = (a: number, b: number) => a - b;
  return { lives: perLife.length, kinds, perLife: perLife.sort(up), longest: longest.sort(up), most };
}
