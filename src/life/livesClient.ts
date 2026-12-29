/* The 100 lives behind suggestions and the end page. Everything is asked for through this client, so it can run in the background. */
import type { FutureId, LifeData, SimulationData, Year } from '../data/schema';
import { optionsIn } from './actions';
import { hundred, tryAction } from './engine';
import type { ActionId } from './numbers';
import type { Character, Choices, Hundred, Life, LifeContext, Suggestion, Tally } from './types';
import { lifeContext } from './world';

export type TriedAction = { tally: Tally; byMatter: Suggestion['byMatter']; savings: number };

export interface LivesClient {
  /** The best actions for what matters to this person in this year, at most three; empty when none helps more lives than it hurts. */
  suggest(future: FutureId, life: Life, choices: Choices, year: Year): Promise<Suggestion[]>;
  /** One action over 100 lives, also for another future. */
  tryIn(future: FutureId, life: Life, choices: Choices, year: Year, action: ActionId): Promise<TriedAction>;
  hundred(future: FutureId, character: Character): Promise<Hundred>;
  dispose(): void;
}

export function createLivesClient(sim: SimulationData, life: LifeData): LivesClient {
  const contexts = new Map<FutureId, LifeContext>();
  const ctx = (f: FutureId) => {
    let c = contexts.get(f);
    if (!c) contexts.set(f, (c = lifeContext(sim, life, f)));
    return c;
  };
  return {
    suggest: async (f, l, choices, year) =>
      optionsIn(l, ctx(f), choices, year)
        .filter((o) => o.possible)
        .map((o) => ({ id: o.id, ...tryAction(l, ctx(f), choices, year, o.id) }))
        .filter((s) => s.tally.helped > s.tally.hurt)
        .slice(0, 3),
    tryIn: async (f, l, choices, year, action) => tryAction(l, ctx(f), choices, year, action),
    hundred: async (f, character) => hundred(character, ctx(f)),
    dispose: () => {},
  };
}
