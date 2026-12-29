/*
 * Prepares the neighbourhood of Your 2040 from OpenStreetMap, as served by OpenFreeMap's vector tiles.
 *
 * Run by hand, only when the map data should be refreshed. It is not part of the build:
 *   npx tsx scripts/bake-place.ts            writes public/simulations/mankind-2040/places/titan.json
 *   npx tsx scripts/bake-place.ts --list     also lists ordinary buildings that could stand for a home
 * Then run `npm run validate:data` and look at the map: OpenStreetMap changes, so the example homes may have moved.
 *
 * What it does
 * - Reads the zoom 14 tiles around the centre and turns them into metres (x east, y north of the centre).
 * - Buildings: real footprints and heights. The tiles follow the OpenMapTiles rules: height is the mapped height,
 *   else the mapped number of storeys times 3.66 m, else 5 m. So a building nobody has measured is 5 m high here,
 *   which in Titan are mostly schools, shops and garages. We keep that and never guess a taller one.
 * - Streets and footpaths are cut at the edge, simplified by less than a metre and given a drawing width by class.
 *   Tunnels, piers, steps and rails are left out.
 * - Parks and grass, and water. A hole in a shape (an island) is joined to its edge by a hairline cut, because the
 *   file format has plain rings only; the cut has no width, so it cannot be seen.
 * - Homes: three ordinary blocks of flats, chosen by hand and named below by a point inside them. The script stops
 *   when one is not there, is lower than 10 m, or has a school, clinic, church, shop or other place in it.
 *
 * Attribution (required, and shown on the map): © OpenStreetMap contributors, OpenFreeMap.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { PlaceSchema, describeIssues, type Place } from '../src/data/schema';
import { checkPlace } from './validate-life';

type P = [number, number];
type Feature = { type: number; rings: P[][]; props: Record<string, string | number | boolean>; tile: string };

const PLACE = { id: 'titan', name: 'Titan', centre: [26.1612, 44.4243] as P };
const ATTRIBUTION = '© OpenStreetMap contributors, OpenFreeMap';
const OUT = fileURLToPath(new URL('../public/simulations/mankind-2040/places/titan.json', import.meta.url));

/** Points inside the three example blocks of flats, in metres from the centre. */
const HOMES: Record<keyof Place['homes'], P> = { start: [184, 346], cheaper: [229, 403], bought: [178, 257] };

/** Metres from the centre: buildings and streets up to here. Further out only parks and water, for the horizon. */
const REACH = 760;
const FAR = 1300;

const ZOOM = 14;
const N = 2 ** ZOOM;
const tileX = (lng: number) => ((lng + 180) / 360) * N;
const tileY = (lat: number) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N;
const METRES = (40075016.686 * Math.cos((PLACE.centre[1] * Math.PI) / 180)) / N;
const CX = tileX(PLACE.centre[0]);
const CY = tileY(PLACE.centre[1]);

const len = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const signedArea = (r: P[]) => r.reduce((s, p, i) => s + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0) / 2;
const middle = (r: P[]): P => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
const inside = (p: P, r: P[]) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
const toLine = (p: P, a: P, b: P) => {
  const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l2)) : 0;
  return len(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
};
const toRing = (p: P, r: P[]) => (inside(p, r) ? 0 : Math.min(...r.map((a, i) => toLine(p, a, r[(i + 1) % r.length]))));

/** Drops points that move the line by less than `tolerance` metres (Douglas-Peucker). */
function simplify(line: P[], tolerance: number): P[] {
  if (line.length < 3) return line;
  let worst = 0;
  let at = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const d = toLine(line[i], line[0], line[line.length - 1]);
    if (d > worst) [worst, at] = [d, i];
  }
  if (worst <= tolerance) return [line[0], line[line.length - 1]];
  return [...simplify(line.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(line.slice(at), tolerance)];
}
function simplifyRing(ring: P[], tolerance: number): P[] {
  const far = ring.reduce((best, p, i) => (len(p, ring[0]) > len(ring[best], ring[0]) ? i : best), 0);
  if (far === 0) return ring;
  return [...simplify(ring.slice(0, far + 1), tolerance).slice(0, -1), ...simplify([...ring.slice(far), ring[0]], tolerance).slice(0, -1)];
}
const round = (step: number) => (p: P): P => [Number((Math.round(p[0] / step) * step).toFixed(1)), Number((Math.round(p[1] / step) * step).toFixed(1))];
const same = (a: P, b: P) => a[0] === b[0] && a[1] === b[1];
const tidy = (pts: P[], step: number) => pts.map(round(step)).filter((p, i, all) => i === 0 || !same(p, all[i - 1]));

