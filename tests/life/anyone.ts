/* Random people and what they choose, with any numbers. */
import { optionsIn } from '../../src/life/actions';
import { luck } from '../../src/life/luck';
import { ACTION_IDS, PLACE_IDS } from '../../src/life/numbers';
import { EDUCATIONS, FACTORS, START_LEVELS, type Factor, type LevelOf, type Start } from '../../src/life/factors';
import { GENDERS, MATTERS, TENURES, WORK_KINDS, type Character, type Choices, type Life, type LifeContext } from '../../src/life/types';

/** What someone may tell about the start; nothing for one in four, and each question skipped now and then. */
export function tells(seed: string, c: Pick<Character, 'age' | 'work' | 'partner' | 'children'>): Start | undefined {
  let n = 0;
  const u = () => luck(seed, `tells${n++}`, 2026);
  const pick = <T>(from: readonly T[]): T => from[Math.floor(u() * from.length)];
  if (u() < 0.25) return undefined;
  const all: Start = {};
  const answer = <K extends keyof Start>(key: K, value: Start[K]) => void (u() < 0.75 && (all[key] = value));
  const level = <F extends Factor>(f: F) => pick(FACTORS[f].levels) as LevelOf<F>;
  answer('education', pick(EDUCATIONS));
  if (!['student', 'looking', 'retired'].includes(c.work)) {
    answer('contract', level('contract'));
    answer('tenure', Math.floor(u() * Math.min(40, c.age - 17)));
  }
  answer('debts', pick([0, 0, 400, 3000, 9000, 30_000]));
  answer('smoking', level('smoking'));
  answer('alcohol', level('alcohol'));
  answer('sport', level('sport'));
  answer('sleep', level('sleep'));
  answer('mood', level('mood'));
  answer('lonely', level('lonely'));
  answer('childhood', level('childhood'));
  answer('help', u() < 0.5);
  if (c.partner) {
    answer('partnerEducation', pick(EDUCATIONS));
    answer('partnerContract', level('contract'));
    answer('partnerIll', u() < 0.2);
    answer('together', Math.floor(u() * Math.min(50, c.age - 17)));
    answer('married', level('married'));
    answer('closeness', pick(START_LEVELS.closeness));
  }
  if (c.children.length > 0) answer('school', c.children.map(() => (u() < 0.7 ? level('school') : null)));
  return all;
}

/** Anyone the questions can describe, with odd corners more often than in the city. */
export function anyone(seed: string): Character {
  let n = 0;
  const u = () => luck(seed, `draw${n++}`, 2026);
  const pick = <T>(from: readonly T[]): T => from[Math.floor(u() * from.length)];
  const age = 18 + Math.floor(u() * (u() < 0.7 ? 48 : 73));
  const work = age >= 65 || (age >= 58 && u() < 0.3) ? 'retired' : age < 30 && u() < 0.4 ? 'student' : u() < 0.1 ? 'looking' : pick(WORK_KINDS);
  const withParents = u() < 0.25;
  const partner = !withParents && u() < 0.55;
  const children = age > 19 && u() < 0.5 ? Array.from({ length: 1 + Math.floor(u() * 4) }, () => Math.floor(u() * (Math.min(25, age - 16) + 1))) : [];
  if (children.length > 1 && u() < 0.2) children[1] = children[0];
  const parent = (older: number) => (age + older > 104 || u() < 0.3 ? undefined : u() < 0.3 ? ('unknown' as const) : age + older + Math.floor(u() * 10));
  const [mother, father] = [parent(18), parent(20)];
  const parents = { ...(mother === undefined ? {} : { mother }), ...(father === undefined ? {} : { father }) };
  const start = tells(seed, { age, work, partner, children });
  return {
    gender: pick(GENDERS), age, work, ...(work === 'student' || work === 'looking' ? { lastWork: pick(WORK_KINDS) } : {}), pay: pick([0, 300, 650, 1000, 1500, 2300, 3650]),
    partner, partnerPay: partner ? pick([0, 400, 1000, 1500, 2300]) : 0, ...(partner && u() < 0.6 ? { partnerAge: Math.max(18, age - 8 + Math.floor(u() * 17)) } : {}),
    children, ...(u() < 0.85 ? { parents } : {}), place: pick(PLACE_IDS), home: withParents ? 'parents' : pick(TENURES.filter((t) => t !== 'parents')),
    savings: pick([0, 1000, 6000, 20_000, 55_000, 120_000]), ...(u() < 0.8 ? { ill: u() < 0.15 } : {}), matters: MATTERS.slice(0, 5), ...(start ? { start } : {}),
  };
}

/** What they choose, in about three years of ten. Mostly something possible; moves of country and home, and care, more often than the others. */
export function choicesOf(life: Life, ctx: LifeContext): Choices {
  const { seed } = life;
  const choices: Choices = {};
  for (let y = 2026; y < 2040; y++) {
    if (luck(seed, 'chooses', y) > 0.3) continue;
    const can = luck(seed, 'any', y) < 0.1 ? [...ACTION_IDS] : optionsIn(life, ctx, choices, y).filter((o) => o.possible).map((o) => o.id);
    const big = can.filter((id) => ['abroad', 'back', 'moveOut', 'buy', 'sell', 'care', 'payCare'].includes(id));
    const from = big.length > 0 && luck(seed, 'big', y) < 0.4 ? big : can;
    choices[y] = from[Math.floor(luck(seed, 'which', y) * from.length)];
  }
  return choices;
}
