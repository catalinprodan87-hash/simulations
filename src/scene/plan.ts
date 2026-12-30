/*
 * The neighbourhood seen from above: where people stand, where the city's objects go and which streets they use.
 * Plain arithmetic in metres (x east, y north), shared by the 3D map and the flat map, so both show the same places.
 */
import type { Place } from '../data/schema';
import type { CityThing, HomeSpot, ThingKind } from '../life/types';

export type P = [number, number];

/** The side the map is first seen from: the camera stands south-west of the home, over the park, and looks down on it. */
export const VIEW_TURN = -0.66;
export const VIEW_TILT = 0.72;
/** On the ground, from the first view: to the right, and further away. */
const RIGHT: P = [Math.cos(VIEW_TURN), Math.sin(VIEW_TURN)];
const AWAY: P = [-Math.sin(VIEW_TURN), Math.cos(VIEW_TURN)];
const shift = ([x, y]: P, right: number, away: number): P => [x + RIGHT[0] * right + AWAY[0] * away, y + RIGHT[1] * right + AWAY[1] * away];

export const distance = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const middle = (ring: P[]): P => [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
export function inside(p: P, ring: P[]): boolean {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
    if (ring[i][1] > p[1] !== ring[j][1] > p[1] && p[0] < ((ring[j][0] - ring[i][0]) * (p[1] - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c;
  return c;
}
export function toSegment(p: P, a: P, b: P): number {
  const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l2)) : 0;
  return distance(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
}

/** A repeatable stream of numbers between 0 and 1: the same town every time. */
export function repeatable(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

type Block = { ring: P[]; height: number; mid: P; reach: number };
type Piece = { a: P; b: P; width: number };
export type Town = {
  place: Place;
  blocks: Block[];
  homes: Record<HomeSpot, Block>;
  /** Buildings and pieces of street that reach the square around a point: some neighbourhoods have two thousand buildings. */
  near: (p: P) => { blocks: Block[]; streets: Piece[] };
};

/** Side of a square in metres, and how far around it what is listed there reaches. */
const SQUARE = 40;
const AROUND = 32;
const NONE = { blocks: [], streets: [] };
function squares(blocks: Block[], roads: Place['roads']): Town['near'] {
  const list = new Map<string, { blocks: Block[]; streets: Piece[] }>();
  const put = (x0: number, x1: number, y0: number, y1: number, add: (to: { blocks: Block[]; streets: Piece[] }) => void) => {
    for (let x = Math.floor((x0 - AROUND) / SQUARE); x <= Math.floor((x1 + AROUND) / SQUARE); x++)
      for (let y = Math.floor((y0 - AROUND) / SQUARE); y <= Math.floor((y1 + AROUND) / SQUARE); y++) {
        const key = `${x},${y}`;
        if (!list.has(key)) list.set(key, { blocks: [], streets: [] });
        add(list.get(key)!);
      }
  };
  for (const b of blocks) {
    const [xs, ys] = [b.ring.map((p) => p[0]), b.ring.map((p) => p[1])];
    put(Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys), (to) => to.blocks.push(b));
  }
  for (const { line, width } of roads)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      put(Math.min(a[0], b[0]) - width / 2, Math.max(a[0], b[0]) + width / 2, Math.min(a[1], b[1]) - width / 2, Math.max(a[1], b[1]) + width / 2, (to) => to.streets.push({ a, b, width }));
    }
  return ([x, y]) => list.get(`${Math.floor(x / SQUARE)},${Math.floor(y / SQUARE)}`) ?? NONE;
}

export function readTown(place: Place): Town {
  const blocks = place.buildings.map(({ ring, height }) => {
    const mid = middle(ring);
    return { ring, height, mid, reach: Math.max(...ring.map((p) => distance(p, mid))) };
  });
  const { start, cheaper, bought } = place.homes;
  return { place, blocks, near: squares(blocks, place.roads), homes: { start: blocks[start], cheaper: blocks[cheaper], bought: blocks[bought] } };
}

/** Metres from a point to the nearest wall; 0 inside a building. Buildings further than `within` (at most AROUND) do not count. */
function toWall(town: Town, p: P, within: number): number {
  let best = within;
  for (const b of town.near(p).blocks) {
    if (distance(p, b.mid) > b.reach + within) continue;
    if (inside(p, b.ring)) return 0;
    for (let i = 0; i < b.ring.length; i++) best = Math.min(best, toSegment(p, b.ring[i], b.ring[(i + 1) % b.ring.length]));
  }
  return best;
}
function onStreet(town: Town, p: P, margin: number, least = 4): boolean {
  return town.near(p).streets.some(({ a, b, width }) => width >= least && toSegment(p, a, b) < width / 2 + margin);
}
const inWater = (town: Town, p: P) => town.place.water.some((w) => inside(p, w));

/** Free ground: `room` metres around the point without walls, streets or water. */
export const isFree = (town: Town, p: P, room: number, streetMargin = room * 0.5) =>
  toWall(town, p, room + 1) >= room && !onStreet(town, p, streetMargin) && !inWater(town, p);

/** Whether a building stands between a spot on the ground and the first view of the map. */
export function isSeen(town: Town, p: P): boolean {
  const rise = Math.tan(VIEW_TILT);
  for (let d = 4; d < 90; d += 4) {
    const q = shift(p, 0, -d);
    if (town.near(q).blocks.some((b) => b.height > d * rise + 3 && inside(q, b.ring))) return false;
  }
  return true;
}

/** The nearest free and visible ground to a wished point, away from what is already there. */
function freeSpot(town: Town, wish: P, room: number, taken: { at: P; room: number }[], wide = room * 0.7, ok: (p: P) => boolean = () => true, step = 5): P {
  let hiddenButFree: P | null = null;
  // Ground in sight close by comes first, then ground behind a building; only where there is neither, further away.
  for (let r = 0; r <= 400 && !(r > 110 && hiddenButFree); r += step)
    for (let k = 0, all = Math.max(1, Math.round((r * 5) / (step * 3))); k < all; k++) {
      const a = (k / all) * Math.PI * 2;
      const p: P = [wish[0] + r * Math.cos(a), wish[1] + r * Math.sin(a)];
      if (taken.some((t) => distance(t.at, p) < t.room + room) || !isFree(town, p, room) || !ok(p)) continue;
      if ([[0, 0], [wide, 0], [-wide, 0], [0, -wide]].every(([right, away]) => isSeen(town, shift(p, right, away)))) return p;
      hiddenButFree ??= p;
    }
  return hiddenButFree ?? wish;
}

/** A point this many metres closer to the viewer. */
export const nearer = (at: P, metres: number): P => [at[0] - AWAY[0] * metres, at[1] - AWAY[1] * metres];

/** A point with a height, and how the first view stretches it: a roof reaches further up the picture than the ground below it. */
export type Mark = { at: P; height?: number };
/** The middle of some marks and half their width and depth on the ground, as the first view sees them. */
export function around(marks: Mark[]): { at: P; across: number; deep: number } {
  const seen = marks.map(({ at: [x, y], height = 0 }) => [x * RIGHT[0] + y * RIGHT[1], x * AWAY[0] + y * AWAY[1] + height / Math.tan(VIEW_TILT)]);
  const range = (k: 0 | 1) => [Math.min(...seen.map((s) => s[k])), Math.max(...seen.map((s) => s[k]))];
  const [[r0, r1], [a0, a1]] = [range(0), range(1)];
  return { at: shift([0, 0], (r0 + r1) / 2, (a0 + a1) / 2), across: (r1 - r0) / 2, deep: (a1 - a0) / 2 };
}

export type Line = P[];
const flip = (l: Line): Line => [...l].reverse();
export const lineLength = (l: Line) => l.slice(1).reduce((s, p, i) => s + distance(p, l[i]), 0);
/** A point along a line, `d` metres from its start, and the direction there in radians. */
export function along(line: Line, d: number): { at: P; turn: number } {
  let left = Math.max(0, d);
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const l = distance(a, b);
    if (left <= l || i === line.length - 1) {
      const t = l ? Math.min(1, left / l) : 0;
      return { at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], turn: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    left -= l;
  }
  return { at: line[0], turn: 0 };
}
export function part(line: Line, from: number, to: number): Line {
  const out: Line = [along(line, from).at];
  let d = 0;
  for (let i = 1; i < line.length; i++) {
    d += distance(line[i], line[i - 1]);
    if (d > from && d < to) out.push(line[i]);
  }
  out.push(along(line, to).at);
  return out;
}

/**
 * The street nearest to a point, followed for a while in both directions. Streets come in short pieces, so the next
 * piece is the one that starts where this one ends and turns the least.
 */
export function street(town: Town, near: P, width: [number, number], metres: number, ok: (p: P, turn: number, width: number) => boolean = () => true): { line: Line; at: number; width: number } | null {
  const pieces = town.place.roads.filter((r) => r.width >= width[0] && r.width <= width[1]);
  let best: { d: number; piece: number; along: number } | null = null;
  pieces.forEach(({ line }, piece) => {
    const l = lineLength(line);
    for (let s = 0; s <= l; s += 4) {
      const { at: p, turn } = along(line, s);
      const d = distance(p, near);
      if ((!best || d < best.d) && ok(p, turn, pieces[piece].width)) best = { d, piece, along: s };
    }
  });
  if (!best) return null;
  const start: { d: number; piece: number; along: number } = best;
  const used = new Set([start.piece]);
  const grow = (from: Line, need: number): Line => {
    let line = from;
    while (lineLength(line) < need) {
      const end = line[line.length - 1];
      const heading = Math.atan2(end[1] - line[line.length - 2][1], end[0] - line[line.length - 2][0]);
      let next: { turn: number; i: number; line: Line } | null = null;
      pieces.forEach((q, i) => {
        if (used.has(i)) return;
        for (const l of [q.line, flip(q.line)]) {
          if (distance(l[0], end) > 1.5) continue;
          const t = Math.atan2(l[1][1] - l[0][1], l[1][0] - l[0][0]) - heading;
          const turn = Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));
          if (turn < 0.7 && (!next || turn < next.turn)) next = { turn, i, line: l };
        }
      });
      if (!next) break;
      const found: { turn: number; i: number; line: Line } = next;
      used.add(found.i);
      line = [...line, ...found.line.slice(1)];
    }
    return line;
  };
  const own = pieces[start.piece];
  const ahead = grow(own.line, start.along + metres);
  const whole = flip(grow(flip(ahead), lineLength(ahead) - start.along + metres));
  const at = start.along + lineLength(whole) - lineLength(ahead);
  const [from, to] = [Math.max(0, at - metres), Math.min(lineLength(whole), at + metres)];
  return { line: part(whole, from, to), at: at - from, width: own.width };
}

