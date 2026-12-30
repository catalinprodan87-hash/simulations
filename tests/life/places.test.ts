// @vitest-environment node
// The neighbourhood someone lives in, and moving to another one.
import { describe, expect, it } from 'vitest';
import { FUTURE_IDS, type Year } from '../../src/data/schema';
import { actionCosts, actionTitle, actionWhy, moveNumbers, optionsIn } from '../../src/life/actions';
import { hundred, liveTo, tryAction } from '../../src/life/engine';
import { luck } from '../../src/life/luck';
import { PLACE_IDS, PLACE_NAMES, isMove, moveId, placeOf, type PlaceId } from '../../src/life/numbers';
import type { Character, Choices, LifeContext, YearRecord } from '../../src/life/types';
import { CALM, TEST_VALUES, flatContext, person, testContext } from './testNumbers';

type Over = Parameters<typeof flatContext>[0];
const calm = (over: Over = {}) => flatContext({ ...CALM, ...over });
const live = (c: Partial<Character>, ctx: LifeContext = calm(), choices: Choices = {}, year: Year = 2040, seed = 'x') => liveTo({ character: person(c), seed }, ctx, choices, year);
const mid = (id: keyof typeof TEST_VALUES) => TEST_VALUES[id][1];
const option = (c: Partial<Character>, id: `move-${PlaceId}`, ctx = calm(), choices: Choices = {}, year: Year = 2026) => optionsIn({ character: person(c), seed: 'x' }, ctx, choices, year).find((o) => o.id === id)!;
const texts = (years: YearRecord[]) => years.flatMap((r) => r.events.map((e) => e.text));
const [cityRent] = calm().world.rent;
const trip = calm().world.commuteMinutes[0];
const others = (p: PlaceId) => PLACE_IDS.filter((x) => x !== p);

/** Numbers of neighbourhoods named by a year's events. */
const named = (years: YearRecord[]) => new Set(years.flatMap((r) => r.events.flatMap((e) => e.refs.flatMap((x) => ('number' in x ? (/^(?:rent|price)\.(?!family)(.+)$/.exec(x.number)?.slice(1) ?? []) : [])))));

