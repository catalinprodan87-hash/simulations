/*
 * "Your chances this year": what luck may bring in the year ahead, each with the steps to it, before anything is chosen. The same
 * calculation as in step.ts, from the state at the start of the year. None of these chances reads a number that differs between people
 * and is drawn for each life (`Run.own`, `Run.once`), so none can give away a draw that has not shown itself; a test holds that. In a drawn
 * world they stand on what can be expected of the year, as every chance told before it (`beforehand`), so what then happens may rest on
 * another unemployment.
 */
import type { Year } from '../../data/years';
import type { Choices, Life, LifeContext, Why } from '../types';
import { finding, illnessChance, lossChance, partnerLossChance, separationChance } from './chances';
import { stateAt } from './run';
import { LAST, beforehand, waitsForCare, type Run, type State } from './state';
import { because, newTrail, type Trail } from './why';

/** `why.chance`: of 100 people like them, about how many it happens to within the year. */
export type Odds = { id: 'loseJob' | 'findJob' | 'ill' | 'separate' | 'partnerLosesJob'; name: string; why: Why };

const ALL: { id: Odds['id']; name: string; applies: (s: State) => boolean; chance: (run: Run, s: State, why: Trail) => number }[] = [
  { id: 'loseJob', name: 'Losing your job', applies: (s) => s.status === 'working' && s.kind !== null, chance: lossChance },
  { id: 'findJob', name: 'Finding work', applies: (s) => s.status === 'out' && !s.stopped && !waitsForCare(s), chance: (run, s, why) => finding(run, s, why).chance },
  { id: 'ill', name: 'A long-lasting illness', applies: (s) => !s.ill, chance: illnessChance },
  { id: 'separate', name: 'Separating', applies: (s) => s.partner, chance: separationChance },
  { id: 'partnerLosesJob', name: 'Your partner losing their job', applies: (s) => s.partner && !s.partnerOut && !s.partnerRetired && !s.partnerStopped && s.partnerPay > 0, chance: partnerLossChance },
];

/** Only what can happen to them in the year ahead; nothing in the last one. */
export function oddsNow(life: Life, ctx: LifeContext, choices: Choices, year: Year): Odds[] {
  const { run: lived, state: s } = stateAt(life, ctx, choices, year);
  if (s.i >= LAST) return [];
  const run = beforehand(lived, s);
  return ALL.filter(({ applies }) => applies(s)).map(({ id, name, chance }) => {
    const trail = newTrail();
    return { id, name, why: because(trail, chance(run, s, trail))! };
  });
}
