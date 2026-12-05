import { AGE_BANDS } from '../data/schema';
import type { AgeBand, Archetype, JobFamily, Level } from '../data/schema';

export type Your2040Input = { ageBand: AgeBand; jobFamily: JobFamily; place: Level };

function score(input: Your2040Input, a: Archetype): number {
  let s = 0;
  if (a.place === input.place) s += 3;
  if (a.jobFamily === input.jobFamily) s += 2;
  const gap = Math.abs(AGE_BANDS.indexOf(a.ageBand) - AGE_BANDS.indexOf(input.ageBand));
  if (gap === 0) s += 1;
  else if (gap === 1) s += 0.5;
  return s;
}

export function isExactMatch(input: Your2040Input, a: Archetype): boolean {
  return a.place === input.place && a.jobFamily === input.jobFamily && a.ageBand === input.ageBand;
}

/** Highest score wins; ties go to the first in the list. Needs a non-empty list. */
export function matchArchetype(input: Your2040Input, archetypes: Archetype[]): Archetype {
  let best = archetypes[0];
  let bestScore = -1;
  for (const a of archetypes) {
    const s = score(input, a);
    if (s > bestScore) {
      best = a;
      bestScore = s;
    }
  }
  return best;
}