/** Outer rings with their holes; the tiles list each outer ring before its holes. Points run counter-clockwise. */
function shapes(f: Feature): { outer: P[]; holes: P[][] }[] {
  const out: { outer: P[]; holes: P[][] }[] = [];
  let first = 0;
  for (const raw of f.rings) {
    const ring = raw.length > 1 && same(raw[0], raw[raw.length - 1]) ? raw.slice(0, -1) : raw;
    if (ring.length < 3) continue;
    const area = signedArea(ring);
    first ||= Math.sign(area);
    if (Math.sign(area) === first) out.push({ outer: area > 0 ? ring : [...ring].reverse(), holes: [] });
    else out[out.length - 1]?.holes.push(area > 0 ? [...ring].reverse() : ring);
  }
  return out;
}

/** One plain ring out of an outline and its holes: walk in to the nearest hole, around it, and back the same way. */
function joinHoles(outer: P[], holes: P[][]): P[] {
  let ring = outer;
  const left = [...holes];
  while (left.length) {
    let best = { d: Infinity, h: 0, i: 0, j: 0 };
    left.forEach((hole, h) =>
      ring.forEach((a, i) =>
        hole.forEach((b, j) => {
          const d = len(a, b);
          if (d < best.d) best = { d, h, i, j };
        }),
      ),
    );
    const [hole] = left.splice(best.h, 1);
    ring = [...ring.slice(0, best.i + 1), ...hole.slice(best.j), ...hole.slice(0, best.j + 1), ...ring.slice(best.i)];
  }
  return ring;
}

/** The parts of a line inside the square of `reach` metres around the centre. */
function clipLine(line: P[], reach: number): P[][] {
  const out: P[][] = [];
  let now: P[] = [];
  const close = () => {
    if (now.length > 1) out.push(now);
    now = [];
  };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    let [t0, t1] = [0, 1];
    for (const k of [0, 1] as const) {
      const d = b[k] - a[k];
      for (const [p, q] of [[-d, a[k] + reach], [d, reach - a[k]]]) {
        if (p === 0) { if (q < 0) t0 = 2; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p);
      }
    }
    if (t0 >= t1) { close(); continue; }
    const at = (t: number): P => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    if (!now.length) now.push(at(t0));
    now.push(at(t1));
    if (t1 < 1) close();
  }
  close();
  return out;
}

