/* The city's objects: small models built from boxes, cones and pegs, in the colours of the future. Fronts face +z. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ThingKind } from '../life/types';
import { building } from './geometry';
import type { Look } from './palette';
import { repeatable, type P } from './plan';

/** The few materials all objects share, so that a new look recolours everything at once. */
export type Paints = Record<'strong' | 'pale' | 'white' | 'figure' | 'glass' | 'tree' | 'water', THREE.Material & { color: THREE.Color }>;

export function makePaints(): Paints {
  const lam = () => new THREE.MeshLambertMaterial();
  return {
    strong: lam(),
    pale: lam(),
    white: lam(),
    figure: lam(),
    glass: lam(),
    tree: new THREE.MeshLambertMaterial({ flatShading: true }),
    water: new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.86 }),
  };
}
export function paint(p: Paints, look: Look, night: number) {
  p.strong.color.set(look.strong);
  p.pale.color.set(look.pale);
  p.white.color.set(look.wall).lerp(new THREE.Color('#ffffff'), 0.5 * (1 - night) + 0.25);
  p.figure.color.set(look.figure);
  p.glass.color.set(look.pane).lerp(new THREE.Color(look.outline), night ? 0 : 0.35);
  p.tree.color.set(look.tree);
  p.water.color.set(look.water).lerp(new THREE.Color('#6f8fc0'), 0.6);
}

export function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const q = new THREE.Mesh(g, m);
  q.position.set(x, y, z);
  q.castShadow = true;
  q.receiveShadow = true;
  return q;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const post = (h: number, r = 0.35) => new THREE.CylinderGeometry(r, r, h, 6);

/** A person as a plain peg: a rounded body and a head. Only the height differs. The pegs of the objects are coarser: there are many. */
export function pegGeometry(coarse = false): THREE.BufferGeometry {
  const body = new THREE.CapsuleGeometry(1.35, 3.1, coarse ? 2 : 4, coarse ? 7 : 14).translate(0, 3.1, 0);
  const head = new THREE.SphereGeometry(1.35, coarse ? 8 : 16, coarse ? 6 : 12).translate(0, 7.6, 0);
  return mergeGeometries([body, head]);
}
/** Several pegs in one mesh: x, z, height (1 = grown up). */
function pegs(spots: [number, number, number][], m: THREE.Material): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(pegGeometry(true), m, spots.length);
  const o = new THREE.Object3D();
  spots.forEach(([x, z, size], i) => {
    o.position.set(x, 0, z);
    o.scale.setScalar(size);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  });
  mesh.castShadow = true;
  return mesh;
}

function hut(p: Paints, w: number, h: number, d: number, roof: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(w, h, d), p.white, 0, h / 2, 0), mesh(box(w + 1.8, 1.3, d + 1.8), roof, 0, h + 0.65, 0));
  g.add(mesh(box(w * 0.22, h * 0.66, 0.5), p.strong, w * 0.24, h * 0.33, d / 2 + 0.1), mesh(box(w * 0.42, h * 0.42, 0.4), p.glass, -w * 0.2, h * 0.52, d / 2 + 0.1));
  return g;
}
function canopy(p: Paints, w: number, roof: THREE.Material, high = 4.5): THREE.Group {
  const g = new THREE.Group();
  const k = w / 2 - 1.2;
  for (const [x, z] of [[k, k], [-k, k], [k, -k], [-k, -k]]) g.add(mesh(post(7), p.white, x, 3.5, z));
  g.add(mesh(new THREE.ConeGeometry(w * 0.76, high, 4).rotateY(Math.PI / 4), roof, 0, 7 + high / 2, 0));
  return g;
}
const sign = (p: Paints, x: number, z: number, h: number, face: THREE.BufferGeometry) => {
  const g = new THREE.Group();
  g.add(mesh(post(h, 0.4), p.figure, 0, h / 2, 0), mesh(face, p.strong, 0, h + 1.6, 0));
  g.position.set(x, 0, z);
  return g;
};
/** A plus sign, standing. */
const plus = (size: number) => mergeGeometries([box(size, size / 3, 0.7), box(size / 3, size, 0.7)]);

