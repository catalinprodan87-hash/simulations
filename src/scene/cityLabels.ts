/*
 * Where the names and the line signs go on the map of the city. The neighbourhood map moves a label wherever there is
 * room; here two neighbourhoods lie close together, so a name has to stay beside its own dot. Pure arithmetic.
 */
import type { Rect } from './labels';

export type Box = { id: string; x: number; y: number; w: number; h: number };
export type Sign = { id: string; line: string; w: number; h: number; /** Where it may stand, best first. */ at: { x: number; y: number }[] };
type Point = { x: number; y: number };
export type Spots = Map<string, { left: number; top: number }>;

/** Half the size of a dot, with its ring. */
const DOT = 9;
/** Around a point: above, below, right, left, and the corners. */
const SIDES: [number, number][] = [[0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1]];

const beside = (p: Point, w: number, h: number, [dx, dy]: [number, number], gap: number): Rect => {
  // A name in the corner starts just past the dot, not a whole width away.
  const left = p.x - w / 2 + dx * (w / 2 + (dy ? -gap : gap));
  const top = p.y - h / 2 + dy * (h / 2 + gap);
  return { left, top, right: left + w, bottom: top + h };
};
const shared = (a: Rect, b: Rect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const within = (r: Rect, area: Rect) => r.left >= area.left && r.right <= area.right && r.top >= area.top && r.bottom <= area.bottom;
const pushed = (r: Rect, area: Rect): Rect => {
  const dx = Math.max(0, area.left - r.left) - Math.max(0, r.right - area.right);
  const dy = Math.max(0, area.top - r.top) - Math.max(0, r.bottom - area.bottom);
  return { left: r.left + dx, right: r.right + dx, top: r.top + dy, bottom: r.bottom + dy };
};
const dotOf = (p: Point): Rect => ({ left: p.x - DOT, right: p.x + DOT, top: p.y - DOT, bottom: p.y + DOT });
const covered = (r: Rect, points: Point[]) => points.filter((p) => p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom).length;

/** Points at even distances along a track, to see how much of it something covers. */
export function alongTrack(track: Point[], step = 12): Point[] {
  const out: Point[] = [];
  let rest = 0;
  for (let i = 1; i < track.length; i++) {
    const [a, b] = [track[i - 1], track[i]];
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    for (let d = step - rest; d <= long; d += step) out.push({ x: a.x + ((b.x - a.x) * d) / long, y: a.y + ((b.y - a.y) * d) / long });
    rest = (rest + long) % step;
  }
  return out;
}

/** The best side for every name at once: none over another name or another dot, and as few stations and as little track covered as can be. */
export function placeNames(names: Box[], area: Rect, stations: Point[], track: Point[] = []): Map<string, Rect> {
  const dots = names.map(dotOf);
  const options = names.map((n, i) =>
    SIDES.map((side, k) => {
      const box = pushed(beside(n, n.w, n.h, side, 7), area);
      const onDots = dots.reduce((s, d, j) => s + (j === i ? shared(box, d) * 0.3 : shared(box, d)), 0);
      return { box, cost: onDots * 20 + covered(box, stations) * 3 + covered(box, track) * 1.5 + k * 0.5 };
    }).sort((a, b) => a.cost - b.cost),
  );
  let best: Rect[] = [];
  let least = Infinity;
  const go = (i: number, chosen: Rect[], cost: number) => {
    if (cost >= least) return;
    if (i === names.length) {
      best = chosen;
      least = cost;
      return;
    }
    for (const o of options[i]) go(i + 1, [...chosen, o.box], cost + o.cost + chosen.reduce((s, c) => s + shared(c, o.box) * 20, 0));
  };
  go(0, [], 0);
  return new Map(names.map((n, i) => [n.id, best[i]]));
}

/** Signs beside the ends of the lines, where the names leave room. Every line gets at least one sign. */
export function placeSigns(signs: Sign[], area: Rect, taken: Rect[], stations: Point[]): Map<string, Rect> {
  const out = new Map<string, Rect>();
  const used = [...taken];
  const signed = new Set<string>();
  const put = (s: Sign, at: Point[]) => {
    for (const p of at) {
      const free = SIDES.map((side, k) => ({ box: beside(p, s.w, s.h, side, 5), k }))
        .filter(({ box }) => within(box, area) && used.every((u) => shared(u, box) === 0))
        .map(({ box, k }) => ({ box, cost: covered(box, stations) * 3 + k * 0.1 }))
        .sort((a, b) => a.cost - b.cost)[0];
      if (!free) continue;
      out.set(s.id, free.box);
      used.push(free.box);
      signed.add(s.line);
      return;
    }
  };
  for (const s of signs) put(s, s.at.slice(0, 1));
  // A line without a sign so far gets one at another of its stations.
  for (const s of signs) if (!signed.has(s.line)) put(s, s.at);
  return out;
}

export const dotsOf = (points: Point[]) => points.map(dotOf);
export const inAll = (...maps: Map<string, Rect>[]): Spots => new Map(maps.flatMap((m) => [...m].map(([id, r]) => [id, { left: r.left, top: r.top }] as const)));
