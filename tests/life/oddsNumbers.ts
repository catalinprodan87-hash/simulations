/*
 * Strong TEST values for the shares and relative risks of factors.ts, by age, gender and education, so that a wrong group, a factor used
 * twice or one left out shows. Not researched and never shown.
 */
import { FACTORS, GROUPS, ODDS_NUMBERS, WORKING, shareId, type Factor, type OddsId, type ShareId } from '../../src/life/factors';
import { luck } from '../../src/life/luck';
import type { Gender } from '../../src/life/types';
import type { Known } from '../../src/life/odds';

/** Share in % of each level but the first, for the groups in the order of factors.ts. */
const SHARES: { [F in Factor]: Record<string, number[]> } = {
  education: { middle: [50, 48, 52], low: [12, 17, 30] },
  contract: { temporary: [3, 8, 15], self: [8, 12, 30] },
  smoking: { stopped: [18, 14, 8, 24, 22, 20], daily: [14, 20, 16, 22, 34, 44] },
  alcohol: { heavy: [4, 6, 5, 22, 32, 40] },
  sport: { often: [30, 14, 5] },
  sleep: { short: [6, 10, 16] },
  mood: { low: [4, 7, 13] },
  lonely: { yes: [6, 10, 18] },
  childhood: { hard: [12, 28, 55] },
  married: { no: [18] },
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
  'odds.die.education.middle.woman': 1.2, 'odds.die.education.middle.man': 1.6, 'odds.die.education.low.woman': 1.5, 'odds.die.education.low.man': 2.5, 'odds.die.smoking.stopped': 1.3, 'odds.die.smoking.daily': 2.3, 'odds.die.alcohol.heavy': 1.4, 'odds.die.sport.often': 0.7, 'odds.die.lonely.yes': 1.3,
  'odds.separate.education.middle': 1.1, 'odds.separate.education.low': 1.3, 'odds.separate.married.no': 2.2, 'odds.separate.together.5to14': 1.6, 'odds.separate.together.under5': 2.4, 'odds.separate.closeness.tense': 2.6, 'odds.separate.jobless.yes': 1.6, 'odds.separate.debts.yes': 1.4,
  'odds.study.education.middle': 0.6, 'odds.study.education.low': 0.25, 'odds.study.school.middling': 0.6, 'odds.study.school.badly': 0.2, 'odds.study.track.trade': 0.5,
};
export const STRONG = {
  ...ODDS,
  ...(Object.fromEntries((Object.keys(SHARES) as Factor[]).flatMap((f) => Object.entries(SHARES[f]).flatMap(([level, by]) => GROUPS[FACTORS[f].given].map((g, k) => [shareId(f, level, g), by[k]])))) as Record<ShareId, number>),
  // People with work have more schooling than the others, most of all from 55 on.
  ...(Object.fromEntries(Object.entries(EDUCATION_AT_WORK).flatMap(([level, by]) => GROUPS.age.map((g, k) => [shareId('education', level, `${g}${WORKING}`), by[k]]))) as Record<ShareId, number>),
};

/** Someone drawn from these shares, of everybody or of people with work: education first, then everything else given it. 'other' has the average of women and men. */
export function drawnFrom(seed: string, age: number, gender: Gender, working = false): Known {
  let n = 0;
  const u = () => luck(seed, `answer${n++}`, 2026);
  const band = age < 35 ? 0 : age < 55 ? 1 : 2;
  const draw = (f: Factor, groups: number[], shares: Record<string, number[]> = SHARES[f]) => {
    let left = 100 * u();
    for (const [level, by] of Object.entries(shares)) if ((left -= groups.reduce((sum, g) => sum + by[g], 0) / groups.length) < 0) return level;
    return FACTORS[f].levels[0];
  };
  const education = draw('education', [band], working ? EDUCATION_AT_WORK : undefined);
  const e = ['high', 'middle', 'low'].indexOf(education);
  const group = (f: Factor): number[] => {
    const { given } = FACTORS[f];
    return given === 'none' ? [0] : given === 'age' ? [band] : given === 'education' ? [e] : gender === 'other' ? [e, 3 + e] : [e + (gender === 'man' ? 3 : 0)];
  };
  const others = (Object.keys(FACTORS) as Factor[]).filter((f) => f !== 'education');
  return { age, gender, education, ...Object.fromEntries(others.map((f) => [f, draw(f, group(f))])) } as Known;
}
