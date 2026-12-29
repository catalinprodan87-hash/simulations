/*
 * Prepares the flat map of Bucharest for Your 2040: the metro, the water and the six neighbourhoods.
 *
 * Run by hand, after scripts/bake-place.ts, because the neighbourhoods come from its files:
 *   npx tsx scripts/bake-city.ts            writes public/simulations/mankind-2040/city.json
 * Then run `npm run validate:data`.
 *
 * What runs today comes from OpenStreetMap, through OpenFreeMap's vector tiles: every station and the track between
 * them. The tiles do not say which line a track belongs to, so the order of the stations is written below. It was
 * checked in December 2026 in two ways: which station is on which line, the ends of each line, the track M1 and M3
 * share (Eroilor to Nicolae Grigorescu) and the fork of M5 at Romancierilor against Wikipedia (Bucharest Metro, List of
 * Bucharest metro stations, the pages of the lines) and Railway Gazette; and the order against the track itself: the
 * script stops when the way from one station to the next passes a third one of that line or takes a detour.
 *
 * What is not built yet is drawn by hand through published station lists and marked `approximate`. OpenStreetMap does
 * not have those stations, so each point is put at the street, square or stop the station is named after.
 * - M6, 1 Mai to Tokyo (6.6 km) and Tokyo to Otopeni airport (7.6 km): the twelve stations of Metrorex, as listed by
 *   Romania Insider (2024). M6 trains are to run on from 1 Mai to Gara de Nord over the track of M4; only the new track
 *   is drawn.
 * - M5, Eroilor to Piața Iancului (4.5 to 5.4 km, depending on the source): the six stations of the tender
 *   (Profit.ro, Economedia).
 * - M4, Gara de Nord to Gara Progresul (11 to 12 km): the stations listed by HotNews and Antena 3. The first part ends
 *   where the first building contract ends, at Eroii Revoluției (6.4 km).
 * - M2, Pipera to the crossing of Strada Petricani with Bulevardul Pipera (1.6 km): two stations without names so far
 *   (Economedia, Digi24, September 2025).
 * When each part opens is no forecast of the script: it is the year of a news item in that future. The new stations of M2
 * are named in the text under the news of the shuttles.
 *
 * Attribution (required, and shown on the map): © OpenStreetMap contributors, OpenFreeMap.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { CitySchema, LIFE_FILES, PlaceSchema, describeIssues, type City, type CityLine } from '../src/data/schema';
import { PLACE_IDS } from '../src/life/numbers';
import { ATTRIBUTION, clipRing, grid, joinHoles, len, readTiles, round, shapes, signedArea, simplify, simplifyRing, tidy, type P } from './tiles';

const DATA = new URL('../public/simulations/mankind-2040/', import.meta.url);
const file = (path: string) => fileURLToPath(new URL(path, DATA));

/** Piața Universității. */
const CENTRE: P = [26.1024, 44.4357];
/** Track to within this many metres, on a map where one pixel is 30 metres or more. */
const TRACK = 25;
const STEP = 10;

/** Yellow is only ever "you" in this app, so M1, yellow on the signs in the stations, is brown here. The rest is close to the signs. */
const COLOURS = { M1: '#8f6236', M2: '#2d6bd0', M3: '#cf3a3f', M4: '#2b8040', M5: '#8a4fc4', M6: '#c23d86' };

const SHARED = ['Eroilor', 'Izvor', 'Piața Unirii 1', 'Timpuri Noi', 'Mihai Bravu', 'Dristor 1', 'Nicolae Grigorescu 1'];
/** Today's lines as runs of stations, by their names in OpenStreetMap. A run ends where lines meet or fork. */
const TODAY: { name: keyof typeof COLOURS; runs: string[][] }[] = [
  { name: 'M1', runs: [['Dristor 2', 'Piața Muncii', 'Piața Iancului', 'Obor', 'Ștefan cel Mare', 'Piața Victoriei 1', 'Gara de Nord 1', 'Basarab 1', 'Crângași', 'Petrache Poenaru', 'Grozăvești', 'Eroilor'], SHARED, ['Nicolae Grigorescu 1', 'Titan', 'Costin Georgian', 'Republica', 'Pantelimon']] },
  { name: 'M2', runs: [['Pipera', 'Aurel Vlaicu', 'Aviatorilor', 'Piața Victoriei 2', 'Piața Romană', 'Universitate', 'Piața Unirii 2', 'Tineretului', 'Eroii Revoluției', 'Constantin Brâncoveanu', 'Piața Sudului', 'Apărătorii Patriei', 'Dimitrie Leonida', 'Berceni', 'Tudor Arghezi']] },
  { name: 'M3', runs: [['Preciziei', 'Păcii', 'Gorjului', 'Lujerului', 'Politehnica', 'Eroilor'], SHARED, ['Nicolae Grigorescu 1', '1 Decembrie 1918', 'Nicolae Teclu', 'Anghel Saligny']] },
  { name: 'M4', runs: [['Gara de Nord 2', 'Basarab 2', 'Grivița', '1 Mai', 'Jiului', 'Parc Bazilescu', 'Laminorului', 'Străulești']] },
  { name: 'M5', runs: [['Râul Doamnei', 'Constantin Brâncuși', 'Romancierilor'], ['Valea Ialomiței', 'Romancierilor'], ['Romancierilor', 'Parc Drumul Taberei', 'Tudor Vladimirescu', 'Favorit', 'Orizont', 'Academia Militară', 'Eroilor 2']] },
];

