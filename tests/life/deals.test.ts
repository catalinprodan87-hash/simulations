// @vitest-environment node
// Selling, buying and moving as an owner: the fees are paid out of the money of the deal, at once and once.
import { describe, expect, it } from 'vitest';
import { context } from '../../scripts/life-measure';
import { FUTURE_IDS } from '../../src/data/schema';
import { liveTo } from '../../src/life/engine';
import { act, buyPlan, dealFor, whyNot } from '../../src/life/engine/act';
import { owns, priceIn } from '../../src/life/engine/money';
import { newRun, type Run, type State } from '../../src/life/engine/state';
import { step } from '../../src/life/engine/step';
import { start, viewOf } from '../../src/life/engine/view';
import { luck } from '../../src/life/luck';
import { score } from '../../src/life/meters';
import { PLACE_IDS, isMove, moveId, type ActionId } from '../../src/life/numbers';
import type { Character, LifeContext, LifeEvent } from '../../src/life/types';
import { CALM, flatContext, person, testContext } from './testNumbers';

const DEALS: ActionId[] = ['buy', 'sell', ...PLACE_IDS.map(moveId)];
/** Savings, and what the home is worth less what is owed on it. */
const wealth = (run: Run, s: State) => s.savings + (owns(s) ? priceIn(run, s.place, s.size, s.i) - s.balance : 0);
const feesOf = (run: Run, s: State, id: ActionId) => {
  const { sale, buy } = dealFor(run, s, id);
  return (sale?.fees ?? 0) + (buy?.fees ?? 0);
};

/** Many states in which each deal is possible; a tenant who moves deals in no home. */
function states(ctx: LifeContext, ordinary: boolean) {
  const out: { run: Run; s: State; id: ActionId }[] = [];
  for (let k = 0; k < 400; k++) {
    const u = (key: string) => luck(`d${k}`, key, 0);
    const c = person({
      age: 24 + Math.floor(u('age') * 50), home: (['own', 'loan', 'rent'] as const)[k % 3], place: PLACE_IDS[k % 6], pay: 900 + u('pay') * 4000, savings: u('none') < 0.3 ? 0 : u('savings') ** 2 * 200_000,
      partner: k % 2 > 0, partnerPay: k % 2 > 0 ? 1200 : 0, children: k % 5 ? [] : [7],
    });
    const run = newRun(c, ctx, `d${k}`, ordinary);
    const s = start(run);
    for (let y = Math.floor(u('years') * 8); y > 0 && s.alive; y--) step(run, s, undefined, undefined);
    for (const id of DEALS) if (s.alive && (owns(s) || !isMove(id)) && whyNot(run, s, id) === null) out.push({ run, s, id });
  }
  return out;
}

