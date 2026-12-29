// The neighbourhood: real Titan buildings, streets and lake (OpenStreetMap), with this life and this future drawn on top.
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import city from './city.json';

const YOU = '#ffb21a';
const LOOK = {
  'ai-boom': { sky: '#cfd3fb', ground: '#e6e6f7', green: '#c9d6dc', water: '#9aa2ee', build: '#f4f4ff', roof: '#c9cbef', road: '#ffffff', tree: '#7fa592', night: '#1b1a4a' },
  fractured: { sky: '#f3cdbd', ground: '#f3e0d7', green: '#ddd3b2', water: '#c9a79c', build: '#fbeee8', roof: '#dcb3a3', road: '#fffaf7', tree: '#a39a5f', night: '#2c1720' },
  managed: { sky: '#c4ebe0', ground: '#dcefe8', green: '#b7dcbf', water: '#86cbbb', build: '#f6fdfa', roof: '#a9d4c7', road: '#ffffff', tree: '#4f9a6c', night: '#0f2f33' },
};
const HOMES = [82, 68, 79]; // where you start, the cheaper flat, the flat you buy: example buildings
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const mid = (r) => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
const near = (p) => Math.abs(p[0]) < 760 && Math.abs(p[1]) < 760;
const blocked = (p, d) => city.buildings.some((b) => [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d], [d, -d], [-d, d]].some(([x, y]) => inside([p[0] + x, p[1] + y], b.p))) || city.water.some((w) => inside(p, w.p));
const taken = [];
function spot(x, z, d = 9) { for (let r = 0; r < 140; r += 5) for (let a = 0; a < 6.28; a += 0.5) { const p = [x + r * Math.cos(a), z + r * Math.sin(a)]; if (!blocked(p, d) && !taken.some((t) => Math.hypot(t[0] - p[0], t[1] - p[1]) < d + 12)) { taken.push(p); return p; } } return [x, z]; }

function flat(list, y) { const g = list.filter((a) => a.p.some(near)).map((a) => { const s = new T.Shape(a.p.map(([x, z]) => new T.Vector2(x, -z))); s.holes = a.h.map((h) => new T.Path(h.map(([x, z]) => new T.Vector2(x, -z)))); const q = new T.ShapeGeometry(s); q.rotateX(-Math.PI / 2); q.translate(0, y, 0); return q; }); return mergeGeometries(g); }
function ribbon(lines, w, y) {
  const pos = [], idx = [];
  for (const l of lines) for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]]; if (!near(a) && !near(b)) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / L) * w / 2, nz = ((b[0] - a[0]) / L) * w / 2, ex = ((b[0] - a[0]) / L) * w * 0.3, ez = ((b[1] - a[1]) / L) * w * 0.3, n = pos.length / 3;
    pos.push(a[0] + nx - ex, y, a[1] + nz - ez, a[0] - nx - ex, y, a[1] - nz - ez, b[0] + nx + ex, y, b[1] + nz + ez, b[0] - nx + ex, y, b[1] - nz + ez); idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Walls and roof of one building; walls carry window-sized texture coordinates. */
