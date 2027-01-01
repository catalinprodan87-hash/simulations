/*
 * Strong TEST values for the shares and relative risks of factors.ts, by age, gender and education, so that a wrong group, a factor used
 * twice or one left out shows. Not researched and never shown.
 */
import { FACTORS, GROUPS, ODDS_NUMBERS, WORKING, shareId, type Chance, type Factor, type OddsId, type ShareId } from '../../src/life/factors';
import { luckOf } from '../../src/life/luck';
import type { Gender } from '../../src/life/types';
import type { Known } from '../../src/life/odds';

/** Share in % of each level but the first, for the groups in the order of factors.ts. */
const SHARES: { [F in Factor]: Record<string, number[]> } = {
  education: { middle: [50, 48, 52], low: [12, 17, 30] },
  contract: { temporary: [3, 8, 15], self: [8, 12, 30] },
  // Under 35, 35 to 54 and from 55; in each women and then men, by schooling.
  smoking: {
    stopped: [10, 8, 5, 12, 10, 9, 18, 14, 8, 24, 22, 20, 22, 12, 6, 38, 36, 34],
    daily: [9, 18, 25, 28, 38, 46, 14, 20, 16, 22, 34, 44, 6, 9, 7, 15, 20, 26],
  },
  alcohol: { heavy: [4, 6, 5, 22, 32, 40] },
  sport: { often: [45, 28, 12, 30, 14, 5, 12, 4, 1] },
  sleep: { short: [6, 10, 16] },
  mood: { low: [2, 4, 7, 4, 7, 13, 9, 14, 24] },
  lonely: { yes: [6, 10, 18] },
  childhood: { hard: [12, 28, 55] },
  married: { no: [40, 18, 7] },
  closeness: { tense: [15], break: [2] },
  school: { middling: [20, 35, 42], badly: [4, 12, 30] },
  tenure: { '1to4': [48, 30, 18], under1: [28, 12, 6] },
  together: { '5to14': [35, 30, 10], under5: [60, 15, 5] },
  debts: { yes: [5, 11, 20] },
  jobless: { yes: [3, 7, 16] },
  outside: { yes: [4] },
  baby: { yes: [22, 9, 0] },
  out: { yes: [6, 4, 3] },
  parted: { yes: [5, 3, 4] },
  sick: { yes: [3, 12, 40] },
  spare: { little: [12, 35, 60] },
  home: { tense: [14], parted: [18] },
  near: { distant: [25] },
  company: { bad: [9] },
  skips: { yes: [12] },
  bullied: { yes: [11] },
  drugs: { yes: [6] },
  track: { trade: [40] },
  care: { talk: [45], time: [20], counsel: [5] },
  forMarks: { time: [35], lessons: [40], talkSchool: [10] },
  forSkips: { time: [25], limits: [35], talkSchool: [20] },
  forCompany: { time: [25], limits: [45], changeSchool: [4] },
  forBullied: { time: [30], talkSchool: [45], changeSchool: [6] },
  forDrugs: { time: [25], limits: [40], counsel: [10] },
  forQuit: { time: [30], talkSchool: [30], changeSchool: [8] },
};
const EDUCATION_AT_WORK = { middle: [47, 45, 45], low: [9, 12, 13] };
/** Of the chances that move a life's memory: one as good as another, as long as no two are alike. */
const OF_MEMORY = Object.fromEntries(Object.keys(ODDS_NUMBERS).map((id, k) => [id, 1.3 + (k % 7) * 0.25])) as Record<OddsId, number>;
export const ODDS: Record<OddsId, number> = {
  ...OF_MEMORY,
  'odds.loseJob.education.middle': 1.5, 'odds.loseJob.education.low': 2.4, 'odds.loseJob.contract.temporary': 3, 'odds.loseJob.contract.self': 1.4, 'odds.loseJob.tenure.1to4': 1.8, 'odds.loseJob.tenure.under1': 3.6,
  'odds.findJob.education.middle': 0.85, 'odds.findJob.education.low': 0.6,
  'odds.ill.education.middle': 1.3, 'odds.ill.education.low': 1.8, 'odds.ill.smoking.stopped': 1.2, 'odds.ill.smoking.daily': 1.6, 'odds.ill.alcohol.heavy': 1.25, 'odds.ill.sport.often': 0.75, 'odds.ill.sleep.short': 1.3, 'odds.ill.mood.low': 1.7, 'odds.ill.childhood.hard': 1.25, 'odds.ill.debts.yes': 1.3,
  'odds.die.education.middle.woman': 1.2, 'odds.die.education.middle.man': 1.6, 'odds.die.education.low.woman': 1.5, 'odds.die.education.low.man': 2.5, 'odds.die.smoking.stopped': 1.3, 'odds.die.smoking.daily': 2.3, 'odds.die.smoking.stopped.80plus': 1.1, 'odds.die.smoking.daily.80plus': 1.5, 'odds.die.alcohol.heavy': 1.4, 'odds.die.sport.often': 0.7, 'odds.die.lonely.yes': 1.3,
  'odds.separate.education.middle': 1.1, 'odds.separate.education.low': 1.3, 'odds.separate.married.no': 2.2, 'odds.separate.together.5to14': 1.6, 'odds.separate.together.under5': 2.4, 'odds.separate.closeness.tense': 2.6, 'odds.separate.jobless.yes': 1.6, 'odds.separate.debts.yes': 1.4,
  'odds.study.education.middle': 0.6, 'odds.study.education.low': 0.25, 'odds.study.school.middling': 0.6, 'odds.study.school.badly': 0.2, 'odds.study.track.trade': 0.5,
};
export const STRONG = {
  ...ODDS,
  'couple.sameSchooling': 45,
  ...(Object.fromEntries((Object.keys(SHARES) as Factor[]).flatMap((f) => Object.entries(SHARES[f]).flatMap(([level, by]) => GROUPS[FACTORS[f].given].map((g, k) => [shareId(f, level, g), by[k]])))) as Record<ShareId, number>),
  // People with work have more schooling than the others, most of all from 55 on.
  ...(Object.fromEntries(Object.entries(EDUCATION_AT_WORK).flatMap(([level, by]) => GROUPS.age.map((g, k) => [shareId('education', level, `${g}${WORKING}`), by[k]]))) as Record<ShareId, number>),
};

