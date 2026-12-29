/*
 * Reads OpenStreetMap from OpenFreeMap's vector tiles and does the plain geometry both bake scripts need.
 * Everything comes out in metres from a centre: x east, y north.
 */
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';

export type P = [number, number];
export type Feature = { type: number; rings: P[][]; props: Record<string, string | number | boolean>; tile: string };
export const ATTRIBUTION = '© OpenStreetMap contributors, OpenFreeMap';

/** From longitude and latitude to metres from a centre, for one zoom level of tiles, and back to the tile a point is in. */
export function grid(centre: P, zoom: number) {
  const n = 2 ** zoom;
  const tileX = (lng: number) => ((lng + 180) / 360) * n;
  const tileY = (lat: number) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
  const metres = (40075016.686 * Math.cos((centre[1] * Math.PI) / 180)) / n;
  const [cx, cy] = [tileX(centre[0]), tileY(centre[1])];
  return {
    zoom,
    at: ([lng, lat]: P): P => [(tileX(lng) - cx) * metres, (cy - tileY(lat)) * metres],
    fromTile: (x: number, y: number): P => [(x - cx) * metres, (cy - y) * metres],
    tileOf: (p: P) => `${Math.floor(cx + p[0] / metres)}/${Math.floor(cy - p[1] / metres)}`,
    /** The tiles that touch the box from west/south to east/north, in metres. */
    tiles: ([west, south]: P, [east, north]: P): P[] => {
      const span = (a: number, b: number) => Array.from({ length: Math.floor(b) - Math.floor(a) + 1 }, (_, i) => Math.floor(a) + i);
      return span(cx + west / metres, cx + east / metres).flatMap((x) => span(cy - north / metres, cy - south / metres).map((y): P => [x, y]));
    },
  };
}
export type Grid = ReturnType<typeof grid>;

/** Every feature of the wanted layers in the tiles of a box, in metres. */
export async function readTiles(g: Grid, from: P, to: P): Promise<(layer: string) => Feature[]> {
  const info = (await (await fetch('https://tiles.openfreemap.org/planet')).json()) as { tiles: string[] };
  const layers: Record<string, Feature[]> = {};
  for (const [x, y] of g.tiles(from, to)) {
    const url = info.tiles[0].replace('{z}', String(g.zoom)).replace('{x}', String(x)).replace('{y}', String(y));
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    const tile = new VectorTile(new PbfReader(new Uint8Array(await res.arrayBuffer())));
    for (const [name, layer] of Object.entries(tile.layers))
      for (let i = 0; i < layer.length; i++) {
        const f = layer.feature(i);
        const rings = f.loadGeometry().map((r) => r.map((p) => g.fromTile(x + p.x / layer.extent, y + p.y / layer.extent)));
        (layers[name] ??= []).push({ type: f.type, rings, props: f.properties, tile: `${x}/${y}` });
      }
  }
  return (layer) => layers[layer] ?? [];
}

export const len = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const signedArea = (r: P[]) => r.reduce((s, p, i) => s + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0) / 2;
export const middle = (r: P[]): P => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
export const inside = (p: P, r: P[]) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
export const toLine = (p: P, a: P, b: P) => {
  const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l2)) : 0;
  return len(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
};
export const toRing = (p: P, r: P[]) => (inside(p, r) ? 0 : Math.min(...r.map((a, i) => toLine(p, a, r[(i + 1) % r.length]))));

/** Drops points that move the line by less than `tolerance` metres (Douglas-Peucker). */
export function simplify(line: P[], tolerance: number): P[] {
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
export function simplifyRing(ring: P[], tolerance: number): P[] {
  const far = ring.reduce((best, p, i) => (len(p, ring[0]) > len(ring[best], ring[0]) ? i : best), 0);
  if (far === 0) return ring;
  return [...simplify(ring.slice(0, far + 1), tolerance).slice(0, -1), ...simplify([...ring.slice(far), ring[0]], tolerance).slice(0, -1)];
}
export const round = (step: number) => (p: P): P => [Number((Math.round(p[0] / step) * step).toFixed(1)), Number((Math.round(p[1] / step) * step).toFixed(1))];
export const same = (a: P, b: P) => a[0] === b[0] && a[1] === b[1];
export const tidy = (pts: P[], step: number) => pts.map(round(step)).filter((p, i, all) => i === 0 || !same(p, all[i - 1]));

/** Outer rings with their holes; the tiles list each outer ring before its holes. Points run counter-clockwise. */
export function shapes(f: Feature): { outer: P[]; holes: P[][] }[] {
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
export function joinHoles(outer: P[], holes: P[][]): P[] {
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
export function clipLine(line: P[], reach: number): P[][] {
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
export function clipRing(ring: P[], reach: number): P[] {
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