type Opening = NonNullable<CityLine['opens']>[number];
/** The parts that open later. A station written as a name alone is one of today. `via` bends the line where no station is. */
const LATER: { id: string; name: keyof typeof COLOURS; stations: (string | { name: string; at: P } | { via: P })[]; opens: Opening[] }[] = [
  {
    id: 'm6-south',
    name: 'M6',
    stations: ['1 Mai', { name: 'Pajura', at: [26.0555, 44.4738] }, { name: 'Expoziției', at: [26.063, 44.4745] }, { name: 'Piața Montreal', at: [26.0709, 44.4765] }, { name: 'Gara Băneasa', at: [26.0762, 44.4843] }, { name: 'Aeroport Băneasa', at: [26.0785, 44.4958] }, { name: 'Tokyo', at: [26.0838, 44.5072] }],
    opens: [{ future: 'ai-boom', year: 2033, headline: 'M6 metro line to Otopeni airport opens' }, { future: 'fractured', year: 2034, headline: 'First section of M6 metro opens from 1 Mai to Tokyo' }, { future: 'managed', year: 2033, headline: 'M6 metro line to Otopeni airport opens' }],
  },
  {
    id: 'm6-airport',
    name: 'M6',
    stations: [{ name: 'Tokyo', at: [26.0838, 44.5072] }, { name: 'Washington', at: [26.0828, 44.5146] }, { name: 'Paris', at: [26.0768, 44.5215] }, { name: 'Bruxelles', at: [26.0695, 44.5315] }, { name: 'Otopeni', at: [26.069, 44.5452] }, { name: 'Ion I.C. Brătianu', at: [26.0693, 44.5555] }, { via: [26.0697, 44.5655] }, { name: 'Aeroport Otopeni', at: [26.077, 44.5703] }],
    opens: [{ future: 'ai-boom', year: 2033, headline: 'M6 metro line to Otopeni airport opens' }, { future: 'fractured', year: 2037, headline: 'Airport section of M6 metro opens from Tokyo to Otopeni airport' }, { future: 'managed', year: 2033, headline: 'M6 metro line to Otopeni airport opens' }],
  },
  {
    id: 'm5-east',
    name: 'M5',
    stations: ['Eroilor 2', { name: 'Hașdeu', at: [26.0839, 44.4339] }, { name: 'Cișmigiu', at: [26.0937, 44.4348] }, 'Universitate', { name: 'Calea Moșilor', at: [26.1115, 44.4368] }, { name: 'Traian', at: [26.1198, 44.4388] }, 'Piața Iancului'],
    opens: [{ future: 'ai-boom', year: 2038, headline: 'M5 metro extension opens from Eroilor to Piața Iancului' }, { future: 'managed', year: 2036, headline: 'M5 metro reaches Piața Iancului and M4 reaches Eroii Revoluției' }],
  },
  {
    id: 'm4-south',
    name: 'M4',
    stations: ['Gara de Nord 2', { name: 'Știrbei Vodă', at: [26.0804, 44.4397] }, { name: 'Hașdeu', at: [26.084, 44.4335] }, { name: 'Uranus', at: [26.0835, 44.427] }, { name: 'George Rozorea', at: [26.0805, 44.4222] }, { name: 'Chirigiu', at: [26.0815, 44.4173] }, { name: 'Filaret', at: [26.0912, 44.4147] }, 'Eroii Revoluției'],
    opens: [{ future: 'ai-boom', year: 2037, headline: 'M4 metro extension opens from Gara de Nord to Eroii Revoluției' }, { future: 'managed', year: 2036, headline: 'M5 metro reaches Piața Iancului and M4 reaches Eroii Revoluției' }],
  },
  {
    id: 'm4-progresul',
    name: 'M4',
    stations: ['Eroii Revoluției', { name: 'George Bacovia', at: [26.096, 44.3975] }, { name: 'Toporași', at: [26.0923, 44.3897] }, { name: 'Nicolae Cajal', at: [26.0912, 44.3845] }, { name: 'Luică', at: [26.0915, 44.3785] }, { name: 'Giurgiului', at: [26.0905, 44.373] }, { name: 'Gara Progresul', at: [26.0905, 44.3662] }],
    opens: [{ future: 'managed', year: 2038, headline: 'M4 metro extension opens from Eroii Revoluției to Gara Progresul' }],
  },
  {
    id: 'm2-north',
    name: 'M2',
    stations: ['Pipera', { name: 'Strada Petricani (no name yet)', at: [26.1245, 44.4802] }, { name: 'Bulevardul Pipera (no name yet)', at: [26.1262, 44.4885] }],
    opens: [{ future: 'managed', year: 2037, headline: 'M2 metro reaches Petricani, and self-driving shuttles start in two districts' }],
  },
];

