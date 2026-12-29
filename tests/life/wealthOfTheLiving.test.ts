// @vitest-environment node
// What a change does to what they own in 2040 is counted only over the lives that reach 2040, with and without it.
import { describe, expect, it } from 'vitest';
import { aheadOf, pairs, tryAction, wealthOf } from '../../src/life/engine';
import { step } from '../../src/life/engine/step';
import { viewOf } from '../../src/life/engine/view';
import { LAST } from '../../src/life/engine/state';
import { person, testContext } from './testNumbers';

describe('what they own in 2040', () => {
  // Many people of 78 die before 2040.
  const ctx = testContext('managed');
  const life = { character: person({ age: 78, work: 'retired', pay: 900, home: 'own', savings: 20_000 }), seed: 'old' };

  const last = (k: number, action: 'sell' | undefined) => {
    const { run, state } = aheadOf(life, ctx, {}, 2027, k);
    let view = viewOf(run, state);
    for (let first = true; state.alive && state.i < LAST; first = false) {
      step(run, state, first ? action : undefined, undefined);
      if (state.alive) view = viewOf(run, state);
    }
    return state.alive ? view : null;
  };

  it('leaves out the lives that end before', () => {
    const all = pairs(life, ctx, {}, 2027, 'sell', ['money']);
    const expected = Array.from({ length: 100 }, (_, k) => {
      const [a, b] = [last(k, undefined), last(k, 'sell')];
      return a && b ? wealthOf(b) - wealthOf(a) : null;
    });
    const dead = expected.filter((w) => w === null).length;
    expect(dead).toBeGreaterThan(20);
    expect(dead).toBeLessThan(80);
    expect(all.map((p) => p.wealth === null)).toEqual(expected.map((w) => w === null));
    const alive = expected.filter((w) => w !== null);
    const mean = alive.reduce((x, y) => x + y, 0) / alive.length;
    // The average is that of the living, not of all 100 and not with the last year of the dead in it.
    expect(Math.abs(tryAction(life, ctx, {}, 2027, 'sell').wealth - mean)).toBeLessThanOrEqual(0.05 * Math.abs(mean));
    expect(all.filter((p) => p.wealth !== null).map((p) => p.wealth!)).toEqual(alive.map((w) => expect.closeTo(w, 4)));
  });

  it('is zero when nobody reaches 2040', () => {
    const old = { ...life, character: { ...life.character, age: 95 } };
    // Ill or not, all die within the year.
    const sure = testContext('managed', { 'death.ill65plus': 1, 'death.man90plus': 1000, 'death.woman90plus': 1000 });
    expect(pairs(old, sure, {}, 2026, 'sell', ['money']).every((p) => p.wealth === null)).toBe(true);
    expect(tryAction(old, sure, {}, 2026, 'sell').wealth).toBe(0);
  });
});