describe('the fees of a home deal', () => {
  it('leave what they own smaller by exactly the fees, at once, and nothing is left to be paid out of the year', () => {
    const seen = new Set<string>();
    for (const future of FUTURE_IDS) {
      for (const { run, s, id } of states(testContext(future), false)) {
        const after = { ...s, oneOff: 0, dealFees: 0 };
        const fees = feesOf(run, s, id);
        act(run, after, id, undefined);
        expect(fees).toBeGreaterThan(0);
        expect(wealth(run, after) - wealth(run, s), id).toBeCloseTo(-fees, 4);
        expect([after.oneOff, after.dealFees]).toEqual([0, fees]);
        // Nobody is put into debt by a deal, nor deeper into it.
        expect(after.savings).toBeGreaterThanOrEqual(Math.min(0, s.savings) - 1e-6);
        seen.add(id);
      }
    }
    expect([...seen].sort()).toEqual([...DEALS].sort());
  });

  it('a year later too: the year is that of someone who had the new home and what was left of the money all along', () => {
    let compared = 0;
    for (const future of FUTURE_IDS) {
      for (const { run, s, id } of states(testContext(future), false)) {
        const dealt = { ...s, dealFees: 0 };
        act(run, dealt, id, undefined);
        const after = { ...s };
        step(run, after, id, undefined);
        step(run, dealt, undefined, undefined);
        expect(after.savings, `${future} ${id}`).toBeCloseTo(dealt.savings, 4);
        expect(wealth(run, after), `${future} ${id}`).toBeCloseTo(wealth(run, dealt), 4);
        compared++;
      }
    }
    expect(compared).toBeGreaterThan(1000);
  });

  it('count once in the money meter, as a cost of that year', () => {
    for (const { run, s, id } of states(testContext('managed'), false).slice(0, 200)) {
      const fees = feesOf(run, s, id);
      const after = { ...s };
      step(run, after, id, undefined);
      const view = viewOf(run, after);
      if (after.separated !== s.separated) continue;
      expect(view.money.oneOff).toBeCloseTo(fees, 6);
      expect(score('money', view)).toBeCloseTo(view.money.left - fees / 12, 6);
      step(run, after, undefined, undefined);
      if (after.separated === s.separated) expect(viewOf(run, after).money.oneOff).toBe(0);
    }
  });

  it('an owner in Rahova with €5,000 saved who moves to a dearer flat in Obor on a loan has no more saved a year later', () => {
    const c: Character = { gender: 'woman', age: 35, work: 'office', pay: 2600, partner: false, partnerPay: 0, children: [], place: 'rahova', home: 'own', savings: 5000, matters: ['money', 'home'] };
    const life = { character: c, seed: 'sg2' };
    const [stays, moves] = [{}, { 2026: 'move-obor' as const }].map((choices) => liveTo(life, context('managed'), choices, 2027)[1]);
    expect(moves.action?.result).toBe('worked');
    expect(moves.view.home.tenure).toBe('loan');
    expect(moves.events[0].text).toMatch(/^You sell your flat in Rahova for about €[\d,]+ and buy one in Obor for about €[\d,]+, with a new loan of about €[\d,]+ that costs €\d+ a month\.$/);
    // The sale and the €5,000 go into it first, so only the usual part of a year's leftover is saved since.
    expect(moves.view.money.savings).toBeLessThan(stays.view.money.savings - 4000);
    expect(moves.view.money.savings).toBeGreaterThanOrEqual(0);
  });
});

describe('an owner’s move', () => {
  it('borrows only what the sale and the savings together do not cover, as in buying', () => {
    let loans = 0;
    for (const future of FUTURE_IDS) {
      for (const { run, s, id } of states(testContext(future), false)) {
        if (!isMove(id)) continue;
        const { sale, buy } = dealFor(run, s, id);
        expect(buy!.loan, id).toBeCloseTo(Math.max(0, buy!.price + buy!.fees - sale!.net - s.savings), 4);
        const after = { ...s };
        act(run, after, id, undefined);
        if (buy!.loan > 0) expect(after.savings).toBe(0);
        loans += +(buy!.loan > 0);
      }
    }
    expect(loans).toBeGreaterThan(100);
  });

  it('a little more in savings changes the loan by as little', () => {
    const loan = (savings: number) => {
      const run = newRun(person({ age: 45, pay: 2500, home: 'own', place: 'berceni', savings }), context('managed'), 'q', false);
      return dealFor(run, start(run), 'move-obor').buy!.loan;
    };
    for (let savings = 0; savings <= 60_000; savings += 1000) expect(loan(savings) - loan(savings + 1000), String(savings)).toBeLessThanOrEqual(1000.01);
    expect(loan(0)).toBeGreaterThan(10_000);
    expect(loan(60_000)).toBe(0);
  });
});

describe('someone who owes nearly as much as the flat brings', () => {
  const owing = (part: number, savings: number) => {
    const run = newRun(person({ home: 'loan', pay: 4500, age: 35, savings }), testContext('managed'), 'owing', false);
    const s = start(run);
    s.balance = part * priceIn(run, s.place, s.size, s.i);
    return { run, s };
  };

  it('needs the deposit and the fees of the next flat of their own: a bank lends the rest of the price and not a euro more', () => {
    const { run, s } = owing(0.95, 0);
    const price = priceIn(run, 'berceni', s.size, s.i);
    const least = (price * run.n('loan.deposit')) / 100;
    const fees = (price * run.n('home.buyFees')) / 100;
    const short = least + fees - dealFor(run, s, 'sell').sale!.net;
    expect(short).toBeGreaterThan(0);
    expect(whyNot(run, { ...s, savings: short - 1 }, 'move-berceni')?.text).toMatch(/of your own for the deposit and fees/);
    const enough = { ...s, savings: short + 1 };
    expect(whyNot(run, enough, 'move-berceni')).toBeNull();
    const { buy } = dealFor(run, enough, 'move-berceni');
    expect(buy!.deposit).toBeCloseTo(least + 1, 6);
    expect(buy!.loan).toBeCloseTo(price - least - 1, 6);
  });

  it('can sell at a loss as long as savings cover it, and not a euro further', () => {
    const { run, s } = owing(1, 0);
    const short = -dealFor(run, s, 'sell').sale!.net;
    expect(short).toBeGreaterThan(0);
    expect(whyNot(run, { ...s, savings: short - 1 }, 'sell')?.text).toBe('The sale would not cover what you still owe on the loan.');
    const enough = { ...s, savings: short + 1 };
    expect(whyNot(run, enough, 'sell')).toBeNull();
    act(run, enough, 'sell', undefined);
    expect(enough).toMatchObject({ tenure: 'rent', balance: 0 });
    expect(enough.savings).toBeCloseTo(1, 6);
  });
});

