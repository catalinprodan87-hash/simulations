/*
 * Where the labels go. Pure arithmetic, so it can be tested without a browser: the 3D map and the flat map both use it.
 * The most important label is placed first; each next one goes to the first free place around its object. A label
 * without a free place is reported as hidden, and the page then offers it in the "+n more" list.
 */
export type Rect = { left: number; top: number; right: number; bottom: number };
export type LabelBox = {
  id: string;
  /** The point the label belongs to, in pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Higher goes first. */
  rank: number;
  /** Kept on the map even when its point is outside the view: it then sits at the edge, towards the point. */
  keep?: boolean;
  /** False when the point is behind the camera. */
  ahead?: boolean;
};
export type PlacedLabel = {
  left: number;
  top: number;
  /** Which of the places around the point it took; pass it back next time so that labels do not jump. */
  slot: number;
  /** The point is outside the view: the direction to it, in degrees (0 = right, 90 = down). */
  towards?: number;
};
export type Placement = { shown: Map<string, PlacedLabel>; hidden: string[] };

const GAP = 3;
const hits = (a: Rect, b: Rect, gap = GAP) => a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(Math.max(min, max), v));

/** Offsets from the point to the label's middle bottom: above first, then higher, to the sides, and below. */
function places(w: number, h: number): [number, number][] {
  const side = w / 2 + 10;
  return [[0, -4], [0, -h * 0.7], [0, -h * 1.4], [side, -h * 0.2], [-side, -h * 0.2], [side, -h * 0.9], [-side, -h * 0.9], [0, h + 10], [side, h * 0.8], [-side, h * 0.8], [0, h * 1.9]];
}

type Around = {
  /** Places no label may cover: buttons and the map credit. */
  taken?: Rect[];
  /** Places labels keep clear when there is another way: the people at home. */
  avoid?: Rect[];
  last?: Map<string, PlacedLabel>;
};

export function placeLabels(labels: LabelBox[], area: Rect, { taken = [], avoid = [], last }: Around = {}): Placement {
  const shown = new Map<string, PlacedLabel>();
  const hidden: string[] = [];
  const used: Rect[] = [...taken];
  const order = [...labels].sort((a, b) => b.rank - a.rank);

  for (const l of order) {
    const inView = l.ahead !== false && l.x >= area.left && l.x <= area.right && l.y >= area.top && l.y <= area.bottom + 4;
    const fits = l.w <= area.right - area.left && l.h <= area.bottom - area.top;
    if (!fits || (!inView && !l.keep)) {
      hidden.push(l.id);
      continue;
    }
    const at = (dx: number, dy: number): Rect => {
      const left = clamp(l.x + dx - l.w / 2, area.left, area.right - l.w);
      const top = clamp(l.y + dy - l.h, area.top, area.bottom - l.h);
      return { left, top, right: left + l.w, bottom: top + l.h };
    };
    const inside = (dx: number, dy: number) => {
      const [left, top] = [l.x + dx - l.w / 2, l.y + dy - l.h];
      // Sideways a label may slide along the edge; up and down it must fit where it is, or it would leave its object.
      return top >= area.top - 1 && top + l.h <= area.bottom + 1 && left > area.left - l.w * 0.6 && left + l.w < area.right + l.w * 0.6;
    };
    // The line down from a label that sits higher than its object; it may not cross another label either.
    const stem = (b: Rect): Rect[] => (b.bottom < l.y - 6 && l.x > b.left && l.x < b.right ? [{ left: l.x - 1, right: l.x + 1, top: b.bottom, bottom: l.y }] : []);
    const tries = places(l.w, l.h).map(([dx, dy], slot) => ({ slot, ok: inside(dx, dy), box: at(dx, dy) }));
    const before = last?.get(l.id);
    if (before && before.towards === undefined && tries[before.slot]) tries.unshift(tries[before.slot]);
    const free = (b: Rect, all: boolean, line = stem(b)) => ![b, ...line].some((r) => used.some((u) => hits(r, u, r === b ? GAP : 0))) && !(all && avoid.some((u) => hits(b, u, 0)));

    let pick = inView ? tries.find((t) => t.ok && free(t.box, true)) ?? tries.find((t) => t.ok && free(t.box, false)) : undefined;
    if (!pick && l.keep) {
      // At the edge nearest to its point; then along the edges until there is room.
      const [mx, my] = [(area.left + area.right) / 2, (area.top + area.bottom) / 2];
      const flip = l.ahead === false ? -1 : 1;
      const edge = at((l.ahead === false ? 2 * (mx - l.x) : 0), (l.ahead === false ? 2 * (my - l.y) : 0) + l.h / 2);
      const steps = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5].flatMap((n) => [[0, n * (l.h + GAP + 1)], [n * (l.w / 2 + GAP), 0]] as const);
      const boxes = steps.map(([dx, dy]) => {
        const left = clamp(edge.left + dx, area.left, area.right - l.w);
        const top = clamp(edge.top + dy, area.top, area.bottom - l.h);
        return { left, top, right: left + l.w, bottom: top + l.h };
      });
      const box = boxes.find((b) => free(b, true, [])) ?? boxes.find((b) => free(b, false, []));
      if (box) {
        used.push(box);
        const [cx, cy] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
        const towards = (Math.atan2((l.y - cy) * flip, (l.x - cx) * flip) * 180) / Math.PI;
        shown.set(l.id, { left: box.left, top: box.top, slot: 0, ...(inView ? {} : { towards }) });
        continue;
      }
    }
    if (!pick) {
      hidden.push(l.id);
      continue;
    }
    used.push(pick.box, ...stem(pick.box));
    shown.set(l.id, { left: pick.box.left, top: pick.box.top, slot: pick.slot });
  }
  return { shown, hidden };
}