describe('where someone lives', () => {
  it.each(PLACE_IDS)('%s: rent, price and the trip to work are those of the neighbourhood', (place) => {
    const tenant = live({ place })[0].view;
    expect(tenant.home).toMatchObject({ place, tenure: 'rent' });
    expect(tenant.home).not.toHaveProperty('worth');
    expect(tenant.home.cost).toBeCloseTo((cityRent * mid(`rent.${place}`)) / 100, 8);
    const owner = live({ place, home: 'own' })[0].view;
    expect(owner.home.worth).toBeCloseTo(mid(`price.${place}`), 6);
    // Ten trips a week, compared with a place whose trip is the average.
    const average = live({ place }, calm({ [`commute.${place}`]: 0 }))[0].view.free;
    expect(tenant.free).toBeCloseTo(average - (10 * mid(`commute.${place}`)) / 60, 8);
  });

  it('travel follows the city, never falls below zero, and is shorter with a four-day week or work from home', () => {
    const ctx = testContext('managed', { ...CALM, 'commute.obor': -5, 'act.fourday.works': 100, 'act.remote.works': 100, 'act.remote.days': 2 });
    const at = (over: Over, choices: Choices = {}) => live({ place: 'obor' }, testContext('managed', { ...CALM, 'act.fourday.works': 100, 'act.remote.works': 100, 'act.remote.days': 2, ...over }), choices).map((r) => r.view.free);
    const minutes = ctx.world.commuteMinutes;
    const [free, none] = [at({ 'commute.obor': -5 }), at({ 'commute.obor': -1000 })];
    minutes.forEach((m, i) => expect(none[i] - free[i]).toBeCloseTo((10 * (m - 5)) / 60, 8));
    // Two days at home leave three days of travel, a four-day week leaves four.
    const difference = (choices: Choices) => at({ 'commute.obor': -1000 }, choices)[1] - at({ 'commute.obor': -5 }, choices)[1];
    expect(difference({ 2026: 'remote' })).toBeCloseTo((6 * (minutes[1] - 5)) / 60, 8);
    expect(difference({ 2026: 'fourday' })).toBeCloseTo((8 * (minutes[1] - 5)) / 60, 8);
  });

  it('nobody who has stopped working travels', () => {
    const free = PLACE_IDS.map((place) => live({ place, age: 80, work: 'retired', pay: 500 })[0].view.free);
    expect(new Set(free).size).toBe(1);
  });

  it('buying, selling, moving out and meeting a partner stay in the neighbourhood, with its numbers behind every sentence', () => {
    for (const place of PLACE_IDS) {
      const ctx = calm({ 'cost.adult': 300 });
      const bought = live({ place, savings: 60000, pay: 3500 }, ctx, { 2026: 'buy', 2028: 'sell' }, 2030);
      expect(bought[1].view.home).toMatchObject({ place, spot: 'bought' });
      expect(bought[1].view.home.worth).toBeCloseTo(mid(`price.${place}`), 6);
      expect(bought[3].view.home.cost).toBeCloseTo((cityRent * mid(`rent.${place}`)) / 100, 8);
      const out = live({ place, home: 'parents', pay: 2500 }, ctx, { 2026: 'moveOut' }, 2028);
      const met = live({ place, home: 'parents', pay: 2500, age: 25 }, calm({ 'ordinary.partnerUnder40': 100 }), {}, 2027);
      const parted = live({ place, home: 'own', partner: true, partnerPay: 900 }, calm({ 'separation.under40': 100 }), {}, 2028);
      for (const years of [bought, out, met, parted]) {
        expect(years.every((r) => r.view.home.place === place)).toBe(true);
        expect([...named(years)]).toEqual([place]);
      }
      for (const id of ['buy', 'sell', 'moveOut', 'smaller', 'abroad'] as const)
        for (const { refs } of [actionCosts(id, bought[1].view, ctx), actionWhy(id, bought[3].view, ctx, 2029)])
          for (const r of refs) if ('number' in r && /^(rent|price|commute)\.(?!family)/.test(r.number)) expect(r.number).toMatch(new RegExp(`\\.${place}$`));
    }
  });
});

