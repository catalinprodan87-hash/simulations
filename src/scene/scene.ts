/*
 * The 3D neighbourhood. createScene builds the town once; draw() shows one year of one life on it. Nothing is drawn
 * while nothing changes: a frame is drawn only when draw(), a gesture or a movement that is still going asks for it,
 * and every movement ends by itself within five seconds.
 */
import * as THREE from 'three';
import type { Place } from '../data/schema';
import type { MapInput } from '../life/types';
import { between, flightTime, freeArea, isSame, keepInside, LENS, viewOf, type Size, type View } from './camera';
import { commute } from './describe';
import { building, dashedOutline, drawWindows, ground, laneMarks, ribbons, windowTexture } from './geometry';
import { figures, type Figure } from './household';
import { thingLabelId } from './items';
import { LABEL_HEIGHT, makePaints, mesh, paint, panelMesh, pegGeometry, stopModel, thingModel, treeMesh } from './objects';
import { INK, LOOKS, YOU, YOU_WALL, type Look } from './palette';
import { along, around, distance, inside, layOut, lineLength, nearer, parkTrees, part, puddle, readTown, VIEW_TURN, type Layout, type Mark, type P } from './plan';
import type { Insets, LifeMapProps } from './props';
import type { Standing } from './tap';

export type Anchor = { x: number; y: number; ahead: boolean };
export type Frame = { size: Size; insets: Insets; anchors: Map<string, Anchor>; /** Everyone at home, in pixels, and the box around them all. */ figures: Standing[]; people: { left: number; top: number; right: number; bottom: number } | null };

export type LifeScene = {
  draw(input: MapInput, focus: LifeMapProps['focus']): void;
  setInsets(insets: Insets): void;
  resize(): void;
  setStill(still: boolean): void;
  setDark(dark: boolean): void;
  /** Gestures: pixels moved, and a factor for closer (above 1) or further. */
  turnBy(dx: number, dy: number): void;
  moveBy(dx: number, dy: number): void;
  zoomBy(factor: number, smooth?: boolean): void;
  turnAround(): void;
  /** Whether this point of the picture, in pixels, shows the building the reader lives in. */
  homeAt(x: number, y: number): boolean;
  dispose(): void;
};

type Move = { from: number; length: number; step: (t: number) => void; casts: boolean };

const TREES = 1100;
/** The height of a grown-up on the map, in metres: large enough to be seen beside a block of flats. */
const TALL = 10.3;
/** The peg is drawn this much larger. */
const PEG = TALL / 8.95;
/** A lake within this many metres of the stop belongs in the wide view. */
const SHORE = 350;
/** Milliseconds between two frames that count as slow: under 22 pictures a second. */
const SLOW = 45;
const WARM = new THREE.Color('#ffb36b');
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Quick at first, then settling: for things that arrive. */
const arrive = (t: number) => 1 - (1 - t) ** 3;
const v3 = ([x, y]: P, h = 0) => new THREE.Vector3(x, h, -y);

function mixLook(a: Look, b: Look, t: number): Look {
  if (t <= 0) return a;
  const out = { ...a };
  for (const k of Object.keys(a) as (keyof Look)[]) {
    const [p, q] = [a[k], b[k]];
    if (typeof p === 'number' && typeof q === 'number') (out[k] as number) = p + (q - p) * t;
    else (out[k] as string) = `#${new THREE.Color(p).lerp(new THREE.Color(q), t).getHexString()}`;
  }
  return out;
}

