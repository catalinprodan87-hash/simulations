/*
 * "Surprise me": a person to start from, who can be seen and changed. The spread of ages, work, money and households
 * here is only a way to get a consistent person; it is not a picture of Bucharest and feeds no result. The neighbourhood, illness and the
 * answers beyond the first questions (drawStart.ts) follow published shares.
 */
import { MATTERS, WORK_KINDS } from '../../life/types';
import { illShare } from '../../life/engine/chances';
import { PLACE_IDS, SECTOR_PEOPLE } from '../../life/numbers';
import type { Character, LifeContext, Tenure, Work } from '../../life/types';
import { drawStart } from './drawStart';
import { homePayRanges } from './places';
import { MAX_AGE, MAX_CHILD_AGE, MIN_AGE, hasKind, paysForHome } from './questions';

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

  let work: Work;
  if (age >= 67 || (age >= 60 && chance(0.6))) work = 'retired';
  else if (age <= 27 && chance(0.35)) work = 'student';
  else work = chance(0.07) ? 'looking' : pick(WORK_KINDS);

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
    : work === 'retired' ? pick([400, 650, 650, 1000, 1500])
    : pick([650, 1000, 1000, 1500, 1500, 2300, 2300, 3650, 5500]);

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

  const partnerPay = partner ? pick([0, 650, 1000, 1500, 2300, 3650]) : 0;
  // No more rent or loan than comes into the home, apart from the smallest range.
  const most = Math.max(ranges[0], pay + partnerPay);
  const amount = () => {
    const fits = (home === 'rent' ? RENTS : LOAN_PAYMENTS).map((at) => ranges[at]).filter((v) => v <= most);
    return fits.length ? pick(fits) : ranges[0];
  };
  const ill = chance(illShare({ ctx, n: (id) => ctx.numbers[id].mid }, gender, age));

  const left = [...MATTERS];
  const matters = Array.from({ length: whole(2, 4) }, () => left.splice(whole(0, left.length - 1), 1)[0]);

  const person: Omit<Character, 'start' | 'matters'> = {
    gender,
    age,
    work,
    ...(hasKind(work) ? { lastWork: pick(WORK_KINDS) } : {}),
    pay,
    partner,
    partnerPay,
    children,
    parents,
    place,
    home,
    ...(paysForHome(home) ? { homePay: amount() } : {}),
    ill,
    savings: age < 25 ? pick([0, 0, 1000, 6000]) : pick([0, 1000, 6000, 20000, 55000, 120000]),
  };
  return { ...person, start: drawStart(ctx, person, random), matters };
}