function bus(p: Paints): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(19, 5.2, 5), p.strong, 0, 3.6, 0), mesh(box(17.6, 2, 5.16), p.glass, 0.2, 4.6, 0), mesh(box(12, 0.8, 3.4), p.white, 0, 6.6, 0));
  for (const x of [-6, 6]) for (const z of [-2.3, 2.3]) g.add(mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.8, 12).rotateX(Math.PI / 2), p.figure, x, 1.1, z));
  return g;
}
function car(m: THREE.Material, p: Paints): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(8.4, 2, 3.8), m, 0, 1.7, 0), mesh(box(4.6, 1.7, 3.4), p.glass, -0.3, 3.5, 0), mesh(box(4.7, 0.4, 3.5), m, -0.3, 4.5, 0));
  return g;
}

/** A place to sit outside: a counter with an awning and three small tables under parasols. `people` sit where told. */
function cafe(p: Paints, people: [number, number, number][]): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(12, 5, 3), p.white, 0, 2.5, -4.8), mesh(box(9, 2, 0.3), p.glass, 0, 3, -3.2));
  for (let i = 0; i < 6; i++) g.add(mesh(box(2.1, 0.5, 2.8), i % 2 ? p.white : p.strong, -5.25 + i * 2.1, 5.2, -2.6));
  for (const [i, [x, z]] of [[-6, 1], [0, 3.4], [6, 1]].entries()) {
    g.add(mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.3, 10), p.white, x, 2.1, z), mesh(post(6.4, 0.18), p.figure, x, 3.2, z), mesh(new THREE.ConeGeometry(2.8, 1.4, 8), i === 1 ? p.pale : p.strong, x, 6.8, z));
    for (const side of [-2.2, 2.2]) g.add(mesh(box(1.1, 1.2, 1.1), p.figure, x + side, 0.6, z));
  }
  if (people.length) g.add(pegs(people, p.figure));
  return g;
}

/** How high above the ground the label of an object starts. */
export const LABEL_HEIGHT: Record<ThingKind, number> = {
  cowork: 10, cooling: 12, robots: 8, shelter: 12, food: 12, bus: 8, school: 14, flood: 7, nursery: 10, club: 12, clinic: 13, solar: 5, trees: 12, homes: 22, works: 7, cars: 6,
  cafe: 9, shuttle: 9, quietcafe: 9, hospital: 17, playground: 9, bikelane: 8, stock: 11, potholes: 5, cellar: 10, siren: 19,
};

