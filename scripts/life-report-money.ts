/*
 * Two parts of the balance report about money: what a plan for saving leads to, and what a child costs by age.
 * It only counts: nothing here judges a result.
 */
import { childCostId } from '../src/life/engine/money';
import { LAST, newRun } from '../src/life/engine/state';
import { step } from '../src/life/engine/step';
import { start, viewOf } from '../src/life/engine/view';
import { SAVE_PLANS, type Character, type LifeContext, type SavePlan } from '../src/life/types';

/** No plan first, then the four plans. */
export const PLANS: readonly SavePlan[] = ['usual', ...SAVE_PLANS];

export type PlanResult = {
  plan: SavePlan;
  /** Lives that reach 2040; the rest of the figures are counted over them. */
  reached: number;
  /** Savings in 2040 (below zero = owed): one in ten has less than the first, half less than the second, nine in ten less than the third. */
  saved: [number, number, number];
  /** Share (%) that owes money in 2040, home loans not counted. */
  debt: number;
};

/**
 * Every person's life `lives` times with each plan made in 2026 and kept to, making ordinary decisions as often as people do. The seeds
 * are the same for every plan, so what differs follows from the plan.
 */
export function planResults(people: readonly Character[], ctx: LifeContext, lives: number): PlanResult[] {
  return PLANS.map((plan) => {
    const ends = people.flatMap((character, who) =>
      Array.from({ length: lives }, (_, k) => {
        const run = newRun(character, ctx, `report${who}-${k}`, true);
        const s = start(run);
        s.plan = plan;
        while (s.alive && s.i < LAST) step(run, s, undefined, undefined);
        return s.alive ? [viewOf(run, s).money.savings] : [];
      }).flat(),
    ).sort((a, b) => a - b);
    const at = (p: number) => ends[Math.min(ends.length - 1, Math.floor(p * ends.length))] ?? NaN;
    return { plan, reached: ends.length, saved: [at(0.1), at(0.5), at(0.9)], debt: (100 * ends.filter((v) => v < -5).length) / ends.length };
  });
}

/** The three age groups of a child, with the ages (whole years) that each number holds for. */
export const CHILD_AGES = [[0, 5], [6, 14], [15, 18]] as const;

export type ChildCost = {
  from: number;
  to: number;
  /** Share of the first adult's basic costs, in %, a month in euros, and over all the years of the group; each as low, middle, high. */
  share: [number, number, number];
  month: [number, number, number];
  total: [number, number, number];
};

/** What a child who lives at home costs by age, without a budget and not abroad. Low and high move both numbers to that end. */
export function childByAge(ctx: LifeContext): ChildCost[] {
  const adult = ctx.numbers['cost.adult'];
  return CHILD_AGES.map(([from, to]) => {
    const child = ctx.numbers[childCostId(from)];
    const ends = ['low', 'mid', 'high'] as const;
    const share = ends.map((e) => child[e]) as ChildCost['share'];
    const month = ends.map((e) => (adult[e] * child[e]) / 100) as ChildCost['month'];
    return { from, to, share, month, total: month.map((m) => m * 12 * (to - from + 1)) as ChildCost['total'] };
  });
}
