// @vitest-environment node
// The 100 lives of a tried change are the reader with other luck ahead: what has already happened to them is the same in all 100.
import { describe, expect, it } from 'vitest';
import { FUTURE_IDS } from '../../src/data/schema';
import { optionsIn } from '../../src/life/actions';
import { aheadOf, pairs, wealthOf } from '../../src/life/engine';
import { whyNot } from '../../src/life/engine/act';
import { moneyOf } from '../../src/life/engine/money';
import { step } from '../../src/life/engine/step';
import { viewOf } from '../../src/life/engine/view';
import { ACTION_IDS, PLACE_IDS, type ActionId } from '../../src/life/numbers';
import { luck } from '../../src/life/luck';
import { TENURES, type Choices } from '../../src/life/types';
import type { Year } from '../../src/data/years';
import { CALM, flatContext, person, testContext } from './testNumbers';

describe('the 100 lives after some years', () => {
  it('nothing offered in a year is refused in any of the 100 lives', () => {
    const seen = new Map<ActionId, number>();
    let offered = 0;
    for (const future of FUTURE_IDS) {
      const ctx = testContext(future);
      for (let k = 0; k < 220; k++) {
        const u = (key: string, y = 0) => luck(`o${k}`, key, y);
        const age = 18 + Math.floor(u('age') * 60);
        const work = age < 25 && u('student') < 0.6 ? 'student' as const : age >= 66 ? 'retired' as const : u('out') < 0.15 ? 'looking' as const : 'office' as const;
        const character = person({ age, work, pay: u('poor') < 0.4 ? 250 : 400 + u('pay') * 2500, savings: u('none') < 0.5 ? Math.floor(u('few') * 900) : u('savings') * 90_000, home: TENURES[k % 4], place: PLACE_IDS[k % 6],
          partner: k % 3 === 0, partnerPay: k % 3 ? 0 : 900, children: age > 25 && k % 4 === 0 ? [6] : [], ill: k % 5 === 0 ? true : undefined, ...(k % 7 === 0 && age < 70 ? { parents: { mother: 82, father: 'unknown' as const } } : {}) });
        const year = (2027 + Math.floor(u('year') * 12)) as Year;
        const choices: Choices = {};
        // Side businesses, budgets, life abroad and insulation are what differs between people.
        for (let y = 2026; y < year; y++) choices[y] = u('own', y) < 0.6 ? (['side', 'save', 'abroad', 'insulate'] as const)[Math.floor(u('which', y) * 4)] : ACTION_IDS[Math.floor(u('any', y) * ACTION_IDS.length)];
        const life = { character, seed: `o${k}` };
        for (const o of optionsIn(life, ctx, choices, year)) {
          if (!o.possible) continue;
          offered++;
          seen.set(o.id, (seen.get(o.id) ?? 0) + 1);
          for (const n of [0, 1, 2, 3, 4, 50, 99]) {
            const { run, state } = aheadOf(life, ctx, choices, year, n);
            expect(whyNot(run, state, o.id)?.text, `${future} o${k} ${year} ${o.id} life ${n}`).toBeUndefined();
            expect(step(run, state, o.id, undefined)[0].result, o.id).not.toBe('notPossible');
          }
        }
      }
    }
    expect(offered).toBeGreaterThan(2000);
    expect(seen.size).toBe(ACTION_IDS.length);
  }, 60_000);

  it('a business that runs brings what it brings the reader; one that is only tried differs from life to life', () => {
    const ctx = flatContext({ 'act.side.closes': 0, 'act.save.keepsUp': 100 });
    const life = { character: person({ pay: 2000 }), seed: 'z' };
    const lives = (choices: Choices, year: Year, action?: ActionId) => Array.from({ length: 100 }, (_, k) => {
      const { run, state } = aheadOf(life, ctx, choices, year, k);
      if (action) step(run, state, action, undefined);
      return moneyOf(run, state, state.i);
    });
    expect(new Set(lives({ 2026: 'side' }, 2028).map((m) => m.side)).size).toBe(1);
    expect(new Set(lives({ 2026: 'save' }, 2028).map((m) => m.basics)).size).toBe(1);
    expect(new Set(lives({}, 2028, 'side').map((m) => m.side)).size).toBeGreaterThan(50);
    // Asking what is possible does not make anything known.
    optionsIn(life, ctx, {}, 2028);
    expect(new Set(lives({}, 2028, 'side').map((m) => m.side)).size).toBeGreaterThan(50);
  });

  it('what one of the 100 shows first says nothing about the others, or about the reader', () => {
    // What a business would bring is still open: the reader has none.
    const ctx = flatContext({ ...CALM, 'act.side.closes': 0 });
    const life = { character: person({ pay: 2000, savings: 20_000 }), seed: 'z' };
    const compared = pairs(life, ctx, {}, 2028, 'side', ['money']);
    const gains = [0, 1, 2, 99].map((k) => {
      const lived = (action?: ActionId) => {
        const { run, state } = aheadOf(life, ctx, {}, 2028, k);
        step(run, state, action, undefined);
        while (state.i < 14) step(run, state, undefined, undefined);
        return wealthOf(viewOf(run, state));
      };
      const gain = lived('side') - lived();
      // Lived on its own, each is the same life as among the hundred.
      expect(compared[k].wealth, `life ${k}`).toBeCloseTo(gain, 6);
      return Math.round(gain);
    });
    expect(new Set(gains).size).toBe(4);
  });
});
