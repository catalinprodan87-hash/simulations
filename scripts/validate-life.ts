/* Checks on the data of a calculated life: life.json, city-things.json, the city and the neighbourhoods (called by validate-data.ts). */
import { LIFE_FILES, type City, type CityThingDef, type FutureId, type Headline, type LifeData, type Place } from '../src/data/schema';
import { ACTION_IDS, LIFE_NUMBERS, LIFE_NUMBER_IDS, PLACE_IDS, PLACE_METRO, PLACE_NAMES, actionNumberIds, type LifeNumberId, type PlaceId } from '../src/life/numbers';

/** Served by trams and buses only. */
const NO_METRO: PlaceId[] = ['rahova'];

type Refs = { sources: Set<string>; assumptions: Set<string> };

/** Every number of the contract is there once, in range order, with a label and a known source or assumption. */
export function checkLife(life: LifeData, refs: Refs, errors: string[]) {
  const file = LIFE_FILES.life.path;
  const dropped = new Set<string>(life.droppedActions.map((d) => d.id));
  const optional = new Set<string>(ACTION_IDS.filter((a) => dropped.has(a)).flatMap(actionNumberIds));
  const seen = new Set<string>();
  for (const n of life.numbers) {
    if (seen.has(n.id)) errors.push(`${file}: ${n.id} is there twice`);
    seen.add(n.id);
    if (!(n.id in LIFE_NUMBERS)) {
      errors.push(`${file}: ${n.id} is not a known number (see src/life/numbers.ts)`);
      continue;
    }
    if (!(n.low <= n.mid && n.mid <= n.high)) errors.push(`${file}: ${n.id} must run low ≤ mid ≤ high (${n.low}, ${n.mid}, ${n.high})`);
    if (LIFE_NUMBERS[n.id as LifeNumberId].spread === 'people' && n.low === n.high) errors.push(`${file}: ${n.id} differs between people, so low and high cannot be equal`);
    if (!n.source && !n.assumption) errors.push(`${file}: ${n.id} has no source or assumption`);
    if (n.source && !refs.sources.has(n.source)) errors.push(`${file}: ${n.id} unknown source '${n.source}'`);
    if (n.assumption && !refs.assumptions.has(n.assumption)) errors.push(`${file}: ${n.id} unknown assumption '${n.assumption}'`);
    if (n.confidence === 'projection' && !n.source) errors.push(`${file}: ${n.id} is a projection without a source`);
    if (n.confidence === 'speculative' && !n.assumption) errors.push(`${file}: ${n.id} is speculative without an assumption`);
  }
  for (const id of LIFE_NUMBER_IDS) if (!seen.has(id) && !optional.has(id)) errors.push(`${file}: ${id} is missing`);
}

/** Every object on the map stands for a real Bucharest headline of its future, from that headline's year. */
export function checkThings(things: CityThingDef[], headlines: Record<FutureId, Headline[] | undefined>, errors: string[]) {
  const file = LIFE_FILES.things.path;
  const seen = new Set<string>();
  for (const t of things) {
    const key = `${t.future}/${t.id}`;
    if (seen.has(key)) errors.push(`${file}: ${key} is there twice`);
    seen.add(key);
    if (new Set(t.places).size < (t.places?.length ?? 0)) errors.push(`${file}: ${key} names a neighbourhood twice`);
    // It stands at the metro, and is one.
    if (t.kind === 'shelter' && (t.places ?? PLACE_IDS).some((p) => NO_METRO.includes(p))) errors.push(`${file}: ${key} is a metro shelter, so it cannot stand in ${NO_METRO.join(', ')}`);
    if (t.to !== undefined && t.to < t.from) errors.push(`${file}: ${key} ends in ${t.to}, before it starts in ${t.from}`);
    const list = headlines[t.future];
    if (list && !list.some((h) => h.level === 'bucharest' && h.year === t.from && h.title === t.headline))
      errors.push(`${file}: ${key} has no Bucharest headline '${t.headline}' in ${t.from}`);
  }
}

export function checkPlace(id: PlaceId, place: Place, errors: string[]) {
  const file = LIFE_FILES.place.path(id);
  if (place.id !== id) errors.push(`${file}: holds '${place.id}'`);
  if (place.name !== PLACE_NAMES[id]) errors.push(`${file}: is called '${place.name}', not '${PLACE_NAMES[id]}'`);
  if (place.sector !== PLACE_IDS.indexOf(id) + 1) errors.push(`${file}: sector ${place.sector}, but the six stand in the order of their sectors`);
  if (NO_METRO.includes(id) && place.stop.kind === 'metro') errors.push(`${file}: there is no metro in ${id}`);
  for (const [spot, at] of Object.entries(place.homes))
    if (at >= place.buildings.length) errors.push(`${file}: home '${spot}' points at building ${at}, but there are ${place.buildings.length}`);
  if (new Set(Object.values(place.homes)).size < 3) errors.push(`${file}: the three homes must be different buildings`);
}

/** A line opens only with a Bucharest headline of its future and year, and the city names the same six places as their files. */
export function checkCity(city: City, headlines: Record<FutureId, Headline[] | undefined>, places: Place[], errors: string[]) {
  const file = LIFE_FILES.city.path;
  const ids = city.lines.map((l) => l.id);
  for (const id of new Set(ids)) if (ids.filter((x) => x === id).length > 1) errors.push(`${file}: line '${id}' is there twice`);
  for (const l of city.lines) {
    const futures = (l.opens ?? []).map((o) => o.future);
    if (new Set(futures).size < futures.length) errors.push(`${file}: ${l.id} opens twice in one future`);
    for (const o of l.opens ?? []) {
      const list = headlines[o.future];
      if (list && !list.some((h) => h.level === 'bucharest' && h.year === o.year && h.title === o.headline))
        errors.push(`${file}: ${l.id} has no Bucharest headline '${o.headline}' in ${o.year} (${o.future})`);
    }
  }
  for (const id of PLACE_IDS) {
    const there = city.places.filter((p) => p.id === id);
    if (there.length !== 1) errors.push(`${file}: '${id}' is there ${there.length} times, not once`);
    const place = places.find((p) => p.id === id);
    if (!place || !there[0]) continue;
    const { name, sector, stop } = there[0];
    if (name !== place.name || sector !== place.sector || stop.kind !== place.stop.kind || stop.name !== place.stop.name)
      errors.push(`${file}: '${id}' differs from ${LIFE_FILES.place.path(id)}; run scripts/bake-city.ts again`);
    if (stop.kind === 'metro' && !city.lines.some((l) => !l.opens && l.stations.some((s) => s.name === stop.name))) errors.push(`${file}: no line running today stops at ${stop.name}, the metro of '${id}'`);
    const today = stop.kind === 'metro' ? city.lines.filter((l) => !l.opens && l.stations.some((s) => s.name === stop.name)).map((l) => l.name) : [];
    if (today.join() !== (PLACE_METRO[id] ?? '')) errors.push(`${file}: the metro of '${id}' is ${today.join(' and ') || 'none'}, but the app says ${PLACE_METRO[id] ?? 'none'}`);
  }
}