/** The model of one object. Solar roofs, trees and floods are drawn on the town itself, by the scene. */
export function thingModel(kind: ThingKind, p: Paints, wallPaint: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const add = (...o: THREE.Object3D[]) => g.add(...o);
  switch (kind) {
    case 'cowork': {
      add(hut(p, 18, 7, 11, p.strong), mesh(box(5, 0.5, 2.6), p.white, -5, 2.6, 9), mesh(post(2.4), p.figure, -5, 1.2, 9), pegs([[-8.6, 9, 0.62], [-1.4, 9, 0.62]], p.figure));
      break;
    }
    case 'cooling': {
      add(canopy(p, 14, p.pale), mesh(new THREE.CylinderGeometry(2, 2, 3.6, 16), p.strong, 0, 1.8, 0), mesh(new THREE.SphereGeometry(1, 12, 10), p.white, 0, 4.4, 0));
      add(mesh(box(6, 0.7, 1.8), p.white, 0, 1.5, 5.2), pegs([[-4, 1, 0.62], [4.4, 1.4, 0.62]], p.figure));
      break;
    }
    case 'robots': {
      for (const [x, z, t] of [[-6, 2, 0.4], [1.5, -2, -0.3], [7, 4, 0.9]]) {
        const r = new THREE.Group();
        r.add(mesh(box(4.6, 2.8, 3.4), p.strong, 0, 2.5, 0), mesh(box(4.7, 0.5, 3.5), p.white, 0, 4, 0), mesh(post(3.4, 0.14), p.figure, -1.8, 5.4, 0), mesh(new THREE.SphereGeometry(0.6, 10, 8), p.pale, -1.8, 7.2, 0));
        for (const wx of [-1.5, 1.5]) for (const wz of [-1.7, 1.7]) r.add(mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.5, 10).rotateX(Math.PI / 2), p.figure, wx, 0.8, wz));
        r.position.set(x, 0, z);
        r.rotation.y = t;
        add(r);
      }
      break;
    }
    case 'shelter': {
      // A stairway down under a thick rounded roof, and a sign.
      add(mesh(new THREE.CylinderGeometry(5.6, 5.6, 13, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), p.strong, 0, 0, 0));
      add(mesh(new THREE.CircleGeometry(4, 18, 0, Math.PI), p.glass, 0, 0.1, 6.6), sign(p, 9, 5, 8, plus(3.6)));
      break;
    }
    case 'food': {
      add(canopy(p, 13, p.strong, 3.4), mesh(box(10, 2.6, 2.4), p.white, 0, 1.3, 3.6));
      for (const x of [-3.4, -0.6, 2.2]) add(mesh(box(2.2, 1.6, 1.8), p.pale, x, 3.4, 3.6));
      add(pegs([[-1, 8, 0.66], [2.8, 9.4, 0.62], [6.2, 11, 0.68], [9.8, 12, 0.46], [12, 13.6, 0.66]], p.figure));
      break;
    }
    case 'bus':
      add(bus(p));
      break;
    case 'shuttle': {
      // Short, the same at both ends, glass all round, no driver's cab, and a sensor on the roof.
      add(mesh(box(9.4, 5, 4.8), p.white, 0, 3.6, 0), mesh(box(8, 2.6, 4.96), p.glass, 0, 4.3, 0), mesh(box(9.6, 1.1, 4.9), p.strong, 0, 1.9, 0), mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.1, 8), p.figure, 0, 6.6, 0), mesh(new THREE.SphereGeometry(0.75, 8, 6), p.pale, 0, 7.6, 0));
      for (const x of [-3, 3]) for (const z of [-2.2, 2.2]) add(mesh(new THREE.CylinderGeometry(1, 1, 0.8, 10).rotateX(Math.PI / 2), p.figure, x, 1, z));
      g.scale.setScalar(1.35);
      break;
    }
    case 'school': {
      add(hut(p, 20, 7.6, 10, p.pale), mesh(box(6, 4, 6), p.white, 0, 11, 0), mesh(new THREE.ConeGeometry(5.2, 3, 4).rotateY(Math.PI / 4), p.strong, 0, 14.4, 0), mesh(new THREE.CircleGeometry(1.4, 16), p.strong, 0, 11.2, 3.1));
      break;
    }
    case 'nursery': {
      add(hut(p, 13, 5.4, 9, p.strong));
      add(mesh(box(2.4, 2.4, 2.4), p.pale, 9.4, 1.2, 6), mesh(box(2.4, 2.4, 2.4), p.strong, 12, 1.2, 6), mesh(new THREE.ConeGeometry(1.8, 2.4, 4), p.pale, 10.7, 3.6, 6), pegs([[-3, 8, 0.36], [0.6, 9, 0.4], [4, 7.8, 0.34]], p.figure));
      break;
    }
    case 'club': {
      add(canopy(p, 14, p.strong, 3.2), mesh(new THREE.CylinderGeometry(3, 3, 0.5, 18), p.white, 0, 2.6, 0), mesh(post(2.4, 0.6), p.figure, 0, 1.2, 0));
      add(pegs(Array.from({ length: 6 }, (_, i): [number, number, number] => [Math.cos(i * 1.05) * 5, Math.sin(i * 1.05) * 5, 0.6]), p.figure));
      break;
    }
    case 'clinic': {
      add(hut(p, 15, 8, 10, p.pale), mesh(plus(4.4), p.strong, 0, 12, 4));
      break;
    }
    case 'homes': {
      const { walls, roof } = building([[-9, -5.5], [9, -5.5], [9, 5.5], [-9, 5.5]], 17, 5);
      add(mesh(walls, wallPaint), mesh(roof, p.strong), mesh(box(19, 1, 12), p.strong, 0, 17.2, 0));
      for (const y of [4, 7, 10, 13]) add(mesh(box(6, 1.3, 1.6), p.pale, -4.4, y, 6.2), mesh(box(6, 1.3, 1.6), p.pale, 4.4, y, 6.2));
      break;
    }
    case 'works': {
      for (const [x, z] of [[-7, 3.6], [0, 3.6], [7, 3.6], [-7, -3.6], [7, -3.6]]) {
        add(mesh(box(5.6, 1.4, 0.5), p.strong, x, 3, z), mesh(box(1.6, 1.42, 0.54), p.white, x, 3, z));
        for (const s of [-2.2, 2.2]) add(mesh(post(3), p.figure, x + s, 1.5, z));
      }
      add(mesh(box(15, 0.5, 4), p.figure, 0, 0.3, 0), mesh(new THREE.CylinderGeometry(1, 1, 14, 12).rotateZ(Math.PI / 2), p.pale, 0, 1.4, 0), mesh(new THREE.ConeGeometry(3, 2.8, 9), p.figure, 11.6, 1.4, 1));
      break;
    }
    case 'cars': {
      [-22, -11, 0, 11, 22].forEach((x, i) => {
        const c = car([p.figure, p.strong, p.pale][i % 3], p);
        c.position.set(x, 0, i % 2 ? 2.4 : -2.4);
        c.rotation.y = i % 2 ? 0 : Math.PI;
        add(c);
      });
      break;
    }
    case 'flood': {
      const c = car(p.strong, p);
      c.position.set(6, -0.7, 1);
      c.rotation.set(0.05, 0.5, 0.04);
      add(c);
      break;
    }
    case 'cafe':
      add(cafe(p, [[-8.2, 1.4, 0.55], [-3.8, 1.8, 0.55], [-2.2, 3.8, 0.55], [2.2, 3.8, 0.55], [3.8, 1.8, 0.55], [8.2, 1.4, 0.55], [1, 6, 0.6]]));
      break;
    case 'quietcafe':
      add(cafe(p, [[-2.2, 3.8, 0.55]]));
      break;
    case 'hospital': {
      // Taller and wider than a clinic, with a sign on the roof and an ambulance at the door.
      add(mesh(box(19, 12, 9), p.white, -1, 6, -1), mesh(box(20, 0.8, 10), p.strong, -1, 12.4, -1), mesh(box(7, 0.6, 3), p.strong, -4, 3.8, 4.8), mesh(box(4, 3.4, 0.3), p.glass, -4, 1.7, 3.6));
      for (const y of [6, 9]) add(mesh(box(16, 1.3, 0.3), p.glass, -1, y, 3.6));
      add(mesh(box(6.4, 6.4, 0.5), p.white, -1, 16, 0), mesh(plus(5.4), p.strong, -1, 16, 0.6));
      add(mesh(box(5.4, 3.6, 3.6), p.white, 7.6, 2.5, 7.6), mesh(box(2.4, 2.4, 3.6), p.white, 11.5, 1.9, 7.6), mesh(box(7.9, 0.7, 3.7), p.strong, 8.8, 2.2, 7.6), mesh(box(1.4, 1, 3.7), p.glass, 11.8, 2.7, 7.6), mesh(box(1.8, 0.7, 1.2), p.strong, 7.6, 4.6, 7.6));
      for (const x of [6.4, 11.2]) add(mesh(new THREE.CylinderGeometry(0.8, 0.8, 4, 8).rotateX(Math.PI / 2), p.figure, x, 0.8, 7.6));
      break;
    }
    case 'playground': {
      // A slide, a swing with two seats and a sandpit.
      add(mesh(box(3.2, 0.5, 3.2), p.strong, -6.4, 4, -1), mesh(box(6.4, 0.4, 2), p.pale, -2.2, 2.2, -1));
      g.children[g.children.length - 1].rotation.z = -0.62;
      for (const x of [-7.6, -5.2]) for (const z of [-2.3, 0.3]) add(mesh(post(5.4, 0.22), p.figure, x, 2.7, z));
      add(mesh(box(8.6, 0.45, 0.45), p.strong, 4.2, 6.6, -1));
      for (const x of [0.2, 8.2]) for (const s of [-1, 1]) {
        const leg = mesh(post(7, 0.25), p.figure, x, 3.3, -1 + s * 1.3);
        leg.rotation.x = -s * 0.36;
        add(leg);
      }
      for (const x of [2.6, 5.8]) add(mesh(box(1.7, 0.3, 1), p.strong, x, 2.2, -1), mesh(post(4.4, 0.08), p.figure, x - 0.7, 4.4, -1), mesh(post(4.4, 0.08), p.figure, x + 0.7, 4.4, -1));
      add(mesh(new THREE.CylinderGeometry(3, 3, 0.5, 10), p.pale, 0, 0.25, 4), pegs([[-1, 4.2, 0.34], [1.4, 3.4, 0.3], [6.6, 3.6, 0.6]], p.figure));
      break;
    }
    case 'bikelane': {
      // A painted lane along the edge of the street, with two people on bicycles.
      add(mesh(box(28, 0.25, 3.2), p.strong, 0, 0.3, 0));
      for (let x = -12; x <= 12; x += 6) add(mesh(box(2.6, 0.1, 0.35), p.white, x, 0.48, 1.3));
      for (const x of [-6, 6]) {
        for (const w of [-1.7, 1.7]) add(mesh(new THREE.TorusGeometry(1.35, 0.25, 4, 10), p.figure, x + w, 1.9, 0));
        add(mesh(box(3.4, 0.35, 0.3), p.white, x, 2.6, 0), mesh(box(0.35, 1.6, 0.3), p.white, x + 1.7, 3, 0));
        const rider = pegs([[0, 0, 0.55]], p.figure);
        rider.position.set(x - 0.6, 2.2, 0);
        add(rider);
      }
      g.scale.setScalar(1.25);
      break;
    }
    case 'stock': {
      // A small shop, stacked water and boxes beside it, and people carrying some home.
      add(hut(p, 11, 5.6, 7, p.strong));
      for (const [x, y, z] of [[7.6, 0.9, 1], [9.9, 0.9, 1], [8.7, 2.7, 1], [7.6, 0.9, 3.6], [9.9, 0.9, 3.6]]) add(mesh(box(2, 1.6, 2), y > 1 ? p.glass : p.pale, x, y, z));
      for (const x of [-3, 2, 7]) add(mesh(box(1.8, 1.8, 1.8), p.pale, x + 1.5, 1.9, 8));
      add(pegs([[-3, 8, 0.64], [2, 8, 0.6], [7, 8, 0.66]], p.figure));
      break;
    }
    case 'potholes': {
      // Broken patches in the road, and the cones left beside them.
      for (const [x, z, r] of [[-8, 0.6, 2.2], [-2.6, -1.2, 1.5], [3, 0.9, 2.6], [8.4, -0.7, 1.7]]) {
        add(mesh(new THREE.CylinderGeometry(r, r, 0.3, 7).scale(1.25, 1, 0.8), p.figure, x, 0.25, z), mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.12, 5), p.white, x + 0.5, 0.45, z));
      }
      for (const x of [-11, -5, 6, 11]) add(mesh(new THREE.ConeGeometry(1.2, 4, 8), p.strong, x, 2.1, 2.4), mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.8, 8), p.white, x, 2.2, 2.4), mesh(box(2, 0.3, 2), p.figure, x, 0.15, 2.4));
      break;
    }
    case 'cellar': {
      // The way down into a basement: an open hatch in a low wall, and a sign that points down.
      add(mesh(box(8, 3, 6), p.white, 0, 1.5, -1), mesh(box(5, 0.4, 3.6), p.figure, 0, 3.15, -1));
      for (const s of [-1, 1]) {
        const door = mesh(box(0.5, 4, 3.8), p.strong, s * 3.2, 4.8, -1);
        door.rotation.z = -s * 0.4;
        add(door);
      }
      add(mesh(post(7, 0.35), p.figure, 7.4, 3.5, 2), mesh(box(3.8, 3.8, 0.6), p.strong, 7.4, 8.4, 2), mesh(new THREE.ConeGeometry(1.4, 1.8, 3).rotateZ(Math.PI), p.white, 7.4, 8, 2.5), mesh(box(0.7, 1.4, 0.3), p.white, 7.4, 9.3, 2.5));
      break;
    }
    case 'siren': {
      // A mast with horns, and the sound going out on both sides.
      add(mesh(post(15, 0.45), p.figure, 0, 7.5, 0), mesh(box(1.8, 1.8, 1.8), p.figure, 0, 15.4, 0));
      for (const s of [-1, 1]) {
        add(mesh(new THREE.ConeGeometry(2, 3.6, 10, 1, true).rotateZ(s * (Math.PI / 2)), p.strong, s * 2.4, 15.4, 0), mesh(new THREE.CircleGeometry(2, 10).rotateY(s * (Math.PI / 2)), p.white, s * 4.1, 15.4, 0));
        for (const r of [3, 5]) add(mesh(new THREE.TorusGeometry(r, 0.28, 4, 8, 1.3).rotateZ(s > 0 ? -0.65 : Math.PI - 0.65), p.white, s * 3.6, 15.4, 0));
      }
      add(mesh(box(2.6, 2.2, 2), p.strong, 0, 1.1, 0));
      break;
    }
    case 'solar':
    case 'trees':
      break;
  }
  return byColour(g);
}

