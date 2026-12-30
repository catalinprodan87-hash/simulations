// @vitest-environment node
// What a couple gained together is halved at a separation; what each had before stays theirs. Nothing is made and nothing is lost but the fees.
import { describe, expect, it } from 'vitest';
import { FUTURE_IDS } from '../../src/data/schema';
import { liveTo } from '../../src/life/engine';
import { act, whyNot } from '../../src/life/engine/act';
import { owns, priceIn } from '../../src/life/engine/money';
import { newRun, type Run, type State } from '../../src/life/engine/state';
import { separate as part, step } from '../../src/life/engine/step';
import { start } from '../../src/life/engine/view';
import { luck } from '../../src/life/luck';
import { ACTION_IDS, PLACE_IDS } from '../../src/life/numbers';
import { TENURES, type Character, type LifeEvent, type YearRecord } from '../../src/life/types';
import { CALM, flatContext, person, testContext } from './testNumbers';

const equity = (run: Run, s: State) => (owns(s) ? priceIn(run, s.place, s.size, s.i) - s.balance : 0);
const texts = (r: YearRecord) => r.events.map((e) => e.text);
/** Nobody parts by chance; the tests part them. */
const calm = flatContext({ ...CALM, 'cost.savedShare': 0, 'separation.under40': 0, 'separation.over40': 0 });
const couple = (over: Partial<Character> = {}) => person({ age: 44, pay: 2500, partner: true, partnerPay: 900, savings: 20_000, ...over });
const single = (over: Partial<Character> = {}) => person({ age: 44, pay: 2500, savings: 20_000, ...over });

function at(c: Character, change?: (run: Run, s: State) => void, ctx = calm) {
  const run = newRun(c, ctx, 'x', false);
  const s = start(run);
  change?.(run, s);
  return { run, s };
}
/** They meet someone now, the way `step` does it. */
const meets = (s: State) => Object.assign(s, { partner: true, partnerPay: 900, ownMoney: s.savings });

function parted(run: Run, s: State) {
  const said: LifeEvent[] = [];
  const after = { ...s };
  part(run, after, 44, (kind, turning, text, refs) => void said.push({ kind, turning, text, refs }));
  return { after, said: said.map((e) => e.text).slice(1), refs: said.at(-1)!.refs };
}

