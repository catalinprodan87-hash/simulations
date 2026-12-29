// @vitest-environment node
// Whose home it is when a partnership ends: only what was bought or owned with this partner is shared.
import { expect, it } from 'vitest';
import { FUTURE_IDS } from '../../src/data/schema';
import { liveTo } from '../../src/life/engine';
import { owns } from '../../src/life/engine/money';
import { LAST, newRun } from '../../src/life/engine/state';
import { step } from '../../src/life/engine/step';
import { start } from '../../src/life/engine/view';
import { ACTION_IDS } from '../../src/life/numbers';
import { luck } from '../../src/life/luck';
import type { Character } from '../../src/life/types';
import { CALM, flatContext, person, testContext } from './testNumbers';

const couple: Partial<Character> = { age: 44, partner: true, partnerPay: 900, home: 'own', pay: 1500, savings: 1000 };
/** At 44 the partner dies; from 45 on they meet someone at once, and separate a year later. */
const meets = { ...CALM, 'death.man30to44': 1000, 'death.woman30to44': 1000, 'ordinary.partnerOver40': 100, 'separation.over40': 100 };

it('after a partner has died, a later partner takes no half of the flat', () => {
  const years = liveTo({ character: person(couple), seed: 'x' }, flatContext(meets), {}, 2029);
  const kinds = years.map((r) => r.events.map((e) => e.kind));
  expect(kinds[1]).toContain('partnerDied');
  expect(kinds[2]).toContain('metPartner');
  // Only what was saved in the year together is shared.
  const said = years[3].events.filter((e) => e.kind === 'separated').map((e) => e.text);
  expect(said).toHaveLength(2);
  expect(said[1]).toMatch(/^Your former partner takes half of what you saved together, about €[\d,]+\.$/);
  expect(years[3].view.home).toMatchObject({ tenure: 'own', owned: 100 });
  expect(years[3].view.money.savings).toBeGreaterThanOrEqual(years[2].view.money.savings);
});

it('a flat bought while living with the later partner is shared with that one, less the money that was there before', () => {
  // Bought in the year in which they then separate. The savings from before pay for it whole, so only what the year added is shared.
  const later = { ...couple, home: 'rent' as const, pay: 3000 };
  const years = liveTo({ character: person({ ...later, savings: 300_000 }), seed: 'x' }, flatContext(meets), { 2028: 'buy' }, 2029);
  expect(years[3].action).toEqual({ id: 'buy', result: 'worked' });
  const said = years[3].events.filter((e) => e.kind === 'separated').map((e) => e.text)[1];
  const paid = Number(/^You keep the flat and pay your former partner half of what you own together, about €([\d,]+), from your savings\.$/.exec(said)?.[1].replaceAll(',', ''));
  // Each has half of what the year added: as much as the reader now owns beyond the savings of the year before.
  const added = years[3].view.money.savings + years[3].view.home.worth! - years[2].view.money.savings;
  expect(added).toBeGreaterThan(5000);
  expect(Math.abs(paid - added)).toBeLessThan(51);
});

it('in any life a home is "ours" only while there is a partner', () => {
  let widowed = 0;
  for (const future of FUTURE_IDS) {
    const ctx = testContext(future, { 'death.man45to59': 60, 'death.woman45to59': 60, 'ordinary.partnerOver40': 30, 'separation.over40': 10 });
    for (let k = 0; k < 200; k++) {
      const c = person({ age: 45 + (k % 12), partner: k % 3 > 0, partnerPay: k % 3 > 0 ? 1100 : 0, home: (['own', 'loan', 'rent', 'parents'] as const)[k % 4], savings: (k % 7) * 15_000, pay: 1800 });
      const run = newRun(c, ctx, `h${k}`, k % 2 === 0);
      const s = start(run);
      while (s.alive && s.i < LAST) {
        const had = s.partner && s.homeOurs && owns(s);
        const choice = ACTION_IDS[Math.floor(luck(`h${k}`, 'what', s.i) * ACTION_IDS.length)];
        step(run, s, choice, undefined);
        if (had && !s.partner && !s.separated) widowed++;
        expect(s.homeOurs && !s.partner, `h${k} ${future} year ${s.i}`).toBe(false);
      }
    }
  }
  expect(widowed).toBeGreaterThan(50);
});