/**
 * One mesh for each colour of a model. Each mesh is a draw call, twice with its shadow, and a full year has a dozen
 * objects: without this the newer ones would cost a phone more than the whole town.
 */
function byColour(model: THREE.Group): THREE.Group {
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const at = new THREE.Matrix4();
  // A size given to the whole model goes into the parts too: the scene sets the scale of what is returned.
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const own: THREE.BufferGeometry = o.geometry;
    const flat = own.index ? own.toNonIndexed() : own.clone();
    const list = parts.get(o.material as THREE.Material) ?? [];
    parts.set(o.material as THREE.Material, list);
    const copies = o instanceof THREE.InstancedMesh ? o.count : 1;
    for (let i = 0; i < copies; i++) {
      if (o instanceof THREE.InstancedMesh) o.getMatrixAt(i, at);
      else at.identity();
      list.push(flat.clone().applyMatrix4(at.premultiply(o.matrixWorld)));
    }
    flat.dispose();
    own.dispose();
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
  const out = new THREE.Group();
  for (const [material, list] of parts) {
    out.add(mesh(mergeGeometries(list), material));
    for (const g of list) g.dispose();
  }
  return out;
}

/** The tram stop: a platform beside its rails, an open shelter with a bench, and a post with a round sign that shows a tram. */
function tramModel(p: Paints): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(17, 0.7, 5), p.white, 0, 0.35, 0), mesh(box(8, 0.5, 4), p.strong, -2.4, 6, -0.2), mesh(box(7.4, 4.2, 0.3), p.glass, -2.4, 3.2, -2), mesh(box(5, 0.5, 1.2), p.figure, -2.4, 1.9, -1.2));
  for (const x of [-6, 1.2]) g.add(mesh(post(5.4, 0.3), p.figure, x, 3.2, 1.4));
  for (const z of [4, 6]) g.add(mesh(box(24, 0.35, 0.5), p.figure, 0, 0.3, z));
  for (let x = -10.5; x <= 10.5; x += 3) g.add(mesh(box(0.9, 0.2, 3.4), p.pale, x, 0.15, 5));
  g.add(mesh(post(9, 0.45), p.figure, 7, 4.5, 0.6), mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.7, 24).rotateX(Math.PI / 2), p.strong, 7, 10.8, 0.6));
  const tram = mergeGeometries([box(2.6, 2.1, 0.2), box(1.7, 0.25, 0.2).translate(0, 1.75, 0), box(0.25, 0.6, 0.2).translate(0, 1.35, 0)]);
  g.add(mesh(tram, p.white, 7, 10.5, 1.1), mesh(box(2, 0.7, 0.2), p.glass, 7, 10.9, 1.25));
  return g;
}

