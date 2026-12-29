// @vitest-environment node
// Rent and price are worked out in one place, and the life, the cards and the lists all give the same amounts.
import { expect, it } from 'vitest';
import { FIRST_YEAR, FUTURE_IDS, YEARS, type Year } from '../../src/data/schema';
import { flatPrice, usualRentNow } from '../../src/life/actions';
import { liveTo } from '../../src/life/engine';
import { cityRent, homeSize, usualPrice, usualRent } from '../../src/life/homes';
import { PLACE_IDS } from '../../src/life/numbers';
import { CALM, TEST_VALUES, person, testContext } from './testNumbers';

const mid = (id: keyof typeof TEST_VALUES) => TEST_VALUES[id][1];

it('the formulas: a share of the city average, and a price that follows part of the change in rent', () => {
  const ctx = testContext('ai-boom');
  const { rent } = ctx.world;
  YEARS.forEach((year, i) => {
    expect(cityRent(ctx, year)).toBe(rent[i]);
    for (const p of PLACE_IDS) {
      expect(usualRent(ctx, p, year)).toBeCloseTo((rent[i] * mid(`rent.${p}`)) / 100, 8);
      expect(usualRent(ctx, p, year, true)).toBeCloseTo((rent[i] * mid(`rent.${p}`) * (1 + mid('rent.family') / 100)) / 100, 8);
      expect(usualPrice(ctx, p, year, 1.35)).toBeCloseTo(1.35 * mid(`price.${p}`) * (1 + (mid('home.priceFollowsRent') / 100) * (rent[i] / rent[0] - 1)), 6);
    }
  });
  expect([homeSize(ctx, false), homeSize(ctx, true)]).toEqual([1, 1 + mid('home.family') / 100]);
  // Prices never fall below nothing.
  const fallen = testContext('managed', { 'home.priceFollowsRent': 1000 });
  fallen.world = { ...fallen.world, rent: fallen.world.rent.map((v, i) => (i ? v / 2 : v)) };
  expect(usualPrice(fallen, 'obor', 2030)).toBe(0);
});

it('a life, its cards and the formulas agree in every year, neighbourhood and future', () => {
  for (const future of FUTURE_IDS) {
    const ctx = testContext(future, CALM);
    for (const place of PLACE_IDS) for (const children of [[], [1]]) {
      const [tenant, owner] = (['rent', 'own'] as const).map((home) => liveTo({ character: person({ place, home, children, pay: 3000 }), seed: 'x' }, ctx, {}, 2040));
      tenant.forEach(({ view }, i) => {
        const year: Year = FIRST_YEAR + i;
        const family = children.length > 0;
        expect(view.home.cost).toBeCloseTo(usualRent(ctx, place, year, family), 8);
        expect(usualRentNow(view, ctx)).toBeCloseTo(usualRent(ctx, place, year, family), 8);
        expect(owner[i].view.home.worth).toBeCloseTo(usualPrice(ctx, place, year, homeSize(ctx, family)), 6);
        expect(flatPrice(view, ctx)).toBeCloseTo(owner[i].view.home.worth!, 6);
      });
    }
  }
});
