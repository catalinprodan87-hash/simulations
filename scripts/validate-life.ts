/* Checks on the data of a calculated life: life.json, city-things.json and the neighbourhood (called by validate-data.ts). */
import { LIFE_FILES, type CityThingDef, type FutureId, type Headline, type LifeData, type Place } from '../src/data/schema';
import { ACTION_IDS, LIFE_NUMBERS, LIFE_NUMBER_IDS, actionNumberIds, type LifeNumberId } from '../src/life/numbers';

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
    if (t.to !== undefined && t.to < t.from) errors.push(`${file}: ${key} ends in ${t.to}, before it starts in ${t.from}`);
    const list = headlines[t.future];
    if (list && !list.some((h) => h.level === 'bucharest' && h.year === t.from && h.title === t.headline))
      errors.push(`${file}: ${key} has no Bucharest headline '${t.headline}' in ${t.from}`);
  }
}

export function checkPlace(place: Place, errors: string[]) {
  for (const [spot, at] of Object.entries(place.homes))
    if (at >= place.buildings.length) errors.push(`${LIFE_FILES.place.path}: home '${spot}' points at building ${at}, but there are ${place.buildings.length}`);
  if (new Set(Object.values(place.homes)).size < 3) errors.push(`${LIFE_FILES.place.path}: the three homes must be different buildings`);
}
