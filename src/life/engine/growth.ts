/* How pay moves with the city: growth in GDP per person, more or less for work that machines change more than the average. */
import { quantile } from '../luck';
import { WORK_KINDS, type Gender, type LifeContext, type WorkKind } from '../types';
import { extraExposure } from './chances';
import { byGender, type Run } from './state';

/** Real growth in average pay from year i to i + 1, before the effect of machines. */
export const averageGrowth = (run: Pick<Run, 'w' | 'n'>, i: number) => (run.w.gdpPerPerson[i + 1] / run.w.gdpPerPerson[i] - 1) * (run.n('pay.growthPass') / 100);
/** Average pay in year i compared with 2026: `State.level` of every life. */
export function levelIn({ world, numbers }: LifeContext, i: number): number {
  let level = 1;
  for (let k = 0; k < i; k++) level *= 1 + averageGrowth({ w: world, n: (id) => numbers[id]?.mid ?? 0 }, k);
  return level;
}

export const experienceId = (age: number) => (age < 30 ? 'pay.growthUnder30' : age < 45 ? 'pay.growth30to44' : 'pay.growth45plus');
/** What a year of work at this age adds to pay, on top of the average. */
export const experience = (run: Run, age: number) => run.n(experienceId(age)) / 100;

/** The same for one kind of work (or, when it is not known, for the average). */
export function payGrowth(run: Run, kind: WorkKind | null, i: number): number {
  if (!kind) return averageGrowth(run, i);
  return averageGrowth(run, i) + (run.n('pay.aiDrag') / 100) * extraExposure(run, kind) * ((run.w.tasksAutomated[i + 1] - run.w.tasksAutomated[i]) / 10);
}

/** Pay in a kind of work in year i for someone whose pay we don't know, at place u (0 to 1) among people who do it. */
export function payIn(run: Run, kind: WorkKind, i: number, u: number, gender?: Gender): number {
  return quantile(run.ctx.numbers[`pay.${kind}`], u) * payLevel(run, kind, i, gender);
}

/** What turns a figure of 2026 for women and men together into one of year i for this gender. */
export function payLevel(run: Run, kind: WorkKind, i: number, gender?: Gender): number {
  // The published figure is the average of women and men, taken as equally many.
  const gap = run.n('pay.womenGap') / 100;
  let level = gender ? byGender(gender, (2 * (1 - gap)) / (2 - gap), 2 / (2 - gap)) : 1;
  for (let k = 0; k < i; k++) level *= 1 + payGrowth(run, kind, k);
  return level;
}

/** A kind of work drawn by luck, each equally likely. */
export const luckyKind = (run: Run, key: string, i: number, from: readonly WorkKind[] = WORK_KINDS): WorkKind =>
  from[Math.min(from.length - 1, Math.floor(run.d(key, i) * from.length))];
