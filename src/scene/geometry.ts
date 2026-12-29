/* Shapes of the town: ground, streets, walls and roofs as few large meshes. Place coordinates are x east, y north;
   in the scene x stays, height is y, and north is -z. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Look } from './palette';
import { along, distance, lineLength, repeatable, type P } from './plan';

export const STOREY = 3;
/** Windows across and up in one picture of windows. */
const PANES = 16;
const PANE_WIDTH = 3.4;

const flatShape = (ring: P[], y: number) => {
  const g = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, n]) => new THREE.Vector2(x, n))));
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
};

/** All parks, or all water, as one flat mesh; empty where a neighbourhood has none (Rahova has no water). */
export function ground(rings: P[][]): THREE.BufferGeometry {
  if (!rings.length) return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3));
  return mergeGeometries(rings.map((r) => flatShape(r, 0))) ?? new THREE.BufferGeometry();
}

/** Streets as flat bands, with round-looking corners because neighbouring pieces overlap a little. */
export function ribbons(lines: { line: P[]; width: number }[], y = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const { line, width } of lines)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const l = distance(a, b) || 1;
      const [dx, dy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const [nx, ny] = [(-dy * width) / 2, (dx * width) / 2];
      const [ex, ey] = [dx * width * 0.3, dy * width * 0.3];
      const n = pos.length / 3;
      for (const [p, s, e] of [[a, 1, -1], [a, -1, -1], [b, 1, 1], [b, -1, 1]] as const) pos.push(p[0] + nx * s + ex * e, y, -(p[1] + ny * s + ey * e));
      idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The dashed middle line of the wide streets. */
export function laneMarks(roads: { line: P[]; width: number }[]): THREE.BufferGeometry {
  const dashes: { line: P[]; width: number }[] = [];
  for (const { line, width } of roads) {
    if (width < 12) continue;
    for (let d = 4; d + 5 < lineLength(line); d += 13) dashes.push({ line: [along(line, d).at, along(line, d + 5).at], width: 0.7 });
  }
  return ribbons(dashes);
}

/** Walls and roof of one building. The walls carry coordinates for the picture of windows, one row to a storey. */
export function building(ring: P[], height: number, seed: number): { walls: THREE.BufferGeometry; roof: THREE.BufferGeometry } {
  const pos: number[] = [];
  const uv: number[] = [];
  const nor: number[] = [];
  const next = repeatable(seed + 3);
  const [u0, v0] = [Math.floor(next() * PANES) / PANES, Math.floor(next() * PANES) / PANES];
  const rows = Math.max(1, Math.round(height / STOREY)) / PANES;
  const turn = THREE.ShapeUtils.area(ring.map(([x, y]) => new THREE.Vector2(x, y))) > 0 ? 1 : -1;
  const line = turn > 0 ? ring : [...ring].reverse();
  let run = u0;
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length];
    const l = distance(a, b);
    if (l < 0.01) return;
    // Whole windows on every wall long enough for one; short ends stay blank.
    const wide = l < 2.4 ? 0 : Math.max(1, Math.round(l / PANE_WIDTH)) / PANES;
    const [nx, ny] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    for (const [p, h, s, t] of [[a, 0, 0, 0], [b, 0, 1, 0], [b, height, 1, 1], [a, 0, 0, 0], [b, height, 1, 1], [a, height, 0, 1]] as const) {
      pos.push(p[0], h, -p[1]);
      uv.push(run + wide * s, v0 + rows * t);
      nor.push(nx, 0, -ny);
    }
    run += wide;
  });
  const walls = new THREE.BufferGeometry();
  walls.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  walls.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  walls.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return { walls, roof: flatShape(ring, height + 0.02) };
}

/** The outline of a building as thin dashes that run along its edges, thick enough to read from afar. */
export function dashedOutline(ring: P[], height: number, dash = 4.2, gap = 3, thick = 0.75): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const from = new THREE.Vector3(1, 0, 0);
  const edge = (a: THREE.Vector3, b: THREE.Vector3) => {
    const l = a.distanceTo(b);
    const n = Math.max(1, Math.round((l + gap) / (dash + gap)));
    const step = (l + gap) / n;
    const dir = b.clone().sub(a).normalize();
    for (let i = 0; i < n; i++) {
      const g = new THREE.BoxGeometry(Math.max(0.6, step - gap), thick, thick);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(from, dir));
      const at = a.clone().addScaledVector(dir, i * step + (step - gap) / 2);
      parts.push(g.translate(at.x, at.y, at.z));
    }
  };
  // Small steps in the wall would turn into clutter: the outline skips corners that hardly turn or are close together.
  const corners = ring.filter((p, i) => distance(p, ring[(i + ring.length - 1) % ring.length]) > 4);
  const use = corners.length >= 3 ? corners : ring;
  use.forEach(([x, y], i) => {
    const [x2, y2] = use[(i + 1) % use.length];
    edge(new THREE.Vector3(x, height + 0.6, -y), new THREE.Vector3(x2, height + 0.6, -y2));
    edge(new THREE.Vector3(x, 0.6, -y), new THREE.Vector3(x2, 0.6, -y2));
    edge(new THREE.Vector3(x, 0.6, -y), new THREE.Vector3(x, height, -y));
  });
  return mergeGeometries(parts) ?? new THREE.BufferGeometry();
}

/** Pictures of windows: the plain one, and the one with only the lights. `lit` is the share with a light on. */
export function drawWindows(plain: CanvasRenderingContext2D, lights: CanvasRenderingContext2D | null, look: Look, lit: number) {
  const cell = plain.canvas.width / PANES;
  const next = repeatable(29);
  plain.fillStyle = '#ffffff';
  plain.fillRect(0, 0, plain.canvas.width, plain.canvas.height);
  if (lights) {
    lights.fillStyle = '#000000';
    lights.fillRect(0, 0, lights.canvas.width, lights.canvas.height);
  }
  for (let x = 0; x < PANES; x++)
    for (let y = 0; y < PANES; y++) {
      const on = next() < lit;
      const box = [x * cell + cell * 0.24, y * cell + cell * 0.26, cell * 0.52, cell * 0.5] as const;
      plain.fillStyle = on ? look.lamp : look.pane;
      plain.fillRect(...box);
      if (on && lights) {
        lights.fillStyle = look.lamp;
        lights.fillRect(...box);
      }
    }
}

export function windowTexture(size = 512): { texture: THREE.CanvasTexture; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser gave no canvas to draw windows on');
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, ctx };
}
