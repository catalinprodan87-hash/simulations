/*
 * Prepares the six neighbourhoods of Your 2040 from OpenStreetMap, as served by OpenFreeMap's vector tiles.
 *
 * Run by hand, only when the map data should be refreshed. It is not part of the build:
 *   npx tsx scripts/bake-place.ts                  writes public/simulations/mankind-2040/places/<id>.json for all six
 *   npx tsx scripts/bake-place.ts obor rahova      only these
 *   npx tsx scripts/bake-place.ts obor --list      also lists ordinary buildings that could stand for a home
 * Then run `npm run validate:data` and look at the map: OpenStreetMap changes, so the example homes may have moved.
 * scripts/bake-city.ts takes the names, centres and stops from these files, so run it afterwards.
 *
 * What it does
 * - Reads the zoom 14 tiles around the centre and turns them into metres (x east, y north of the centre).
 * - Buildings: real footprints and heights. The tiles follow the OpenMapTiles rules: height is the mapped height,
 *   else the mapped number of storeys times 3.66 m, else 5 m. So a building nobody has measured is 5 m high here,
 *   which in Titan are mostly schools, shops and garages. We keep that and never guess a taller one. What is mapped
 *   with height 0 lies below the ground and is left out.
 * - Streets and footpaths are cut at the edge, simplified by less than a metre and given a drawing width by class.
 *   Tunnels, piers, steps and rails are left out.
 * - Parks and grass, and water. A hole in a shape (an island) is joined to its edge by a hairline cut, because the
 *   file format has plain rings only; the cut has no width, so it cannot be seen.
 * - Homes: three ordinary blocks of flats, chosen by hand and named below by a point inside them. The script stops
 *   when one is not there, is lower than 10 m, or has a school, clinic, church, shop or other place in it.
 * - The stop: the metro station or tram stop named below, where OpenStreetMap has it. Rahova has no metro. A tram stop
 *   has a platform for each direction; the one nearest to the centre is used. A metro station lies underground: where
 *   its point is under a building or water, the entrance is drawn on the nearest free ground, and the script says so.
 *
 * Attribution (required, and shown on the map): © OpenStreetMap contributors, OpenFreeMap.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { LIFE_FILES, PlaceSchema, describeIssues, type Place } from '../src/data/schema';
import { PLACE_IDS, type PlaceId } from '../src/life/numbers';
import { blocked, isFree, readTown, stopGround } from '../src/scene/plan';
import { ATTRIBUTION, clipLine, clipRing, grid, inside, joinHoles, len, middle, readTiles, round, shapes, signedArea, simplify, simplifyRing, tidy, toRing, type Feature, type P } from './tiles';
import { checkPlace } from './validate-life';

type Plan = {
  name: string;
  sector: Place['sector'];
  centre: P;
  /** Where the buildings and streets end, in metres from the centre, when not at REACH: among many small houses the file would grow too large. */
  reach?: number;
  stop: { kind: Place['stop']['kind']; name: string };
  /** Points inside the three example blocks of flats, in metres from the centre. */
  homes: Record<keyof Place['homes'], P>;
};

const PLANS: Record<PlaceId, Plan> = {
  aviatiei: { name: 'Aviației', sector: 1, centre: [26.099, 44.4827], stop: { kind: 'metro', name: 'Aurel Vlaicu' }, homes: { start: [31, -101], cheaper: [109, -155], bought: [177, -106] } },
  obor: { name: 'Obor', sector: 2, centre: [26.1255, 44.4495], stop: { kind: 'metro', name: 'Obor' }, homes: { start: [-229, -127], cheaper: [-299, -113], bought: [-233, -4] } },
  titan: { name: 'Titan', sector: 3, centre: [26.1612, 44.4243], stop: { kind: 'metro', name: 'Titan' }, homes: { start: [184, 346], cheaper: [229, 403], bought: [178, 257] } },
  berceni: { name: 'Berceni', sector: 4, centre: [26.126, 44.3903], stop: { kind: 'metro', name: 'Piața Sudului' }, homes: { start: [-76, 50], cheaper: [-139, 98], bought: [-7, 92] } },
  rahova: { name: 'Rahova', sector: 5, centre: [26.0641, 44.409], reach: 690, stop: { kind: 'tram', name: 'Piața Rahova' }, homes: { start: [-100, -25], cheaper: [-189, 18], bought: [-14, 104] } },
  'drumul-taberei': { name: 'Drumul Taberei', sector: 6, centre: [26.033, 44.4215], stop: { kind: 'metro', name: 'Parc Drumul Taberei' }, homes: { start: [-59, 163], cheaper: [-144, 255], bought: [-49, 254] } },
};
const outOf = (id: PlaceId) => fileURLToPath(new URL(`../public/simulations/mankind-2040/${LIFE_FILES.place.path(id)}`, import.meta.url));

