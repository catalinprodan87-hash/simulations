// @vitest-environment node
// The factor of odds.ts over people drawn from the shares: the published rate has to come back. Beside odds.test.ts, so that the two run side by side.
import { describe, expect, it, vi } from 'vitest';
import { CHANCES, FACTORS, type Chance, type Factor } from '../../src/life/factors';
import { luckOf } from '../../src/life/luck';
import { chanceOf, factorOf, type Known } from '../../src/life/odds';
import type { Gender } from '../../src/life/types';
import { OF_CHILDREN, STRONG, WEDDINGS, childFrom, drawnFrom } from './oddsNumbers';
import { testContext } from './testNumbers';

vi.setConfig({ testTimeout: 60_000 });

const { numbers } = testContext('managed', { ...STRONG, ...WEDDINGS });
const ALL = Object.keys(CHANCES) as Chance[];
const GENDERS: Gender[] = ['woman', 'man', 'other'];
const AGES = [28, 45, 70];
/** Which answers are given: of factor number n of factors.ts, by person k. */
type Told = (f: Factor, n: number, k: number) => boolean;
/** How many have each set of answers that this chance asks for, as far as they are given: the factor of each set is worked out once. */
function counted(chance: Chance, people: readonly Known[], told: Told): { known: Known; many: number }[] {
  const asked = CHANCES[chance].factors.map((f: Factor) => ({ f, n: Object.keys(FACTORS).indexOf(f) }));
  const all = new Map<string, { known: Known; many: number }>();
  people.forEach((p, k) => {
    // Whoever skips the schooling of the one parent they told of leaves only that there are two.
    const ofTwo = p.ofTwo && (told('education', 0, k) ? p.ofTwo : true);
    let key = `${ofTwo}`;
    for (const { f, n } of asked) key += told(f, n, k) ? `,${p[f]}` : ',';
    const same = all.get(key);
    if (same) same.many++;
    else all.set(key, { known: { age: p.age, gender: p.gender, ofTwo, ...Object.fromEntries(asked.filter(({ f, n }) => told(f, n, k)).map(({ f }) => [f, p[f]])) }, many: 1 });
  });
  return [...all.values()];
}

describe('over a population drawn from the shares', () => {
  const PEOPLE = 20_000;
  it.each(AGES.flatMap((age) => GENDERS.map((gender) => [age, gender] as const)))('%i, %s: every chance is the published one on average, whatever part of the answers is known', (age, gender) => {
    const TOLD: Record<string, Told> = {
      'all of it': () => true,
      'all but education': (f) => f !== 'education',
      'education alone': (f) => f === 'education',
      'each skips some': (_, n, k) => luckOf(`${k}`)(`skips${n}`, 2026) < 0.5,
    };
    /** How far the average is from 1, and how far it may be: 1%, or 3 standard errors where these strong numbers make people differ so much that the draws leave more. */
    const off = (chance: Chance, people: Known[], told: Told) => {
      let [sum, squares] = [0, 0];
      for (const { known, many } of counted(chance, people, told)) {
        const v = factorOf(numbers, chance, known);
        sum += many * v;
        squares += many * (v - 1) ** 2;
      }
      return [Math.abs(sum / people.length - 1), Math.max(0.01, (3 * Math.sqrt(squares)) / people.length)];
    };
    /** Each chance over those it is about: people with work for losing it, children, and everybody. `own`: of a child, what one parent told. */
    const about: { chances: Chance[]; draw: (seed: string, asked: readonly Factor[]) => Known; told: string[] }[] = [
      { chances: ['loseJob'], draw: (seed, asked) => drawnFrom(seed, age, gender, true, asked), told: Object.keys(TOLD) },
      { chances: ALL.filter((c) => c !== 'loseJob' && !OF_CHILDREN.includes(c)), draw: (seed, asked) => drawnFrom(seed, age, gender, false, asked), told: Object.keys(TOLD) },
      { chances: [...OF_CHILDREN], draw: (seed, asked) => childFrom(seed, age, gender, asked).known, told: Object.keys(TOLD) },
      { chances: [...OF_CHILDREN], draw: (seed, asked) => childFrom(seed, age, gender, asked).told, told: ['all of it', 'each skips some'] },
    ];
    for (const { chances, draw, told } of about) {
      const asked = [...new Set(chances.flatMap((c): readonly Factor[] => CHANCES[c].factors))];
      const drawn = (tag: string, many: number) => Array.from({ length: many }, (_, k) => draw(`${tag}${age}${gender}${k}`, asked));
      const people = drawn('', PEOPLE);
      let others: Known[] | undefined;
      for (const chance of chances)
        for (const what of told) {
          let [far, allowed] = off(chance, people, TOLD[what]);
          // Of some 800 comparisons about two are this far off by luck. Three times as many other people tell luck from a fault.
          if (far >= allowed) [far, allowed] = off(chance, (others ??= drawn('again', 3 * PEOPLE)), TOLD[what]);
          expect(far, `${chance}, ${what}`).toBeLessThan(allowed);
        }
    }
  });

  it('going on to study: children with one parent and with two share one average, and the same schooling counts the same', () => {
    const kids = Array.from({ length: PEOPLE }, (_, k) => childFrom(`${k}`, 45, 'other', ['school']));
    const groups: Record<string, Known[]> = {
      both: kids.map(({ known: { education, ofTwo } }) => ({ age: 45, education, ofTwo })),
      'both, and school': kids.map(({ known: { education, ofTwo, school } }) => ({ age: 45, education, school, ofTwo })),
      one: kids.map(({ told: { education, ofTwo } }) => ({ age: 45, education, ofTwo })),
      'one, and school': kids.map(({ told: { education, ofTwo, school } }) => ({ age: 45, education, ofTwo, school })),
      'school alone': kids.map(({ known: { school, ofTwo } }) => ({ age: 45, ofTwo: ofTwo && true, school })),
    };
    for (const [what, group] of Object.entries(groups)) {
      for (const [usual, limit] of [[0.1, 1], [0.65, 1]]) {
        const values = group.map((p) => chanceOf(numbers, 'study', p, usual, limit));
        const mean = values.reduce((x, y) => x + y) / PEOPLE;
        const error = Math.sqrt(values.reduce((sum, v) => sum + (v - usual) ** 2, 0)) / PEOPLE;
        expect(Math.abs(mean / usual - 1), `${what}, ${usual}`).toBeLessThan(Math.max(0.01, (3 * error) / usual));
      }
    }
    for (const chance of OF_CHILDREN) {
      expect(factorOf(numbers, chance, { age: 45, ofTwo: true })).toBe(1);
      expect(factorOf(numbers, chance, { age: 45 })).toBe(1);
      for (const education of FACTORS.education.levels) expect(factorOf(numbers, chance, { age: 45, education })).toBe(factorOf(numbers, chance, { age: 45, education, ofTwo: true }));
    }
    // Homes with one parent have less schooling than homes in which the higher one of two counts: each kind by itself is off, together they are not.
    const mean = (of: typeof kids) => of.reduce((sum, k) => sum + factorOf(numbers, 'study', { age: 45, education: k.known.education, ofTwo: k.known.ofTwo }), 0) / of.length;
    const [one, two] = [kids.filter((k) => !k.known.ofTwo), kids.filter((k) => k.known.ofTwo)];
    expect(one.length / PEOPLE).toBeCloseTo(0.18, 1);
    expect(mean(one)).toBeLessThan(0.95);
    expect(mean(two)).toBeGreaterThan(1.01);
  });
});