/**
 * Where the kinds of objects stand, as seen in the first view from the home: metres to the right and further away.
 * Every kind keeps its own place through the years, so nothing hops around when something new arrives; kinds that
 * share a place never meet in one future, and if they do, the later one takes the next free place.
 */
const SPOTS: P[] = [[-40, -30], [42, -34], [-58, 10], [52, 6], [-84, -36], [4, -66], [-46, -72], [84, -40], [-96, 8], [92, 4], [48, -78], [-90, -84]];
const FIRST: Partial<Record<ThingKind, number>> = { cowork: 0, food: 0, nursery: 0, stock: 0, cooling: 1, cafe: 1, quietcafe: 1, robots: 2, club: 2, homes: 3, school: 4, cellar: 4, hospital: 8, clinic: 7, siren: 9 };
/** Kinds that show one year's event: they are placed last, so their going moves nothing. */
const PASSING: ReadonlySet<ThingKind> = new Set(['flood', 'works', 'stock', 'siren', 'potholes']);
/** Metres of free ground an object needs around it. */
const ROOM: Partial<Record<ThingKind, number>> = { robots: 8, hospital: 16 };
const ROOM_USUAL = 11;

/** The ground each model covers, in metres around its middle: left, right, back, front (see objects.ts). */
type Foot = [number, number, number, number];
const FOOT: Record<ThingKind, Foot> = {
  cowork: [-10, 10, -6.5, 11], cooling: [-8, 8, -8, 8], robots: [-9, 10, -5, 7], shelter: [-6, 12, -7, 7], food: [-7, 14, -7, 15],
  bus: [-10, 10, -3, 3], shuttle: [-7, 7, -3.7, 3.7], school: [-11, 11, -6, 6], flood: [-22, 22, -9, 9], nursery: [-7.5, 13.5, -5.5, 10], club: [-8, 8, -8, 8], clinic: [-8.5, 8.5, -6, 6],
  homes: [-10, 10, -6.5, 7.5], works: [-10, 14.6, -4, 4], cars: [-27, 27, -5, 5], solar: [0, 0, 0, 0], trees: [0, 0, 0, 0],
  cafe: [-9.5, 9.5, -7, 7.5], quietcafe: [-9.5, 9.5, -7, 7.5], hospital: [-11.5, 13.5, -6.5, 10], playground: [-9, 10, -4, 7.5], bikelane: [-18, 18, -2.6, 2.6],
  stock: [-7, 11.5, -5, 10], potholes: [-13, 13, -3.5, 4], cellar: [-5.5, 9.5, -4.5, 4], siren: [-9, 9, -3, 3],
};
/** The corners of that ground where the model stands. */
export function footprint(kind: ThingKind, at: P, turn: number): P[] {
  const [left, right, back, front] = FOOT[kind];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return ([[left, front], [right, front], [right, back], [left, back]] as P[]).map(([x, z]) => [at[0] + x * c + z * s, at[1] + x * s - z * c]);
}
/** How many people stand in each row, from the back to the front: rows of three at most, each in the gaps of the one behind it. */
const ROWS: number[][] = [[1], [2], [3], [2, 2], [2, 3], [3, 3], [2, 3, 2], [3, 2, 3], [3, 3, 3]];
/** Metres between two people in a row, and between two rows. */
const BESIDE = 4.1;
const BEHIND = 4.4;
/** Metres around someone without walls or water, and from the middle of their body to the edge of a street. */
const STAND = 2.2;
const KERB = 1.8;
/** Where one to nine people stand around a point, as seen in the first view: the back row first, each row from the left. */
export function standing(at: P, people: number): P[] {
  const rows = ROWS[Math.min(ROWS.length, Math.max(1, people)) - 1];
  // Rows of the same length would hide each other: they are moved a quarter of a place apart.
  const moved = rows.length > 1 && rows.every((n) => n === rows[0]) ? BESIDE / 4 : 0;
  return rows.flatMap((n, row) => Array.from({ length: n }, (_, i) => shift(at, (i - (n - 1) / 2) * BESIDE + (row % 2 ? -moved : moved), ((rows.length - 1) / 2 - row) * BEHIND)));
}
const EVERYONE = ROWS.length;
/** The ground the largest household needs, kept clear also for a smaller one: nothing else moves when somebody comes or goes. */
export const peopleGround = (at: P): P[] => ([[-7, -6.4], [7, -6.4], [7, 6.4], [-7, 6.4]] as P[]).map(([right, away]) => shift(at, right, away));
const roomForAll = (town: Town) => (at: P) =>
  !overlap(peopleGround(at), stopGround(town.place)) && Array.from({ length: EVERYONE }, (_, i) => standing(at, i + 1)).flat().every((p) => isFree(town, p, STAND, KERB) && isSeen(town, p));