function block(b) {
  const pos = [], uv = [], nor = []; const cw = T.ShapeUtils.area(b.p.map(([x, z]) => new T.Vector2(x, z))) > 0; const off = Math.floor(rnd() * 8) / 8;
  for (const [k, ring] of [b.p, ...b.h].entries()) { let run = 0; for (let i = 0; i < ring.length; i++) { let a = ring[i], c = ring[(i + 1) % ring.length]; const L = Math.hypot(c[0] - a[0], c[1] - a[1]); const flip = k ? !cw : cw; const u0 = run / 27 + off, u1 = (run + L) / 27 + off; run += L; let [A, B, UA, UB] = flip ? [c, a, u1, u0] : [a, c, u0, u1]; const n = [-(B[1] - A[1]) / L, 0, (B[0] - A[0]) / L]; const v = b.z / 24;
    for (const [q, y, U, V] of [[A, 0, UA, 0], [B, 0, UB, 0], [B, b.z, UB, v], [A, 0, UA, 0], [B, b.z, UB, v], [A, b.z, UA, v]]) { pos.push(q[0], y, q[1]); uv.push(U, V); nor.push(-n[0], 0, -n[2]); } } }
  const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); w.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); w.computeVertexNormals();
  const roof = flat([b], b.z + 0.02); return { w, roof };
}
function windows(lit) { // 8 x 8 windows; `lit` draws the lights only
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, 256, 256);
  let s = 3; const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { const on = r() < 0.5; g.fillStyle = lit ? (on ? ['#ffd88a', '#ffc45e', '#ffe9bf'][Math.floor(r() * 3)] : '#000') : '#a9acd0'; g.fillRect(x * 32 + 8, y * 32 + 9, 16, 15); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
const lam = (color, o = {}) => new T.MeshLambertMaterial({ color, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = true; return q; };
function person({ gender, age, shirt }) {
  const G = new T.Group(), skin = lam('#d9a07c'), hair = lam(age >= 62 ? '#d9d9e2' : age < 14 ? '#8a5a35' : '#3b2a26');
  G.add(mesh(new T.CylinderGeometry(gender === 'woman' ? 1.1 : 1.45, gender === 'woman' ? 2.1 : 1.35, 5.6, 14), lam(shirt), 0, 5.4, 0), mesh(new T.SphereGeometry(1.55, 18, 14), skin, 0, 9.8, 0));
  for (const x of [-0.65, 0.65]) G.add(mesh(new T.CylinderGeometry(0.5, 0.5, 3, 8), lam('#33315c'), x, 1.5, 0));
  const top = mesh(new T.SphereGeometry(1.72, 18, 12, 0, 6.3, 0, 1.55), hair, 0, 10, 0); top.rotation.x = -0.35; G.add(top);
  if (gender === 'woman') G.add(mesh(new T.CapsuleGeometry(1.25, 2, 4, 12), hair, 0, 9.1, -0.95)); if (gender === 'other') G.add(mesh(new T.SphereGeometry(1.3, 14, 10), hair, 0, 9.5, -0.85));
  const k = age < 18 ? 0.42 + (age / 18) * 0.52 : 1; G.scale.setScalar(k * 1.25); return G;
}
function pavilion(color, tent) { const G = new T.Group(); if (tent) { G.add(mesh(new T.ConeGeometry(11, 7, 4), lam(color), 0, 9.5, 0)); for (const [x, z] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) G.add(mesh(new T.CylinderGeometry(0.4, 0.4, 6, 6), lam('#fff'), x, 3, z)); } else { G.add(mesh(new T.BoxGeometry(17, 7, 12), lam('#fff'), 0, 3.5, 0), mesh(new T.BoxGeometry(19, 1.6, 14), lam(color), 0, 7.6, 0), mesh(new T.BoxGeometry(4, 4.4, 0.6), lam(color), 0, 2.2, 6.1)); } return G; }
function car(color, len) { const G = new T.Group(); G.add(mesh(new T.BoxGeometry(len, 4.4, 4), lam(color), 0, 3, 0), mesh(new T.BoxGeometry(len * 0.94, 1.7, 4.1), lam('#2b2950'), 0, 3.7, 0)); return G; }
const route = (pts) => { const c = new T.CurvePath(); for (let i = 1; i < pts.length; i++) c.add(new T.LineCurve3(new T.Vector3(pts[i - 1][0], 0, pts[i - 1][1]), new T.Vector3(pts[i][0], 0, pts[i][1]))); return c; };

export function makeScene(canvas, labels, onTap) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const S = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, 5, 4000), ctl = new OrbitControls(cam, canvas); 
  Object.assign(ctl, { enableDamping: !still, dampingFactor: 0.08, minDistance: 90, maxDistance: 780, maxPolarAngle: 1.32, minPolarAngle: 0.25 });
  S.fog = new T.Fog('#fff', 500, 1500); S.background = new T.Color('#fff');
  const sun = new T.DirectionalLight('#fff', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -380, right: 380, top: 380, bottom: -380, near: 10, far: 1600 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 1.2; const sky = new T.HemisphereLight('#fff', '#ccc', 1.5); S.add(sun, sun.target, sky);

  const M = { ground: lam('#fff'), green: lam('#fff'), water: new T.MeshPhongMaterial({ shininess: 90, specular: '#889' }), road: lam('#fff'), path: lam('#fff'), tram: lam('#8d8fb4'), roof: lam('#fff'), tree: lam('#fff', { flatShading: true }), wall: lam('#fff', { map: windows(false), emissiveMap: windows(true), emissive: '#fff', emissiveIntensity: 0 }), home: lam('#ffd27a', { map: windows(false), emissiveMap: windows(true), emissive: '#fff', emissiveIntensity: 0.4 }), homeRoof: lam(YOU) };
  const add = (g, m, shadow) => { const q = new T.Mesh(g, m); q.receiveShadow = true; q.castShadow = !!shadow; S.add(q); return q; };
  add(new T.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), M.ground);
  add(flat([...city.green, ...city.wood], 0.12), M.green); add(flat(city.water, 0.3), M.water);
  const by = (...c) => city.roads.filter((r) => c.includes(r.c)).map((r) => r.l);
  add(ribbon(by('path'), 2.4, 0.4), M.path); add(ribbon(by('service'), 5, 0.5), M.road); add(ribbon(by('minor'), 8, 0.6), M.road); add(ribbon(by('secondary', 'tertiary'), 14, 0.7), M.road); add(ribbon(city.tram, 1.6, 0.9), M.tram);
  const blocks = city.buildings.map(block); const rest = blocks.filter((_, i) => !HOMES.includes(i));
  add(mergeGeometries(rest.map((b) => b.w)), M.wall, true); add(mergeGeometries(rest.map((b) => b.roof)), M.roof, true);
  const homes = HOMES.map((i) => { const b = city.buildings[i], c = mid(b.p); const edge = new T.LineSegments(new T.EdgesGeometry(mergeGeometries([blocks[i].w, blocks[i].roof].map((g) => { const q = g.toNonIndexed ? (g.index ? g.toNonIndexed() : g.clone()) : g; q.deleteAttribute('uv'); return q; })), 40), new T.LineBasicMaterial({ color: '#1a1844', transparent: true, opacity: 0.55 })); edge.visible = false; S.add(edge); return { w: add(blocks[i].w, M.wall, true), r: add(blocks[i].roof, M.roof, true), c, h: b.z, edge }; });

  // trees
  const spots = []; for (const a of [...city.wood, ...city.green, ...city.green]) { const xs = a.p.map((p) => p[0]), zs = a.p.map((p) => p[1]); const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; const n = Math.min(26, ((x1 - x0) * (z1 - z0)) / 420); for (let i = 0; i < n; i++) { const p = [x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0)]; if (Math.hypot(...p) < 620 && inside(p, a.p) && !blocked(p, 3)) spots.push(p); } }
  const trees = (list) => { const g = mergeGeometries([new T.IcosahedronGeometry(4.2, 0).translate(0, 7.5, 0), new T.CylinderGeometry(0.6, 0.7, 4, 5).toNonIndexed().translate(0, 2, 0)]); const t = new T.InstancedMesh(g, M.tree, list.length), o = new T.Object3D(); list.forEach(([x, z], i) => { o.position.set(x, 0, z); o.scale.setScalar(0.65 + rnd() * 0.75); o.rotation.y = rnd() * 6; o.updateMatrix(); t.setMatrixAt(i, o.matrix); }); t.castShadow = true; S.add(t); return t; };
  trees(spots.slice(0, 900));
  const main = [[349, 361], [303, 106], [236, -265], [215, -279], [-334, -175]]; const roadLine = route(main); const avenue = []; for (let i = 2; i < 62; i++) { const p = roadLine.getPointAt(i / 64), q = roadLine.getTangentAt(i / 64); for (const s of [-12, 12]) avenue.push([p.x - q.z * s, p.z + q.x * s]); } const corridor = trees(avenue.filter((p) => !blocked(p, 2)));

  // things that move
  const buses = [0, 0.33, 0.68].map((o) => { const g = car('#8b8ea8', 15); S.add(g); return { g, o, line: roadLine, v: 0.02, y: 0.7 }; });
  const tramLine = route(city.tram[2].filter(near)); const tram = { g: car('#c7401f', 30), o: 0.3, line: tramLine, v: 0.014, y: 0.9 }; S.add(tram.g);
  const len = (l) => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0);
  const walks = by('path').filter((l) => len(l) > 45 && Math.hypot(l[0][0] + 18, l[0][1] + 100) < 230).sort((a, b) => len(b) - len(a)).slice(0, 14).map(route);
  const robots = walks.slice(0, 8).map((line, i) => { const g = new T.Group(); g.add(mesh(new T.BoxGeometry(4.4, 3.2, 3.2), lam('#4246d8'), 0, 2.4, 0), mesh(new T.CylinderGeometry(0.15, 0.15, 4, 5), lam('#1a1844'), -1.6, 5, 0), mesh(new T.SphereGeometry(0.7, 8, 8), lam('#ffb21a'), -1.6, 7, 0)); S.add(g); return { g, o: i / 8, line, v: 0.05, y: 0.4, back: true }; });
  const walkers = walks.map((line, i) => { const g = person({ gender: ['woman', 'man', 'other'][i % 3], age: 20 + i * 4, shirt: ['#7d80b8', '#a5a7cd', '#8d8fc4'][i % 3] }); g.scale.multiplyScalar(0.62); S.add(g); return { g, o: i * 0.17, line, v: 0.022, y: 0.4, back: true, turn: Math.PI / 2 }; });

  // things a future brings, at example spots
  const place = { shelter: spot(...city.metro, 8), cooling: spot(-95, -30), nursery: spot(60, 60), club: spot(-40, -175), food: spot(60, -95), school: spot(100, 105), clinic: spot(170, -60), cowork: spot(20, -200), office: spot(195, -120), march: spot(-150, -110, 14), solar: city.buildings[77] };
  // Example spots, near whichever home you live in: [to the right, further away] as the camera sees it.
  const OFF = { cooling: [-60, -26], nursery: [52, -22], club: [-54, 14], food: [50, 8], school: [-62, -14], clinic: [64, 18], cowork: [-50, 20], office: [40, 52], march: [-82, 34] };
  const spotsBy = HOMES.map((i) => { taken.length = 0; const c = mid(city.buildings[i].p); taken.push([c[0] + 16, c[1] + 26]); return Object.fromEntries(Object.entries(OFF).map(([id, [a, f]]) => [id, spot(c[0] + a * 0.81 - f * 0.585, c[1] - a * 0.585 - f * 0.81, id === 'march' ? 13 : 9)])); });
  const roofs = HOMES.map((i) => { const c = mid(city.buildings[i].p); return city.buildings.filter((b, k) => k % 3 === 0 && b.z >= 15 && !HOMES.includes(k)).map((b) => ({ c: mid(b.p), z: b.z })).sort((a, b) => Math.hypot(a.c[0] - c[0], a.c[1] - c[1]) - Math.hypot(b.c[0] - c[0], b.c[1] - c[1]))[0]; });
  const put = (id, g, turn = 0.4) => { g.position.set(place[id][0], 0.4, place[id][1]); g.rotation.y = turn; g.visible = false; S.add(g); return g; };
  const crowd = new T.Group(); for (let i = 0; i < 26; i++) { const p = person({ gender: ['woman', 'man'][i % 2], age: 18 + ((i * 13) % 50), shirt: ['#c7401f', '#4246d8', '#e2a33b', '#0d7f69'][i % 4] }); p.scale.multiplyScalar(0.62); p.position.set(((i % 7) - 3) * 5 + rnd() * 2, 0, (Math.floor(i / 7) - 1.5) * 6); crowd.add(p); }
  const props = { shelter: put('shelter', pavilion('#1a1844')), cooling: put('cooling', pavilion('#37b6d9', true)), nursery: put('nursery', pavilion('#f0a43a')), club: put('club', pavilion('#0d7f69', true)), food: put('food', pavilion('#c7401f', true)), school: put('school', pavilion('#8b8ea8')), clinic: put('clinic', pavilion('#3b9be0')), cowork: put('cowork', pavilion('#4246d8')), office: put('office', pavilion('#0d7f69')), march: put('march', crowd) };
  const panels = new T.InstancedMesh(new T.BoxGeometry(5, 0.5, 3), lam('#26357d'), 1400); { const o = new T.Object3D(); let n = 0; city.buildings.forEach((b, i) => { if (b.z < 15 || i % 3 || n > 1380) return; const xs = b.p.map((p) => p[0]), zs = b.p.map((p) => p[1]); for (let x = Math.min(...xs) + 4; x < Math.max(...xs); x += 7.5) for (let z = Math.min(...zs) + 3; z < Math.max(...zs); z += 6) if (n < 1400 && [[-3, -2], [3, 2], [3, -2], [-3, 2]].every(([a, c]) => inside([x + a, z + c], b.p))) { o.position.set(x, b.z + 1.3, z); o.rotation.x = 0.3; o.updateMatrix(); panels.setMatrixAt(n++, o.matrix); } }); panels.count = n; S.add(panels); }
  const flood = new T.Mesh(ribbon([main.slice(0, 5)], 26, 1.3), new T.MeshPhongMaterial({ color: '#7f96b8', transparent: true, opacity: 0.8, shininess: 100 })); S.add(flood);

  // you
  const me = new T.Group(); S.add(me); const ring = new T.Mesh(new T.RingGeometry(15, 18, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: YOU, transparent: true, opacity: 0.9 })); S.add(ring);
  const standAt = HOMES.map((i) => { const c = mid(city.buildings[i].p); return spot(c[0] + 16, c[1] + 26, 6); });
  let link = null, dot = mesh(new T.SphereGeometry(2.6, 16, 12), new T.MeshBasicMaterial({ color: YOU })), linkCurve = null; S.add(dot);

  const tags = new Map();
  function tag(id, at, text, o = {}) { let t = tags.get(id); if (!t) { t = { el: document.createElement(o.info ? 'button' : 'span') }; if (o.info) { t.el.type = 'button'; } labels.append(t.el); tags.set(id, t); } t.el.className = 'tag ' + (o.cls ?? ''); t.el.textContent = text; t.el.onclick = o.info ? () => onTap(o.info) : null; t.at = new T.Vector3(...at); t.rank = o.rank ?? 1; t.keep = true; }

  let look = LOOK['ai-boom'], phase = 0.2, from = null, glow = 1, dark = false, hot = false, pad = [0, 0], W = 1, H = 1, fly = null; const tone = new T.Color();
  function size() { W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return; R.setSize(W, H, false); cam.aspect = W / H; cam.setViewOffset(W, H, pad[0], pad[1], W, H); cam.updateProjectionMatrix(); }
  new ResizeObserver(size).observe(canvas); ctl.addEventListener('start', () => { fly = null; });

  function light() {
    const h = Math.sin(phase * Math.PI * 2), day = T.MathUtils.smoothstep(h, -0.15, 0.45); const a = phase * Math.PI * 2;
    sun.position.set(ctl.target.x + Math.cos(a) * 420, 130 + Math.max(0, h) * 420, ctl.target.z + 260); sun.target.position.copy(ctl.target);
    sun.intensity = 0.15 + day * 2.5; sun.color.set(hot ? '#ffcf8a' : '#fff1dc').lerp(new T.Color('#8fa0ff'), 1 - day); sky.intensity = 0.55 + day * 1.05; sky.color.set('#ffffff').lerp(new T.Color(look.night), (1 - day) * 0.5);
    tone.set(look.sky); if (hot) tone.lerp(new T.Color('#ffb36b'), 0.45); tone.lerp(new T.Color(look.night), 1 - day); S.background.copy(tone); S.fog.color.copy(tone);
    M.wall.emissiveIntensity = dark ? 0 : (0.06 + (1 - day) * 1.15) * glow; M.home.emissiveIntensity = 0.35 + (1 - day) * 1.1;
  }
  const clock = new T.Clock(); let time = 0, seen = 0, slow = 0.02, level = 0; const v3 = new T.Vector3();
  function frame() {
    const raw = Math.min(0.5, clock.getDelta()), dt = Math.min(0.05, raw); time += dt;
    if (from !== null) { from += dt / 1.5; phase = 0.2 + (from >= 1 ? 0 : from * from * (3 - 2 * from)); if (from >= 1) from = null; light(); }
    if (fly) { fly.t = Math.min(1, fly.t + dt / fly.d); const e = 1 - (1 - fly.t) ** 3; ctl.target.lerpVectors(fly.a, fly.b, e); cam.position.lerpVectors(fly.p, fly.q, e); if (fly.t >= 1) fly = null; }
    if (!still) for (const m of [...buses, tram, ...robots, ...walkers]) { if (!m.g.visible) continue; let u = (m.o + time * m.v) % (m.back ? 2 : 1); const rev = u > 1; if (rev) u = 2 - u; place3(m, u, rev); }
    if (linkCurve) dot.position.copy(linkCurve.getPointAt(still ? 0.5 : (Math.sin(time * 0.7) + 1) / 2));
    ring.scale.setScalar(still ? 1 : 1 + Math.sin(time * 2.4) * 0.06); me.children.forEach((p, i) => { p.position.y = still ? 0.4 : 0.4 + Math.abs(Math.sin(time * 2 + i)) * 0.5; });
    if (++seen > 40) { slow = slow * 0.95 + raw * 0.05; if (slow > 0.045 && seen > 100 && level < 2) { level++; seen = 0; slow = 0.02; if (level === 1) { R.setPixelRatio(1); size(); } else { sun.castShadow = false; } } }
    ctl.update(); R.render(S, cam); drawTags(); requestAnimationFrame(frame);
  }
  function place3(m, u, rev) { const p = m.line.getPointAt(u), t = m.line.getTangentAt(u); m.g.position.set(p.x, m.y, p.z); m.g.rotation.y = Math.atan2(-t.z, t.x) + (rev ? Math.PI : 0) + (m.turn ?? 0); }
  for (const m of [...buses, tram, ...robots, ...walkers]) place3(m, m.o % 1, false);
  function drawTags() {
    const used = []; for (const t of [...tags.values()].sort((a, b) => b.rank - a.rank)) { v3.copy(t.at).project(cam); const x = ((v3.x + 1) / 2) * W, y = ((1 - v3.y) / 2) * H; t.w ??= t.el.offsetWidth; t.h ??= t.el.offsetHeight; const a = area(), off = x < a[0] || x > a[2], cx = Math.max(a[0] + 4 + t.w / 2, Math.min(a[2] - 4 - t.w / 2, x)); const at = (dy) => [cx - t.w / 2, y - t.h + dy, cx + t.w / 2, y + dy]; const bad = (b) => b[1] < a[1] || b[3] > a[3] || used.some((u) => b[0] < u[2] + 4 && b[2] > u[0] - 4 && b[1] < u[3] + 4 && b[3] > u[1] - 4); const b = [0, -t.h - 8, -2 * t.h - 14, t.h + 34].map(at).find((q) => !bad(q)); const hide = v3.z > 1 || off || !b; t.el.style.visibility = hide ? 'hidden' : 'visible'; if (!hide) { used.push(b); t.el.style.transform = `translate(${b[0]}px,${b[1]}px)`; } }
  }
  let area = () => [0, 0, W, H];

  const api = {
    start() { size(); light(); frame(); }, area(f) { area = f; }, pad(x, y) { pad = [x, y]; size(); }, homes, cam, ctl, info: () => R.info.render,
    look(f) { look = LOOK[f]; for (const [k, c] of Object.entries({ ground: 'ground', green: 'green', water: 'water', road: 'road', path: 'road', roof: 'roof', wall: 'build', tree: 'tree' })) M[k].color.set(look[c]); light(); },
    view(place, far = 1, quick) { const c = homes[place].c, b = new T.Vector3(c[0] + 4, 12, c[1] + 14), k = 235 * far * (W < 768 ? 1.42 : 1.1), q = b.clone().add(new T.Vector3(0.62 * k, 0.86 * k, 0.86 * k)); if (quick || still) { ctl.target.copy(b); cam.position.copy(q); fly = null; light(); } else fly = { t: 0, d: far > 1.5 ? 2.2 : 2.6, a: ctl.target.clone(), b, p: cam.position.clone(), q }; },
    goto(at) { const b = new T.Vector3(at[0], 4, at[2]), q = b.clone().add(new T.Vector3(95, 150, 132)); fly = { t: 0, d: still ? 0.01 : 1.6, a: ctl.target.clone(), b, p: cam.position.clone(), q }; },
    sky() { const c = homes[0].c; ctl.target.set(c[0] - 60, 0, c[1]); cam.position.set(c[0] + 420, 560, c[1] + 620); light(); },
    dayPasses() { if (!still) from = 0; },
    /** Draw one year of one life in one future. */
    draw({ s, w, i, ghost, things, blackout, heat, workLabel }) {
      for (const t of tags.values()) t.keep = false; const has = Object.fromEntries(things.map((t) => [t.id, t]));
      glow = T.MathUtils.clamp(1.5 - w.v.energyPriceIndex[i] / 200, 0.45, 1.1); dark = blackout; hot = heat; const pm = w.v.airQualityPm25[i]; S.fog.near = 900 - pm * 38; S.fog.far = 2100 - pm * 60;
      homes.forEach((h, k) => { const mine = k === s.place && !s.abroad; h.w.material = mine ? M.home : M.wall; h.r.material = mine ? M.homeRoof : M.roof; h.edge.visible = !!ghost && ghost.place === k && (ghost.place !== s.place || s.abroad); if (h.edge.visible) tag('ghost', [h.c[0], h.h + 8, h.c[1]], s.abroad ? 'Your home, if you had stayed' : 'Home, without your changes', { cls: 'ghost', rank: 6 }); });
      me.clear(); const at = standAt[s.place]; const H0 = homes[s.place]; ring.visible = !s.abroad; ring.position.set(at[0], 1, at[1]);
      if (!s.abroad) { const c = s.who; const folk = [person({ gender: c.gender, age: s.age, shirt: YOU })]; if (s.partner) folk.push(person({ gender: 'other', age: s.age, shirt: '#e06a8c' })); s.kids.filter((k) => k < 20).forEach((k, j) => folk.push(person({ gender: ['other', 'woman', 'man'][j % 3], age: Math.max(1, k), shirt: ['#37b6d9', '#8fcf6a', '#b48ae8'][j % 3] }))); folk.forEach((p, j) => { p.position.set(at[0] + (j - (folk.length - 1) / 2) * 6.4, 0.4, at[1]); p.rotation.y = 0.62; me.add(p); }); tag('you', [at[0], 19, at[1]], `You, ${s.age}`, { cls: 'you', rank: 10 }); tag('home', [H0.c[0], H0.h + 9, H0.c[1]], 'Home', { cls: 'you', rank: 9 }); }
      const job = { retired: null, care: place.clinicReal, education: [80, 90], services: [45, -175], transport: [-190, -196], student: city.metro }[s.job]; const to = s.abroad ? [-620, -420] : s.out || s.remote || s.job === 'retired' ? null : job ?? city.metro;
      if (link) { S.remove(link); link.geometry.dispose(); link = null; linkCurve = null; } dot.visible = !!to;
      if (to) { const a = new T.Vector3(H0.c[0], H0.h, H0.c[1]), b = new T.Vector3(to[0], s.abroad ? 190 : 3, to[1]), m = a.clone().lerp(b, 0.5); m.y = Math.max(a.y, b.y) + (s.abroad ? 90 : 38); linkCurve = new T.QuadraticBezierCurve3(a, m, b); link = new T.Mesh(new T.TubeGeometry(linkCurve, 40, 0.8, 6), new T.MeshBasicMaterial({ color: YOU })); S.add(link); tag('work', s.abroad ? [-330, 170, -290] : [to[0], 14, to[1]], s.abroad ? 'You live abroad' : workLabel, { cls: 'you', rank: 8 }); }
      for (const [id, g] of Object.entries(props)) { g.visible = !!has[id]; const p = spotsBy[s.place][id]; if (p) { place[id] = p; g.position.set(p[0], 0.4, p[1]); } } panels.visible = !!has.solar; corridor.visible = !!has.trees; flood.visible = !!has.flood; robots.forEach((r) => { r.g.visible = !!has.robots; });
      const share = has.buses ? (has.buses.few ? 1 : 3) : 0; buses.forEach((b, k) => b.g.children[0].material.color.set(k < share ? '#0d9e82' : '#8b8ea8'));
      const pos = { solar: [roofs[s.place].c[0], roofs[s.place].z + 6, roofs[s.place].c[1]], trees: [270, 18, -80], flood: [262, 12, -120], robots: [walks[0].getPointAt(0.5).x, 12, walks[0].getPointAt(0.5).z], buses: [120, 14, -262] };
      for (const t of things) tag('t-' + t.id, (t.at = pos[t.id] ?? [place[t.id][0], t.id === 'march' ? 18 : 17, place[t.id][1]]), (t.isNew ? 'New: ' : '') + t.label, { info: t, cls: t.isNew ? 'new' : '', rank: t.isNew ? 7 : 2 });
      for (const [k, t] of tags) { t.w = t.h = undefined; if (!t.keep) { t.el.remove(); tags.delete(k); } } light();
    },
  };
  place.clinicReal = city.clinics.map((c) => c.p).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
  return api;
}
