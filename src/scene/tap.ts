/* What a tap on the picture means: pure arithmetic in pixels, shared by the 3D map and the flat map. */
type Point = { x: number; y: number };
/** A figure on the picture, from the ground it stands on to the top of its head. */
export type Standing = { id: string; foot: Point; head: Point; /** Half its width; by default that of a peg of its height. */ half?: number };

/** A finger this many pixels away still means the thing. */
const NEAR = 32;
/** Within the home, only what is this near counts before the home itself. */
const CLOSE = 12;
/** Half the width of a peg, as a part of its height. */
const SLIM = 0.17;

function toLine({ x, y }: Point, { foot: a, head: b }: Standing): number {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = l2 ? Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / l2)) : 0;
  return Math.hypot(x - a.x - t * (b.x - a.x), y - a.y - t * (b.y - a.y));
}

/** The label of what was tapped. On a body it is that person, the one in front where two overlap; else whatever is nearest.
 * `onHome`: the tap is on the building the reader lives in, however far from its label. */
export function tapped(at: Point, { anchors, figures, onHome }: { anchors: ReadonlyMap<string, Point & { ahead?: boolean }>; figures: readonly Standing[]; onHome?: boolean }): string | null {
  const hit = figures
    .filter((f) => toLine(at, f) <= (f.half ?? SLIM * Math.hypot(f.head.x - f.foot.x, f.head.y - f.foot.y)))
    .sort((a, b) => b.foot.y - a.foot.y)[0];
  if (hit) return hit.id;
  let best: { d: number; id: string } | null = null;
  const consider = (id: string, d: number) => {
    if (d < NEAR && (!best || d < best.d)) best = { d, id };
  };
  if (onHome) consider('home', CLOSE);
  for (const [id, a] of anchors) if (a.ahead !== false) consider(id, Math.hypot(a.x - at.x, a.y - at.y));
  for (const f of figures) consider(f.id, toLine(at, f));
  return (best as { id: string } | null)?.id ?? null;
}
