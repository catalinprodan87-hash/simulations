import { placeLabels, type LabelBox, type PlacedLabel, type Rect } from '../../src/scene/labels';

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

  it('stays in the place it had, so labels do not jump while the map moves', () => {
    const l = label('a', 200, 300);
    const last = new Map([['a', { left: 0, top: 0, slot: 3 }]]);
    expect(placeLabels([l], area, { last }).shown.get('a')?.slot).toBe(3);
  });

  it('hides a label that is wider than the free area', () => {
    expect(placeLabels([label('wide', 100, 200, { w: 500, keep: true })], area).hidden).toEqual(['wide']);
  });
});