describe('a tenant moves', () => {
  it('pays for the move and then the rent there; the sentence gives the same amount', () => {
    for (const to of others('titan')) {
      const [before, after] = live({ pay: 2500 }, calm(), { 2026: moveId(to) }, 2027);
      expect(after.action).toEqual({ id: moveId(to), result: 'worked' });
      expect(after.view.home).toMatchObject({ place: to, tenure: 'rent' });
      expect(after.view.home.cost).toBeCloseTo((before.view.home.cost * mid(`rent.${to}`)) / mid('rent.titan'), 8);
      expect(after.view.money.oneOff).toBe(mid('act.smaller.cost'));
      expect(texts([after])).toEqual([expect.stringMatching(new RegExp(`^You move to ${PLACE_NAMES[to]} and rent a flat there for about €\\d+ a month\\.$`))]);
      expect(after.view.free - before.view.free).toBeCloseTo((10 * (mid('commute.titan') - mid(`commute.${to}`))) / 60, 8);
    }
  });

  it('an entered rent and a cheaper flat move in proportion to the usual rents', () => {
    const ctx = testContext('managed', { ...CALM, 'act.smaller.rent': -20 });
    const { rent } = ctx.world;
    const ratio = mid('rent.obor') / mid('rent.titan');
    const c = { homePay: 300, pay: 2500, savings: 9000 };
    const years = live(c, ctx, { 2026: 'smaller', 2028: 'move-obor' }, 2032);
    years.slice(3).forEach((r, k) => expect(r.view.home.cost).toBeCloseTo((300 * 0.8 * ratio * rent[k + 3]) / rent[0], 8));
    expect(option(c, 'move-titan', ctx, { 2026: 'smaller', 2028: 'move-obor' }, 2030).possible).toBe(true);
    // A cheaper flat first or the move first: the same rent.
    const other = live(c, ctx, { 2026: 'move-obor', 2028: 'smaller' }, 2032);
    expect(other[6].view.home.cost).toBeCloseTo(years[6].view.home.cost, 8);
    // Children change the rent of a usual flat, before and after a move.
    const family = live({ pay: 3000, children: [3] }, calm(), { 2026: 'move-obor' }, 2027);
    expect(family[1].view.home.cost).toBeCloseTo((cityRent * (1 + mid('rent.family') / 100) * mid('rent.obor')) / 100, 8);
  });

  it('there and back in later years: the rent, the trip and the place are what they would have been', () => {
    for (const homePay of [undefined, 420]) {
      const ctx = testContext('fractured', CALM);
      const c = { pay: 3000, savings: 20000, homePay };
      const stayed = live(c, ctx);
      const years = live(c, ctx, { 2028: 'move-rahova', 2033: 'move-titan' });
      expect(years.map((r) => r.view.home.place)).toEqual([...Array(3).fill('titan'), ...Array(5).fill('rahova'), ...Array(7).fill('titan')]);
      years.slice(8).forEach((r, k) => {
        expect(r.view.home.cost).toBeCloseTo(stayed[k + 8].view.home.cost, 8);
        expect(r.view.free).toBeCloseTo(stayed[k + 8].view.free, 8);
      });
    }
  });

  it('without the money for it, the reason names what is missing', () => {
    const poor = option({ pay: 900, savings: 100 }, 'move-berceni');
    expect(poor.possible).toBe(false);
    expect(poor.reason).toMatch(/^Moving costs about €500, €400 more than your savings and what you would have left in a year with the rent there\.$/);
    expect(poor.reasonRefs).toContainEqual({ number: 'act.smaller.cost' });
    // A few cents missing are never "€0 more".
    expect(option({ pay: 900, savings: 499 }, 'move-berceni').reason).toContain(', a little more than');
    // Enough for the move, but not for a higher rent; a lower one is possible even for someone who is short today.
    const c = { pay: 1050, savings: 3000 };
    const { left } = live(c)[0].view.money;
    expect(left).toBeGreaterThan(0);
    const short = option(c, 'move-aviatiei');
    expect(short.reason).toMatch(/^You would be about €\d+ short each month with the rent there\.$/);
    expect(short.reasonRefs).toEqual(expect.arrayContaining([{ number: 'rent.titan' }, { number: 'rent.aviatiei' }]));
    expect(live({ ...c, pay: 700 })[0].view.money.left).toBeLessThan(-100);
    expect(option({ ...c, pay: 700 }, 'move-rahova').possible).toBe(true);
    expect(option({ ...c, pay: 700 }, 'move-aviatiei').possible).toBe(false);
  });
});