// ------------------------------------------------------------ today's track
const g = grid(CENTRE, 14);
const [WEST, SOUTH, EAST, NORTH] = [-10500, -11000, 10500, 15800];
const of = await readTiles(g, [WEST, SOUTH], [EAST, NORTH]);
const stations = new Map<string, P>();
for (const f of of('poi')) if (f.props.class === 'railway' && f.props.subclass === 'subway') stations.set(String(f.props.name), f.rings[0][0]);
const stationAt = (name: string): P => {
  const at = stations.get(name);
  if (!at) throw new Error(`station '${name}' is not in the tiles`);
  return at;
};

/** The track as points a few metres apart, joined along each rail and to every other rail close by (tiles cut the lines). */
const LINK = 12;
const nodes: P[] = [];
const edges: { to: number; d: number }[][] = [];
const join = (a: number, b: number, d: number) => {
  edges[a].push({ to: b, d });
  edges[b].push({ to: a, d });
};
for (const f of of('transportation')) {
  if (f.props.class !== 'transit' || f.props.subclass !== 'subway' || f.props.service) continue;
  for (const line of f.rings)
    line.forEach((p, i) => {
      const from = i ? line[i - 1] : p;
      const steps = Math.max(1, Math.ceil(len(from, p) / LINK));
      for (let k = i ? 1 : steps; k <= steps; k++) {
        nodes.push([from[0] + ((p[0] - from[0]) * k) / steps, from[1] + ((p[1] - from[1]) * k) / steps]);
        edges.push([]);
        if (i || k < steps) join(nodes.length - 2, nodes.length - 1, len(nodes[nodes.length - 2], nodes[nodes.length - 1]));
      }
    });
}
const cells = new Map<string, number[]>();
const cell = (p: P, dx = 0, dy = 0) => `${Math.floor(p[0] / LINK) + dx},${Math.floor(p[1] / LINK) + dy}`;
nodes.forEach((p, i) => cells.set(cell(p), [...(cells.get(cell(p)) ?? []), i]));
nodes.forEach((p, i) => {
  for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const j of cells.get(cell(p, dx, dy)) ?? []) if (j > i && len(p, nodes[j]) <= LINK) join(i, j, len(p, nodes[j]) * 1.5);
});

/** The shortest way along the track between two stations. */
function track(a: string, b: string): P[] {
  const [from, to] = [stationAt(a), stationAt(b)];
  const nearest = (p: P) => nodes.reduce((best, q, i) => (len(p, q) < len(p, nodes[best]) ? i : best), 0);
  const [start, end] = [nearest(from), nearest(to)];
  const cost = new Map([[start, 0]]);
  const back = new Map<number, number>();
  const queue = new Set([start]);
  while (queue.size) {
    let at = -1;
    for (const i of queue) if (at < 0 || cost.get(i)! < cost.get(at)!) at = i;
    if (at === end) break;
    queue.delete(at);
    for (const { to: next, d } of edges[at]) {
      const c = cost.get(at)! + d;
      if (c < (cost.get(next) ?? Infinity)) {
        cost.set(next, c);
        back.set(next, at);
        queue.add(next);
      }
    }
  }
  if (!cost.has(end)) throw new Error(`no track from ${a} to ${b}`);
  const way: P[] = [];
  for (let i: number | undefined = end; i !== undefined; i = back.get(i)) way.unshift(nodes[i]);
  return [from, ...way, to];
}
const metres = (line: P[]) => line.slice(1).reduce((s, p, i) => s + len(p, line[i]), 0);

/** The one real detour: from Republica the trains reach Pantelimon on the curve of the depot's track. */
const DETOURS: Record<string, number> = { Pantelimon: 900 };

