import type { CityThingDef, FutureId, SimulationData } from '../data/schema';
import type { LifeView, MapInput } from '../life/types';

/** Stand-in until the 3D neighbourhood is merged. */
export function mapInput(args: { sim: SimulationData; things: CityThingDef[]; tone: 1 | 2 | 3; future: FutureId; view: LifeView; without?: LifeView }): MapInput {
  const { future, tone, view, without } = args;
  return { future, tone, year: view.year, view, without, things: [], mood: { haze: 0, lit: 1, heat: false, blackout: false } };
}
