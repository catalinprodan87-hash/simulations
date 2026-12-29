// @vitest-environment node
// Someone who chose to sell and rent decided against owning: the 100 lives do not buy a home for them again.
import { describe, expect, it } from 'vitest';
import { newRun, type State } from '../../src/life/engine/state';
import { step } from '../../src/life/engine/step';
import { start } from '../../src/life/engine/view';
import type { ActionId } from '../../src/life/numbers';
import { CALM, flatContext, person } from './testNumbers';

const NO_MOVES = { 'ordinary.abroadUnder40': 0, 'ordinary.abroadOver40': 0, 'ordinary.abroadOver60': 0, 'ordinary.partnerUnder40': 0, 'ordinary.partnerOver40': 0 };
/** Everyone who can pay for a home buys it at once. */
const ctx = flatContext({ ...CALM, ...NO_MOVES, 'ordinary.buy': 100 });
const rich = person({ age: 40, pay: 3000, savings: 60_000, home: 'own' });

/** The tenure at the end of each year of one of the 100 lives. */
function lived(choices: Record<number, ActionId>, c = rich, context = ctx, change?: (s: State, i: number) => void) {
  const run = newRun(c, context, 'x', true);
  const s = start(run);
  const out: string[] = [];
  for (let i = 0; i < 14; i++) {
    change?.(s, i);
    step(run, s, choices[2026 + i], undefined);
    out.push(s.tenure);
  }
  return out;
}

describe('after selling to rent', () => {
  it('they rent until they choose to buy; whoever never owned buys as before', () => {
    expect(new Set(lived({ 2026: 'sell' }))).toEqual(new Set(['rent']));
    expect(lived({}, { ...rich, home: 'rent' })[0]).not.toBe('rent');
    const bought = lived({ 2026: 'sell', 2030: 'buy' });
    expect(bought.slice(0, 4)).toEqual(Array(4).fill('rent'));
    expect(bought.slice(4)).not.toContain('rent');
  });

  it('a move to another neighbourhood as a tenant changes nothing in it', () => {
    expect(new Set(lived({ 2026: 'sell', 2028: 'move-obor' }))).toEqual(new Set(['rent']));
  });

  it('a home sold because of a separation is no such decision, also after an earlier sale by choice', () => {
    const parts = flatContext({ ...CALM, ...NO_MOVES, 'ordinary.buy': 100, 'separation.under40': 100, 'separation.over40': 100 });
    const couple = person({ age: 40, pay: 3000, savings: 25_000, home: 'own', partner: true, partnerPay: 500 });
    const tenures = lived({}, couple, parts);
    expect(tenures[0]).toBe('rent');
    expect(tenures.slice(1)).not.toContain('rent');
    // Sold by choice, bought by choice, then lost by a separation: ordinary buying is back.
    const later = lived({ 2026: 'sell', 2027: 'buy' }, rich, parts, (s, i) => { if (i === 3) Object.assign(s, { partner: true, partnerPay: 500, homeOurs: true, savings: 25_000 }); });
    expect(later.slice(0, 3)).toEqual(['rent', expect.not.stringMatching('rent'), expect.not.stringMatching('rent')]);
    expect(later[3]).toBe('rent');
    expect(later[4]).not.toBe('rent');
  });
});
