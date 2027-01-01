/*
 * "Surprise me": a person to start from, who can be seen and changed. The spread of ages, savings and households
 * here is only a way to get a consistent person; it is not a picture of Bucharest and feeds no result. The neighbourhood, illness, the
 * kind of work and the pay by schooling (drawWork.ts) and the answers beyond the first questions (drawStart.ts) follow published shares.
 */
import { MATTERS } from '../../life/types';
import { PLACE_IDS, SECTOR_PEOPLE } from '../../life/numbers';
import type { Character, LifeContext, Tenure, Work } from '../../life/types';
import { drawLevel, drawPartnersSchooling, drawStart, illChance, partnerAgeOf, type Schooling } from './drawStart';
import { kindAt, payFor, pensionFor } from './drawWork';
import { homePayRanges } from './places';
import { MAX_AGE, MAX_CHILD_AGE, MIN_AGE, hasKind, payRange, paysForHome } from './questions';

/* Which of the ranges of the neighbourhood (0 is the lowest): around its usual rent, and around a usual payment of today's loans. */
const RENTS = [1, 2, 2, 3, 3];
const LOAN_PAYMENTS = [0, 1, 1, 2, 3];

/** In a made-up family a parent is 18 to 50 years older than a child: narrower than what a reader may enter. */
const YOUNGEST_PARENT = 18;
const OLDEST_PARENT = 50;

export function randomCharacter(ctx: LifeContext, random: () => number = Math.random): Character {
  const whole = (from: number, to: number) => from + Math.floor(random() * (to - from + 1));
  const pick = <T>(list: readonly T[]): T => list[whole(0, list.length - 1)];
  const chance = (p: number) => random() < p;

  const gender = chance(0.02) ? 'other' : pick(['woman', 'man'] as const);
  const age = whole(MIN_AGE, MAX_AGE);

  const status = age >= 67 || (age >= 60 && chance(0.6)) ? 'retired' : age <= 27 && chance(0.35) ? 'student' : chance(0.07) ? 'looking' : 'working';
  const schooled = random();
  const education = drawLevel(ctx, 'education', { gender, age, working: status === 'working' }, () => schooled);
  const kind = kindAt(ctx.numbers, { age, education }, random());
  const work: Work = status === 'working' ? kind : status;

  const withParents = age <= 34 && chance(age < 25 ? 0.5 : 0.15);
  const partner = !withParents && chance(age < 25 ? 0.25 : 0.6);

  const youngest = Math.max(0, age - OLDEST_PARENT);
  const oldest = Math.min(MAX_CHILD_AGE, age - YOUNGEST_PARENT);
  let children: number[] = [];
  if (!withParents && youngest <= oldest && chance(age >= 28 && age <= 60 ? 0.5 : 0.1)) {
    children = Array.from({ length: pick([1, 1, 1, 2, 2, 3]) }, () => whole(youngest, oldest)).sort((a, b) => b - a);
  }

  const pay =
    work === 'student' ? pick([0, 400, 400, 650])
    : work === 'looking' ? pick([0, 400, 650])
    : payRange(work === 'retired' ? pensionFor(ctx.numbers, { age, gender, education }, random()) : payFor(ctx.numbers, work, { age, gender, education }, random()));

  const home: Tenure = withParents ? 'parents'
    : age < 25 ? pick(['rent', 'rent', 'rent', 'own'] as const)
    : age < 60 ? pick(['rent', 'loan', 'own'] as const)
    : pick(['rent', 'own', 'own', 'loan'] as const);

  const living = age >= 80 ? 0
    : age >= 70 ? pick([0, 0, 0, 0, 1] as const)
    : age >= 55 ? pick([0, 0, 1, 1, 2] as const)
    : age >= 40 ? pick([1, 2, 2] as const)
    : pick([1, 2, 2, 2] as const);

  // Someone made up can have either; their age is the usual one.
  const one = pick(['mother', 'father'] as const);
  const parents: Character['parents'] = living === 2 ? { mother: 'unknown', father: 'unknown' } : living === 1 ? { [one]: 'unknown' } : {};

  // As likely as people live in its sector: how many live in the neighbourhoods themselves is not published.
  let at = random() * PLACE_IDS.reduce((sum, p) => sum + SECTOR_PEOPLE[p], 0);
  const place = PLACE_IDS.find((p) => (at -= SECTOR_PEOPLE[p]) < 0) ?? PLACE_IDS[PLACE_IDS.length - 1];
  const ranges = homePayRanges(ctx, place).map((r) => r.value);

  const partnerAge = partnerAgeOf(ctx, { gender, age });
  // One in six has nothing coming in. From 65 on it is a pension, as in `partnerMayWork`.
  const partnerWorks = age < 65 && chance(5 / 6);
  const schooling: Schooling = { education, ...(partner ? { partnerEducation: drawPartnersSchooling(ctx, schooled, { gender: 'other', age: partnerAge, working: partnerWorks }, random) } : {}) };
  const partnerIncome = () => {
    const who = { age: partnerAge, gender: 'other', education: schooling.partnerEducation! } as const;
    if (partnerWorks) return payFor(ctx.numbers, kindAt(ctx.numbers, who, random()), who, random());
    return age >= 65 && chance(5 / 6) ? pensionFor(ctx.numbers, who, random()) : 0;
  };
  const partnerPay = partner ? payRange(partnerIncome()) : 0;
  // No more rent or loan than comes into the home, apart from the smallest range.
  const most = Math.max(ranges[0], pay + partnerPay);
  const amount = () => {
    const fits = (home === 'rent' ? RENTS : LOAN_PAYMENTS).map((at) => ranges[at]).filter((v) => v <= most);
    return fits.length ? pick(fits) : ranges[0];
  };

  const left = [...MATTERS];
  const matters = Array.from({ length: whole(2, 4) }, () => left.splice(whole(0, left.length - 1), 1)[0]);

  const person: Omit<Character, 'start' | 'matters'> = {
    gender,
    age,
    work,
    ...(hasKind(work) ? { lastWork: kind } : {}),
    pay,
    partner,
    partnerPay,
    children,
    parents,
    place,
    home,
    ...(paysForHome(home) ? { homePay: amount() } : {}),
    savings: age < 25 ? pick([0, 0, 1000, 6000]) : pick([0, 1000, 6000, 20000, 55000, 120000]),
  };
  const start = drawStart(ctx, person, random, schooling);
  return { ...person, ill: chance(illChance(ctx, person, start)), start, matters };
}