/** A polygon cut to the square of `reach` metres (Sutherland-Hodgman). */
function clipRing(ring: P[], reach: number): P[] {
  let out = ring;
  for (const [k, s] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) {
    const from = out;
    out = [];
    from.forEach((b, i) => {
      const a = from[(i + from.length - 1) % from.length];
      const [ia, ib] = [a[k] * s <= reach, b[k] * s <= reach];
      if (ia !== ib) {
        const t = (reach * s - a[k]) / (b[k] - a[k]);
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
      if (ib) out.push(b);
    });
  }
  return out;
}

/** Drawing width in metres per class of street; anything not listed is left out. */
const WIDTHS: Record<string, number> = { trunk: 18, primary: 18, secondary: 14, tertiary: 12, minor: 7, service: 4.5, path: 2.4 };

async function readTiles(): Promise<Record<string, Feature[]>> {
  const info = (await (await fetch('https://tiles.openfreemap.org/planet')).json()) as { tiles: string[] };
  const span = (c: number) => Array.from({ length: Math.floor(c + FAR / METRES) - Math.floor(c - FAR / METRES) + 1 }, (_, i) => Math.floor(c - FAR / METRES) + i);
  const layers: Record<string, Feature[]> = {};
  for (const x of span(CX))
    for (const y of span(CY)) {
      const url = info.tiles[0].replace('{z}', String(ZOOM)).replace('{x}', String(x)).replace('{y}', String(y));
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url} answered ${res.status}`);
      const tile = new VectorTile(new PbfReader(new Uint8Array(await res.arrayBuffer())));
      for (const [name, layer] of Object.entries(tile.layers))
        for (let i = 0; i < layer.length; i++) {
          const f = layer.feature(i);
          const rings = f.loadGeometry().map((r) => r.map((p): P => [(x + p.x / layer.extent - CX) * METRES, (CY - y - p.y / layer.extent) * METRES]));
          (layers[name] ??= []).push({ type: f.type, rings, props: f.properties, tile: `${x}/${y}` });
        }
    }
  return layers;
}

const tileOf = (p: P) => `${Math.floor(CX + p[0] / METRES)}/${Math.floor(CY - p[1] / METRES)}`;

const layers = await readTiles();
const of = (name: string) => layers[name] ?? [];

// Neighbouring tiles overlap a little: a building belongs to the tile its middle is in.
const buildings = of('building')
  .flatMap((f) => shapes(f).map((s) => ({ ring: tidy(simplifyRing(s.outer, 0.3), 0.1), height: Number(f.props.render_height ?? 5), tile: f.tile })))
  .filter((b) => b.ring.length >= 3 && signedArea(b.ring) > 25 && tileOf(middle(b.ring)) === b.tile && Math.hypot(...middle(b.ring)) < REACH)
  .map(({ ring, height }) => ({ ring, height }));

const roads = of('transportation')
  .filter((f) => f.type === 2 && f.props.brunnel !== 'tunnel' && !['steps', 'platform'].includes(String(f.props.subclass)))
  .flatMap((f) => f.rings.map((line) => ({ line, width: WIDTHS[String(f.props.class)], tile: f.tile })))
  .filter((r) => r.width)
  .flatMap((r) => clipLine(r.line, REACH).map((line) => ({ line: tidy(simplify(line, 0.8), 0.5), width: r.width })))
  .filter((r) => r.line.length > 1 && r.line.slice(1).reduce((s, p, i) => s + len(p, r.line[i]), 0) > 6)
  .sort((a, b) => a.width - b.width);

const ground = (list: Feature[], least: number, tolerance: number) =>
  list.flatMap(shapes).flatMap(({ outer, holes }) => {
    const small = (r: P[]) => tidy(simplifyRing(r, tolerance), 0.5);
    const ring = clipRing(joinHoles(small(outer), holes.filter((h) => Math.abs(signedArea(h)) > 60).map(small)), FAR);
    return ring.length >= 3 && Math.abs(signedArea(ring)) > least ? [tidy(ring, 0.5)] : [];
  });
const parks = ground(of('landcover').filter((f) => ['grass', 'wood'].includes(String(f.props.class))), 120, 1);
const water = ground(of('water').filter((f) => f.props.class !== 'swimming_pool'), 60, 0.8);

const places = of('poi').filter((f) => !['parking', 'playground', 'gate', 'park', 'garden', 'pitch', 'bus', 'recycling', 'waste_basket', 'drinking_water', 'toilets', 'bicycle_parking'].includes(String(f.props.class)));
const inOrBeside = (ring: P[]) => places.filter((f) => toRing(f.rings[0][0], ring) < 6).map((f) => `${f.props.class} ${f.props.name ?? ''}`.trim());
const station = of('poi').find((f) => f.props.class === 'railway' && f.props.subclass === 'subway' && f.props.name === PLACE.name);
if (!station) throw new Error('metro station Titan not found in the tiles');
const metro = round(0.5)(station.rings[0][0]);

if (process.argv.includes('--list')) {
  const list = buildings
    .map((b, i) => ({ i, at: middle(b.ring).map(Math.round), height: b.height, area: Math.round(signedArea(b.ring)), places: inOrBeside(b.ring), metro: Math.round(len(middle(b.ring), metro)) }))
    .filter((b) => b.height >= 10 && !b.places.length)
    .sort((a, b) => a.metro - b.metro);
  for (const b of list) console.log(`#${b.i} at ${b.at.join(', ')}: ${b.height} m high, ${b.area} m², ${b.metro} m from the metro`);
}

const homes = Object.fromEntries(
  Object.entries(HOMES).map(([spot, at]) => {
    const i = buildings.findIndex((b) => inside(at, b.ring));
    if (i < 0) throw new Error(`home '${spot}': no building at ${at.join(', ')}. Run with --list and choose another.`);
    const found = inOrBeside(buildings[i].ring);
    if (buildings[i].height < 10 || found.length) throw new Error(`home '${spot}' is not an ordinary block of flats: ${buildings[i].height} m, ${found.join('; ') || 'too low'}`);
    return [spot, i];
  }),
) as Place['homes'];

const place: Place = { ...PLACE, attribution: ATTRIBUTION, buildings, roads, parks, water, homes, metro };
const parsed = PlaceSchema.safeParse(place);
const errors = parsed.success ? [] : describeIssues('places/titan.json', parsed.error);
if (parsed.success) checkPlace(parsed.data, errors);
if (errors.length) throw new Error(errors.join('\n'));

const text = `${JSON.stringify(place)}\n`;
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, text);
const unmeasured = buildings.filter((b) => b.height === 5).length;
console.log(`${buildings.length} buildings (${unmeasured} at 5 m, the tiles' value when nobody has mapped a height), ${roads.length} streets and paths, ${parks.length} parks, ${water.length} waters`);
console.log(`${OUT}: ${Math.round(text.length / 1024)} KB, ${Math.round(gzipSync(text).length / 1024)} KB gzipped`);