/** The line through a run of stations, after checking that the order written above is the order along the track. */
function run(names: string[], all: string[]): P[] {
  const parts = names.slice(1).map((b, i) => {
    const a = names[i];
    const way = track(a, b);
    if (metres(way) > len(stationAt(a), stationAt(b)) * 1.35 + (DETOURS[b] ?? 300)) throw new Error(`${a} to ${b}: the track takes ${Math.round(metres(way))} m; are they neighbours?`);
    const passed = all.find((s) => s !== a && s !== b && way.some((p) => len(p, stationAt(s)) < 60));
    if (passed) throw new Error(`${a} to ${b}: the track passes ${passed}`);
    return i ? way.slice(1) : way;
  });
  return parts.flat();
}
const small = (line: P[]) => tidy(simplify(line, TRACK), STEP);
const spot = (name: string) => round(STEP)(stationAt(name));
/** Two lines meet at Gara de Nord 1 and Gara de Nord 2: to a passenger that is one station. */
const signed = (name: string) => name.replace(/ [12]$/, '');

const today: CityLine[] = TODAY.map(({ name, runs }) => {
  const all = [...new Set(runs.flat())];
  const paths = runs.map((names) => run(names, all));
  console.log(`${name}: ${all.length} stations, ${(paths.reduce((s, p) => s + metres(p), 0) / 1000).toFixed(1)} km`);
  return { id: name.toLowerCase(), name, colour: COLOURS[name], paths: paths.map(small), stations: all.map((s) => ({ name: signed(s), at: spot(s) })) };
});
const missing = [...stations.keys()].filter((s) => !TODAY.some((l) => l.runs.flat().includes(s)) && s !== 'Nicolae Grigorescu 2');
if (missing.length) throw new Error(`stations on no line: ${missing.join(', ')}`);

const later: CityLine[] = LATER.map(({ id, name, stations: list, opens }) => {
  const points = list.map((s): P => (typeof s === 'string' ? stationAt(s) : g.at('via' in s ? s.via : s.at)));
  console.log(`${id}: ${(metres(points) / 1000).toFixed(1)} km as drawn`);
  return {
    id,
    name,
    colour: COLOURS[name],
    paths: [points.map(round(STEP))],
    stations: list.flatMap((s, i) => (typeof s === 'string' ? { name: signed(s), at: round(STEP)(points[i]) } : 'via' in s ? [] : { name: s.name, at: round(STEP)(points[i]) })),
    opens,
    approximate: true,
  };
});

// ------------------------------------------------------------ water
// Smaller scale tiles have the lakes in fewer, larger pieces.
const wide = grid(CENTRE, 12);
const far = await readTiles(wide, [WEST, SOUTH], [EAST, NORTH]);
const box = (r: P[]) => clipRing(r, 16000);
const water = far('water')
  .filter((f) => f.type === 3 && f.props.class !== 'swimming_pool')
  .flatMap(shapes)
  .flatMap(({ outer, holes }) => {
    const ring = tidy(simplifyRing(box(joinHoles(outer, holes.filter((h) => Math.abs(signedArea(h)) > 40000))), 20), STEP);
    return ring.length >= 3 && Math.abs(signedArea(ring)) > 25000 ? [ring] : [];
  });

/** Pieces of the river from tile to tile become as few lines as possible. */
const pieces = of('waterway').filter((f) => f.props.name === 'Dâmbovița').flatMap((f) => f.rings);
const river: P[][] = [];
while (pieces.length) {
  let line = pieces.pop()!;
  for (let grown = true; grown; ) {
    grown = false;
    for (let i = 0; i < pieces.length; i++) {
      const [q, end, start] = [pieces[i], line[line.length - 1], line[0]];
      if (len(end, q[0]) < 40) line = [...line, ...q];
      else if (len(end, q[q.length - 1]) < 40) line = [...line, ...[...q].reverse()];
      else if (len(start, q[q.length - 1]) < 40) line = [...q, ...line];
      else if (len(start, q[0]) < 40) line = [...[...q].reverse(), ...line];
      else continue;
      pieces.splice(i, 1);
      grown = true;
      break;
    }
  }
  if (metres(line) > 400) river.push(small(line));
}

const city: City = {
  attribution: ATTRIBUTION,
  centre: CENTRE,
  water,
  river,
  lines: [...today, ...later],
  places: PLACE_IDS.map((id) => {
    const { name, sector, centre, stop } = PlaceSchema.parse(JSON.parse(readFileSync(file(LIFE_FILES.place.path(id)), 'utf8')));
    return { id, name, sector, at: round(STEP)(g.at(centre)), stop: { kind: stop.kind, name: stop.name } };
  }),
};
const parsed = CitySchema.safeParse(city);
if (!parsed.success) throw new Error(describeIssues(LIFE_FILES.city.path, parsed.error).join('\n'));
const text = `${JSON.stringify(city)}\n`;
writeFileSync(file(LIFE_FILES.city.path), text);
console.log(`${water.length} waters, ${river.length} pieces of river; ${LIFE_FILES.city.path}: ${(text.length / 1024).toFixed(1)} KB, ${(gzipSync(text).length / 1024).toFixed(1)} KB gzipped`);