describe('a separation', () => {
  it('halves the savings of a couple of the first day, and says how much that is', () => {
    const { run, s } = at(couple({ home: 'rent' }));
    const { after, said } = parted(run, s);
    expect(after.savings).toBeCloseTo(10_000, 6);
    expect(said).toEqual(['Your former partner takes half of what you saved together, about €10,000.']);
  });

  it('halves debts made together too', () => {
    const { run, s } = at(couple({ home: 'rent', savings: -6000 }));
    const { after, said } = parted(run, s);
    expect(after.savings).toBeCloseTo(-3000, 6);
    expect(said).toEqual(['Your former partner takes over half of what you owe together, about €3,000.']);
  });

  it('leaves what each had before: savings, debts and the home', () => {
    for (const savings of [20_000, -4000]) {
      const { run, s } = at(single({ home: 'own', savings }), (_, x) => void meets(x));
      expect(parted(run, s).after).toMatchObject({ savings, tenure: 'own' });
      expect(parted(run, s).said).toEqual([]);
      // What came on top is common; what was spent of their own is gone, and nobody owes it to them.
      expect(parted(run, { ...s, savings: savings + 8000, ...(savings < 0 ? { ownMoney: 0 } : {}) }).after.savings).toBeCloseTo(savings < 0 ? 2000 : 24_000, 6);
    }
    const { run, s } = at(single(), (_, x) => void meets(x));
    step(run, Object.assign(s, { savings: 5000 }), undefined, undefined);
    expect(s.ownMoney).toBeCloseTo(s.savings, 6);
    expect(parted(run, s).after.savings).toBeCloseTo(s.savings, 6);
  });

  it('own money stays own through a sale, a purchase and a move', () => {
    // A home from before, sold while together: the money is still theirs.
    const sold = at(single({ home: 'own' }), (run, x) => { meets(x); act(run, x, 'sell', undefined); });
    expect(parted(sold.run, sold.s).after.savings).toBeCloseTo(sold.s.savings, 6);
    // Bought together with savings from before: those come back first, and the rest is halved.
    const bought = at(single({ home: 'rent', savings: 90_000 }), (run, x) => { meets(x); act(run, x, 'buy', undefined); });
    expect(bought.s.homeOurs).toBe(true);
    const all = bought.s.savings + equity(bought.run, bought.s);
    expect(all).toBeLessThan(90_000);
    const { after } = parted(bought.run, bought.s);
    // Only the costs of buying are gone, and they were paid with that money.
    expect(after.savings + equity(bought.run, after) + (after.dealFees - bought.s.dealFees)).toBeCloseTo(all, 4);
    // An own home that moves stays an own home.
    const moved = at(single({ home: 'own' }), (run, x) => { meets(x); act(run, x, 'move-rahova', undefined); });
    expect(moved.s.homeOurs).toBe(false);
    expect(parted(moved.run, moved.s).after).toMatchObject({ savings: moved.s.savings, tenure: 'own' });
  });

  it('what a dearer home of their own needs, costs included, comes from their own money first', () => {
    // €90,000 of their own and a flat from before; since then €20,000 more, together.
    const { run, s } = at(single({ home: 'own', place: 'rahova', savings: 90_000 }), (_, x) => { meets(x); x.savings += 20_000; });
    const moved = { ...s };
    act(run, moved, 'move-obor', undefined);
    expect(moved).toMatchObject({ tenure: 'own', homeOurs: false });
    const spent = s.savings - moved.savings;
    expect(spent).toBeGreaterThan(5000);
    expect(spent).toBeLessThan(90_000);
    expect(moved.ownMoney).toBeCloseTo(90_000 - spent, 6);
    expect(parted(run, moved).after.savings).toBeCloseTo(moved.savings - 10_000, 6);
    // When it takes more than all of their own, none of that is left, and nothing is owed.
    const little = { ...s, ownMoney: 1000 };
    act(run, little, 'move-obor', undefined);
    expect(little.ownMoney).toBe(0);
    expect(parted(run, little).after.savings).toBeCloseTo(little.savings / 2, 6);
  });

  it('debts from before a partner whom they meet later stay theirs', () => {
    const ctx = flatContext({ ...CALM, 'ordinary.partnerUnder40': 100, 'ordinary.partnerOver40': 100, 'ordinary.partnerWorks': 0 });
    const run = newRun(single({ home: 'own', pay: 1500, savings: -20_000 }), ctx, 'x', false);
    const s = start(run);
    step(run, s, undefined, undefined);
    expect(s.partner).toBe(true);
    expect(s.savings).toBeGreaterThan(-20_000);
    expect(s.savings).toBeLessThan(-1000);
    expect(s.ownMoney).toBeCloseTo(s.savings, 6);
    expect(parted(run, s).after.savings).toBeCloseTo(s.savings, 6);
  });

  it('debts that the sale of the flat pays are not paid back a second time in the year after', () => {
    const ctx = flatContext({ ...CALM, 'separation.over40': 100 });
    const years = liveTo({ character: couple({ home: 'own', savings: -3000, pay: 700, partnerPay: 0 }), seed: 'x' }, ctx, {}, 2028);
    expect(texts(years[1]).some((t) => t.startsWith('The flat is sold'))).toBe(true);
    expect(years[1].view.money.savings).toBeGreaterThan(5000);
    expect(texts(years[2])).not.toContain('You have paid back what you owed.');
  });

  it('names the costs of selling and the rent they pay from then on', () => {
    const { run, s } = at(couple({ home: 'own', savings: 1000, place: 'obor' }));
    expect(parted(run, s).refs).toEqual(expect.arrayContaining([{ number: 'price.obor' }, { number: 'home.sellFees' }, { number: 'rent.obor' }]));
  });

  it('says that the sale pays back what they owed, and tells nobody abroad that they rent from now on', () => {
    const owing = at(couple({ home: 'own', savings: -3000 }));
    expect(parted(owing.run, owing.s).said[0]).toMatch(/^The flat is sold, which also pays back what you owed, and what you own together is shared: each of you keeps about €[\d,]+, and you rent from now on\.$/);
    const away = at(couple({ home: 'own', savings: 1000 }), (_, x) => void Object.assign(x, { abroad: true }));
    const { said, refs } = parted(away.run, away.s);
    expect(said[0]).toMatch(/^The flat is sold and what you own together is shared: each of you keeps about €[\d,]+\.$/);
    expect(refs).not.toContainEqual({ number: `rent.${away.s.place}` });
  });

  it('whoever sells the common flat before parting has as much as whoever parts first', () => {
    const { run, s } = at(couple({ home: 'own', savings: 1000 }));
    const sells = { ...s };
    act(run, sells, 'sell', undefined);
    const [a, b] = [parted(run, s).after, parted(run, sells).after];
    expect(a.tenure).toBe('rent');
    expect(b.savings).toBeCloseTo(a.savings, 4);
  });

  it('half of the costs of the flat that is sold then are the reader’s, once, as a cost of that year', () => {
    const { run, s } = at(couple({ home: 'own', savings: 1000 }));
    const { after, said } = parted(run, s);
    const fees = (priceIn(run, s.place, s.size, s.i) * run.n('home.sellFees')) / 100;
    expect(after.dealFees).toBeCloseTo(fees / 2, 6);
    expect(after.oneOff).toBe(0);
    expect(said[0]).toMatch(/^The flat is sold and what you own together is shared: each of you keeps about €[\d,]+, and you rent from now on\.$/);
    // It reaches the money of the year that the reader sees.
    const parts = flatContext({ ...CALM, 'separation.over40': 100 });
    const [, year] = liveTo({ character: couple({ home: 'own', savings: 1000 }), seed: 'x' }, parts, {}, 2027);
    expect(year.view.money.oneOff).toBeCloseTo(fees / 2, 0);
    expect(texts(year).some((t) => t.startsWith('The flat is sold'))).toBe(true);
  });

  it('says what the reader keeps of a flat that is sold: their half, and what they had before', () => {
    const amounts = (t: string) => [...t.matchAll(/€([\d,]+)/g)].map((x) => Number(x[1].replaceAll(',', '')));
    // Bought together with money from before and a loan. Then prices and savings move.
    const bought = (balance: number, savings: number, ownMoney: number) => at(couple({ home: 'loan' }), (run, x) => {
      Object.assign(x, { savings, ownMoney, balance: priceIn(run, x.place, x.size, x.i) - balance });
    });
    const some = bought(60_000, 1000, 30_000);
    const a = parted(some.run, some.s);
    expect(a.said[0]).toMatch(/^The flat is sold and what you own together is shared: each of you keeps about €[\d,]+\. You also keep about €30,000 that you had before, and you rent from now on\.$/);
    expect(Math.abs(amounts(a.said[0]).reduce((x, y) => x + y) - a.after.savings)).toBeLessThan(1000);
    // The costs of the sale eat what they gained together: what is left is the reader's own, not nothing.
    const rest = bought(60_000, 100, 59_000);
    const b = parted(rest.run, rest.s);
    expect(b.after.savings).toBeGreaterThan(50_000);
    expect(b.said[0]).toMatch(/^The flat is sold\. What is left, about €[\d,]+, is money you had before, and you rent from now on\.$/);
    expect(Math.abs(amounts(b.said[0])[0] - b.after.savings)).toBeLessThan(1000);
    // Debts from before the partner, and a flat worth less than its loan.
    const owes = bought(-20_000, -1000, -8000);
    const c = parted(owes.run, owes.s);
    expect(c.said[0]).toMatch(/^The flat is sold and what you own together is shared: each of you still owes about €[\d,]+\. You also still owe about €8,000 from before, and you rent from now on\.$/);
    expect(Math.abs(amounts(c.said[0]).reduce((x, y) => x + y) + c.after.savings)).toBeLessThan(100);
  });

  it('over random lives: what leaves is exactly the former partner’s half, and nobody is worse or better off than that', () => {
    let count = 0;
    const kinds = new Set<string>();
    for (const future of FUTURE_IDS) {
      const ctx = testContext(future, { 'separation.under40': 0, 'separation.over40': 0, 'ordinary.partnerUnder40': 40, 'ordinary.partnerOver40': 40 });
      for (let k = 0; k < 500; k++) {
        const u = (key: string, y = 0) => luck(`p${k}`, key, y);
        const c = person({ age: 24 + Math.floor(u('age') * 45), pay: 500 + u('pay') * 3500, savings: u('s') * u('t') * 150_000 - (u('debt') < 0.2 ? 8000 : 0), home: TENURES[k % 4], place: PLACE_IDS[k % 6], partner: k % 2 === 0, partnerPay: k % 2 ? 0 : 900 });
        const { run, s } = at(c, undefined, ctx);
        for (let y = 0; y < 13 && s.alive; y++) {
          const id = ACTION_IDS[Math.floor(u('what', y) * ACTION_IDS.length)];
          step(run, s, whyNot(run, s, id) === null ? id : undefined, undefined);
          if (!s.partner) continue;
          const pot = s.savings + (s.homeOurs ? equity(run, s) : 0);
          const own = s.ownMoney;
          expect(own).toBeGreaterThanOrEqual(Math.min(0, pot) - 1e-6);
          expect(own).toBeLessThanOrEqual(Math.max(0, pot) + 1e-6);
          const common = s.homeOurs ? equity(run, s) : 0;
          const { after, said } = parted(run, s);
          const mine = after.savings + (s.homeOurs ? equity(run, after) : 0) + (after.dealFees - s.dealFees);
          expect(mine, `${future} p${k} ${y} ${JSON.stringify({ pot, own, common })}`).toBeCloseTo(own + (pot - own) / 2, 3);
          if (!s.homeOurs) expect(after.tenure).toBe(s.tenure);
          expect(after).toMatchObject({ partner: false, homeOurs: false, ownMoney: 0 });
          said.forEach((t) => kinds.add(t.slice(0, 31)));
          count++;
        }
      }
    }
    expect(count).toBeGreaterThan(3000);
    expect(kinds.size).toBeGreaterThanOrEqual(4);
  });
});
