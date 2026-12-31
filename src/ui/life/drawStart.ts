/*
 * The answers beyond the first questions for someone made up, drawn from the published shares: education first, which the other shares
 * are given for, then each of the others by itself.
 */
import { FACTORS, WORKING, shareId, type Factor, type LevelOf, type Start } from '../../life/factors';
import { illShare } from '../../life/engine/chances';
import { usualPartnerAge } from '../../life/engine/state';
import type { Character, LifeContext } from '../../life/types';
import type { Education } from '../../life/factors';
import { START_OPTIONS, atSchool, isJob, mostYearsInJob, mostYearsTogether, partnerMayWork } from './questions';

/** `working`: they have a job, and people with one have other schooling than all people of their age. */
type Who = { gender: Character['gender']; age: number; education?: Education; working?: boolean };

/** The groups of the numbers this person belongs to. For another gender the average of women and men counts. */
function groupsOf(f: Factor, { gender, age, education = 'middle', working = false }: Who): string[] {
  switch (FACTORS[f].given) {
    case 'none': return [''];
    case 'age': return [`${age < 35 ? '.under35' : age < 55 ? '.35to54' : '.55plus'}${f === 'education' && working ? WORKING : ''}`];
    case 'education': return [`.${education}`];
    case 'genderEducation': return (gender === 'other' ? ['woman', 'man'] : [gender]).map((g) => `.${g}.${education}`);
  }
}

/** One level of a factor, as likely as its share. `possible`: levels this person cannot be in are left out. */
export function drawLevel<F extends Factor>(ctx: LifeContext, f: F, who: Who, random: () => number, possible: (level: LevelOf<F>) => boolean = () => true): LevelOf<F> {
  const levels = FACTORS[f].levels as readonly LevelOf<F>[];
  const groups = groupsOf(f, who);
  const others = levels.slice(1).map((l) => groups.reduce((sum, g) => sum + ctx.numbers[shareId(f, l, g)].mid, 0) / groups.length);
  const shares = [Math.max(0, 100 - others.reduce((a, b) => a + b, 0)), ...others].map((share, i) => (possible(levels[i]) ? share : 0));
  let at = random() * shares.reduce((a, b) => a + b, 0);
  const drawn = shares.findIndex((share) => (at -= share) < 0);
  return levels[drawn] ?? levels.find(possible)!;
}

/** From how many years to how many, for each level told in years. */
const YEARS = { under1: [0, 0], '1to4': [1, 4], '5plus': [5, Infinity], under5: [0, 4], '5to14': [5, 14], '15plus': [15, Infinity] } as const;

export function drawStart(ctx: LifeContext, person: Omit<Character, 'start' | 'matters'>, random: () => number): Start {
  const { gender, age, children } = person;
  const education = drawLevel(ctx, 'education', { gender, age, working: isJob(person.work) }, random);
  const who: Who = { gender, age, education };
  const draw = <F extends Factor>(f: F, of: Who = who) => drawLevel(ctx, f, of, random);
  const whole = (from: number, to: number) => from + Math.floor(random() * (to - from + 1));
  /** The band by its share, then any whole year inside it. */
  const drawYears = (f: 'tenure' | 'together', most: number) => {
    const [from, to] = YEARS[drawLevel(ctx, f, who, random, (l) => YEARS[l][0] <= most)];
    return whole(from, Math.min(to, most));
  };

  const start: Start = { education };
  if (isJob(person.work)) Object.assign(start, { contract: draw('contract'), tenure: drawYears('tenure', mostYearsInJob(person)) } satisfies Start);
  // The share is that of people with debts they struggle with; how much they owe is only an example, like the pay and the savings of
  // someone made up, and whether they struggle with that much is for the game to work out.
  const owed = START_OPTIONS.debts.map((o) => o.value).filter((v) => v > 0);
  start.debts = draw('debts') === 'yes' ? owed[whole(0, owed.length - 1)] : 0;
  for (const f of ['smoking', 'alcohol', 'sport', 'sleep', 'mood', 'lonely', 'childhood'] as const) Object.assign(start, { [f]: draw(f) });
  if (person.partner) {
    const n = (id: keyof LifeContext['numbers']) => ctx.numbers[id].mid;
    const partnerAge = person.partnerAge ?? usualPartnerAge({ n, c: person as Character }, age);
    const partner: Who = { gender: 'other', age: partnerAge, education: drawLevel(ctx, 'education', { gender: 'other', age: partnerAge, working: partnerMayWork(person) }, random) };
    Object.assign(start, {
      partnerEducation: partner.education,
      ...(partnerMayWork(person) ? { partnerContract: draw('contract', partner) } : {}),
      partnerIll: random() < illShare({ ctx, n }, 'other', partnerAge),
      together: drawYears('together', mostYearsTogether({ age, partnerAge })),
      married: draw('married'),
      closeness: draw('closeness'),
    } satisfies Start);
  }
  if (children.some(atSchool)) start.school = children.map((k) => (atSchool(k) ? draw('school') : null));
  // No share is published here for this one, so either answer is as likely.
  start.help = random() < 0.5;
  return start;
}