/** What stands at the stop of the neighbourhood. Always there, because it is. */
export const stopModel = (kind: 'metro' | 'tram', p: Paints): THREE.Group => (kind === 'metro' ? metroModel(p) : tramModel(p));

/** The metro station: a glass stair hall and a post with the sign. */
function metroModel(p: Paints): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(box(9, 4.6, 6), p.glass, 0, 2.3, 0), mesh(box(10.4, 0.8, 7.4), p.white, 0, 5, 0), mesh(post(9, 0.45), p.figure, 7.4, 4.5, 3), mesh(box(4, 4, 0.8), p.strong, 7.4, 10.4, 3));
  // The letter M, as four strokes.
  const m = mergeGeometries([box(0.55, 2.6, 0.2).translate(-1.1, 0, 0), box(0.55, 2.6, 0.2).translate(1.1, 0, 0), box(0.5, 1.9, 0.2).rotateZ(0.6).translate(-0.5, 0.35, 0), box(0.5, 1.9, 0.2).rotateZ(-0.6).translate(0.5, 0.35, 0)]);
  g.add(mesh(m, p.white, 7.4, 10.4, 3.5));
  return g;
}

export function treeGeometry(): THREE.BufferGeometry {
  const crown = new THREE.IcosahedronGeometry(4.2, 0).translate(0, 7.4, 0);
  const trunk = new THREE.CylinderGeometry(0.6, 0.7, 4, 5).toNonIndexed().translate(0, 2, 0);
  return mergeGeometries([crown, trunk]);
}