/** Weddings in %, as a couple moves in together and then each year, by age: TEST values too. */
export const WEDDINGS = { 'moment.wedAtOnce': 20, 'moment.wedUnder35': 20, 'moment.wed35to54': 10, 'moment.wed55plus': 5 } as const;
/**
 * How many of 100 couples with these years together are unmarried. Counted by hand, without odds.ts: of couples in their first five
 * years those whom no wedding has reached yet, and among the others as many as are missing from the share of all.
 */
export function unmarriedWith(together: string, band: number): number {
  const [no, first] = [SHARES.married.no[band], SHARES.together.under5[band]];
  const yearly = [WEDDINGS['moment.wedUnder35'], WEDDINGS['moment.wed35to54'], WEDDINGS['moment.wed55plus']][band];
  let [left, sum] = [100 - WEDDINGS['moment.wedAtOnce'], 0];
  for (let year = 0; year < 5; year++, left -= (left * yearly) / 100) sum += left / 5;
  return together === 'under5' ? sum : (100 * no - first * sum) / (100 - first);
}

/** Someone drawn from these shares, of everybody or of people with work: education first, then everything else given it. 'other' has the average of women and men. `asked`: only these answers. */
export function drawnFrom(seed: string, age: number, gender: Gender, working = false, asked?: readonly Factor[]): Known {
  const education = draw(seed, 'education', [bandOf(age)], working ? EDUCATION_AT_WORK : undefined) as Education;
  return answersOf(seed, age, gender, education, asked);
}

const EDUCATIONS = ['high', 'middle', 'low'] as const;
type Education = (typeof EDUCATIONS)[number];
const ALL_FACTORS = Object.keys(FACTORS) as Factor[];
const bandOf = (age: number) => (age < 35 ? 0 : age < 55 ? 1 : 2);
function draw(seed: string, f: Factor, groups: number[], shares: Record<string, number[]> = SHARES[f]): string {
  let left = 100 * luckOf(seed)(`answer ${f}`, 2026);
  for (const [level, by] of Object.entries(shares)) if ((left -= groups.reduce((sum, g) => sum + by[g], 0) / groups.length) < 0) return level;
  return FACTORS[f].levels[0];
}

/** The answers of someone with this schooling, or about a child of parents with it. */
function answersOf(seed: string, age: number, gender: Gender, education: Education, asked: readonly Factor[] = ALL_FACTORS): Known {
  const [band, e] = [bandOf(age), EDUCATIONS.indexOf(education)];
  const byGender = (from: number) => (gender === 'other' ? [from + e, from + 3 + e] : [from + e + (gender === 'man' ? 3 : 0)]);
  const group = (f: Factor): number[] => {
    switch (FACTORS[f].given) {
      case 'none': return [0];
      case 'age': return [band];
      case 'education': return [e];
      case 'ageEducation': return [3 * band + e];
      case 'genderEducation': return byGender(0);
      case 'ageGenderEducation': return byGender(6 * band);
    }
  };
  const others = asked.filter((f) => f !== 'education');
  const drawn: Partial<Record<Factor, string>> = Object.fromEntries(others.map((f) => [f, draw(seed, f, group(f))]));
  // The two go together: newer couples are more often unmarried.
  if (drawn.married && drawn.together) drawn.married = draw(seed, 'married', [0], { no: [unmarriedWith(drawn.together, band)] });
  return { age, gender, education, ...drawn } as Known;
}

/** The chances that are about a child: "education" is that of the parents. */
export const OF_CHILDREN: readonly Chance[] = ['study', 'marksDown', 'skip', 'bully', 'quit', 'quits', 'teenParent'];
/** The higher schooling of the two. */
export const higher = (a: Education, b: Education): Education => EDUCATIONS.find((e) => e === a || e === b)!;
/** Whether the two of a couple have the same schooling for being alike. */
export const alikeBy = (seed: string) => 100 * luckOf(seed)('alike', 2026) < STRONG['couple.sameSchooling'];
/** A child drawn from these shares, with one parent as often as STRONG says or with two: some couples are alike, the others drawn apart from each other. `told`: the schooling of one parent, of the two or the only one. */
export function childFrom(seed: string, age: number, gender: Gender, asked?: readonly Factor[]): { known: Known; told: Known } {
  const [a, other] = ['a', 'b'].map((who) => draw(`${who}${seed}`, 'education', [bandOf(age)]) as Education);
  const b = alikeBy(seed) ? a : other;
  const one = 100 * luckOf(seed)('one parent', 2026) < STRONG['share.home.parted'];
  const all = answersOf(seed, age, gender, one ? a : higher(a, b), asked);
  const { education: _, ...rest } = all;
  return one ? { known: all, told: all } : { known: { ...all, ofTwo: true }, told: { ...rest, ofTwo: a } };
}
