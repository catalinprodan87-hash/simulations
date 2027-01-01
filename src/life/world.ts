/* What the life model needs from one future, or from all three where the world is drawn: the city numbers and the personal numbers. */
import { getSeries } from '../data/query';
import type { FutureId, Level, LifeData, SimulationData } from '../data/schema';
import { FUTURE_IDS, YEARS } from '../data/years';
import { ACTION_IDS, LIFE_NUMBER_IDS, actionNumberIds, type ActionId } from './numbers';
import type { CityWorld, LifeContext, LifeNumbers, WorldId } from './types';
import { averageWorld } from './worlds';

/** The city's numbers come from Bucharest; the conflict index exists only for Romania. */
export const WORLD_INDICATORS = {
  unemployment: ['unemployment', 'bucharest'],
  tasksAutomated: ['tasksAutomatedShare', 'bucharest'],
  gdpPerPerson: ['gdpPerPerson', 'bucharest'],
  rent: ['avgRentEur', 'bucharest'],
  energyIndex: ['energyPriceIndex', 'bucharest'],
  conflictIndex: ['conflictIntensity', 'romania'],
  commuteMinutes: ['commuteMinutes', 'bucharest'],
  pm25: ['airQualityPm25', 'bucharest'],
  loneliness: ['lonelinessShare', 'bucharest'],
  birthsPerWoman: ['birthsPerWoman', 'bucharest'],
} as const satisfies Record<Exclude<keyof CityWorld, 'future' | 'recessions'>, readonly [string, Level]>;

/** Throws, naming the indicator, level and first missing year, when the data is incomplete. */
export function cityWorld(sim: SimulationData, future: FutureId): CityWorld {
  const read = ([indicator, level]: readonly [string, Level]) =>
    getSeries(sim, future, level, indicator).map((p, i) => {
      if (!p) throw new Error(`${future}: indicator "${indicator}" (${level}) has no value for ${YEARS[i]}`);
      return p.value;
    });
  const series = Object.fromEntries(Object.entries(WORLD_INDICATORS).map(([key, from]) => [key, read(from)]));
  return { future, ...series } as CityWorld;
}

/** Throws, naming the ids, when a number is missing that no dropped action explains. */
export function lifeContext(sim: SimulationData, life: LifeData, future: WorldId): LifeContext {
  const dropped = new Set<ActionId>(life.droppedActions.map((d) => d.id));
  const numbers = Object.fromEntries(life.numbers.map((n) => [n.id, n])) as LifeNumbers;
  const excused = new Set(ACTION_IDS.filter((a) => dropped.has(a)).flatMap(actionNumberIds));
  const missing = LIFE_NUMBER_IDS.filter((id) => !numbers[id] && !excused.has(id));
  if (missing.length > 0) throw new Error(`life numbers missing: ${missing.join(', ')}`);
  if (future !== 'drawn') return { numbers, dropped, world: cityWorld(sim, future) };
  const drawn = { futures: byFuture((f) => cityWorld(sim, f)), likely: likelihoods(sim) };
  return { numbers, dropped, world: averageWorld(drawn), drawn };
}

const byFuture = <T>(value: (f: FutureId) => T) => Object.fromEntries(FUTURE_IDS.map((f) => [f, value(f)])) as Record<FutureId, T>;

/** How likely each future is, as shares that add up to 1. */
function likelihoods(sim: SimulationData): Record<FutureId, number> {
  const percent = byFuture((f) => sim.manifest.futures.find((x) => x.id === f)?.likelihood.percent ?? 0);
  const all = FUTURE_IDS.reduce((sum, f) => sum + percent[f], 0);
  if (!(all > 0)) throw new Error('A drawn world needs the likelihoods of the futures, and the manifest has none');
  return byFuture((f) => percent[f] / all);
}