describe('a tenant pays for the move with what the new rent leaves', () => {
  it('a cheaper flat too: the year after the move has the lower rent', () => {
    const cheaper = (pay: number) => optionsIn({ character: person({ pay, savings: 0 }), seed: 'x' }, calm(), {}, 2026).find((o) => o.id === 'smaller')!.possible;
    const cost = TEST_VALUES['act.smaller.cost'][1];
    const cut = (-TEST_VALUES['act.smaller.rent'][1] / 100) * live({ pay: 900 })[0].view.home.cost;
    // What is left each month at the old rent rises with the pay; the move becomes possible as soon as a year at the new rent covers it.
    const at = (pay: number) => live({ pay, savings: 0 })[0].view.money.left;
    const first = Array.from({ length: 300 }, (_, i) => 500 + 5 * i).find(cheaper)!;
    expect(12 * at(first)).toBeLessThan(cost);
    expect(12 * (at(first) + cut)).toBeGreaterThanOrEqual(cost);
    expect(12 * (at(first - 5) + cut)).toBeLessThan(cost);
  });
  const start = live({})[0].view.money;
  /** Someone with this much left each month today. */
  const leaves = (left: number, savings = 100): Partial<Character> => ({ pay: 1200 - start.left + left, savings });

  it('a year of what is left is counted at the rent there, dearer or cheaper', () => {
    const dearer = (cityRent * (mid('rent.obor') - mid('rent.titan'))) / 100;
    // €100 a month today pays for the move twice over, but in Obor little of it stays.
    const no = option(leaves(100), 'move-obor');
    expect(no.reason).toMatch(/^Moving costs about €500, €\d+ more than your savings and what you would have left in a year with the rent there\.$/);
    expect(option(leaves(dearer + 34), 'move-obor').possible).toBe(true);
    expect(option(leaves(dearer + 33), 'move-obor').possible).toBe(false);
    // A lower rent leaves more: €40 short today, but not there.
    expect(option(leaves(-20, 0), 'move-rahova').possible).toBe(true);
    expect(option(leaves(-60, 0), 'move-rahova').possible).toBe(false);
  });

  it('nobody who can move spends the last of their savings on it and lives on less', () => {
    let moved = 0;
    for (let left = -100; left <= 400; left += 10) {
      for (const savings of [0, 100, 300, 600]) {
        for (const to of others('titan')) {
          const c = leaves(left, savings);
          if (!option(c, moveId(to)).possible) continue;
          moved++;
          const [, after] = live(c, calm(), { 2026: moveId(to) }, 2027);
          expect(after.view.money.savings, `${to} ${left} ${savings}`).toBeGreaterThanOrEqual(-1e-6);
          // Only someone who is short already, and moves to a lower rent, can still be short there.
          if (left >= 0) expect(after.events.some((e) => e.kind === 'debt'), `${to} ${left} ${savings}`).toBe(false);
        }
      }
    }
    expect(moved).toBeGreaterThan(500);
  });
});