/** The stairs of the metro or the tram shelter. */
export const stopGround = (place: Place): P[] => {
  const [x, y] = place.stop.at;
  return ([[-6, -5], [10, -5], [10, 5], [-6, 5]] as P[]).map(([right, away]) => shift([x, y], right, away));
};
const TOUCH = 0.01;
/** Whether two outlines without dents share ground; touching is not sharing. */
export function overlap(a: P[], b: P[]): boolean {
  for (const ring of [a, b])
    for (let i = 0; i < ring.length; i++) {
      const [p, q] = [ring[i], ring[(i + 1) % ring.length]];
      const l = distance(p, q) || 1;
      const side = ([x, y]: P) => ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / l;
      const [as, bs] = [a.map(side), b.map(side)];
      if (Math.max(...as) <= Math.min(...bs) + TOUCH || Math.max(...bs) <= Math.min(...as) + TOUCH) return false;
    }
  return true;
}
/** Whether an outline touches a building or water. */
export function blocked(town: Town, ring: P[]): boolean {
  const mid = middle(ring);
  const reach = Math.max(...ring.map((p) => distance(p, mid)));
  const points = ring.flatMap((p, i): P[] => {
    const q = ring[(i + 1) % ring.length];
    return [0, 0.25, 0.5, 0.75].map((t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
  });
  return (
    points.some((p) => inWater(town, p)) ||
    town.blocks.some((b) => distance(b.mid, mid) < b.reach + reach && (points.some((p) => inside(p, b.ring)) || b.ring.some((p) => inside(p, ring))))
  );
}

export type Spot = {
  at: P;
  /** Radians, counter-clockwise from east. */
  turn: number;
  /** For things on a street: the way they come along, and where on it they stop. */
  way?: { line: Line; stop: number; width: number };
  /** For trees: where each one stands. For solar roofs: the buildings (index in the place). */
  many?: P[];
  buildings?: number[];
};

export type Layout = {
  home: { at: P; height: number; ring: P[] };
  /** The middle of the ground where the household stands, on the camera's side of the home. */
  people: P;
  things: Map<string, Spot>;
  /** Whether a tree at a point would stand on an object or the people, or in front of them in the first view. */
  hides: (p: P) => boolean;
};

/** Turned to the first view, so that fronts and signs can be read. */
const FACING = Math.atan2(-AWAY[1], -AWAY[0]) + Math.PI / 2;

/** One in three tall blocks, the nearest first; never one of the example homes. */
function solarRoofs(town: Town, home: P): number[] {
  const homes = new Set<number>(Object.values(town.place.homes));
  return town.blocks
    .map((b, i) => ({ i, d: distance(b.mid, home), height: b.height }))
    .filter((b) => b.height >= 15 && b.i % 3 === 1 && !homes.has(b.i))
    .sort((a, b) => a.d - b.d)
    .map((b) => b.i);
}

/** Where the search for a row of trees starts, seen from the home: metres to the right and further away. */
const TREE_ROWS: P[] = [[0, -30], [-60, -30], [60, -30], [0, 40], [0, -90], [-110, 0], [110, 0]];
const FULL_ROW = 12;
/** Places for trees on both sides of a street, where neither a wall nor another street is in the way. */
function besideStreet(town: Town, { line, width }: { line: Line; width: number }): P[] {
  const many: P[] = [];
  for (let d = 6; d < lineLength(line); d += 13)
    for (const side of [-1, 1]) {
      const { at, turn } = along(line, d);
      const p: P = [at[0] - Math.sin(turn) * side * (width / 2 + 4), at[1] + Math.cos(turn) * side * (width / 2 + 4)];
      if (toWall(town, p, 5) >= 4 && !onStreet(town, p, 0.5) && !inWater(town, p)) many.push(p);
    }
  return many;
}

/** The nearest ground to the front of a home where the largest household has room. Looked for once in each town: it is the same every year. */
const grounds = new WeakMap<Town, Partial<Record<HomeSpot, P>>>();
function peopleAt(town: Town, spot: HomeSpot): P {
  const known = grounds.get(town) ?? {};
  grounds.set(town, known);
  const { mid, reach } = town.homes[spot];
  return (known[spot] ??= freeSpot(town, shift(mid, 6, -(reach + 12)), 4, [], 4, roomForAll(town), 2));
}

export function layOut(town: Town, spot: HomeSpot, things: CityThing[]): Layout {
  const home = town.homes[spot];
  const front = (p: P) => isSeen(town, p);
  const people = peopleAt(town, spot);
  const taken: { at: P; room: number }[] = [{ at: people, room: 13 }];
  const covered: P[][] = [peopleGround(people), stopGround(town.place)];
  const fits = (kind: ThingKind) => (at: P, turn: number) => {
    const ring = footprint(kind, at, turn);
    return !covered.some((c) => overlap(c, ring)) && !blocked(town, ring);
  };
  const out = new Map<string, Spot>();
  const usedSpots = new Set<number>();
  const count = new Map<ThingKind, number>();
  // Oldest first, so that what stands there stays where it is. What is gone the next year comes last and moves nothing.
  const passing = (t: CityThing) => Number(PASSING.has(t.kind));
  for (const t of [...things].sort((a, b) => passing(a) - passing(b) || a.headline.year - b.headline.year || a.id.localeCompare(b.id))) {
    const nth = count.get(t.kind) ?? 0;
    count.set(t.kind, nth + 1);
    // `edge`: the thing lies along the side of the street, this many metres in from its edge, not in its middle.
    // `half`: how far the thing reaches to each side along the street; then its ends must be in sight too, not only its middle.
    const onRoad = (near: P, width: [number, number], metres: number, edge?: number, half = 0): Spot | null => {
      const fit = fits(t.kind);
      const lies = (p: P, turn: number, w: number): P => {
        const out = edge === undefined ? 0 : Math.max(0, w / 2 - edge);
        return [p[0] + Math.sin(turn) * out, p[1] - Math.cos(turn) * out];
      };
      const free = (p: P, turn: number, w: number) => fit(lies(p, turn, w), turn);
      const wider: [number, number] = [4, 20];
      const seen = (p: P, turn: number, w: number) => {
        const [x, y] = lies(p, turn, w);
        return [-half, -half / 2, 0, half / 2, half].every((d) => {
          const at: P = [x + Math.cos(turn) * d, y + Math.sin(turn) * d];
          // Also from a little closer to the viewer: a wall right in front would cover a low thing.
          return front(at) && (!half || front(nearer(at, 3)));
        });
      };
      // The street it belongs on, in sight; else a smaller or a larger one; else one behind a building.
      const s = street(town, near, width, metres, (p, turn, w) => seen(p, turn, w) && free(p, turn, w)) ?? street(town, near, wider, metres, (p, turn, w) => seen(p, turn, w) && free(p, turn, w)) ?? street(town, near, wider, metres, free);
      if (!s) return null;
      const { at, turn } = along(s.line, s.at);
      return { at: lies(at, turn, s.width), turn, way: { line: s.line, stop: s.at, width: s.width } };
    };
    let place: Spot | null = null;
    if (t.kind === 'bus') place = onRoad(shift(home.mid, nth ? -70 : 26, nth ? -10 : -30), [12, 20], 110);
    else if (t.kind === 'shuttle') place = onRoad(shift(home.mid, -30, -30), [7, 20], 110, undefined, 9);
    else if (t.kind === 'flood') place = onRoad(shift(home.mid, 62, -64), [12, 20], 30);
    else if (t.kind === 'bikelane') place = onRoad(shift(home.mid, -20, -45), [12, 20], 30, 2.6, 14);
    else if (t.kind === 'potholes') place = onRoad(shift(home.mid, 40, -40), [7, 14], 30, undefined, 10);
    else if (t.kind === 'cars') place = onRoad(shift(home.mid, -50, -20), [7, 14], 40);
    else if (t.kind === 'works') place = onRoad(shift(home.mid, 34, 0), [4, 8], 16);
    else if (t.kind === 'trees') {
      // The nearest street with room for a row of trees; where walls stand close, the one with the most room.
      for (const [right, away] of TREE_ROWS) {
        const s = onRoad(shift(home.mid, right, away), [7, 20], 130);
        const many = s?.way ? besideStreet(town, s.way) : [];
        if (!s || many.length <= (place?.many?.length ?? 0)) continue;
        const label = many.filter(front).sort((a, b) => distance(a, shift(home.mid, -30, -40)) - distance(b, shift(home.mid, -30, -40)))[0];
        place = { at: label ?? s.at, turn: 0, many };
        if (many.length >= FULL_ROW) break;
      }
    } else if (t.kind === 'solar') {
      const buildings = solarRoofs(town, home.mid);
      const at = buildings.length ? town.blocks[buildings[0]].mid : home.mid;
      place = { at, turn: 0, buildings };
    } else if (t.kind === 'shelter') {
      const stop = town.place.stop.at;
      place = { at: freeSpot(town, nth ? shift(stop, 20, 6) : stop, 9, taken, undefined, (p) => fits(t.kind)(p, FACING)), turn: FACING };
    }
    if (!place) {
      let k = (FIRST[t.kind] ?? 0) + nth * 5;
      while (usedSpots.has(k % SPOTS.length) && usedSpots.size < SPOTS.length) k++;
      usedSpots.add(k % SPOTS.length);
      const [right, away] = SPOTS[k % SPOTS.length];
      place = { at: freeSpot(town, shift(home.mid, right, away), ROOM[t.kind] ?? ROOM_USUAL, taken, undefined, (p) => fits(t.kind)(p, FACING)), turn: FACING };
    }
    if (!place.many && !place.buildings) {
      taken.push({ at: place.at, room: ROOM[t.kind] ?? ROOM_USUAL });
      covered.push(footprint(t.kind, place.at, place.turn));
    }
    out.set(t.id, place);
  }
  // New trees leave the view to the other objects open.
  const open = [{ at: people, clear: 14 }, ...[...out.values()].filter((s) => !s.many && !s.buildings).map((s) => ({ at: s.at, clear: 11 }))];
  const hides = (p: P) => open.some(({ at, clear }) => [0, 9, 18].some((d) => distance(shift(at, 0, -d), p) < clear));
  for (const s of out.values()) s.many = s.many?.filter((p) => !hides(p));
  return { hides, home: { at: home.mid, height: home.height, ring: home.ring }, people, things: out };
}

/** A puddle along a street: a closed, uneven outline that spills over both sides. */
export function puddle(line: Line, width: number): P[] {
  const next = repeatable(23);
  const total = lineLength(line);
  const sides: P[][] = [[], []];
  for (let d = 0; d <= total + 0.01; d += total / 14) {
    const { at, turn } = along(line, d);
    const slim = Math.sqrt(Math.max(0, 1 - (2 * (d / total) - 1) ** 2));
    [1, -1].forEach((side, k) => {
      const w = side * (width / 2) * slim * (0.85 + next() * 0.45);
      sides[k].push([at[0] - Math.sin(turn) * w, at[1] + Math.cos(turn) * w]);
    });
  }
  return [...sides[1], ...sides[0].reverse()];
}

/** Trees of the parks: a repeatable sprinkle, clear of buildings, water and paths, denser near the example homes. */
export function parkTrees(town: Town, most: number): P[] {
  const next = repeatable(11);
  const out: P[] = [];
  for (const ring of town.place.parks) {
    const [xs, ys] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const tries = Math.min(6000, ((x1 - x0) * (y1 - y0)) / 170);
    for (let i = 0; i < tries; i++) {
      const p: P = [x0 + next() * (x1 - x0), y0 + next() * (y1 - y0)];
      const far = Math.min(...Object.values(town.homes).map((h) => distance(h.mid, p)));
      if (far < 760 && next() < (far < 260 ? 1 : 0.32) && inside(p, ring) && !inWater(town, p) && toWall(town, p, 5) >= 4.5 && !onStreet(town, p, 2, 2)) out.push(p);
    }
  }
  // Shuffled, so that drawing fewer thins the parks evenly.
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.slice(0, most);
}
