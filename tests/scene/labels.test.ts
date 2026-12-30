import { lineStart, placeLabels, type LabelBox, type PlacedLabel, type Rect } from '../../src/scene/labels';

const area: Rect = { left: 0, top: 100, right: 390, bottom: 420 };
const label = (id: string, x: number, y: number, over: Partial<LabelBox> = {}): LabelBox => ({ id, x, y, w: 120, h: 44, rank: 1, ...over });
const rect = (l: LabelBox, p: PlacedLabel): Rect => ({ left: p.left, top: p.top, right: p.left + l.w, bottom: p.top + l.h });
const cross = (a: Rect, b: Rect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

describe('placeLabels', () => {
  it('puts a label above its point', () => {
    const { shown } = placeLabels([label('home', 200, 300)], area);
    const p = shown.get('home')!;
    expect(p.left).toBe(140);
    expect(p.top + 44).toBeLessThanOrEqual(300);
    expect(p.towards).toBeUndefined();
  });

  it('never lets labels overlap or leave the free area, however many there are', () => {
    let s = 5;
    const next = () => (s = (s * 48271) % 2147483647) / 2147483647;
    for (let round = 0; round < 300; round++) {
      const all = Array.from({ length: 14 }, (_, i) => label(`l${i}`, next() * 460 - 30, 60 + next() * 420, { rank: i, w: 60 + next() * 160, keep: i > 10 }));
      const taken = [{ left: 0, top: 376, right: 90, bottom: 420 }];
      const { shown, hidden } = placeLabels(all, area, { taken });
      expect(shown.size + hidden.length).toBe(14);
      const boxes = all.flatMap((l) => (shown.has(l.id) ? [rect(l, shown.get(l.id)!)] : []));
      boxes.forEach((b, i) => {
        expect(b.left).toBeGreaterThanOrEqual(area.left);
        expect(b.right).toBeLessThanOrEqual(area.right + 0.01);
        expect(b.top).toBeGreaterThanOrEqual(area.top);
        expect(b.bottom).toBeLessThanOrEqual(area.bottom + 0.01);
        expect(cross(b, taken[0])).toBe(false);
        boxes.slice(i + 1).forEach((o) => expect(cross(b, o)).toBe(false));
      });
    }
  });

  it('gives the home its place first', () => {
    const { shown } = placeLabels([label('other', 200, 300), label('home', 200, 300, { rank: 100 })], area);
    expect(shown.get('home')).toMatchObject({ slot: 0 });
    expect(shown.get('other')?.slot).not.toBe(0);
  });

  it('hides what is out of view, but keeps an important one at the edge with the way to it', () => {
    const { shown, hidden } = placeLabels([label('old', 200, 700), label('new', 200, 700, { keep: true })], area);
    expect(hidden).toEqual(['old']);
    expect(shown.get('new')!.towards).toBeCloseTo(90, 0);
    expect(shown.get('new')!.top + 44).toBe(area.bottom);
  });

  it('keeps clear of the people when there is another way', () => {
    const avoid = [{ left: 150, top: 230, right: 250, bottom: 310 }];
    const l = label('a', 200, 300);
    expect(cross(rect(l, placeLabels([l], area, { avoid }).shown.get('a')!), avoid[0])).toBe(false);
  });

  it('shifts a little to clear the ring around the people, and stays when that takes more', () => {
    // Wide, so that every place around its point touches or covers them.
    const l = label('a', 200, 700, { keep: true, yields: true });
    const at = (x: number, w = 20) => placeLabels([l], area, { avoid: [{ left: x, top: 370, right: x + w, bottom: 420 }] }).shown.get('a')!;
    expect(at(0, 10).left).toBe(140);
    // 118 to 138 is two pixels from the label: it moves three more.
    expect(at(118)).toMatchObject({ left: 143, top: 376 });
    expect(at(262)).toMatchObject({ left: 137, top: 376 });
    // Every other label stays where it was.
    expect(placeLabels([{ ...l, yields: false }], area, { avoid: [{ left: 118, top: 370, right: 138, bottom: 420 }] }).shown.get('a')!.left).toBe(140);
  });

  it('stays in the place it had, so labels do not jump while the map moves', () => {
    const l = label('a', 200, 300);
    const last = new Map([['a', { left: 0, top: 0, slot: 3 }]]);
    expect(placeLabels([l], area, { last }).shown.get('a')?.slot).toBe(3);
  });

  it('hides a label that is wider than the free area', () => {
    expect(placeLabels([label('wide', 100, 200, { w: 500, keep: true })], area).hidden).toEqual(['wide']);
  });
});

describe('the labels of a group', () => {
  const area = { left: 0, top: 0, right: 600, bottom: 400 };
  const group = { left: 280, top: 180, right: 330, bottom: 230 };
  const heads = [[285, 185], [320, 185], [282, 205], [305, 205], [326, 205]];
  const labels = heads.map(([x, y], i) => ({ id: `p${i}`, x, y, w: 100, h: 44, rank: 50 - i, group }));
  const { shown, hidden } = placeLabels(labels, area, { avoid: [group] });
  const boxes = labels.map((l) => ({ l, at: shown.get(l.id)! }));

  it('stand beside or below it, near by, and never on it or on each other', () => {
    expect(hidden).toEqual([]);
    for (const { l, at } of boxes) {
      const over = at.left < group.right && at.left + l.w > group.left && at.top < group.bottom && at.top + l.h > group.top;
      expect(over, l.id).toBe(false);
      expect(Math.hypot(at.left + 50 - l.x, at.top + 22 - l.y), l.id).toBeLessThan(170);
      for (const o of boxes) if (o !== boxes.find((b) => b.l === l)) expect(Math.abs(o.at.left - at.left) >= 100 || Math.abs(o.at.top - at.top) >= 44).toBe(true);
    }
  });
  it('have lines that do not cross', () => {
    const lines = boxes.map(({ l, at }) => [lineStart({ left: at.left, top: at.top, right: at.left + l.w, bottom: at.top + l.h }, l.x, l.y), l]);
    type Dot = { x: number; y: number };
    const turn = (a: Dot, b: Dot, c: Dot) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    lines.forEach(([a, b], i) => lines.slice(i + 1).forEach(([c, d]) => expect(turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b)).toBe(false)));
  });
  it('go to the side their point is on', () => {
    expect(shown.get('p0')!.left).toBeLessThan(group.left);
    expect(shown.get('p1')!.left).toBeGreaterThan(group.right - 1);
  });
  it('without room are hidden', () => {
    expect(placeLabels(labels, { left: 230, top: 150, right: 380, bottom: 260 }, { avoid: [group] }).hidden.length).toBeGreaterThan(2);
  });
  it('have a line that starts at the edge of the words', () => {
    expect(lineStart({ left: 0, top: 0, right: 100, bottom: 44 }, 150, 20)).toEqual({ x: 100, y: 20 });
    expect(lineStart({ left: 0, top: 0, right: 100, bottom: 44 }, 50, 90)).toEqual({ x: 50, y: 36 });
  });
});