export function treeMesh(spots: P[], m: THREE.Material, size: [number, number]): THREE.InstancedMesh {
  const t = new THREE.InstancedMesh(treeGeometry(), m, Math.max(1, spots.length));
  const o = new THREE.Object3D();
  const next = repeatable(41);
  spots.forEach(([x, y], i) => {
    o.position.set(x, 0, -y);
    o.scale.setScalar(size[0] + next() * (size[1] - size[0]));
    o.rotation.y = next() * 6;
    o.updateMatrix();
    t.setMatrixAt(i, o.matrix);
  });
  t.count = spots.length;
  t.castShadow = true;
  return t;
}

/** Panels in rows on flat roofs, along the longest wall. */
export function panelMesh(roofs: { ring: P[]; height: number }[], m: THREE.Material, inside: (p: P, ring: P[]) => boolean): THREE.InstancedMesh {
  const spots: { p: P; h: number; turn: number }[] = [];
  for (const { ring, height } of roofs) {
    let [longest, turn] = [0, 0];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > longest) [longest, turn] = [l, Math.atan2(b[1] - a[1], b[0] - a[0])];
    });
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const local = ring.map(([x, y]) => [x * c + y * s, -x * s + y * c]);
    const [us, vs] = [local.map((q) => q[0]), local.map((q) => q[1])];
    for (let u = Math.min(...us) + 3.6; u < Math.max(...us); u += 6)
      for (let v = Math.min(...vs) + 3; v < Math.max(...vs); v += 4.6) {
        const at = (du: number, dv: number): P => [(u + du) * c - (v + dv) * s, (u + du) * s + (v + dv) * c];
        if ([[-2.8, -1.8], [2.8, 1.8], [2.8, -1.8], [-2.8, 1.8]].every(([a, b]) => inside(at(a, b), ring))) spots.push({ p: at(0, 0), h: height, turn });
      }
  }
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(5, 0.45, 3.2).rotateX(0.32), m, Math.max(1, spots.length));
  const o = new THREE.Object3D();
  spots.forEach(({ p, h, turn }, i) => {
    o.position.set(p[0], h + 1.1, -p[1]);
    o.rotation.y = turn;
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  });
  mesh.count = spots.length;
  mesh.castShadow = true;
  return mesh;
}
