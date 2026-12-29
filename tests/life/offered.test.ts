// @vitest-environment node
// What a year offers is possible in that year, and what it does not offer is not: judged by the state the reader saw.
import { expect, it } from 'vitest';
import { FUTURE_IDS } from '../../src/data/schema';
import { optionsIn } from '../../src/life/actions';
import { liveTo } from '../../src/life/engine';
import { luck } from '../../src/life/luck';
import { ACTION_IDS, PLACE_IDS } from '../../src/life/numbers';
import { TENURES, WORK_KINDS, type Character, type Choices } from '../../src/life/types';
import { person, testContext } from './testNumbers';

/** People of every kind, many of them close to what a bank lends, a move costs or a month brings. */
function someone(k: number): Character {
  const u = (key: string) => luck(`o${k}`, key, 0);
  const age = 20 + Math.floor(u('age') * 45);
  const partner = u('partner') < 0.4;
  return person({
    age, partner, partnerPay: partner ? 500 + u('partnerPay') * 1000 : 0, work: u('work') < 0.1 ? 'looking' : WORK_KINDS[Math.floor(u('kind') * WORK_KINDS.length)],
    pay: 600 + u('pay') ** 2 * 3000, home: TENURES[Math.floor(u('home') * TENURES.length)], place: PLACE_IDS[Math.floor(u('place') * 6)],
    savings: u('none') < 0.3 ? 0 : u('savings') ** 3 * 100_000, children: u('children') < 0.3 ? [4] : [],
  });
}

it('every action, in all three futures: possible on the card is possible in the year, and the reason not to is the same', () => {
  const tried = { yes: 0, no: 0 };
  for (const future of FUTURE_IDS) {
    const ctx = testContext(future);
    for (let k = 0; k < 250; k++) {
      const life = { character: someone(k), seed: `o${k}` };
      const choices: Choices = {};
      for (let year = 2026; year < 2040; year++) choices[year] = ACTION_IDS[Math.floor(luck(`o${k}`, 'what', year) * ACTION_IDS.length)];
      const years = liveTo(life, ctx, choices, 2040);
      for (let year = 2026; year < 2040; year++) {
        const option = optionsIn(life, ctx, choices, year).find((o) => o.id === choices[year])!;
        const { action, events } = years[year - 2025];
        const where = `${future} o${k} ${year} ${choices[year]}: ${option.reason ?? 'possible'}`;
        expect(action!.result !== 'notPossible', where).toBe(option.possible);
        tried[option.possible ? 'yes' : 'no']++;
        if (!option.possible) {
          const said = events.find((e) => e.text.startsWith(`What you chose in ${year} was not possible: `))!;
          expect(said.text.slice(said.text.indexOf(': ') + 3), where).toBe(option.reason!.slice(1));
        }
      }
    }
  }
  expect(tried.yes).toBeGreaterThan(3000);
  expect(tried.no).toBeGreaterThan(3000);
}, 60_000);