describe('an owner moves', () => {
  const fees = (from: PlaceId, to: PlaceId, size = 1) => (size * (mid(`price.${from}`) * mid('home.sellFees') + mid(`price.${to}`) * mid('home.buyFees'))) / 100;
  /** What they own once the costs of the year are paid. */
  const worth = (r: YearRecord) => r.view.money.savings + (r.view.home.worth! * r.view.home.owned) / 100;

  it('to a cheaper place: no loan, both sets of costs, and the difference is saved', () => {
    const ctx = calm({ 'cost.savedShare': 100 });
    const [before, after] = live({ home: 'own', pay: 1500, savings: 1000 }, ctx, { 2026: 'move-rahova' }, 2027);
    expect(after.view.home).toMatchObject({ place: 'rahova', tenure: 'own', spot: 'bought', owned: 100 });
    expect(after.view.money.oneOff).toBeCloseTo(fees('titan', 'rahova'), 6);
    expect(worth(after)).toBeCloseTo(worth(before) - fees('titan', 'rahova') + 12 * after.view.money.left, 4);
    expect(texts([after])).toEqual(['You sell your flat in Titan for about €102,000 and buy one in Rahova for about €80,000, without a loan.']);
  });

  it('to a dearer place: the loan is what the sale and the savings leave open, not the largest a bank gives', () => {
    const ctx = calm({ 'cost.savedShare': 0 });
    const [before, after] = live({ home: 'own', pay: 4000, savings: 5000 }, ctx, { 2026: 'move-aviatiei' }, 2027);
    const loan = mid('price.aviatiei') + fees('titan', 'aviatiei') - mid('price.titan') - 5000;
    const factor = (1 - (1 + mid('loan.rate') / 1200) ** (-12 * mid('loan.years'))) / (mid('loan.rate') / 1200);
    expect(after.view.home.tenure).toBe('loan');
    // A year of payments and inflation later.
    expect(after.view.home.cost - mid('cost.ownHome')).toBeCloseTo(loan / factor / (1 + mid('cost.inflation') / 100), 6);
    expect(texts([after])[0]).toMatch(/^You sell your flat in Titan for about €102,000 and buy one in Aviației for about €162,000, with a new loan of about €\d\d,000 that costs €\d+ a month\.$/);
    // The savings went into it, and nothing of this year's money is saved here.
    expect(before.view.money.savings).toBe(5000);
    expect(after.view.money.savings).toBe(0);
  });

  it('with a loan: what is owed is paid off, and the new one keeps to the rules of buying', () => {
    const c = { home: 'loan' as const, pay: 2600, savings: 4000, age: 45 };
    const [before, after] = live(c, calm(), { 2026: 'move-berceni' }, 2027);
    const owed = mid('price.titan') * (1 - before.view.home.owned / 100);
    const loan = owed + mid('price.berceni') + fees('titan', 'berceni') - mid('price.titan') - 4000;
    const years = mid('loan.maxAge') - 45;
    const factor = (1 - (1 + mid('loan.rate') / 1200) ** (-12 * years)) / (mid('loan.rate') / 1200);
    expect((after.view.home.cost - mid('cost.ownHome')) * (1 + mid('cost.inflation') / 100)).toBeCloseTo(loan / factor, 6);
    expect(after.view.home.owned).toBeGreaterThan(0);
    const enough = live({ ...c, savings: 90000 }, calm(), { 2026: 'move-berceni' }, 2027)[1].view.home;
    expect(enough).toMatchObject({ tenure: 'own', owned: 100 });
  });

  it('the flat stays as large: a family home is sold and bought as one, also after the children have left', () => {
    const size = 1 + mid('home.family') / 100;
    const years = live({ home: 'own', pay: 2500, savings: 30000, age: 48, children: [17] }, calm({ 'grown.leave19to24': 100 }), { 2029: 'move-obor' }, 2030);
    expect(years[3].view.household.children).toEqual([]);
    expect(years[4].view.home.worth).toBeCloseTo(size * mid('price.obor'), 6);
    expect(years[4].view.money.oneOff).toBeCloseTo(fees('titan', 'obor', size), 6);
  });

  it('insulation stays with the old flat', () => {
    const ctx = calm({ 'act.insulate.energy': -20 });
    const energy = live({ home: 'own', pay: 2500, savings: 30000 }, ctx, { 2026: 'insulate', 2027: 'move-berceni' }, 2028).map((r) => r.view.money.energy);
    expect(energy[1]).toBeCloseTo(0.8 * energy[0], 8);
    expect(energy[2]).toBeCloseTo(energy[0], 8);
  });

  it('is told plainly why it cannot be, with the amount that is missing', () => {
    // Prices halve after 2026: more is owed than the flat brings.
    const fallen = calm({ 'home.priceFollowsRent': 100 });
    fallen.world.rent = fallen.world.rent.map((v, i) => (i > 0 ? v / 2 : v));
    const c: Partial<Character> = { home: 'loan', homePay: 2000, pay: 3000, savings: 0 };
    const under = option(c, 'move-berceni', fallen, {}, 2027);
    expect(under.reason).toMatch(/^What your flat sells for( and savings)? would not cover what you owe and the costs of selling: about €[\d,]+ is missing\.$/);
    expect(under.reasonRefs).toEqual(expect.arrayContaining([{ number: 'price.titan' }, { number: 'home.sellFees' }]));
    // Not enough for the deposit.
    expect(option(c, 'move-aviatiei').reason).toMatch(/^You need about €[\d,]+ of your own for the deposit and fees, €[\d,]+ more than your flat would bring\.$/);
    // In debt: that counts too.
    expect(option({ ...c, savings: -2000 }, 'move-aviatiei').reason).toMatch(/more than your flat would bring after your debts\.$/);
    // Too old for a loan, and no income for one.
    expect(option({ home: 'own', age: 72, work: 'retired', pay: 700, savings: 1000 }, 'move-aviatiei').reason).toMatch(/^A home loan must be paid back by age 70, so you need the full €\d+,000, €\d+,000 more than your flat and savings would bring\.$/);
    expect(option({ home: 'own', pay: 0, work: 'looking', savings: 0 }, 'move-aviatiei').reason).toMatch(/^On your income a bank lends nothing, so you need €\d+,000 of your own, €\d+,000 more than your flat would bring\.$/);
    // The same person can move where the sale covers it.
    expect(option({ home: 'own', age: 90, work: 'retired', pay: 400, savings: 0 }, 'move-rahova').possible).toBe(true);
  });

  it('after a separation the new home is the one that is sold or kept, wherever it is', () => {
    const c: Partial<Character> = { home: 'own', partner: true, partnerPay: 1000, age: 37 };
    // Separation only from 40 on: after the move. Half of what the two own is paid from savings, or the flat is sold.
    for (const [money, tenure] of [[{ pay: 1400, savings: 25000 }, 'rent'], [{ pay: 2500, savings: 150000 }, 'own']] as const) {
      const years = live({ ...c, ...money }, calm({ 'separation.over40': 100 }), { 2027: 'move-obor' }, 2031);
      const parted = years.find((r) => r.events.some((e) => e.kind === 'separated'))!;
      expect(years[2].action!.result).toBe('worked');
      expect(parted.view.year).toBeGreaterThan(2028);
      expect(parted.view.home).toMatchObject({ place: 'obor', tenure });
      if (tenure === 'rent') expect(parted.view.home.cost).toBeCloseTo((cityRent * mid('rent.obor')) / 100, 8);
      else {
        const paid = /^You keep the flat and pay your former partner half of what you own together, about €([\d,]+), from your savings\.$/.exec(texts([parted])[1])![1];
        // As much as the reader is left with.
        expect(Math.abs(Number(paid.replace(',', '')) - parted.view.home.worth! - parted.view.money.savings)).toBeLessThan(1000);
      }
      expect([...named([parted])]).toEqual(['obor']);
    }
  });
});