describe('buying a first home', () => {
  it('puts the savings into it and borrows only what they do not cover, chosen or not', () => {
    let loans = 0;
    for (const future of FUTURE_IDS) {
      for (const { run, s, id } of states(testContext(future), false)) {
        if (id !== 'buy') continue;
        const { price, fees, loan, deposit } = dealFor(run, s, id).buy!;
        const after = { ...s };
        act(run, after, id, undefined);
        expect(loan).toBeCloseTo(Math.max(0, price + fees - s.savings), 4);
        expect(deposit).toBeGreaterThanOrEqual((price * run.n('loan.deposit')) / 100 - 1e-6);
        // Exactly nothing is left, so a later sentence never speaks of savings that are gone.
        if (loan > 0) expect(after.savings).toBe(0);
        loans += +(loan > 0);
        // The 100 lives buy by the same rule.
        expect(buyPlan(run, s)).toEqual(dealFor(run, s, id).buy);
      }
    }
    expect(loans).toBeGreaterThan(100);
  });

  it('leaves nobody short or in debt whose income covers the payment and the costs, and no sentence says that savings are gone', () => {
    const ctx = flatContext(CALM);
    let bought = 0;
    for (const { run, s, id } of states(ctx, false)) {
      if (id !== 'buy') continue;
      const [years, after] = [[] as LifeEvent[], { ...s }];
      act(run, after, id, undefined);
      if (viewOf(run, after).money.left < 0 || s.partner !== after.partner) continue;
      bought++;
      const lived = { ...s };
      step(run, lived, id, years);
      if (lived.status !== s.status || lived.partnerRetired !== s.partnerRetired) continue;
      step(run, lived, undefined, years);
      expect(years.filter((e) => e.kind === 'debt').map((e) => e.text)).toEqual([]);
      expect(lived.savings).toBeGreaterThanOrEqual(0);
    }
    expect(bought).toBeGreaterThan(30);
  });
});

describe('a loan that is almost nothing', () => {
  it('is told by its size, because its payment would round to €0 a month', () => {
    const texts = (home: 'own' | 'rent', id: ActionId) => {
      const run = newRun(person({ age: 40, pay: 3000, home, place: 'rahova', savings: 0 }), flatContext(CALM), 'x', false);
      const s = start(run);
      const missing = () => (dealFor(run, s, id).buy ?? { price: 0, fees: 0 });
      // First more than enough, to know the price; then €200 less than it takes.
      s.savings = 1_000_000;
      const { price, fees } = missing();
      s.savings = price + fees - 200 - (dealFor(run, s, id).sale?.net ?? 0);
      const { loan, payment } = dealFor(run, s, id).buy!;
      expect(loan).toBeCloseTo(200, 6);
      expect(payment).toBeLessThan(2.5);
      const said: LifeEvent[] = [];
      act(run, s, id, said);
      return said.map((e) => e.text).join(' ');
    };
    expect(texts('own', 'move-obor')).toMatch(/, with a new loan of about €200\.$/);
    expect(texts('rent', 'buy')).toMatch(/ of your own and a loan of about €200\.$/);
  });
});

describe('selling', () => {
  it('names a loan only when there was one', () => {
    const told = (home: 'own' | 'loan') => {
      const run = newRun(person({ age: 40, pay: 3000, home, savings: 0 }), flatContext(CALM), 'x', false);
      const said: LifeEvent[] = [];
      act(run, start(run), 'sell', said);
      return said[0].text;
    };
    expect(told('own')).toMatch(/^You sell your flat, keep about €[\d,]+ after the costs of selling, and rent another one nearby\.$/);
    expect(told('loan')).toMatch(/^You sell your flat, keep about €[\d,]+ after the loan and costs, and rent another one nearby\.$/);
  });
});
