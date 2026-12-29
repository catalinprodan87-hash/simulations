/* What the life model needs from one future: its city numbers and the personal numbers. */
import { getSeries } from '../data/query';
import type { FutureId, Level, LifeData, SimulationData } from '../data/schema';
import { YEARS } from '../data/years';
import { ACTION_IDS, LIFE_NUMBER_IDS, actionNumberIds, type ActionId } from './numbers';
import type { CityWorld, LifeContext, LifeNumbers } from './types';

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
} as const satisfies Record<Exclude<keyof CityWorld, 'future'>, readonly [string, Level]>;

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
export function lifeContext(sim: SimulationData, life: LifeData, future: FutureId): LifeContext {
  const dropped = new Set<ActionId>(life.droppedActions.map((d) => d.id));
  const numbers = Object.fromEntries(life.numbers.map((n) => [n.id, n])) as LifeNumbers;
  const excused = new Set(ACTION_IDS.filter((a) => dropped.has(a)).flatMap(actionNumberIds));
  const missing = LIFE_NUMBER_IDS.filter((id) => !numbers[id] && !excused.has(id));
  if (missing.length > 0) throw new Error(`life numbers missing: ${missing.join(', ')}`);
  return { numbers, dropped, world: cityWorld(sim, future) };
}
