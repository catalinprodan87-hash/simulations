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
  /** Moves a little to clear the ring around the people at home; for a label that no other one makes room for. */
  yields?: boolean;
  /** The group its point stands in: the label goes beside or below it, level with its point, and a line leads there. */
  group?: Rect;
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
/** How far a label stays from the people at home when a small shift is enough: the ring around them is a little wider than they are. */
const RING = 5;
const SHIFT = 32;
const hits = (a: Rect, b: Rect, gap = GAP) => a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(Math.max(min, max), v));

/** Offsets from the point to the label's middle bottom: above first, then higher, to the sides, and below. */
function places(w: number, h: number): [number, number][] {
  const side = w / 2 + 10;
  return [[0, -4], [0, -h * 0.7], [0, -h * 1.4], [side, -h * 0.2], [-side, -h * 0.2], [side, -h * 0.9], [-side, -h * 0.9], [0, h + 10], [side, h * 0.8], [-side, h * 0.8], [0, h * 1.9]];
}

/** Rows beside a group that are tried, counted from the one a label belongs in. */
const ROWS = [0, -0.5, 0.5, -1, 1, -1.5, 1.5, 2, -2];
/**
 * The same for the labels of a group: two columns beside it, the left half of the points on the left and each column in the order of
 * its points, so that the lines from the labels do not cross. Where that place is taken: another row, the other side, or below.
 */
function besideGroup(l: LabelBox, g: Rect, all: LabelBox[]): [number, number][] {
  const mid = (g.left + g.right) / 2;
  const byX = all.filter((o) => o.group).sort((a, b) => a.x - b.x || a.y - b.y);
  const half = Math.floor(byX.length / 2);
  // Alone, a label goes to the side its point is on.
  const onLeft = (o: LabelBox) => (byX.length === 1 ? o.x < mid : byX.indexOf(o) < half);
  // From the top; of two at about the same height the outer one first.
  const order = (o: LabelBox) => o.y - Math.abs(o.x - mid) / 2;
  const column = byX.filter((o) => onLeft(o) === onLeft(l)).sort((a, b) => order(a) - order(b));
  const row = l.h + GAP + 1;
  const down = (k: number) => g.top - l.y + l.h + (column.indexOf(l) + k) * row;
  const [left, right] = [g.left - 8 - l.w / 2 - l.x, g.right + 8 + l.w / 2 - l.x];
  const sides = onLeft(l) ? [left, right] : [right, left];
  return [...sides.flatMap((dx) => ROWS.map((k): [number, number] => [dx, down(k)])), [mid - l.x, g.bottom - l.y + l.h + 6]];
}

/** Where the line from a label to its point begins: at the nearest place on the edge of its words, which are less high than the button. */
export function lineStart(b: Rect, x: number, y: number): { x: number; y: number } {
  const slack = Math.max(0, b.bottom - b.top - 28) / 2;
  return { x: clamp(x, b.left, b.right), y: clamp(y, b.top + slack, b.bottom - slack) };
}
/** Points along that line at which it may not cross another label. */
const DOTS = 10;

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
    const lead = (b: Rect): Rect[] => {
      const from = lineStart(b, l.x, l.y);
      return Array.from({ length: DOTS }, (_, i) => [from.x + ((l.x - from.x) * (i + 1)) / DOTS, from.y + ((l.y - from.y) * (i + 1)) / DOTS]).map(([x, y]) => ({ left: x - 1, right: x + 1, top: y - 1, bottom: y + 1 }));
    };
    const stem = (b: Rect): Rect[] => (l.group ? lead(b) : b.bottom < l.y - 6 && l.x > b.left && l.x < b.right ? [{ left: l.x - 1, right: l.x + 1, top: b.bottom, bottom: l.y }] : []);
    const tries = (l.group ? besideGroup(l, l.group, labels) : places(l.w, l.h)).map(([dx, dy], slot) => ({ slot, ok: inside(dx, dy), box: at(dx, dy) }));
    const before = last?.get(l.id);
    if (before && before.towards === undefined && tries[before.slot]) tries.unshift(tries[before.slot]);
    const free = (b: Rect, all: boolean, line = stem(b)) => ![b, ...line].some((r) => used.some((u) => hits(r, u, r === b ? GAP : 0))) && !(all && avoid.some((u) => hits(b, u, 0)));

    /** A label that touches the ring around the people: the smallest shift that clears it, if there is room for it. */
    const beside = (b: Rect, line?: Rect[]): Rect | undefined => {
      const ring = l.yields && avoid.find((u) => hits(b, u, RING));
      if (!ring) return undefined;
      const shifts = [[ring.left - RING - b.right, 0], [ring.right + RING - b.left, 0], [0, ring.top - RING - b.bottom], [0, ring.bottom + RING - b.top]];
      return shifts
        .sort((p, q) => Math.abs(p[0] + p[1]) - Math.abs(q[0] + q[1]))
        .filter(([dx, dy]) => Math.abs(dx + dy) <= SHIFT)
        .map(([dx, dy]) => ({ left: b.left + dx, right: b.right + dx, top: b.top + dy, bottom: b.bottom + dy }))
        .find((r) => r.left >= area.left && r.right <= area.right && r.top >= area.top && r.bottom <= area.bottom && free(r, true, line));
    };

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
      const found = boxes.find((b) => free(b, true, [])) ?? boxes.find((b) => free(b, false, []));
      if (found) {
        const box = beside(found, []) ?? found;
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
    const box = beside(pick.box) ?? pick.box;
    used.push(box, ...stem(box));
    shown.set(l.id, { left: box.left, top: box.top, slot: pick.slot });
  }
  return { shown, hidden };
}
