import * as THREE from 'three';
import { FUTURE_IDS, YEARS } from '../../src/data/schema';
import { PLACE_IDS, THING_KINDS, type PlaceId } from '../../src/life/numbers';
import { labelItems } from '../../src/scene/items';
import { mapInput } from '../../src/scene/mapInput';
import { makePaints, thingModel } from '../../src/scene/objects';
import { footprint } from '../../src/scene/plan';
import { aThing, anInput, aView, cityThings, headlinesOf, homeIn, realSim } from './helpers';

const paints = makePaints();
const wall = new THREE.MeshLambertMaterial();
/** Drawn on the town itself by the scene. */
const ON_THE_TOWN = ['solar', 'trees'];

describe.each(THING_KINDS.filter((k) => !ON_THE_TOWN.includes(k)))('the model of %s', (kind) => {
  const model = thingModel(kind, paints, wall);
  const meshes: THREE.Mesh[] = [];
  model.traverse((o) => void (o instanceof THREE.Mesh && meshes.push(o)));

  it('is one mesh for each colour, so that it costs few draw calls', () => {
    expect(meshes.length).toBeGreaterThan(0);
    expect(new Set(meshes.map((m) => m.material)).size).toBe(meshes.length);
  });
  it('is low-poly', () => {
    const triangles = meshes.reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3, 0);
    expect(triangles).toBeLessThan(3000);
  });
  it('is never yellow: yellow is only ever you', () => {
    for (const m of meshes) expect([wall, ...Object.values(paints)]).toContain(m.material);
  });
  it('stays on the ground the planner keeps clear for it', () => {
    const box = new THREE.Box3().setFromObject(model);
    const ring = footprint(kind, [0, 0], 0);
    const [xs, ys] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
    // Forward (+z) in the model is south on the ground.
    expect(box.min.x).toBeGreaterThanOrEqual(Math.min(...xs) - 0.5);
    expect(box.max.x).toBeLessThanOrEqual(Math.max(...xs) + 0.5);
    expect(-box.max.z).toBeGreaterThanOrEqual(Math.min(...ys) - 0.5);
    expect(-box.min.z).toBeLessThanOrEqual(Math.max(...ys) + 0.5);
  });
});

describe('the objects of the data', () => {
  const defs = cityThings();
  const places = (future: string, id: string) => defs.find((d) => d.future === future && d.id === id)!.places ?? [...PLACE_IDS];

  it('stand only where their news says', () => {
    const only: [string, string, PlaceId[], string][] = [
      ['ai-boom', 'robots', ['aviatiei'], 'around Aviației'],
      ['managed', 'shuttle', ['aviatiei', 'berceni'], 'Aviației and Berceni'],
      ['managed', 'office-homes', ['aviatiei'], 'around Aviației'],
      ['managed', 'hospital', ['berceni'], 'in Berceni'],
    ];
    for (const [future, id, where, words] of only) {
      expect(places(future, id), id).toEqual(where);
      const d = defs.find((x) => x.future === future && x.id === id)!;
      expect(headlinesOf(d.future).find((h) => h.level === 'bucharest' && h.year === d.from && h.title === d.headline)!.blurb, id).toContain(words);
    }
  });
  it('have a shelter for every neighbourhood once shelters are checked: at the metro, or in the basement where there is none', () => {
    for (const id of PLACE_IDS) {
      const kinds = mapInput({ sim: realSim(), things: defs, tone: 2, future: 'fractured', view: aView({ year: 2029, home: homeIn(id) }) }).things.map((t) => t.kind);
      expect(kinds.filter((k) => k === 'shelter' || k === 'cellar'), id).toEqual([id === 'rahova' ? 'cellar' : 'shelter']);
    }
  });
  it('are all on a map somewhere in some year', () => {
    const sim = realSim();
    const seen = new Set<string>();
    for (const future of FUTURE_IDS) for (const id of PLACE_IDS) for (const year of YEARS)
      for (const t of mapInput({ sim, things: defs, tone: 1, future, view: aView({ year, home: homeIn(id) }) }).things) seen.add(`${future}/${t.id}`);
    expect([...seen].sort()).toEqual(defs.map((d) => `${d.future}/${d.id}`).sort());
  });
});

describe('the labels', () => {
  it('put home, you, what is new and the home without changes ahead of the stop, then the people at home, and older things last', () => {
    const things = [aThing('new', { isNew: true }), aThing('old', { headline: { title: '', blurb: '', year: 2039 } })];
    const rank = Object.fromEntries(labelItems(anInput({ things, without: aView() }), { kind: 'metro', name: 'x', at: [0, 0] }).map((i) => [i.id, i.rank]));
    for (const first of ['home', 'you', 'thing-new', 'without']) expect(rank[first]).toBeGreaterThan(rank.work);
    expect(rank.work).toBeGreaterThan(rank['person-partner1']);
    expect(rank['person-partner1']).toBeGreaterThan(rank['person-child2']);
    expect(rank['person-child2']).toBeGreaterThan(rank['thing-old']);
  });
});
