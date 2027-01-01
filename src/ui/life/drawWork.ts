/*
 * Schooling, kind of work and pay of people made up, drawn together: schooling by age, the kind of work given schooling, pay given
 * both. At every age the kinds of work keep their shares and each kind keeps its published spread of pay, so the averages over everybody
 * are those of the numbers (`pay.*`); only who stands where in them goes by schooling. Nothing here touches what a reader answers.
 */
import type { LifeNumber } from '../../data/schema';
import { EDUCATIONS, GROUPS, WORKING, ageGroup, shareId, type Education } from '../../life/factors';
import { alikeIn } from '../../life/odds';
import { normal, quantile, shareBelow } from '../../life/luck';
import { WORK_KINDS, type Gender, type LifeNumbers, type WorkKind } from '../../life/types';

/**
 * People with work of all people by age, from the same table as the shares of schooling: census of 2021 for Bucharest-Ilfov
 * (eurostat-census-education-2021), 20 to 34, 35 to 54, and 55 and over. It only serves to find the schooling of those without work.
 */
const AT_WORK = [0.816, 0.879, 0.246] as const;

/** The shares of the three levels of schooling at this age, in the order of EDUCATIONS, adding up to 1. `working`: whether they have a job, where that is known. */
export function schoolingShares(numbers: LifeNumbers, age: number, working?: boolean): number[] {
  const atWorkHere = AT_WORK[GROUPS.age.indexOf(ageGroup(age))];
  const [middle, low] = (['middle', 'low'] as const).map((level) => {
    const [everybody, atWork] = ['', WORKING].map((end) => numbers[shareId('education', level, `${ageGroup(age)}${end}`)].mid / 100);
    // Those without work are what is left of everybody once those with work are taken out.
    return working === undefined ? everybody : working ? atWork : Math.max(0, (everybody - atWorkHere * atWork) / (1 - atWorkHere));
  });
  return [Math.max(0, 1 - middle - low), middle, low];
}

/** Share of jobs in Bucharest by kind of work, % (assumption a-life-pay-bucharest). */
export const JOBS: Record<WorkKind, number> = { office: 22, tech: 12, trades: 15, transport: 7, care: 6, education: 5, services: 26, public: 7 };

/**
 * Employees in Romania in thousands, with a degree, with high school or a trade, and with at most ten classes. Firms and offices of ten
 * and more in 2022 by activity (Eurostat, earn_ses22_04): office is finance, real estate and professional services (K to M), services is
 * shops, restaurants and personal services (G, I, S). Trades here are manual jobs, while many graduates of factories and building firms
 * are their engineers and managers, so that row is by occupation instead: craft workers and machine operators, average 2023 to 2025
 * (lfsa_egised). No such table exists for Bucharest: see `together`.
 */
const SCHOOLING_OF: Record<WorkKind, readonly [high: number, middle: number, low: number]> = {
  office: [189, 66, 6], tech: [169, 46, 2], trades: [37, 2166, 222], transport: [52, 225, 13],
  care: [148, 183, 30], education: [289, 64, 7], services: [257, 544, 61], public: [184, 99, 22],
};

/**
 * Pay by schooling, compared with high school or a trade, in the order of EDUCATIONS. `work`: the same activity in Romania in 2022, a
 * month before tax (Eurostat, earn_ses22_23 and earn_ses22_04; 1.4 to 2.5 times with a degree from one activity to another; over all
 * activities 2.10 and 0.83). One pair serves all kinds of work, and the same one in Bucharest, of which nothing is published.
 * `pension`: income of a home for each person, from 65 on, average 2023 to 2025 (ilc_di08), because no pension by schooling is published;
 * homes share what comes in, so single pensions may differ more.
 */
const PAY_BY_SCHOOLING = { work: [2, 1, 0.845], pension: [1.46, 1, 0.76] } as const;

/** Net old-age pension in Bucharest: 3,582 lei before 4% deductions in the third quarter of 2026, at 5.22 lei per euro. The spread is an own estimate. */
const PENSION = { low: 390, mid: 640, high: 1050 };

/**
 * Of all people with work at this age, the share in each kind of work and schooling. The country's table is stretched row by row and
 * column by column until it has both the city's kinds of work and its schooling at this age, which keeps how strongly the two go together.
 */
function together(numbers: LifeNumbers, age: number): Record<WorkKind, number[]> {
  const schooling = schoolingShares(numbers, age, true);
  const table = Object.fromEntries(WORK_KINDS.map((k) => [k, [...SCHOOLING_OF[k]]])) as Record<WorkKind, number[]>;
  for (let round = 0; round < 30; round++) {
    EDUCATIONS.forEach((_, e) => {
      const all = WORK_KINDS.reduce((sum, k) => sum + table[k][e], 0);
      for (const k of WORK_KINDS) table[k][e] *= schooling[e] / all;
    });
    for (const k of WORK_KINDS) {
      const all = table[k].reduce((a, b) => a + b, 0);
      table[k] = table[k].map((v) => (v * JOBS[k]) / 100 / all);
    }
  }
  return table;
}