export function createScene(canvas: HTMLCanvasElement, place: Place, options: { still: boolean; dark: boolean; onFrame: (f: Frame) => void; onError: (e: unknown) => void }): LifeScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  let { still, dark } = options;
  const town = readTown(place);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(LENS, 1, 10, 4000);
  scene.background = new THREE.Color();
  const fog = new THREE.Fog('#ffffff', 500, 1500);
  scene.fog = fog;

  // ------------------------------------------------------------ light
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const sun = new THREE.DirectionalLight('#ffffff', 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -270, right: 270, top: 270, bottom: -270, near: 10, far: 1400 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 1.1;
  sun.shadow.radius = 3;
  const sky = new THREE.HemisphereLight('#ffffff', '#cccccc', 1.5);
  scene.add(sun, sun.target, sky);

  // ------------------------------------------------------------ the town
  const lam = () => new THREE.MeshLambertMaterial();
  // The ground is drawn first and in order (land, parks, water, streets) without comparing heights, so it never flickers.
  const floor = () => Object.assign(new THREE.MeshLambertMaterial(), { depthTest: false, depthWrite: false });
  const plain = windowTexture();
  const lights = windowTexture();
  const unlit = windowTexture();
  const walls = () => new THREE.MeshLambertMaterial({ map: plain.texture, emissiveMap: lights.texture, emissive: '#ffffff' });
  const mat = { land: floor(), parks: floor(), water: floor(), roads: floor(), marks: floor(), wall: walls(), roof: lam(), home: walls(), homeRoof: lam(), left: new THREE.MeshLambertMaterial({ map: unlit.texture }), leftRoof: lam(), trees: new THREE.MeshLambertMaterial({ flatShading: true }) };
  const paints = makePaints();
  const you = new THREE.MeshBasicMaterial({ color: YOU });
  const youBody = new THREE.MeshLambertMaterial({ color: YOU, emissive: YOU, emissiveIntensity: 0.25 });
  const outlinePaint = new THREE.MeshBasicMaterial({ color: INK });

  const layer = (g: THREE.BufferGeometry, m: THREE.Material, order: number) => {
    const q = new THREE.Mesh(g, m);
    q.renderOrder = order;
    q.receiveShadow = true;
    q.frustumCulled = false;
    scene.add(q);
  };
  layer(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), mat.land, -5);
  layer(ground(place.parks), mat.parks, -4);
  layer(ground(place.water), mat.water, -3);
  layer(ribbons(place.roads), mat.roads, -2);
  layer(laneMarks(place.roads), mat.marks, -1);

  const buildings: THREE.Mesh[] = [];
  const solid = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const q = mesh(g, m);
    buildings.push(q);
    scene.add(q);
    return q;
  };
  const lake = [...place.water].sort((a, b) => b.length - a.length)[0] ?? [];
  const shore: Mark[] = [...lake].sort((a, b) => distance(a, place.stop.at) - distance(b, place.stop.at)).slice(0, 1).filter((p) => distance(p, place.stop.at) < SHORE).map((at) => ({ at }));
  const homeAt = new Set<number>(Object.values(place.homes));
  const blocks = place.buildings.map((b, i) => building(b.ring, b.height, i));
  const rest = blocks.filter((_, i) => !homeAt.has(i));
  const merged = (list: THREE.BufferGeometry[]) => {
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[] = [];
    for (const g of list) {
      const flat = g.index ? g.toNonIndexed() : g;
      pos.push(...(flat.attributes.position.array as Float32Array));
      nor.push(...(flat.attributes.normal.array as Float32Array));
      uv.push(...(flat.attributes.uv.array as Float32Array));
      if (flat !== g) flat.dispose();
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return out;
  };
  solid(merged(rest.map((b) => b.walls)), mat.wall);
  solid(merged(rest.map((b) => b.roof)), mat.roof);
  const homes = Object.fromEntries((Object.entries(place.homes) as [keyof Place['homes'], number][]).map(([spot, i]) => [spot, { walls: solid(blocks[i].walls, mat.wall), roof: solid(blocks[i].roof, mat.roof) }])) as Record<keyof Place['homes'], { walls: THREE.Mesh; roof: THREE.Mesh }>;
  const treeSpots = parkTrees(town, TREES);
  const trees = treeMesh(treeSpots, mat.trees, [0.7, 1.45]);
  const allTrees = trees.count;
  const standing = Float32Array.from(trees.instanceMatrix.array);
  const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);
  /** Park trees make room for the objects of the year. */
  function clearTrees(plan: Layout) {
    const as = new THREE.Matrix4();
    treeSpots.forEach((p, i) => trees.setMatrixAt(i, plan.hides(p) ? NOWHERE : as.fromArray(standing, i * 16)));
    trees.instanceMatrix.needsUpdate = true;
  }
  scene.add(trees);
  const stop = stopModel(place.stop.kind, paints);
  stop.position.copy(v3(place.stop.at));
  stop.rotation.y = VIEW_TURN;
  scene.add(stop);

  // ------------------------------------------------------------ what changes from year to year
  const life = new THREE.Group();
  const city = new THREE.Group();
  scene.add(life, city);
  /** Frees what a group holds, except the materials, which are shared and freed at the end. */
  const empty = (g: THREE.Object3D) => {
    g.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    g.clear();
  };

  let input: MapInput | null = null;
  let layout: Layout | null = null;
  let folk: Figure[] = [];
  let focus: LifeMapProps['focus'];
  let insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  let size: Size = { width: 1, height: 1 };
  let view: View = { x: 0, y: 0, far: 600, turn: VIEW_TURN, tilt: 0.72 };
  /** Set by a gesture: from then on the reader decides where the camera is, until the focus or the home changes. */
  let touched = false;
  const anchors = new Map<string, THREE.Vector3>();

  // ------------------------------------------------------------ drawing only when needed
  const moves = new Map<string, Move>();
  let asked = 0;
  let level = 0;
  let slow = 0;
  let lastFrame = 0;
  let over = false;
  let drawnLit = -1;
  let drawnLook = '';

  const ask = () => {
    if (!asked && !over) asked = requestAnimationFrame(frame);
  };
  /** Starts a movement; without motion it is at its end at once. */
  function move(id: string, seconds: number, step: (t: number) => void, casts = false) {
    if (still) {
      moves.delete(id);
      step(1);
      if (casts) renderer.shadowMap.needsUpdate = true;
    } else {
      step(0);
      moves.set(id, { from: performance.now(), length: seconds * 1000, step, casts });
    }
    ask();
  }

  let dusk = 0;
  function light() {
    if (!input) return;
    const { mood, tone } = input;
    const { day, night } = LOOKS[tone];
    // A blackout shows as an evening without lights; in dark mode it is night already.
    const base = dark ? 1 : mood.blackout ? 0.62 : 0;
    const t = Math.min(1, base + dusk * (dark ? 0 : 0.5));
    const look = mixLook(day, night, t);
    const lit = mood.blackout ? 0 : mood.lit;
    if (lit !== drawnLit || look.pane !== drawnLook) {
      // The pictures of windows are only redrawn when they differ, not on every frame of a changing light.
      if (lit !== drawnLit || !moves.has('dusk')) {
        drawWindows(plain.ctx, lights.ctx, look, lit);
        drawWindows(unlit.ctx, null, look, 0);
        plain.texture.needsUpdate = unlit.texture.needsUpdate = lights.texture.needsUpdate = true;
        [drawnLit, drawnLook] = [lit, look.pane];
      }
    }
    mat.land.color.set(look.ground);
    mat.parks.color.set(look.green);
    mat.water.color.set(look.water);
    mat.roads.color.set(look.road);
    mat.marks.color.set(look.road).lerp(new THREE.Color(look.shade), 0.75);
    mat.wall.color.set(look.wall);
    mat.roof.color.set(look.roof);
    mat.trees.color.set(look.tree);
    mat.left.color.set(look.wall).lerp(new THREE.Color(YOU_WALL), 0.35);
    mat.leftRoof.color.set(look.roof).lerp(new THREE.Color(YOU), 0.35);
    mat.home.color.set(YOU_WALL);
    mat.homeRoof.color.set(YOU);
    // The home stays recognisably yellow after dark.
    mat.homeRoof.emissive.set(YOU);
    mat.homeRoof.emissiveIntensity = 0.12 + t * 0.4;
    mat.wall.emissiveIntensity = mood.blackout ? 0 : look.glow;
    mat.home.emissiveIntensity = mood.blackout ? 0 : look.glow * 1.1;
    outlinePaint.color.set(look.outline);
    paint(paints, look, t);
    const air = (scene.background as THREE.Color).set(look.sky);
    if (mood.heat) air.lerp(WARM, dark ? 0.14 : 0.3);
    fog.color.copy(air);
    sun.color.set(look.sun);
    if (mood.heat) sun.color.lerp(WARM, 0.38);
    sun.intensity = look.sunPower * (mood.heat && !dark ? 1.12 : 1);
    sky.color.set('#ffffff');
    if (mood.heat) sky.color.lerp(WARM, 0.12);
    sky.groundColor.set(look.shade);
    sky.intensity = look.skyPower;
  }

  function placeCamera() {
    const { width, height } = size;
    const free = freeArea(size, insets);
    camera.aspect = width / height;
    camera.near = Math.max(5, view.far * 0.06);
    camera.far = view.far * 6 + 1200;
    // The point looked at sits in the middle of the part that nothing covers.
    camera.setViewOffset(width, height, width / 2 - (free.left + free.right) / 2, height / 2 - (free.top + free.bottom) / 2, width, height);
    const flat = Math.cos(view.tilt) * view.far;
    camera.position.set(view.x + Math.sin(view.turn) * flat, Math.sin(view.tilt) * view.far, -view.y + Math.cos(view.turn) * flat);
    camera.lookAt(view.x, 0, -view.y);
    camera.updateMatrixWorld();
    // Haze: clear air lets the far blocks stand out, thick dust swallows them. It goes with the distance of the view.
    const haze = input?.mood.haze ?? 0;
    fog.near = view.far * (1.25 - haze * 0.75);
    fog.far = view.far * (4.6 - haze * 3) + 260;
  }

  const point = new THREE.Vector3();
  function project(p: THREE.Vector3): Anchor {
    point.copy(p).project(camera);
    return { x: ((point.x + 1) / 2) * size.width, y: ((1 - point.y) / 2) * size.height, ahead: point.z < 1 };
  }

  function frame(now: number) {
    asked = 0;
    if (over) return;
    try {
      const gap = now - lastFrame;
      for (const [id, m] of [...moves]) {
        const t = Math.min(1, Math.max(0, (now - m.from) / m.length));
        if (t >= 1) moves.delete(id);
        m.step(t);
        if (m.casts) renderer.shadowMap.needsUpdate = true;
      }
      light();
      placeCamera();
      renderer.render(scene, camera);
      report();
      // Slow while something moves: first fewer pixels, then no shadows, then fewer trees. It never climbs back up.
      if (moves.size && lastFrame) {
        slow = gap > SLOW ? slow + 1 : Math.max(0, slow - 1);
        if (slow >= 10 && level < 3) {
          level++;
          slow = 0;
          lowerDetail();
        }
      }
      lastFrame = moves.size ? now : 0;
      if (moves.size) ask();
    } catch (e) {
      over = true;
      options.onError(e);
    }
  }

  function lowerDetail() {
    if (level >= 1) renderer.setPixelRatio(1);
    if (level >= 2) sun.castShadow = false;
    if (level >= 3) trees.count = Math.round(allTrees / 3);
    renderer.setSize(size.width, size.height, false);
  }

  function report() {
    const out = new Map<string, Anchor>();
    for (const [id, p] of anchors) out.set(id, project(p));
    const standing = folk.map((f): Standing => ({ id: f.id, foot: project(v3(f.at)), head: project(v3(f.at, f.size * TALL)) }));
    const xs = standing.flatMap((f) => [f.foot.x, f.head.x]);
    const ys = standing.flatMap((f) => [f.foot.y, f.head.y]);
    const wide = Math.max(0, ...standing.map((f) => Math.abs(f.foot.y - f.head.y) * 0.17));
    const people = standing.length ? { left: Math.min(...xs) - wide, right: Math.max(...xs) + wide, top: Math.min(...ys), bottom: Math.max(...ys) } : null;
    options.onFrame({ size, insets, anchors: out, figures: standing, people });
  }

  const byStop = (of: MapInput) => commute(of, place.stop.kind);

  // ------------------------------------------------------------ one year
  function drawLife(now: MapInput, plan: Layout, before: MapInput | null) {
    empty(life);
    const { view: v, without } = now;
    for (const [spot, h] of Object.entries(homes)) {
      const mine = spot === v.home.spot;
      h.walls.material = mine ? (v.abroad ? mat.left : mat.home) : mat.wall;
      h.roof.material = mine ? (v.abroad ? mat.leftRoof : mat.homeRoof) : mat.roof;
    }
    anchors.set('home', v3(plan.home.at, plan.home.height + 3));

    if (without && !without.abroad) {
      const b = town.homes[without.home.spot];
      life.add(new THREE.Mesh(dashedOutline(b.ring, b.height), outlinePaint));
      anchors.set('without', v3(b.mid, b.height + 3));
    }

    drawPeople(now, plan, before);

    // The way to work, or away.
    const start = v3(plan.home.at, plan.home.height);
    const way = byStop(now) ? v3(place.stop.at, 6) : v.abroad ? v3([plan.home.at[0] + 360, plan.home.at[1] + 210], 260) : null;
    if (way) {
      const top = start.clone().lerp(way, 0.5);
      top.y = Math.max(start.y, way.y) + (v.abroad ? 60 : 24);
      // It swings out to the right, so that it does not run over the people in front of the home.
      if (!v.abroad) top.add(new THREE.Vector3(Math.cos(VIEW_TURN), 0, -Math.sin(VIEW_TURN)).multiplyScalar(44));
      const curve = new THREE.QuadraticBezierCurve3(start, top, way);
      const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.62, 6), you);
      const total = line.geometry.index?.count ?? 0;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(2.3, 18, 14), you);
      life.add(line, dot);
      anchors.set(v.abroad ? 'abroad' : 'work', v.abroad ? curve.getPointAt(0.34) : v3(place.stop.at, 13));
      const fresh = !before || byStop(before) !== byStop(now) || before.view.abroad !== v.abroad || before.view.home.spot !== v.home.spot;
      // The line grows once; every year the dot goes there, and back home from work.
      move('way', v.abroad ? 2.6 : 4.4, (t) => {
        line.geometry.setDrawRange(0, fresh ? Math.ceil((total * Math.min(1, t * 2.2)) / 3) * 3 : total);
        const u = v.abroad ? arrive(t) : t < 0.5 ? smooth(t * 2) : 1 - smooth(t * 2 - 1) * 0.5;
        curve.getPointAt(Math.min(1, u), dot.position);
      });
    } else moves.delete('way');
  }

  /** You, and everyone who lives with you in one mesh. Whoever is new this year grows into place while the others make room. */
  function drawPeople(now: MapInput, plan: Layout, before: MapInput | null) {
    moves.delete('people');
    const last = folk;
    folk = figures(now.view, plan.people);
    if (!folk.length) return;
    const [me, ...others] = folk;
    const mine = mesh(pegGeometry(), youBody);
    mine.receiveShadow = false;
    life.add(mine);
    const rest = others.length ? new THREE.InstancedMesh(pegGeometry(), paints.figure, others.length) : null;
    if (rest) {
      rest.castShadow = true;
      // They move after they are made, so the bounds found at first would be wrong.
      rest.frustumCulled = false;
      life.add(rest);
    }
    const o = new THREE.Object3D();
    const stand = (f: Figure, t: number) => {
      const from = last.find((l) => l.id === f.id);
      const [a, b] = [from?.at ?? f.at, f.at];
      o.position.copy(v3([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]));
      o.scale.setScalar(PEG * (from ? from.size + (f.size - from.size) * t : f.size * (0.02 + 0.98 * t)));
      o.updateMatrix();
      return o;
    };
    const step = (t: number) => {
      const { position, scale } = stand(me, t);
      mine.position.copy(position);
      mine.scale.copy(scale);
      others.forEach((f, i) => rest?.setMatrixAt(i, stand(f, t).matrix));
      if (rest) rest.instanceMatrix.needsUpdate = true;
    };
    const stay = !!before && before.year !== now.year && !before.view.abroad && before.view.home.spot === now.view.home.spot;
    const changed = last.length !== folk.length || folk.some((f, i) => f.id !== last[i].id);
    if (stay && changed) move('people', 0.9, (t) => step(arrive(t)), true);
    else step(1);

    const r = Math.max(6, ...folk.map((f) => distance(f.at, plan.people) + 3.4));
    const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 1.8, 56).rotateX(-Math.PI / 2), you);
    ring.position.copy(v3(plan.people, 0.4));
    life.add(ring);
    for (const f of folk) anchors.set(f.id, v3(f.at, f.size * TALL + 1));
  }

  function drawCity(now: MapInput, plan: Layout, arriving: boolean) {
    empty(city);
    for (const id of [...moves.keys()]) if (id.startsWith('thing-')) moves.delete(id);
    for (const t of now.things) {
      const spot = plan.things.get(t.id);
      if (!spot) continue;
      const model = thingModel(t.kind, paints, mat.wall);
      model.position.copy(v3(spot.at));
      model.rotation.y = spot.turn;
      city.add(model);
      const id = thingLabelId(t.id);
      let high = LABEL_HEIGHT[t.kind];
      const showNew = arriving && t.isNew;

      if (t.kind === 'solar' && spot.buildings) {
        const roofs = spot.buildings.map((i) => place.buildings[i]);
        const panels = panelMesh(roofs, paints.glass, inside);
        city.add(panels);
        high += roofs[0]?.height ?? 0;
        if (showNew) move(id, 2.4, (k) => void (panels.count = Math.max(1, Math.round((panels.userData.all ??= panels.count) * smooth(k)))), true);
      } else if (t.kind === 'trees' && spot.many) {
        const row = treeMesh(spot.many, paints.tree, [0.95, 1.25]);
        city.add(row);
        if (showNew) move(id, 1.4, (k) => row.scale.set(1, 0.05 + 0.95 * arrive(k), 1), true);
      } else if (t.kind === 'flood' && spot.way) {
        const sheet = mesh(ground([puddle(spot.way.line, spot.way.width + 18)]).translate(0, 1, 0), paints.water);
        sheet.castShadow = false;
        city.add(sheet);
        if (showNew) move(id, 2, (k) => sheet.position.setY(-1.6 + 1.6 * smooth(k)));
      } else if ((t.kind === 'bus' || t.kind === 'shuttle') && spot.way) {
        const { line, stop } = spot.way;
        const from = Math.max(0, stop - 95);
        const road = part(line, from, Math.min(lineLength(line), stop + 1));
        const far = stop - from;
        move(id, 4.2, (k) => {
          const { at, turn } = along(road, far * arrive(k));
          model.position.copy(v3(at));
          model.rotation.y = turn;
        }, true);
      } else if (showNew) {
        move(id, 0.9, (k) => model.scale.setScalar(0.02 + 0.98 * arrive(k)), true);
      }
      anchors.set(id, v3(spot.at, high));
    }
  }

  // ------------------------------------------------------------ the camera
  function wished(): View {
    if (!layout || !input) return view;
    const { home, people, things } = layout;
    const { without } = input;
    if (typeof focus === 'object') {
      const spot = things.get(focus.thing);
      if (spot) return viewOf(spot.at, { across: 48, deep: 36 }, size, insets);
    }
    const wide = size.width - insets.left - insets.right >= 640;
    const marks: Mark[] = [home, { at: people }];
    // With two homes to show, people can stand at the near edge: the picture moves towards them, clear of the map credit.
    const both = !!without && !without.abroad && without.home.spot !== input.view.home.spot;
    if (without && !without.abroad) marks.push({ at: town.homes[without.home.spot].mid, height: town.homes[without.home.spot].height });
    // The wide view takes in the stop and the shore of a lake near it.
    if (focus === 'area') marks.push({ at: place.stop.at }, ...shore);
    const box = around(marks);
    // Near things look larger: in a deep picture what stands at its near edge needs more room in front. A shore gives that room.
    const front = focus === 'area' && !shore.length ? box.deep * 0.2 : 0;
    const at = both || front ? nearer(box.at, (both ? 12 : 0) + front) : box.at;
    return viewOf(at, { across: Math.max(wide ? 128 : 66, box.across + 30), deep: Math.max(wide ? 76 : 48, box.deep + 12 + front) }, size, insets);
  }
  function goThere(quick: boolean, longest = 2) {
    const [from, to] = [view, wished()];
    if (isSame(from, to)) return ask();
    if (quick || still) {
      moves.delete('camera');
      view = to;
      return ask();
    }
    move('camera', Math.min(longest, flightTime(from, to)), (t) => void (view = between(from, to, t)));
  }

  const setSun = (at: P) => {
    sun.target.position.copy(v3(at));
    sun.position.copy(v3([at[0] + 90, at[1] - 420], 560));
    sun.target.updateMatrixWorld();
  };

  const api: LifeScene = {
    draw(next, nextFocus) {
      const before = input;
      const moved = !before || before.view.home.spot !== next.view.home.spot || before.view.abroad !== next.view.abroad;
      const newYear = !!before && before.year !== next.year;
      const refocus = JSON.stringify(focus) !== JSON.stringify(nextFocus);
      input = next;
      focus = nextFocus;
      layout = layOut(town, next.view.home.spot, next.things);
      anchors.clear();
      setSun(layout.home.at);
      drawLife(next, layout, before);
      clearTrees(layout);
      drawCity(next, layout, newYear || !before);
      renderer.shadowMap.needsUpdate = true;
      // A year passes: the light goes down a little and comes back.
      if (newYear && !dark && !moves.has('dusk') && !still) move('dusk', 1.5, (t) => void (dusk = Math.sin(t * Math.PI) ** 2));
      if (moved || refocus) touched = false;
      if (!touched) goThere(!before);
      ask();
    },
    setInsets(next) {
      if (next.top === insets.top && next.right === insets.right && next.bottom === insets.bottom && next.left === insets.left) return;
      insets = next;
      if (!touched) goThere(!input, 0.5);
      ask();
    },
    resize() {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height || (width === size.width && height === size.height)) return;
      size = { width, height };
      // At most one and a half pixels per dot: sharper is not visible in soft shapes, and costs a phone its battery.
      renderer.setPixelRatio(level >= 1 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height, false);
      if (!touched) goThere(true);
      ask();
    },
    setStill(next) {
      still = next;
      if (!still) return;
      for (const m of moves.values()) m.step(1);
      moves.clear();
      renderer.shadowMap.needsUpdate = true;
      ask();
    },
    setDark(next) {
      if (dark === next) return;
      dark = next;
      ask();
    },
    turnBy(dx, dy) {
      touched = true;
      moves.delete('camera');
      view = keepInside({ ...view, turn: view.turn - dx * 0.006, tilt: view.tilt + dy * 0.005 });
      ask();
    },
    moveBy(dx, dy) {
      touched = true;
      moves.delete('camera');
      const metres = (2 * Math.tan((LENS * Math.PI) / 360) * view.far) / size.height;
      const [r, a] = [-dx * metres, (dy * metres) / Math.sin(view.tilt)];
      view = keepInside({ ...view, x: view.x + Math.cos(view.turn) * r - Math.sin(view.turn) * a, y: view.y + Math.sin(view.turn) * r + Math.cos(view.turn) * a });
      ask();
    },
    zoomBy(factor, calm = false) {
      touched = true;
      const [from, to] = [view, keepInside({ ...view, far: view.far / factor })];
      if (calm && !still) return move('camera', 0.35, (t) => void (view = between(from, to, t)));
      moves.delete('camera');
      view = to;
      ask();
    },
    turnAround() {
      touched = true;
      const [from, to] = [view, { ...view, turn: view.turn + Math.PI / 4 }];
      if (!still) return move('camera', 0.6, (t) => void (view = between(from, to, t)));
      view = to;
      ask();
    },
    homeAt(x, y) {
      const h = input && homes[input.view.home.spot];
      if (!h) return false;
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((2 * x) / size.width - 1, 1 - (2 * y) / size.height), camera);
      // The nearest building at that point: another one can stand in front.
      const [first] = ray.intersectObjects(buildings, false);
      return first?.object === h.walls || first?.object === h.roof;
    },
    dispose() {
      over = true;
      cancelAnimationFrame(asked);
      moves.clear();
      scene.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose();
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      for (const m of [...Object.values(mat), ...Object.values(paints), you, youBody, outlinePaint]) m.dispose();
      plain.texture.dispose();
      lights.texture.dispose();
      unlit.texture.dispose();
      sun.dispose();
      sky.dispose();
      // Browsers allow only a few 3D pictures at a time: give this one back now, unless it is gone already.
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
      renderer.dispose();
    },
  };
  return api;
}