describe('when a move is not possible', () => {
  it('says so in one plain sentence: already there, with parents, abroad', () => {
    for (const place of PLACE_IDS) expect(option({ place }, moveId(place)).reason).toBe(`You already live in ${PLACE_NAMES[place]}.`);
    expect(option({ home: 'parents', savings: 9000 }, 'move-obor').reason).toBe("You live in your parents' home: move out first, then choose a neighbourhood.");
    expect(option({ savings: 9000, pay: 2000 }, 'move-obor', calm(), { 2026: 'abroad' }, 2027).reason).toBe('You live abroad now.');
    // Having moved out, they can.
    expect(option({ home: 'parents', savings: 9000, pay: 2000 }, 'move-obor', calm(), { 2026: 'moveOut' }, 2027).possible).toBe(true);
  });

  it('a move that is not possible is skipped and said, and the next one starts from where they really live', () => {
    const years = live({ pay: 2500, savings: 9000 }, calm(), { 2026: 'move-titan', 2027: 'move-obor', 2028: 'move-obor', 2029: 'move-titan' }, 2030);
    expect(years.slice(1).map((r) => r.action!.result)).toEqual(['notPossible', 'worked', 'notPossible', 'worked']);
    expect(years.map((r) => r.view.home.place)).toEqual(['titan', 'titan', 'obor', 'obor', 'titan']);
    expect(texts([years[1]])).toEqual(['What you chose in 2026 was not possible: you already live in Titan.']);
  });
});

describe('abroad and back', () => {
  it('a tenant comes back to the neighbourhood they left, an owner to their own flat', () => {
    const ctx = calm({ 'act.abroad.job': 100, 'act.abroad.letFlat': 40 });
    const choices: Choices = { 2026: 'move-obor', 2027: 'abroad', 2029: 'back' };
    const tenant = live({ pay: 2500, savings: 30000 }, ctx, choices, 2031);
    expect(tenant.map((r) => r.view.home.place)).toEqual(['titan', ...Array(5).fill('obor')]);
    expect(tenant[4].view.home.cost).toBeCloseTo((cityRent * mid('rent.obor')) / 100, 8);
    const owner = live({ pay: 2500, savings: 90000, home: 'own' }, ctx, choices, 2031);
    expect(owner[2].view).toMatchObject({ abroad: true, home: { place: 'obor', tenure: 'own' } });
    expect(owner[2].view.money.letting).toBeCloseTo((0.4 * cityRent * mid('rent.obor')) / 100, 8);
    expect(owner[4].view).toMatchObject({ abroad: false, home: { place: 'obor', tenure: 'own' } });
    // Abroad the trip is the city's average: the neighbourhood is far away.
    const near = live({ place: 'aviatiei', pay: 2500, savings: 30000 }, ctx, { 2026: 'abroad' }, 2027)[1].view.free;
    const far = live({ place: 'rahova', pay: 2500, savings: 30000 }, ctx, { 2026: 'abroad' }, 2027)[1].view.free;
    expect(near).toBeCloseTo(far, 10);
  });
});