/** The level at place u (0 to 1) of these shares. */
export const schoolingAt = (shares: readonly number[], u: number): Education => EDUCATIONS[shares.findIndex((_, e) => u < shares.slice(0, e + 1).reduce((a, b) => a + b, 0))] ?? 'middle';

/**
 * The place (0 to 1) of a partner in the schooling of their age: some couples are alike and share one place, the others are drawn apart
 * (`couple.sameSchooling`). Both keep the shares of their own age and work. `same`: the luck of being alike.
 */
export const partnerPlace = (numbers: LifeNumbers, own: number, same: number, apart: number): number => (same < alikeIn(numbers) ? own : apart);

/** The kind of work at place u (0 to 1) among people of this age and schooling. */
export function kindAt(numbers: LifeNumbers, { age, education }: { age: number; education: Education }, u: number): WorkKind {
  const table = together(numbers, age);
  const e = EDUCATIONS.indexOf(education);
  let left = u * WORK_KINDS.reduce((sum, k) => sum + table[k][e], 0);
  return WORK_KINDS.find((k) => (left -= table[k][e]) < 0) ?? 'services';
}

/**
 * The place (0 to 1) in the pay of everybody that belongs to place u among people of one schooling. Schooling moves the middle of each
 * group by its published ratio; what is left of the spread of everybody is the spread inside the groups. All groups together fill the
 * places from 0 to 1 evenly again.
 */
function placeOf(pay: LifeNumber, ratios: readonly number[], shares: readonly number[], education: Education, u: number): number {
  // Nine in ten lie below this many standard deviations.
  const z90 = normal(0.9);
  const total = shares.reduce((a, b) => a + b, 0);
  const at = ratios.map(Math.log);
  const middle = at.reduce((sum, v, e) => sum + (v * shares[e]) / total, 0);
  const between = at.reduce((sum, v, e) => sum + ((v - middle) ** 2 * shares[e]) / total, 0);
  const all = (Math.log(pay.high / pay.low) / (2 * z90)) ** 2;
  // People of the same schooling never earn all the same: at least half of the spread stays, whatever the shares.
  const inside = Math.sqrt(Math.max(all / 4, all - between));
  const own = at[EDUCATIONS.indexOf(education)] + inside * normal(u);
  return shares.reduce((sum, share, e) => sum + (share / total) * shareBelow({ ...pay, low: -z90, mid: 0, high: z90 }, (own - at[e]) / inside), 0);
}

/** Pay at this age compared with the average of the kind of work, from the model's own numbers for starting pay and experience. */
export function payAtAge(numbers: LifeNumbers, age: number): number {
  const by = (id: 'pay.growthUnder30' | 'pay.growth30to44' | 'pay.growth45plus', years: number) => (1 + numbers[id].mid / 100) ** Math.max(0, years);
  return (
    (1 + numbers['pay.starter'].mid / 100) *
    by('pay.growthUnder30', Math.min(age, 30) - 23) * by('pay.growth30to44', Math.min(age, 45) - 30) * by('pay.growth45plus', age - 45)
  );
}

type Who = { age: number; gender: Gender; education: Education };

/** Net pay a month at place u (0 to 1) among people of this schooling who do this work. */
export function payFor(numbers: LifeNumbers, kind: WorkKind, { age, gender, education }: Who, u: number): number {
  const gap = numbers['pay.womenGap'].mid / 100;
  const level = gender === 'woman' ? (2 * (1 - gap)) / (2 - gap) : gender === 'man' ? 2 / (2 - gap) : 1;
  const spread = numbers[`pay.${kind}`];
  const place = placeOf(spread, PAY_BY_SCHOOLING.work, together(numbers, age)[kind], education, u);
  return Math.max(numbers['pay.minimum'].mid, quantile(spread, place) * payAtAge(numbers, age) * level);
}

/** The same for a pension. Women's are lower than men's (own estimate). */
export function pensionFor(numbers: LifeNumbers, { age, gender, education }: Who, u: number): number {
  const spread = { ...numbers['pay.office'], ...PENSION };
  const place = placeOf(spread, PAY_BY_SCHOOLING.pension, schoolingShares(numbers, age, false), education, u);
  return quantile(spread, place) * (gender === 'woman' ? 0.9 : gender === 'man' ? 1.13 : 1);
}
