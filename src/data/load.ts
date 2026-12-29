import type { z } from 'zod';
import {
  FUTURE_FILES,
  FUTURE_IDS,
  LIFE_FILES,
  SIM_FILES,
  describeIssues,
  futureFilePath,
  type City,
  type FutureData,
  type CityThingDef,
  type FutureId,
  type LifeData,
  type Place,
  type SimulationData,
} from './schema';
import type { PlaceId } from '../life/numbers';

/** Base URL of a simulation's data folder (served from public/simulations/<id>/). */
export const simulationBaseUrl = (id: string) => `${import.meta.env.BASE_URL}simulations/${id}/`;

/**
 * Fetch one JSON file. Returns `undefined` only when the file is absent: a 404, or a 200 that is not
 * JSON (a dev server's index.html fallback). Content arrives in stages, so an absent file is normal.
 * Anything else (a 500, a network error, a JSON response that does not parse, a file that fails its
 * schema) throws, so a broken server is never mistaken for missing content.
 */
async function fetchJson<S extends z.ZodTypeAny>(base: string, rel: string, schema: S): Promise<z.infer<S> | undefined> {
  const res = await fetch(base + rel);
  if (res.status === 404) return undefined;
  if (!res.ok) throw new Error(`${rel}: the server answered ${res.status}`);
  const type = res.headers.get('Content-Type') ?? '';
  const isJson = type.includes('json');
  if (type && !isJson) return undefined;
  let raw: unknown;
  try {
    raw = await res.json();
  } catch {
    if (isJson) throw new Error(`${rel}: not valid JSON`);
    return undefined;
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new Error(describeIssues(rel, parsed.error).join('\n'));
  return parsed.data;
}

async function loadFuture(base: string, future: FutureId): Promise<FutureData> {
  const [indicators, headlines, characters, populationMix, story] = await Promise.all([
    fetchJson(base, futureFilePath(future, FUTURE_FILES.indicators.file), FUTURE_FILES.indicators.schema),
    fetchJson(base, futureFilePath(future, FUTURE_FILES.headlines.file), FUTURE_FILES.headlines.schema),
    fetchJson(base, futureFilePath(future, FUTURE_FILES.characters.file), FUTURE_FILES.characters.schema),
    fetchJson(base, futureFilePath(future, FUTURE_FILES.populationMix.file), FUTURE_FILES.populationMix.schema),
    fetchJson(base, futureFilePath(future, FUTURE_FILES.story.file), FUTURE_FILES.story.schema),
  ]);
  return {
    indicators: indicators ?? [],
    headlines: headlines ?? [],
    characters: characters ?? [],
    populationMix: populationMix ?? [],
    story,
  };
}

/** Load once per id; a failed load is evicted so the next call retries. */
function cached<T>(cache: Map<string, Promise<T>>, id: string, load: (id: string) => Promise<T>): Promise<T> {
  let p = cache.get(id);
  if (!p) {
    p = load(id);
    cache.set(id, p);
    p.catch(() => {
      if (cache.get(id) === p) cache.delete(id);
    });
  }
  return p;
}

const cache = new Map<string, Promise<SimulationData>>();
const lifeCache = new Map<string, Promise<LifeBundle>>();
const placeCache = new Map<string, Promise<Place>>();
const cityCache = new Map<string, Promise<City>>();

/** Forget cached loads (tests). */
export const clearSimulationCache = () => {
  for (const c of [cache, lifeCache, placeCache, cityCache]) c.clear();
};

/** Load a simulation once per id; a failed load is evicted so the next call retries. */
export const loadSimulation = (id: string): Promise<SimulationData> => cached(cache, id, fetchSimulation);

/** The data of a calculated life, without the maps: loadPlace and loadCity bring those when they are needed. */
export type LifeBundle = { life: LifeData; things: CityThingDef[] };

/** Load the life model's files, once per simulation. Rejects when one is missing or invalid. */
export const loadLife = (id: string): Promise<LifeBundle> =>
  cached(lifeCache, id, async () => {
    const [life, things] = await Promise.all([fetchNeeded(id, LIFE_FILES.life), fetchNeeded(id, LIFE_FILES.things)]);
    return { life, things };
  });

/** One neighbourhood of the 3D map, downloaded once. Rejects when it is missing or invalid; the next call tries again. */
export const loadPlace = (simId: string, place: PlaceId): Promise<Place> =>
  cached(placeCache, `${simId}/${place}`, async () => {
    const found = await fetchNeeded(simId, { path: LIFE_FILES.place.path(place), schema: LIFE_FILES.place.schema });
    if (found.id !== place) throw new Error(`${LIFE_FILES.place.path(place)} holds "${found.id}"`);
    return found;
  });

/** The flat map of the whole city, downloaded once. Rejects when it is missing or invalid; the next call tries again. */
export const loadCity = (simId: string): Promise<City> => cached(cityCache, simId, () => fetchNeeded(simId, LIFE_FILES.city));

async function fetchNeeded<S extends z.ZodTypeAny>(id: string, f: { path: string; schema: S }): Promise<z.infer<S>> {
  const data = await fetchJson(simulationBaseUrl(id), f.path, f.schema);
  if (data === undefined) throw new Error(`${f.path} missing for simulation "${id}"`);
  return data;
}

/** The simulation has no manifest: the id in the address is wrong or the simulation does not exist. */
export class SimulationNotFoundError extends Error {
  constructor(id: string) {
    super(`${SIM_FILES.manifest.path} missing for simulation "${id}"`);
    this.name = 'SimulationNotFoundError';
  }
}

/** Load and parse every data file of a simulation. Rejects if the manifest is missing or any present file is invalid. */
async function fetchSimulation(id: string): Promise<SimulationData> {
  const base = simulationBaseUrl(id);
  const manifest = await fetchJson(base, SIM_FILES.manifest.path, SIM_FILES.manifest.schema);
  if (!manifest) throw new SimulationNotFoundError(id);

  const [baseline, sources, assumptions, archetypes, realityCheck, futureList] = await Promise.all([
    fetchJson(base, SIM_FILES.baseline.path, SIM_FILES.baseline.schema),
    fetchJson(base, SIM_FILES.sources.path, SIM_FILES.sources.schema),
    fetchJson(base, SIM_FILES.assumptions.path, SIM_FILES.assumptions.schema),
    fetchJson(base, SIM_FILES.archetypes.path, SIM_FILES.archetypes.schema),
    fetchJson(base, SIM_FILES.realityCheck.path, SIM_FILES.realityCheck.schema),
    Promise.all(FUTURE_IDS.map((f) => loadFuture(base, f))),
  ]);

  const futures = Object.fromEntries(FUTURE_IDS.map((f, i) => [f, futureList[i]])) as Record<FutureId, FutureData>;
  return {
    manifest,
    baseline,
    sources: sources ?? [],
    assumptions: assumptions ?? [],
    futures,
    archetypes: archetypes ?? [],
    realityCheck: realityCheck ?? [],
  };
}