describe('title, costs and why', () => {
  const said = (c: Partial<Character>, to: PlaceId, ctx = calm()) => {
    const { view } = live(c, ctx, {}, 2026)[0];
    return [actionTitle(moveId(to), view), actionCosts(moveId(to), view, ctx), actionWhy(moveId(to), view, ctx, 2026)] as const;
  };
  const minutes = (p: PlaceId) => Math.round(trip + mid(`commute.${p}`));

  it('for a tenant: the move and the rent, and both trips', () => {
    const [title, costs, why] = said({}, 'aviatiei');
    expect(title).toBe('Move to Aviației');
    expect(costs.text).toBe('About €500 to move, then about €700 a month in rent.');
    expect(why.text).toBe(`Your rent would be about €700 a month, not €490; the average trip to work takes ${minutes('aviatiei')} minutes each way, not ${minutes('titan')}.`);
    expect(why.refs).toEqual([...['rent.titan', 'rent.aviatiei', 'commute.titan', 'commute.aviatiei'].map((number) => ({ number })), ...['avgRentEur', 'commuteMinutes'].map((indicator) => ({ indicator, level: 'bucharest' }))]);
  });

  it('for an owner: both sets of costs, what is owed, and both prices', () => {
    const [, costs, why] = said({ home: 'loan' }, 'berceni');
    expect(costs.text).toBe('About €6,400 in costs to sell your flat and buy one there, and what you owe on it, about €51,000, is paid off first; what the sale leaves and your savings go into it, and a loan at 6% covers what they do not.');
    expect(said({ home: 'own' }, 'berceni')[1].text).not.toContain('owe');
    expect(why.text).toBe(`The usual flat as large as yours costs about €94,000 there, and yours about €102,000; the average trip to work takes ${minutes('berceni')} minutes each way, not ${minutes('titan')}.`);
  });

  it('says nothing about the trip to work to someone whose working life is over, and says plainly when nothing changes', () => {
    expect(said({ age: 75, work: 'retired', pay: 700 }, 'rahova')[2].text).toBe('Your rent would be about €390 a month, not €490.');
    const same = calm({ 'rent.obor': mid('rent.titan'), 'commute.obor': mid('commute.titan'), 'price.obor': mid('price.titan') });
    expect(said({}, 'obor', same)[2].text).toBe(`Your rent would stay at about €490 a month; the average trip to work takes ${minutes('titan')} minutes each way, as from Titan.`);
    expect(said({ home: 'own' }, 'obor', same)[2].text).toMatch(/^The usual flat as large as yours costs about €102,000 there, as it does in Titan;/);
  });

  it('the amounts are those of the move itself', () => {
    for (const c of [{ pay: 3000, homePay: 380, children: [4] }, { pay: 3500, home: 'own' as const, savings: 60000 }]) {
      const [before, after] = live(c, calm(), { 2026: 'move-obor' }, 2027);
      const m = moveNumbers('obor', before.view, calm());
      expect(m.there).toBeCloseTo(m.what === 'rent' ? after.view.home.cost : after.view.home.worth!, 6);
      expect(m.oneOff).toBeCloseTo(after.view.money.oneOff!, 6);
    }
  });
});

