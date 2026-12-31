/* The balance report's money parts: plans for saving and a child by age. The numbers are read from life.json. */
import { describe, expect, it } from 'vitest';
import { cityPeople } from '../../scripts/life-people';
import { context } from '../../scripts/life-measure';
import { PLANS, childByAge, planResults } from '../../scripts/life-report-money';

const ctx = context('managed');

describe('the plans for saving the report counts', () => {
  const person = { ...cityPeople(ctx.numbers).people[0], age: 30, work: 'office' as const, pay: 1500, savings: 1000 };
  const results = planResults([person], ctx, 40);

  it('counts no plan and each of the four', () => {
    expect(results.map((r) => r.plan)).toEqual(PLANS);
    expect(PLANS).toEqual(['usual', 0, 25, 50, 75]);
  });

  it('plays the same lives under every plan, so that the same number reach 2040', () => {
    expect(new Set(results.map((r) => r.reached)).size).toBe(1);
    expect(results[0].reached).toBeGreaterThan(0);
  });

  it('gives savings in order and a share in debt from 0 to 100', () => {
    for (const r of results) {
      expect(r.saved[0]).toBeLessThanOrEqual(r.saved[1]);
      expect(r.saved[1]).toBeLessThanOrEqual(r.saved[2]);
      expect(r.debt).toBeGreaterThanOrEqual(0);
      expect(r.debt).toBeLessThanOrEqual(100);
    }
  });
});

describe('a child by age', () => {
  const ages = childByAge(ctx);

  it('covers every age from birth to 18 once', () => {
    expect(ages.flatMap((c) => Array.from({ length: c.to - c.from + 1 }, (_, i) => c.from + i))).toEqual(Array.from({ length: 19 }, (_, i) => i));
  });

  it('is the number for that age times the adult’s basic costs, a month and over the years of the group', () => {
    const adult = ctx.numbers['cost.adult'];
    expect(ages[0].month[1]).toBeCloseTo((adult.mid * ctx.numbers['cost.child0to5'].mid) / 100, 6);
    expect(ages[1].month[0]).toBeCloseTo((adult.low * ctx.numbers['cost.child6to14'].low) / 100, 6);
    expect(ages[2].month[2]).toBeCloseTo((adult.high * ctx.numbers['cost.child15to18'].high) / 100, 6);
    expect(ages[0].total[1]).toBeCloseTo(ages[0].month[1] * 72, 6);
  });
});
