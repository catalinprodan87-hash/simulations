import { FUTURE_IDS, YEARS } from '../../src/data/schema';
import { HOME_SPOTS, PLACE_IDS, PLACE_NAMES } from '../../src/life/numbers';
import { blocked, distance, footprint, inside, isFree, isSeen, layOut, middle, overlap, parkTrees, peopleGround, readTown, stopGround, toSegment, type P } from '../../src/scene/plan';
import { mapInput } from '../../src/scene/mapInput';
import { checkPlace } from '../../scripts/validate-life';
import { aView, cityThings, homeIn, placeText, realSim, thePlace } from './helpers';

const sim = realSim();
const defs = cityThings();

describe.each(PLACE_IDS)('%s', (id) => {
  const place = thePlace(id);
  const town = readTown(place);
  const homes = Object.values(place.homes);

  it('passes the data check and stays small', () => {
    const errors: string[] = [];
    checkPlace(id, place, errors);
    expect(errors).toEqual([]);
    expect(placeText(id).length).toBeLessThan(250 * 1024);
    expect(place.attribution).toBe('© OpenStreetMap contributors, OpenFreeMap');
    expect(place.name).toBe(PLACE_NAMES[id]);
  });
  it('has blocks of flats as homes, close enough to see two at once', () => {
    for (const i of homes) expect(place.buildings[i].height).toBeGreaterThan(15);
    const mids = homes.map((i) => middle(place.buildings[i].ring));
    for (const a of mids) for (const b of mids) expect(distance(a, b)).toBeLessThan(200);
  });
  it('is built up around the homes', () => {
    for (const h of Object.values(town.homes)) expect(town.blocks.filter((b) => b.height >= 10 && distance(b.mid, h.mid) < 250).length).toBeGreaterThan(10);
  });
  it('has its stop near the homes: a metro station, and in Rahova a tram stop', () => {
    expect(place.stop.kind).toBe(id === 'rahova' ? 'tram' : 'metro');
    for (const h of Object.values(town.homes)) expect(distance(h.mid, place.stop.at)).toBeLessThan(400);
    expect(blocked(town, stopGround(place))).toBe(false);
  });
  it('plants trees only on free ground, the same ones every time', () => {
    const trees = parkTrees(town, 400);
    // Rahova has little mapped green; nothing is added to it.
    expect(trees.length).toBeGreaterThan(id === 'rahova' ? 30 : 100);
    for (const t of trees) expect(place.water.some((w) => inside(t, w)) || place.buildings.some((b) => inside(t, b.ring))).toBe(false);
    expect(parkTrees(town, 400)).toEqual(trees);
  });
  it('solar panels never cover an example home', () => {
    const solar = layOut(town, 'start', [{ id: 's', kind: 'solar', label: 'Solar roofs', headline: { title: '', blurb: '', year: 2036 }, isNew: false }]).things.get('s')!;
    expect(solar.buildings!.length).toBeGreaterThan(20);
    for (const i of homes) expect(solar.buildings).not.toContain(i);
  });

  const onRoad = (p: P) => place.roads.some(({ line, width }) => width >= 4 && line.some((q, i) => i > 0 && toSegment(p, line[i - 1], q) < width / 2));
  it.each(FUTURE_IDS.flatMap((f) => HOME_SPOTS.map((s) => [f, s] as const)))('%s, home %s: everything has its own free place, in view, and keeps it through the years', (future, spot) => {
    const before = new Map<string, P>();
    for (const year of YEARS) {
      const { things } = mapInput({ sim, things: defs, tone: 1, future, view: aView({ year, home: homeIn(id, spot) }) });
      const layout = layOut(town, spot, things);
      expect(isFree(town, layout.people, 7)).toBe(true);
      expect(isSeen(town, layout.people)).toBe(true);
      expect(distance(layout.people, layout.home.at)).toBeLessThan(90);
      expect([...layout.things.keys()].sort()).toEqual(things.map((t) => t.id).sort());
      const ground: [string, P[]][] = [['people', peopleGround(layout.people)], ['stop', stopGround(place)]];
      for (const t of things) {
        const s = layout.things.get(t.id)!;
        const name = `${t.id} in ${year}`;
        if (s.many) {
          // Its label sits on the tree nearest to the middle, which may make room for another object.
          expect(s.many.length, name).toBeGreaterThan(5);
          continue;
        }
        if (s.buildings) continue;
        if (s.way) expect(onRoad(s.at), `${name} on a street`).toBe(true);
        else {
          expect(isFree(town, s.at, 8), `${name} on free ground`).toBe(true);
          expect(distance(s.at, layout.home.at), `${name} near enough`).toBeLessThan(t.kind === 'shelter' ? 450 : 220);
        }
        const covers = footprint(t.kind, s.at, s.turn);
        expect(blocked(town, covers), `${name} clear of buildings and water`).toBe(false);
        for (const [other, ring] of ground) expect(overlap(covers, ring), `${name} clear of ${other}`).toBe(false);
        ground.push([t.id, covers]);
        const old = before.get(t.id);
        if (old) expect(s.at, name).toEqual(old);
        before.set(t.id, s.at);
      }
    }
  });
});

describe('Titan', () => {
  it('has the lake in the west', () => {
    expect(thePlace('titan').water.some((w) => inside([-300, 200], w))).toBe(true);
  });
});

describe('overlap', () => {
  const square = (x: number, y: number, r = 5): P[] => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]];
  it('knows outlines that share ground from those that only touch or stand apart', () => {
    expect(overlap(square(0, 0), square(9, 9))).toBe(true);
    expect(overlap(square(0, 0), square(10, 0))).toBe(false);
    expect(overlap(square(0, 0, 20), square(0, 0, 2))).toBe(true);
    expect(overlap(square(0, 0), [[7, 0], [12, 5], [17, 0], [12, -5]])).toBe(false);
  });
});