/** Metres from the centre: buildings and streets up to here. Further out only parks and water, for the horizon. */
const REACH = 760;
const FAR = 1300;

/** Drawing width in metres per class of street; anything not listed is left out. */
const WIDTHS: Record<string, number> = { trunk: 18, primary: 18, secondary: 14, tertiary: 12, minor: 7, service: 4.5, path: 2.4 };
/** Points on the map that say nothing about what a building is used for. */
const NOT_A_PLACE = ['parking', 'playground', 'gate', 'park', 'garden', 'pitch', 'bus', 'recycling', 'waste_basket', 'drinking_water', 'toilets', 'bicycle_parking'];

async function bake(id: PlaceId, list: boolean) {
  const { homes: spots, stop: wanted, reach = REACH, ...rest } = PLANS[id];
  const g = grid(rest.centre, 14);
  const of = await readTiles(g, [-FAR, -FAR], [FAR, FAR]);

  // Neighbouring tiles overlap a little: a building belongs to the tile its middle is in.
  const buildings = of('building')
    .flatMap((f) => shapes(f).map((s) => ({ ring: tidy(simplifyRing(s.outer, 0.3), 0.1), height: Number(f.props.render_height ?? 5), tile: f.tile })))
    .filter((b) => b.height > 0 && b.ring.length >= 3 && signedArea(b.ring) > 25 && g.tileOf(middle(b.ring)) === b.tile && Math.hypot(...middle(b.ring)) < reach)
    .map(({ ring, height }) => ({ ring, height }));

  const roads = of('transportation')
    .filter((f) => f.type === 2 && f.props.brunnel !== 'tunnel' && !['steps', 'platform'].includes(String(f.props.subclass)))
    .flatMap((f) => f.rings.map((line) => ({ line, width: WIDTHS[String(f.props.class)] })))
    .filter((r) => r.width)
    .flatMap((r) => clipLine(r.line, reach).map((line) => ({ line: tidy(simplify(line, 0.8), 0.5), width: r.width })))
    .filter((r) => r.line.length > 1 && r.line.slice(1).reduce((s, p, i) => s + len(p, r.line[i]), 0) > 6)
    .sort((a, b) => a.width - b.width);

  const ground = (features: Feature[], least: number, tolerance: number) =>
    features.flatMap(shapes).flatMap(({ outer, holes }) => {
      const small = (r: P[]) => tidy(simplifyRing(r, tolerance), 0.5);
      const ring = clipRing(joinHoles(small(outer), holes.filter((h) => Math.abs(signedArea(h)) > 60).map(small)), FAR);
      return ring.length >= 3 && Math.abs(signedArea(ring)) > least ? [tidy(ring, 0.5)] : [];
    });
  const parks = ground(of('landcover').filter((f) => ['grass', 'wood'].includes(String(f.props.class))), 120, 1);
  const water = ground(of('water').filter((f) => f.props.class !== 'swimming_pool'), 60, 0.8);

  const stopClass = wanted.kind === 'metro' ? 'subway' : 'tram_stop';
  const [at] = of('poi')
    .filter((f) => f.props.class === 'railway' && f.props.subclass === stopClass && f.props.name === wanted.name)
    .map((f) => f.rings[0][0])
    .sort((a, b) => len(a, [0, 0]) - len(b, [0, 0]));
  if (!at) throw new Error(`${wanted.kind} '${wanted.name}' not found in the tiles`);
  const stop = { ...wanted, at: round(0.5)(at) };

  const places = of('poi').filter((f) => !NOT_A_PLACE.includes(String(f.props.class)));
  const inOrBeside = (ring: P[]) => places.filter((f) => toRing(f.rings[0][0], ring) < 6).map((f) => `${f.props.class} ${f.props.name ?? ''}`.trim());

  if (list) {
    const found = buildings
      .map((b, i) => ({ i, at: middle(b.ring).map(Math.round), height: b.height, area: Math.round(signedArea(b.ring)), places: inOrBeside(b.ring), stop: Math.round(len(middle(b.ring), stop.at)) }))
      .filter((b) => b.height >= 10 && !b.places.length)
      .sort((a, b) => a.stop - b.stop);
    for (const b of found) console.log(`#${b.i} at ${b.at.join(', ')}: ${b.height} m high, ${b.area} m², ${b.stop} m from the stop`);
  }

  const homes = Object.fromEntries(
    Object.entries(spots).map(([spot, p]) => {
      const i = buildings.findIndex((b) => inside(p, b.ring));
      if (i < 0) throw new Error(`home '${spot}': no building at ${p.join(', ')}. Run with --list and choose another.`);
      const found = inOrBeside(buildings[i].ring);
      if (buildings[i].height < 10 || found.length) throw new Error(`home '${spot}' is not an ordinary block of flats: ${buildings[i].height} m, ${found.join('; ') || 'too low'}`);
      return [spot, i];
    }),
  ) as Place['homes'];

  const place: Place = { id, ...rest, attribution: ATTRIBUTION, buildings, roads, parks, water, homes, stop };
  const town = readTown(place);
  for (let d = 2; blocked(town, stopGround(place)) && d < 80; d += 2)
    for (let turn = 0; turn < 24; turn++) {
      const at = round(0.5)([stop.at[0] + d * Math.cos((turn * Math.PI) / 12), stop.at[1] + d * Math.sin((turn * Math.PI) / 12)]);
      if (!isFree(town, at, 8) || blocked(town, stopGround({ ...place, stop: { ...stop, at } }))) continue;
      place.stop = { ...stop, at };
      console.log(`  ${stop.name} is under a building: drawn ${d} m away`);
      break;
    }
  const parsed = PlaceSchema.safeParse(place);
  const errors = parsed.success ? [] : describeIssues(LIFE_FILES.place.path(id), parsed.error);
  if (parsed.success) checkPlace(id, parsed.data, errors);
  if (errors.length) throw new Error(errors.join('\n'));

  const text = `${JSON.stringify(place)}\n`;
  mkdirSync(dirname(outOf(id)), { recursive: true });
  writeFileSync(outOf(id), text);
  const unmeasured = buildings.filter((b) => b.height === 5).length;
  console.log(`${id}: ${buildings.length} buildings (${unmeasured} at 5 m, the tiles' value when nobody has mapped a height), ${roads.length} streets and paths, ${parks.length} parks, ${water.length} waters`);
  console.log(`  ${wanted.kind} ${stop.name} at ${place.stop.at.join(', ')}; ${Math.round(text.length / 1024)} KB, ${Math.round(gzipSync(text).length / 1024)} KB gzipped`);
}

const args = process.argv.slice(2);
const unknown = args.filter((a) => a !== '--list' && !(PLACE_IDS as readonly string[]).includes(a));
if (unknown.length) throw new Error(`Unknown neighbourhood: ${unknown.join(', ')}. Known: ${PLACE_IDS.join(', ')}`);
const chosen = PLACE_IDS.filter((id) => args.includes(id));
let failed = false;
for (const id of chosen.length ? chosen : PLACE_IDS)
  await bake(id, args.includes('--list')).catch((e: unknown) => {
    failed = true;
    console.error(`${id}: ${e instanceof Error ? e.message : e}`);
  });
if (failed) process.exit(1);