describe('moves over whole lives', () => {
  const people: Partial<Character>[] = [
    { age: 18, work: 'student', pay: 300, savings: 1000 },
    { age: 18, work: 'student', pay: 0, savings: 0, home: 'parents' },
    { age: 90, work: 'retired', pay: 400, home: 'own', savings: 2000 },
    { age: 90, work: 'retired', pay: 900, partner: true, partnerPay: 350, home: 'rent', savings: 5000 },
    { age: 34, pay: 1800, partner: true, partnerPay: 1300, children: [2, 6], home: 'loan', savings: 20000 },
    { age: 50, pay: 1100, home: 'rent', homePay: 325, savings: 3000 },
  ];
  /** A change every other year, half of them moves. */
  const choicesFor = (seed: string): Choices =>
    Object.fromEntries([2026, 2028, 2030, 2032, 2034, 2036, 2038].map((y) => {
      const u = luck(seed, 'what', y);
      const rest = ['abroad', 'back', 'buy', 'sell', 'smaller', 'moveOut'] as const;
      return [y, u < 0.5 ? moveId(PLACE_IDS[Math.floor(u * 12)]) : rest[Math.floor((u - 0.5) * 12)]];
    }));

  it('in all three futures the place, the sentences and their numbers agree, and the same seed gives the same life', () => {
    let moves = 0;
    let skipped = 0;
    for (const [p, c] of people.entries()) {
      for (let k = 0; k < 40; k++) {
        const seed = `m${p}-${k}`;
        const choices = choicesFor(seed);
        for (const f of FUTURE_IDS) {
          const ctx = testContext(f);
          const years = live({ place: PLACE_IDS[k % 6], ...c }, ctx, choices, 2040, seed);
          if (k < 5) expect(live({ place: PLACE_IDS[k % 6], ...c }, ctx, choices, 2040, seed)).toEqual(years);
          years.slice(1).forEach((r, i) => {
            const [from, to] = [years[i].view.home.place, r.view.home.place];
            const moved = r.action && isMove(r.action.id) && r.action.result === 'worked';
            if (r.action && isMove(r.action.id) && !moved) skipped++;
            if (moved) {
              moves++;
              expect(to).toBe(placeOf(r.action!.id as `move-${PlaceId}`));
              expect(to).not.toBe(from);
            } else expect(to).toBe(from);
            // The reason why a move was not possible names the rent or price it would have led to.
            const target = r.action && isMove(r.action.id) ? [placeOf(r.action.id)] : [];
            for (const place of named([r])) expect(moved ? [from, to] : [to, ...target]).toContain(place);
            for (const text of texts([r])) for (const other of PLACE_IDS) if (text.includes(PLACE_NAMES[other])) expect([from, to]).toContain(other);
          });
        }
      }
    }
    expect(moves).toBeGreaterThan(200);
    expect(skipped).toBeGreaterThan(100);
  }, 60_000);

  it('keeps its luck: a move changes nothing that does not depend on the home', () => {
    const fate = (choices: Choices, seed: string) => live({ age: 50, pay: 2500, savings: 20000, partner: true, partnerPay: 900 }, testContext('managed'), choices, 2040, seed)
      .flatMap((r) => r.events.filter((e) => ['ill', 'separated', 'partnerDied', 'jobLost'].includes(e.kind)).map((e) => `${r.view.year} ${e.kind}`));
    for (let k = 0; k < 60; k++) expect(fate({ 2027: 'move-obor', 2031: 'move-rahova' }, `l${k}`)).toEqual(fate({}, `l${k}`));
  });

  it('the 100 lives stay where they are, and a move can be tried on them', () => {
    const c = person({ place: 'rahova', pay: 1500, savings: 5000, matters: ['money', 'time'] });
    const ctx = testContext('managed');
    expect(hundred(c, ctx).scores.money.length).toBeGreaterThan(80);
    const { byMatter } = tryAction({ character: c, seed: 't' }, ctx, {}, 2026, 'move-obor');
    // A dearer flat and a shorter trip.
    expect(byMatter.money!.hurt).toBeGreaterThan(90);
    expect(byMatter.time!.helped).toBeGreaterThan(50);
    expect(tryAction({ character: c, seed: 't' }, ctx, {}, 2026, 'move-rahova').tally).toEqual({ helped: 0, little: 100, hurt: 0 });
  });
});
