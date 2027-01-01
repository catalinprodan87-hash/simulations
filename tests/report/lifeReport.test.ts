/* The balance report's own rules: who is played, and what it counts. The numbers are read from life.json. */
import { describe, expect, it } from 'vitest';
import { illShare } from '../../src/life/engine/chances';
import { newRun } from '../../src/life/engine/state';
import { PLACE_IDS, SECTOR_PEOPLE } from '../../src/life/numbers';
import type { LifeNumberId } from '../../src/life/numbers';
import type { LifeNumbers } from '../../src/life/types';
import { answered, cityPeople } from '../../scripts/life-people';
import { context, emptyDeaths, illRatio, liveAll, type Cell } from '../../scripts/life-measure';

const ctx = context('managed');
const set = (numbers: LifeNumbers, values: Partial<Record<LifeNumberId, number>>): LifeNumbers => ({
  ...numbers,
  ...Object.fromEntries(Object.entries(values).map(([id, v]) => [id, { ...numbers[id as LifeNumberId], low: v, mid: v, high: v }])),
});

describe('the people the report plays', () => {
  const { people } = cityPeople(ctx.numbers);

  it('are spread over the six neighbourhoods as people are over the six sectors', () => {
    const all = Object.values(SECTOR_PEOPLE).reduce((a, b) => a + b, 0);
    for (const place of PLACE_IDS) {
      const there = people.filter((p) => p.place === place).length;
      expect(Math.abs(there - (people.length * SECTOR_PEOPLE[place]) / all)).toBeLessThanOrEqual(1);
    }
  });

  it('start with a long illness as often as the model’s own yearly chances give', () => {
    const none = set(ctx.numbers, { 'illness.under30': 0, 'illness.30to44': 0, 'illness.45to59': 0, 'illness.60plus': 0 });
    const ill = (numbers: LifeNumbers) => cityPeople(numbers).people.filter((p) => p.ill).length;
    expect(ill(none)).toBeLessThanOrEqual(6); // 1% at 16, the rule of the model
    expect(ill(ctx.numbers)).toBeGreaterThan(30);
  });

  it('have as many ill people in each wide age group as those chances give, not only in all', () => {
    const run = newRun(people[0], ctx, 'test', true);
    for (const [from, to] of [[18, 45], [45, 65], [65, 200]]) {
      const group = people.filter((p) => p.age >= from && p.age < to);
      const expected = group.reduce((sum, p) => sum + illShare(run, p.gender, p.age), 0);
      expect(Math.abs(group.filter((p) => p.ill).length - expected)).toBeLessThanOrEqual(2);
    }
  });

  it('have a loan only when their pay carries one on a flat where they live', () => {
    const dear = set(ctx.numbers, { 'price.obor': 10_000_000 });
    expect(cityPeople(dear).people.filter((p) => p.place === 'obor' && p.home === 'loan')).toEqual([]);
    expect(cityPeople(dear).people.some((p) => p.place !== 'obor' && p.home === 'loan')).toBe(true);
  });

  it('have the schooling their work and pay were drawn with', () => {
    const city = cityPeople(ctx.numbers);
    const told = answered(city, ctx);
    told.forEach((p, k) => {
      expect(p.start!.education).toBe(city.schooling[k].education);
      expect(p.start!.partnerEducation).toBe(city.schooling[k].partnerEducation);
      expect(p.start!.partnerEducation !== undefined).toBe(p.partner);
    });
    const pay = (education: string) => {
      const of = told.filter((p) => !['looking', 'student', 'retired'].includes(p.work) && p.start!.education === education);
      return of.reduce((sum, p) => sum + p.pay, 0) / of.length;
    };
    expect(pay('high')).toBeGreaterThan(1.4 * pay('middle'));
  });
});

describe('what the report counts in the lives', () => {
  const person = { ...cityPeople(ctx.numbers).people[0], age: 30, work: 'office' as const, pay: 1200 };

  it('counts deaths of ill and other people against the published rate of the same years', () => {
    const deaths = emptyDeaths();
    const lived = liveAll([{ ...person, age: 70, work: 'retired', ill: true }], ctx, 50, undefined, deaths);
    expect(deaths.ill['65plus'].cases).toBeGreaterThan(0);
    expect(deaths.well['65plus'].cases).toBe(0);
    expect(deaths.ill['65plus'].hits).toBe(lived.filter((l) => l.views.length <= 14).length);
    expect(deaths.ill['65plus'].expected).toBeGreaterThan(0);
  });

  it('compares ill with not ill inside each age and sex, so that who is older does not move the ratio', () => {
    // Twice the deaths among the ill in both cells; the ill are mostly in the older one.
    const cells: Cell[] = [
      { age: 50, ill: { cases: 100, hits: 2 }, well: { cases: 900, hits: 9 } },
      { age: 60, ill: { cases: 900, hits: 90 }, well: { cases: 100, hits: 5 } },
    ];
    expect(illRatio(cells)).toBeCloseTo(2, 5);
    expect(illRatio([])).toBeNaN();
  });

  it('keeps the pension a life has earned abroad', () => {
    const goes = { ...ctx, numbers: set(ctx.numbers, { 'ordinary.abroadUnder40': 100, 'act.abroad.returns': 0 }) };
    const [left] = liveAll([person], goes, 1);
    expect(left.abroadPension).toBeGreaterThan(0);
    const stays = { ...ctx, numbers: set(ctx.numbers, { 'ordinary.abroadUnder40': 0, 'ordinary.abroadOver40': 0, 'ordinary.abroadOver60': 0 }) };
    expect(liveAll([person], stays, 1)[0].abroadPension).toBe(0);
  });
});
