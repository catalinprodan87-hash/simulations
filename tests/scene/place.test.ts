import { FUTURE_IDS, YEARS } from '../../src/data/schema';
import { HOME_SPOTS } from '../../src/life/numbers';
import { distance, inside, isFree, isSeen, layOut, middle, parkTrees, readTown, toSegment } from '../../src/scene/plan';
import { mapInput } from '../../src/scene/mapInput';
import { checkPlace } from '../../scripts/validate-life';
import { aView, cityThings, placeText, realSim, titan } from './helpers';

const place = titan();
const town = readTown(place);

describe('Titan', () => {
  it('passes the data check and stays small', () => {
    const errors: string[] = [];
    checkPlace(place, errors);
    expect(errors).toEqual([]);
    expect(placeText().length).toBeLessThan(250 * 1024);
    expect(place.attribution).toBe('© OpenStreetMap contributors, OpenFreeMap');
  });
  it('has blocks of flats as homes, close enough to see two at once', () => {
    for (const i of Object.values(place.homes)) expect(place.buildings[i].height).toBeGreaterThan(15);
    const mids = Object.values(place.homes).map((i) => middle(place.buildings[i].ring));
    for (const a of mids) for (const b of mids) expect(distance(a, b)).toBeLessThan(200);
  });
  it('has the lake in the west and the metro near the homes', () => {
    expect(place.water.some((w) => inside([-300, 200], w))).toBe(true);
    for (const h of Object.values(town.homes)) expect(distance(h.mid, place.metro)).toBeLessThan(300);
  });
  it('plants trees only on free ground', () => {
    const trees = parkTrees(town, 400);
    expect(trees).toHaveLength(400);
    for (const t of trees) expect(place.water.some((w) => inside(t, w)) || place.buildings.some((b) => inside(t, b.ring))).toBe(false);
    expect(parkTrees(town, 400)).toEqual(trees);
  });
});

describe('where things stand', () => {
  const sim = realSim();
  const defs = cityThings();
  const onRoad = (p: [number, number]) => place.roads.some(({ line, width }) => width >= 4 && line.some((q, i) => i > 0 && toSegment(p, line[i - 1], q) < width / 2));

  it.each(FUTURE_IDS.flatMap((f) => HOME_SPOTS.map((s) => [f, s] as const)))('%s, home %s: on free ground, seen from the first view, and in the same place every year', (future, spot) => {
    const before = new Map<string, [number, number]>();
    for (const year of YEARS) {
      const { things } = mapInput({ sim, things: defs, tone: 1, future, view: aView({ year }) });
      const layout = layOut(town, spot, things);
      expect(isFree(town, layout.people, 7)).toBe(true);
      expect(isSeen(town, layout.people)).toBe(true);
      expect([...layout.things.keys()].sort()).toEqual(things.map((t) => t.id).sort());
      for (const t of things) {
        const s = layout.things.get(t.id)!;
        if (s.way) expect(onRoad(s.at), `${t.id} on a street`).toBe(true);
        else if (!s.many && !s.buildings) expect(isFree(town, s.at, 8), `${t.id} on free ground in ${year}`).toBe(true);
        if (s.many) continue; // its label sits on the tree nearest to the middle, which may make room for another object
        const old = before.get(t.id);
        if (old) expect(s.at, `${t.id} in ${year}`).toEqual(old);
        before.set(t.id, s.at);
      }
      const ground = [layout.people, ...things.flatMap((t) => { const s = layout.things.get(t.id)!; return s.many || s.buildings || s.way ? [] : [s.at]; })];
      ground.forEach((a, i) => ground.slice(i + 1).forEach((b) => expect(distance(a, b)).toBeGreaterThan(15)));
    }
  });
  it('solar panels never cover an example home', () => {
    const solar = layOut(town, 'start', [{ id: 's', kind: 'solar', label: 'Solar roofs', headline: { title: '', blurb: '', year: 2036 }, isNew: false }]).things.get('s')!;
    expect(solar.buildings!.length).toBeGreaterThan(20);
    for (const i of Object.values(place.homes)) expect(solar.buildings).not.toContain(i);
  });
});
