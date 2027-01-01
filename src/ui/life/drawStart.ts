/*
 * The answers beyond the first questions for someone made up, drawn from the published shares: education first, which the other shares
 * are given for and which goes with their pay (drawWork.ts), then each of the others by itself.
 */
import { FACTORS, groupsAt, shareId, type Factor, type LevelOf, type Start } from '../../life/factors';
import { illNow } from '../../life/engine/chances';
import { higherOf, usualPartnerAge } from '../../life/engine/state';
import type { Character, LifeContext } from '../../life/types';
import type { Education } from '../../life/factors';
import { partnerPlace, schoolingShares } from './drawWork';
import { START_OPTIONS, atSchool, isJob, mostYearsInJob, mostYearsTogether, partnerMayWork } from './questions';

/** `working`: whether they have a job, where that is known: people with one have more schooling than all people of their age, the others less. */
type Who = { gender: Character['gender']; age: number; education?: Education; working?: boolean };

/** One level of a factor, as likely as its share. `possible`: levels this person cannot be in are left out. */
export function drawLevel<F extends Factor>(ctx: LifeContext, f: F, who: Who, random: () => number, possible: (level: LevelOf<F>) => boolean = () => true): LevelOf<F> {
  const levels = FACTORS[f].levels as readonly LevelOf<F>[];
  const groups = groupsAt(FACTORS[f].given, { education: 'middle', ...who });
  const others = levels.slice(1).map((l) => groups.reduce((sum, g) => sum + ctx.numbers[shareId(f, l, g)].mid, 0) / groups.length);
  const all = f === 'education' ? schoolingShares(ctx.numbers, who.age, who.working) : [Math.max(0, 100 - others.reduce((a, b) => a + b, 0)), ...others];
  const shares = all.map((share, i) => (possible(levels[i]) ? share : 0));
  let at = random() * shares.reduce((a, b) => a + b, 0);
  const drawn = shares.findIndex((share) => (at -= share) < 0);
  return levels[drawn] ?? levels.find(possible)!;
}

/** How likely this person has a long-lasting illness, with the schooling and habits drawn for them. A debt drawn here stands for one they struggle with. */
export function illChance(ctx: LifeContext, { gender, age }: Who, { education, smoking, alcohol, sport, sleep, mood, lonely, childhood, debts }: Start): number {
  const known = { age, gender, education, smoking, alcohol, sport, sleep, mood, lonely, childhood, debts: debts ? 'yes' : 'no' } as const;
  return illNow({ ctx, n: (id) => ctx.numbers[id].mid }, known);
}

/** From how many years to how many, for each level told in years. */
const YEARS = { under1: [0, 0], '1to4': [1, 4], '5plus': [5, Infinity], under5: [0, 4], '5to14': [5, 14], '15plus': [15, Infinity] } as const;

type Person = Omit<Character, 'start' | 'matters'>;
/** The schooling of someone made up and of their partner. Pay goes with it (drawWork.ts), so whoever makes up the pay too draws it first. */
export type Schooling = Required<Pick<Start, 'education'>> & Pick<Start, 'partnerEducation'>;

/** Their age, or the usual one for a partner of someone this old. */
export const partnerAgeOf = (ctx: LifeContext, person: Pick<Character, 'gender' | 'age' | 'partnerAge'>): number =>
  person.partnerAge ?? usualPartnerAge({ n: (id) => ctx.numbers[id].mid, c: person as Character }, person.age);

/** `own`: the place (0 to 1) that the schooling of the other one was drawn with. */
export const drawPartnersSchooling = (ctx: LifeContext, own: number, who: Who, random: () => number): Education =>
  drawLevel(ctx, 'education', who, () => partnerPlace(ctx.numbers, own, random(), random()));

function drawSchooling(ctx: LifeContext, person: Person, random: () => number): Schooling {
  const own = random();
  const education = drawLevel(ctx, 'education', { gender: person.gender, age: person.age, working: isJob(person.work) }, () => own);
  return person.partner ? { education, partnerEducation: drawPartnersSchooling(ctx, own, { gender: 'other', age: partnerAgeOf(ctx, person), working: partnerMayWork(person) }, random) } : { education };
}

/** `schooling`: left out, it goes by age and by whether they work, not by their pay. */
export function drawStart(ctx: LifeContext, person: Person, random: () => number, schooling: Schooling = drawSchooling(ctx, person, random)): Start {
  const { gender, age, children } = person;
  const { education } = schooling;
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
    const partnerAge = partnerAgeOf(ctx, person);
    const partner: Who = { gender: 'other', age: partnerAge, education: schooling.partnerEducation };
    Object.assign(start, {
      partnerEducation: partner.education,
      ...(partnerMayWork(person) ? { partnerContract: draw('contract', partner) } : {}),
      // Schooling goes with how long people stay well.
      partnerIll: random() < illNow({ ctx, n }, { age: partnerAge, education: partner.education }),
      together: drawYears('together', mostYearsTogether({ age, partnerAge })),
      married: draw('married'),
      closeness: drawLevel(ctx, 'closeness', who, random, (l) => l !== 'break') === 'tense' ? 'tense' : 'close',
    } satisfies Start);
  }
  // How children do at school goes by the schooling of their parents: the higher one of two.
  const parents: Who = { ...who, education: higherOf(education, start.partnerEducation) };
  if (children.some(atSchool)) start.school = children.map((k) => (atSchool(k) ? draw('school', parents) : null));
  // No share is published here for this one, so either answer is as likely.
  start.help = random() < 0.5;
  return start;
}
