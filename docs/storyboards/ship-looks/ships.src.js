// The storyboard's ship concepts: drawings to choose from, not the game's models.
// Build: npx esbuild docs/storyboards/ship-looks/ships.src.js --bundle --minify --format=iife --outfile=docs/storyboards/ship-looks/ships.js
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 5;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Hull plates: seams, a few plates darker, rivets, streaks. */
function plates(cols, rows, base, dirt) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  const w = 512 / cols, h = 512 / rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const wide = rnd() < 0.25 ? 2 : 1, s = rnd();
    g.fillStyle = `rgba(${s > 0.5 ? '255,255,255' : '20,28,40'},${Math.abs(s - 0.5) * 0.28})`; g.fillRect(i * w, j * h, w * wide, h);
    g.strokeStyle = 'rgba(15,20,28,.5)'; g.lineWidth = 2; g.strokeRect(i * w, j * h, w * wide, h);
    g.fillStyle = 'rgba(15,20,28,.35)'; for (const [x, y] of [[6, 6], [w - 6, 6], [6, h - 6], [w - 6, h - 6]]) g.fillRect(i * w + x - 1, j * h + y - 1, 2.5, 2.5);
    if (rnd() < dirt) { const q = g.createLinearGradient(0, j * h, 0, j * h + h * 1.6); q.addColorStop(0, 'rgba(40,30,20,.35)'); q.addColorStop(1, 'rgba(40,30,20,0)'); g.fillStyle = q; g.fillRect(i * w + rnd() * w * 0.6, j * h, w * 0.3, h * 1.6); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function foilMap() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { const x = rnd() * 256, y = rnd() * 256, r = 8 + rnd() * 26, a = rnd() * 6; g.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 255 : 0},0,.1)`; g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.14)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a + 1) * r, y + Math.sin(a + 1) * r); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t;
}
function stripes(a, b) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); g.fillStyle = b;
  for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * 64, 128); g.lineTo(i * 64 + 32, 128); g.lineTo(i * 64 + 160, 0); g.lineTo(i * 64 + 128, 0); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const std = (color, metalness, roughness, more = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, side: THREE.DoubleSide, ...more });
const glow = (color, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });
let PAINTS;
const paints = () => (PAINTS ??= {
  A: { hull: std(0xffffff, 0.1, 0.55, { map: plates(8, 6, '#e9ebee', 0.06) }), second: std(0xffffff, 0.1, 0.7, { map: plates(8, 6, '#59616d', 0.05) }), dark: std(0x23272e, 0.3, 0.6), steel: std(0x9aa2ad, 0.8, 0.35), foil: std(0xe0a83c, 0.95, 0.32, { bumpMap: foilMap(), bumpScale: 4 }), accent: std(0xe8682a, 0.1, 0.5), glass: std(0x0b1520, 0.9, 0.08), lamp: glow(0xffd9a0), engine: glow(0x8fd8ff, 1.4), hazard: std(0xffffff, 0.1, 0.6, { map: stripes('#e8b52a', '#1b1d21') }) },
  B: { hull: std(0xf4f6fa, 0.35, 0.2), second: std(0x1c222d, 0.6, 0.25), dark: std(0x11151c, 0.6, 0.3), steel: std(0xb8c2d0, 0.9, 0.2), foil: std(0x2b3442, 0.8, 0.25), accent: std(0x2a6cff, 0.4, 0.25), glass: std(0x05080e, 1, 0.03), lamp: glow(0x59e4ff, 1.8), engine: glow(0x59c8ff, 1.8), hazard: std(0x2a6cff, 0.4, 0.3) },
  C: { hull: std(0xffffff, 0.35, 0.6, { map: plates(6, 5, '#d39a2c', 0.4) }), second: std(0xffffff, 0.4, 0.65, { map: plates(6, 5, '#4a4f4c', 0.4) }), dark: std(0x1d1f21, 0.4, 0.7), steel: std(0x7e8488, 0.85, 0.45), foil: std(0x5d625f, 0.7, 0.5), accent: std(0xb23a22, 0.2, 0.6), glass: std(0x120f08, 0.9, 0.12), lamp: glow(0xffb347), engine: glow(0xff9a4a, 1.5), hazard: std(0xffffff, 0.2, 0.7, { map: stripes('#e8b52a', '#1b1d21') }) },
});

/** Pieces, put together by paint. */
class Kit {
  constructor() { this.g = new THREE.Group(); this.bits = new Map(); this.stack = [new THREE.Matrix4()]; }
  get m() { return this.stack[this.stack.length - 1]; }
  at(p, r, f, s = 1) { const o = new THREE.Object3D(); o.position.set(...p); o.rotation.set(...(r ?? [0, 0, 0])); Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s); o.updateMatrix(); this.stack.push(this.m.clone().multiply(o.matrix)); f(); this.stack.pop(); return this; }
  round(n, f, off = 0) { for (let i = 0; i < n; i++) this.at([0, 0, 0], [0, off + (i / n) * TAU, 0], () => f(i)); }
  both(f) { f(1); this.at([0, 0, 0], null, () => f(-1), [-1, 1, 1]); }
  geo(g, paint) { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.applyMatrix4(this.m); const l = this.bits.get(paint) ?? []; l.push(g); this.bits.set(paint, l); }
  put(g, paint, p = [0, 0, 0], r) { this.at(p, r, () => this.geo(g, paint)); }
  box(w, h, d, paint, p, r, bevel = 0.06) { const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(bevel, w / 2.1, h / 2.1, d / 2.1)), u = g.attributes.uv; if (!paint.userData.whole) for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.34, u.getY(i) * 0.34); this.put(g, paint, p, r); }
  cyl(r1, r0, h, paint, p, r, n = 32, open = false) { this.put(new THREE.CylinderGeometry(r1, r0, h, n, 1, open), paint, p, r); }
  turn(pts, paint, p, r, n = 48) { this.put(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), paint, p, r); }
  ball(r, paint, p, s = [1, 1, 1]) { this.at(p, null, () => this.geo(new THREE.SphereGeometry(r, 32, 20), paint), s); }
  ring(R, t, paint, p, r = [Math.PI / 2, 0, 0], n = 64) { this.put(new THREE.TorusGeometry(R, t, 10, n), paint, p, r); }
  rod(a, b, w, paint, n = 10) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(w, w, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const q = a.clone().add(b).multiplyScalar(0.5); this.put(g, paint, [q.x, q.y, q.z]); }
  /** A flat outline (x, y) given a thickness along z. */
  slab(pts, t, paint, p, r, bevel = 0.04) { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }); g.translate(0, 0, -t / 2); this.put(g, paint, p, r); }
  bell(r, h, P, p, rot, lit = true) { this.at(p, rot, () => { this.turn([[r * 0.35, 0], [r * 0.45, -h * 0.25], [r * 0.75, -h * 0.65], [r, -h], [r * 0.94, -h], [r * 0.4, -h * 0.25]], P.dark); this.ring(r * 0.98, r * 0.05, P.steel, [0, -h, 0]); this.ring(r * 0.62, r * 0.035, P.steel, [0, -h * 0.5, 0]); this.cyl(r * 0.42, r * 0.5, h * 0.3, P.steel, [0, h * 0.12, 0]); if (lit) this.put(new THREE.CircleGeometry(r * 0.62, 24), P.engine, [0, -h * 0.55, 0], [Math.PI / 2, 0, 0]); }); }
  quad(P, p, r) { this.at(p, r, () => { this.box(0.2, 0.2, 0.2, P.second); for (const [x, y, a] of [[0, 0.17, 0], [0, -0.17, Math.PI], [0.17, 0, -Math.PI / 2], [-0.17, 0, Math.PI / 2]]) this.cyl(0.075, 0.03, 0.14, P.dark, [x, y, 0.02], [0, 0, a], 12); }); }
  dish(R, P, p, r) { this.at(p, r, () => { this.turn([[0.01, 0], [R * 0.5, R * 0.1], [R, R * 0.42]], P.hull); this.rod(V(0, 0, 0), V(0, R * 0.7, 0), R * 0.03, P.steel); this.ball(R * 0.08, P.accent, [0, R * 0.7, 0]); this.rod(V(0, 0, 0), V(0, -R * 0.7, 0), R * 0.07, P.steel); }); }
  done() { for (const [paint, l] of this.bits) this.g.add(new THREE.Mesh(mergeGeometries(l), paint)); this.g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); return this.g; }
}
/** Four legs with a shock strut, two braces and a dished foot. */
function legs(k, P, { out, up, foot, w = 0.08, off = Math.PI / 4, shape = 'truss', from = [out, up - 0.55] }) {
  k.round(4, () => {
    const a = V(0, up, out), b = V(0, 0.16, foot);
    if (shape === 'blade') { k.slab([[out - 0.1, up + 0.35], [out + 0.25, up + 0.3], [foot + 0.12, 0.2], [foot - 0.12, 0.2], [out - 0.1, up - 0.45]], w, P.hull, [0, 0, 0], [0, -Math.PI / 2, 0]); k.slab([[out + 0.1, up + 0.1], [out + 0.22, up + 0.08], [foot, 0.5], [foot - 0.06, 0.5]], w * 1.5, P.lamp, [0, 0, 0], [0, -Math.PI / 2, 0], 0.005); }
    else {
      const m = a.clone().lerp(b, 0.52); k.rod(a, m, w * 1.5, shape === 'heavy' ? P.hull : P.steel, 14); k.rod(m, b, w * 0.85, P.steel, 14); k.ring(w * 1.55, w * 0.3, P.accent, [m.x, m.y, m.z], [Math.PI / 2 + Math.atan2(foot - out, up), 0, 0], 20);
      for (const s of [-1, 1]) k.rod(V(s * from[0] * 0.42, from[1], from[0] * 0.86), a.clone().lerp(b, 0.7), w * 0.6, P.dark, 8);
    }
    k.turn([[0.01, 0], [w * 5, 0.02], [w * 5.4, 0.1], [w * 2, 0.16], [0.01, 0.2]], shape === 'blade' ? P.second : P.steel, [0, 0, foot]);
  }, off);
}
const ladder = (k, P, z0, y0, z1, y1, w = 0.24) => { for (const s of [-1, 1]) k.rod(V(s * w, y0, z0), V(s * w, y1, z1), 0.025, P.steel, 6); const n = Math.round((y1 - y0) / 0.28); for (let i = 1; i < n; i++) k.rod(V(-w, y0 + ((y1 - y0) * i) / n, z0 + ((z1 - z0) * i) / n), V(w, y0 + ((y1 - y0) * i) / n, z0 + ((z1 - z0) * i) / n), 0.022, P.steel, 6); };

/** The mule's working parts, the same on every look: two tracks, two climbing arms ahead, an open bed with a load. She looks along +z. */
function mulePart(k, P, { round = false, cover = null, rim = P.steel, arm = P.dark } = {}) {
  const belt = (l, h, w, paint, p) => { const c = []; for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 12, s = i <= 12 ? 1 : -1; c.push([s * (l - h) / 2 + Math.cos(a) * h / 2, Math.sin(a) * h / 2]); } k.slab(c, w, paint, p, [0, Math.PI / 2, 0], 0.012); };
  for (const x of [-0.53, 0.53]) {
    belt(2, 0.42, 0.32, P.dark, [x, 0.23, 0]);
    for (let i = 0; i < 30; i++) { const t = i / 30 * (2 * 1.58 + Math.PI * 0.43), r = 0.215; let z, y, a; if (t < 1.58) { z = -0.79 + t; y = r; a = 0; } else if (t < 1.58 + Math.PI * r) { a = (t - 1.58) / r; z = 0.79 + Math.sin(a) * r; y = Math.cos(a) * r; } else if (t < 3.16 + Math.PI * r) { z = 0.79 - (t - 1.58 - Math.PI * r); y = -r; a = Math.PI; } else { a = Math.PI + (t - 3.16 - Math.PI * r) / r; z = -0.79 + Math.sin(a) * r; y = Math.cos(a) * r; } k.box(0.36, 0.035, 0.05, P.steel, [x, 0.235 + y, z], [a, 0, 0], 0.008); }
    const out = x > 0 ? 1 : -1; for (let i = 0; i < 4; i++) { const z = -0.7 + i * 0.467; k.cyl(0.15, 0.15, 0.07, rim, [x + out * 0.18, 0.21, z], [0, 0, Math.PI / 2], round ? 32 : 10); k.cyl(0.06, 0.06, 0.09, P.accent, [x + out * 0.185, 0.21, z], [0, 0, Math.PI / 2], 16); }
    if (cover) cover(x, out);
    k.at([x + out * 0.28, 0.19, 0.7], [-0.24, 0, 0], () => { belt(1.05, 0.2, 0.12, arm, [0, 0, 0.42]); k.cyl(0.075, 0.075, 0.15, P.steel, [0, 0, 0.85], [0, 0, Math.PI / 2], 20); k.cyl(0.085, 0.085, 0.15, P.accent, [0, 0, 0], [0, 0, Math.PI / 2], 20); });
  }
  const ores = [0xb06a3a, 0x7f8fa6, 0xc9a24a, 0x6d5a86].map((c) => std(c, 0.2, 0.8, { flatShading: true })); for (let i = 0; i < 9; i++) k.box(0.33, 0.33, 0.33, ores[(i * 3) % 4], [((i % 3) - 1) * 0.37, 0.83 + (i > 5 ? 0.3 : 0), -0.62 + Math.floor((i % 6) / 3) * 0.42 + (i > 5 ? 0.2 : 0)], [0, (i * 0.7) % 0.3, 0], 0.03);
}
const SHIPS = {
  /** The mule of an expedition: white plates, gold foil, a mast with two eyes. */
  muleA() {
    const k = new Kit(), P = paints().A;
    mulePart(k, P, { cover: (x, o) => { k.box(0.4, 0.05, 1.7, P.hull, [x, 0.5, -0.05], null, 0.02); k.box(0.02, 0.07, 1.4, P.accent, [x + o * 0.2, 0.5, -0.05], null, 0.005); } });
    k.box(0.72, 0.28, 1.75, P.foil, [0, 0.4, 0], null, 0.05); k.box(1.32, 0.06, 1.5, P.second, [0, 0.6, -0.25], null, 0.02);
    for (const x of [-1, 1]) { k.box(0.05, 0.3, 1.5, P.hull, [x * 0.65, 0.78, -0.25], null, 0.02); for (const z of [-0.95, -0.25, 0.45]) k.rod(V(x * 0.69, 0.6, z), V(x * 0.69, 1.0, z), 0.022, P.steel); k.rod(V(x * 0.69, 1.0, -0.95), V(x * 0.69, 1.0, 0.45), 0.022, P.steel); }
    k.box(1.32, 0.3, 0.05, P.hull, [0, 0.78, -1.0], null, 0.02); k.box(1.32, 0.36, 0.06, P.hull, [0, 0.8, 0.5], null, 0.02); k.box(0.95, 0.3, 0.4, P.hull, [0, 0.74, 0.74], [0.12, 0, 0], 0.08); k.box(0.7, 0.1, 0.03, P.glass, [0, 0.78, 0.95], [0.12, 0, 0], 0.02);
    for (const x of [-0.36, 0.36]) k.cyl(0.055, 0.055, 0.05, P.lamp, [x, 0.66, 0.95], [Math.PI / 2, 0, 0], 20); k.rod(V(0.3, 0.88, 0.7), V(0.3, 1.45, 0.7), 0.03, P.steel); k.box(0.34, 0.16, 0.16, P.hull, [0.3, 1.5, 0.72], null, 0.04); for (const x of [0.2, 0.4]) { k.cyl(0.055, 0.055, 0.06, P.second, [x, 1.5, 0.82], [Math.PI / 2, 0, 0], 24); k.cyl(0.035, 0.035, 0.065, P.glass, [x, 1.5, 0.825], [Math.PI / 2, 0, 0], 24); }
    k.dish(0.17, P, [-0.36, 1.1, 0.68], [-0.5, 0, 0.3]); k.box(0.36, 0.02, 0.26, P.accent, [-0.1, 0.91, 0.72], [0.12, 0, 0], 0.008); return k.done();
  },
  /** A pearl shell with a face of light; the tracks run half hidden. */
  muleB() {
    const k = new Kit(), P = paints().B;
    const shell = [[-1.04, 0.34], [-1.0, 0.6], [0.55, 0.62], [0.95, 0.5], [1.06, 0.3], [0.9, 0.3], [0.7, 0.42], [-0.75, 0.42], [-0.95, 0.3]];
    mulePart(k, P, { round: true, rim: P.second, cover: (x, o) => { k.slab(shell.map(([z, y]) => [-z, y]), 0.36, P.hull, [x, 0, 0], [0, Math.PI / 2, 0], 0.03); k.box(0.012, 0.018, 1.5, P.lamp, [x + o * 0.215, 0.53, -0.2], null, 0.004); } });
    k.box(0.72, 0.26, 1.8, P.second, [0, 0.42, 0], null, 0.1); k.box(1.36, 0.07, 1.5, P.second, [0, 0.62, -0.25], null, 0.03);
    for (const x of [-1, 1]) { k.box(0.07, 0.3, 1.5, P.hull, [x * 0.66, 0.78, -0.25], [0, 0, x * -0.12], 0.034); k.box(0.02, 0.014, 1.4, P.lamp, [x * 0.68, 0.94, -0.25], null, 0.005); } k.box(1.36, 0.3, 0.07, P.hull, [0, 0.78, -1.0], [0.12, 0, 0], 0.034);
    k.ball(0.5, P.hull, [0, 0.72, 0.62], [1.32, 0.62, 0.66]); k.ball(0.44, P.glass, [0, 0.76, 0.76], [1.2, 0.42, 0.52]); k.box(0.34, 0.022, 0.03, P.lamp, [-0.0, 0.78, 0.99], null, 0.01); for (const x of [-0.24, 0.24]) k.ball(0.035, P.lamp, [x, 0.78, 0.965]); k.rod(V(0.42, 0.95, 0.5), V(0.48, 1.25, 0.42), 0.012, P.steel); k.ball(0.028, P.lamp, [0.48, 1.26, 0.42]); return k.done();
  },
  /** A worn yellow machine: armour, a roll cage, two big lamps, hydraulics. */
  muleC() {
    const k = new Kit(), P = paints().C;
    mulePart(k, P, { rim: P.hull, cover: (x, o) => { k.box(0.42, 0.07, 1.95, P.hull, [x, 0.5, 0], null, 0.02); k.box(0.42, 0.24, 0.05, P.hazard, [x, 0.4, -1.03], [0.2, 0, 0], 0.015); } });
    k.box(0.72, 0.32, 1.85, P.second, [0, 0.4, 0], null, 0.05); k.box(1.36, 0.08, 1.5, P.second, [0, 0.6, -0.25], null, 0.02);
    for (const x of [-1, 1]) { k.box(0.08, 0.32, 1.5, P.hull, [x * 0.66, 0.78, -0.25], null, 0.015); for (const z of [-0.8, -0.43, -0.07, 0.3]) k.box(0.12, 0.34, 0.06, P.second, [x * 0.67, 0.78, z], null, 0.012); k.rod(V(x * 0.6, 0.6, 0.55), V(x * 0.5, 1.42, 0.42), 0.035, P.steel); k.rod(V(x * 0.5, 1.42, 0.42), V(x * 0.62, 0.92, -0.4), 0.03, P.steel); k.rod(V(x * 0.42, 0.55, 0.72), V(x * 0.72, 0.36, 1.12), 0.035, P.steel); k.cyl(0.05, 0.05, 0.2, P.dark, [x * 0.5, 0.5, 0.82], [1.0, 0, x * 0.5], 14); k.box(0.24, 0.19, 0.12, P.dark, [x * 0.33, 1.46, 0.46], null, 0.03); k.box(0.18, 0.13, 0.03, P.lamp, [x * 0.33, 1.46, 0.53], null, 0.01); }
    k.rod(V(-0.5, 1.42, 0.42), V(0.5, 1.42, 0.42), 0.035, P.steel); k.box(1.36, 0.32, 0.08, P.hazard, [0, 0.78, -1.0], null, 0.015); k.box(1.36, 0.42, 0.08, P.hull, [0, 0.82, 0.5], null, 0.02); k.box(1.0, 0.42, 0.42, P.hull, [0, 0.74, 0.74], null, 0.06); k.box(0.72, 0.13, 0.04, P.glass, [0, 0.82, 0.95], null, 0.02); for (const x of [-0.24, 0, 0.24]) k.box(0.035, 0.16, 0.05, P.dark, [x, 0.82, 0.965], null, 0.01); k.box(1.1, 0.16, 0.08, P.hazard, [0, 0.5, 0.98], null, 0.02); k.cyl(0.045, 0.055, 0.5, P.dark, [-0.56, 1.1, 0.62], null, 14); return k.done();
  },
  /** As she is now. */
  muleOld() {
    const k = new Kit(), f = (c, r = 0.7) => std(c, 0.15, r, { flatShading: true }), P = { ...paints().A, dark: f(0x2f3238), steel: f(0x8a8e96), accent: f(0x2f3238), hull: f(0xd6a23a), second: f(0x8a8e96) };
    mulePart(k, P, {}); k.box(0.74, 0.3, 1.8, P.second, [0, 0.35, 0], null, 0.002); k.box(1.3, 0.06, 1.5, P.hull, [0, 0.62, -0.2], null, 0.002); for (const x of [-0.65, 0.65]) k.box(0.06, 0.32, 1.5, P.hull, [x, 0.78, -0.2], null, 0.002); for (const z of [-0.95, 0.55]) k.box(1.3, 0.32, 0.06, P.hull, [0, 0.78, z], null, 0.002); k.box(0.7, 0.32, 0.36, P.hull, [0, 0.82, 0.8], null, 0.002); k.box(0.4, 0.08, 0.02, glow(0x9fe6ff, 1), [0, 0.86, 0.99], null, 0.002); return k.done();
  },
  /** A: a real expedition lander: faceted cabin, foil stage, side tanks. */
  basicA() {
    const k = new Kit(), P = paints().A;
    k.cyl(1.55, 1.55, 0.95, P.foil, [0, 1.65, 0], [0, Math.PI / 8, 0], 8); k.cyl(1.62, 1.62, 0.08, P.second, [0, 2.15, 0], [0, Math.PI / 8, 0], 8); k.cyl(1.62, 1.62, 0.08, P.second, [0, 1.15, 0], [0, Math.PI / 8, 0], 8);
    k.round(4, () => k.ball(0.4, P.steel, [0, 1.65, 1.5], [1, 1.1, 0.7]), 0);
    k.cyl(1.0, 1.25, 1.25, P.hull, [0, 2.8, 0], [0, Math.PI / 8, 0], 8); k.cyl(0.55, 1.0, 0.45, P.hull, [0, 3.65, 0], [0, Math.PI / 8, 0], 8); k.cyl(0.42, 0.46, 0.25, P.steel, [0, 3.95, 0]); k.ring(0.42, 0.04, P.accent, [0, 4.08, 0]);
    k.box(1.0, 1.05, 0.5, P.hull, [0, 2.75, 1.0], null, 0.12); k.box(0.62, 0.78, 0.08, P.second, [0, 2.65, 1.26], null, 0.08); k.ring(0.12, 0.022, P.steel, [0, 2.65, 1.32], [0, 0, 0], 20);
    k.both(() => { k.slab([[0, 0], [0.42, 0.06], [0.3, 0.42], [0.02, 0.36]], 0.05, P.glass, [0.6, 3.05, 0.93], [-0.18, 0.62, 0]); k.box(0.5, 0.7, 0.6, P.second, [1.15, 2.7, -0.3], [0, 0, 0], 0.08); k.quad(P, [1.35, 3.25, 0], [0, Math.PI / 2, 0]); k.rod(V(1.05, 3.1, 0), V(1.35, 3.25, 0), 0.04, P.steel); k.cyl(0.09, 0.09, 0.12, P.lamp, [0.42, 2.12, 1.52], [Math.PI / 2, 0, 0], 16); k.box(0.16, 0.5, 0.02, P.accent, [0.42, 2.75, 1.26], null, 0.01); });
    k.dish(0.5, P, [-0.75, 4.05, -0.5], [-0.6, 0, 0.5]); k.rod(V(0.5, 3.7, -0.4), V(0.5, 4.8, -0.4), 0.018, P.steel);
    k.bell(0.62, 0.75, P, [0, 1.15, 0]); legs(k, P, { out: 1.45, up: 1.95, foot: 2.35, w: 0.075 }); ladder(k, P, 1.9, 0.35, 1.58, 2.1);
    return k.done();
  },
  /** B: a smooth pearl drop with a dark glass band. */
  basicB() {
    const k = new Kit(), P = paints().B;
    k.turn([[0.01, 0.85], [0.9, 0.95], [1.5, 1.4], [1.62, 1.9]], P.second); k.turn([[1.62, 1.9], [1.6, 2.25], [1.42, 2.7]], P.hull); k.turn([[1.42, 2.7], [1.39, 2.75], [1.2, 3.2], [1.16, 3.24]], P.glass); k.turn([[1.17, 3.24], [0.8, 3.75], [0.35, 4.05], [0.01, 4.12]], P.hull);
    k.ring(1.63, 0.03, P.lamp, [0, 1.9, 0], undefined, 96); k.ring(1.42, 0.015, P.lamp, [0, 2.7, 0], undefined, 96);
    k.round(4, () => { k.slab([[1.1, 1.3], [1.95, 1.5], [1.85, 2.2], [1.3, 3.0], [1.05, 3.0]], 0.1, P.hull, [0, 0, 0], [0, -Math.PI / 2, 0]); }, 0);
    k.box(0.7, 1.05, 0.1, P.second, [0, 2.3, 1.55], [-0.16, 0, 0], 0.2); k.turn([[0.4, 1.0], [0.62, 0.55], [0.58, 0.55], [0.3, 0.95]], P.dark); k.ring(0.6, 0.035, P.engine, [0, 0.56, 0]); k.put(new THREE.CircleGeometry(0.45, 32), P.engine, [0, 0.75, 0], [Math.PI / 2, 0, 0]);
    legs(k, P, { out: 1.35, up: 1.7, foot: 2.35, w: 0.09, shape: 'blade' }); return k.done();
  },
  /** C: a worked mining machine: armour, cage, hydraulics. */
  basicC() {
    const k = new Kit(), P = paints().C;
    k.box(2.7, 0.9, 2.7, P.second, [0, 1.65, 0], null, 0.25); k.box(2.8, 0.18, 2.8, P.hazard, [0, 2.12, 0], null, 0.08); k.box(1.9, 1.35, 1.8, P.hull, [0, 2.85, 0.1], null, 0.28); k.box(1.5, 0.35, 1.4, P.second, [0, 3.65, 0], null, 0.12);
    k.box(1.35, 0.5, 0.2, P.glass, [0, 3.15, 0.98], [-0.12, 0, 0], 0.06); for (const x of [-0.45, 0, 0.45]) k.box(0.06, 0.62, 0.1, P.dark, [x, 3.15, 1.1], [-0.12, 0, 0], 0.02); k.box(0.7, 0.75, 0.1, P.dark, [0, 2.45, 1.02], null, 0.05);
    k.both(() => { k.cyl(0.36, 0.36, 1.5, P.foil, [1.25, 2.75, -0.2]); k.ring(0.37, 0.04, P.accent, [1.25, 3.2, -0.2]); k.ring(0.37, 0.04, P.accent, [1.25, 2.3, -0.2]); k.rod(V(0.95, 2.2, 1.35), V(0.95, 3.85, 0.85), 0.05, P.steel); k.rod(V(0.95, 3.85, 0.85), V(0.95, 3.85, -0.85), 0.05, P.steel); k.rod(V(0.95, 3.85, -0.85), V(0.95, 2.2, -1.35), 0.05, P.steel); k.box(0.34, 0.26, 0.2, P.dark, [0.6, 3.95, 0.8]); k.box(0.26, 0.18, 0.05, P.lamp, [0.6, 3.95, 0.91], null, 0.02); k.cyl(0.09, 0.11, 0.9, P.dark, [0.55, 4.05, -0.6], null, 14); });
    k.rod(V(-0.95, 3.85, 0.85), V(0.95, 3.85, 0.85), 0.05, P.steel); k.bell(0.6, 0.65, P, [0, 1.15, 0]); k.round(4, () => k.box(0.55, 0.7, 0.55, P.hull, [0, 1.7, 1.85], null, 0.1), Math.PI / 4); legs(k, P, { out: 1.9, up: 1.8, foot: 2.6, w: 0.11, shape: 'heavy' }); ladder(k, P, 1.75, 0.35, 1.45, 2.1);
    return k.done();
  },
  /** The scout: a dart standing on its tail, glass nose, two big engines on stub wings. */
  scout() {
    const k = new Kit(), P = paints().A, red = std(0xc8281e, 0.25, 0.4);
    k.turn([[0.5, 0.95], [0.72, 1.3], [0.78, 2.0], [0.7, 2.9]], P.hull); k.turn([[0.7, 2.9], [0.6, 3.5], [0.42, 4.1]], red); k.turn([[0.42, 4.1], [0.2, 4.6], [0.05, 4.9]], P.second); k.rod(V(0, 4.85, 0), V(0, 5.4, 0), 0.02, P.steel);
    k.ball(0.55, P.glass, [0, 3.25, 0.32], [0.82, 1.35, 0.85]); k.at([0, 3.25, 0.32], [0, 0, 0], () => { k.ring(0.75, 0.03, P.steel, [0, 0, 0.1], [0, 0, 0], 40); }, [0.62, 1.02, 1]); k.box(0.05, 1.3, 0.05, P.steel, [0, 3.35, 0.78], [-0.22, 0, 0], 0.02);
    k.both(() => {
      k.slab([[0.5, 1.35], [1.75, 1.05], [1.75, 1.9], [0.5, 2.75]], 0.12, P.hull, [0, 0, 0]); k.slab([[1.2, 1.35], [1.45, 1.28], [1.45, 2.12], [1.2, 2.3]], 0.16, red, [0, 0, 0], null, 0.005);
      k.at([1.8, 0, 0], null, () => { k.turn([[0.3, 1.0], [0.42, 1.2], [0.45, 1.9], [0.36, 2.55], [0.12, 2.9], [0.01, 2.95]], P.second); k.ring(0.45, 0.03, red, [0, 1.85, 0]); k.ring(0.43, 0.02, P.steel, [0, 1.3, 0]); k.bell(0.4, 0.5, P, [0, 1.05, 0]); k.slab([[0.35, 1.2], [0.85, 0.8], [0.85, 1.25], [0.35, 2.1]], 0.06, red); });
    });
    k.slab([[-0.6, 1.2], [-1.35, 0.8], [-1.35, 1.35], [-0.6, 2.8]], 0.08, red, [0, 0, 0], [0, -Math.PI / 2, 0]); k.bell(0.42, 0.45, P, [0, 0.98, 0]); k.box(0.5, 0.7, 0.06, P.second, [0, 1.95, 0.77], null, 0.08); legs(k, P, { out: 0.68, up: 1.5, foot: 1.75, w: 0.05 }); return k.done();
  },
  /** The crew ship: a broad capsule with a belt of windows, a docking collar and four pods of engines. */
  crew() {
    const k = new Kit(), P = paints().A, blue = std(0x2f6fb8, 0.2, 0.4);
    k.turn([[0.01, 1.15], [1.6, 1.2], [2.3, 1.6], [2.42, 2.0]], P.dark); k.turn([[2.42, 2.0], [2.4, 2.5], [2.2, 3.1]], P.hull); k.turn([[2.2, 3.1], [2.18, 3.15], [1.98, 3.7], [1.96, 3.74]], blue); k.turn([[1.96, 3.74], [1.55, 4.55], [1.0, 5.05]], P.hull); k.cyl(0.85, 1.0, 0.35, P.steel, [0, 5.2, 0]); k.ring(0.85, 0.07, P.accent, [0, 5.4, 0]); k.cyl(0.7, 0.7, 0.05, P.dark, [0, 5.38, 0]);
    k.round(12, (i) => { if (i % 6 === 0) return; k.box(0.62, 0.42, 0.1, P.glass, [0, 3.42, 2.1], [-0.34, 0, 0], 0.14); k.box(0.72, 0.52, 0.06, P.steel, [0, 3.42, 2.07], [-0.34, 0, 0], 0.16); k.box(0.3, 0.05, 0.02, P.lamp, [0, 3.3, 2.2], [-0.34, 0, 0], 0.01); });
    k.at([0, 0, 0], [0, 0, 0], () => { k.box(1.15, 1.5, 0.5, P.hull, [0, 2.6, 2.2], [-0.06, 0, 0], 0.18); k.box(0.8, 1.15, 0.1, blue, [0, 2.55, 2.46], [-0.06, 0, 0], 0.14); k.ball(0.15, P.glass, [0, 2.85, 2.5]); });
    k.round(4, () => { k.box(0.9, 1.5, 0.75, P.hull, [0, 2.25, 2.42], [0.1, 0, 0], 0.22); k.box(0.5, 0.12, 0.08, P.accent, [0, 2.75, 2.8], [0.1, 0, 0], 0.03); k.both(() => k.bell(0.24, 0.35, P, [0.22, 1.5, 2.45], [0.12, 0, 0])); }, Math.PI / 4);
    k.dish(0.42, P, [1.0, 5.0, -0.7], [-0.5, 0, -0.6]); legs(k, P, { out: 2.2, up: 1.75, foot: 3.25, w: 0.1, from: [1.7, 1.4] }); ladder(k, P, 2.95, 0.35, 2.5, 1.85, 0.3); return k.done();
  },
  /** The hauler: a flying crane: a glass cab on the front of a frame, four containers, an engine at each corner. */
  hauler() {
    const k = new Kit(), P = paints().A, Q = paints().C, boxP = [std(0xffffff, 0.2, 0.6, { map: plates(10, 1, '#b5442c', 0.3) }), std(0xffffff, 0.2, 0.6, { map: plates(10, 1, '#2f6f8a', 0.3) })];
    for (const y of [2.05, 5.0]) { for (const s of [-1, 1]) { k.box(0.28, 0.28, 6.2, Q.hull, [s * 1.35, y, 0], null, 0.04); k.box(6.2, 0.28, 0.28, Q.hull, [0, y, s * 1.35], null, 0.04); k.box(0.2, 0.2, 6.2, P.second, [s * 2.9, y, 0], null, 0.03); k.box(6.2, 0.2, 0.2, P.second, [0, y, s * 2.9], null, 0.03); } }
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      k.box(0.2, 3, 0.2, P.second, [x * 2.95, 3.5, z * 2.95], null, 0.03); k.box(2.3, 2.45, 2.3, boxP[x * z > 0 ? 0 : 1], [x * 1.62, 3.52, z * 1.62], null, 0.06); for (const y of [2.6, 4.45]) k.box(2.4, 0.12, 2.4, P.dark, [x * 1.62, y, z * 1.62], null, 0.03);
      k.at([x * 3.25, 0, z * 3.25], null, () => { k.turn([[0.45, 1.3], [0.62, 1.5], [0.62, 2.6], [0.4, 3.0], [0.01, 3.05]], P.hull); k.ring(0.63, 0.05, P.accent, [0, 2.2, 0]); k.bell(0.58, 0.6, P, [0, 1.35, 0]); });
    }
    k.cyl(0.55, 0.55, 3.4, P.foil, [0, 3.6, 0]);
    k.at([0, 5.95, 1.5], null, () => { k.box(2.0, 1.45, 2.0, P.hull, [0, 0, -0.1], null, 0.25); k.box(1.75, 0.95, 0.5, P.glass, [0, 0.12, 0.82], [-0.25, 0, 0], 0.12); k.box(1.5, 0.5, 0.5, P.glass, [0, -0.5, 0.78], [0.5, 0, 0], 0.1); for (const x of [-0.45, 0.45]) k.box(0.07, 1.05, 0.06, P.steel, [x, 0.12, 1.08], [-0.25, 0, 0], 0.02); k.both(() => { k.box(0.1, 0.7, 1.0, P.glass, [1.0, 0.1, 0.1], null, 0.04); k.box(0.45, 0.28, 0.25, P.dark, [0.6, 0.88, 0.7]); k.box(0.36, 0.2, 0.05, P.lamp, [0.6, 0.88, 0.84], null, 0.02); }); k.cyl(0.1, 0.12, 0.2, P.accent, [0, 0.85, -0.5]); k.rod(V(-0.7, 0.6, -0.7), V(-0.7, 2, -0.7), 0.02, P.steel); });
    k.box(6.3, 0.16, 0.3, Q.hazard, [0, 5.0, 3.05], null, 0.03); k.box(6.3, 0.16, 0.3, Q.hazard, [0, 5.0, -3.05], null, 0.03); legs(k, P, { out: 4.0, up: 1.9, foot: 5.1, w: 0.14, shape: 'heavy', from: [4, 2.05] }); ladder(k, P, 3.3, 0.4, 3.15, 5.1, 0.3); return k.done();
  },
  /** The mothership: the one you know (dock, turning cabins, ten boxes, eight tanks, radiators), made properly. */
  motherA() {
    const k = new Kit(), P = paints().A, red = std(0x7a2a1c, 0.3, 0.6, { emissive: 0x2a0800 }), box = ['#b8642c', '#3f6f8f', '#8a8f3c', '#a3a8ae'].map((c) => std(0xffffff, 0.2, 0.6, { map: plates(10, 3, c, 0.25) })), Z = [Math.PI / 2, 0, 0];
    k.at([0, 0, 0], [-Math.PI / 2, 0, 0], () => { // up = -z, her nose
      k.cyl(1.5, 1.9, 2, P.steel, [0, 63, 0]); k.ring(1.6, 0.22, P.accent, [0, 64, 0]); k.turn([[2, 62], [3.4, 60.5], [4.4, 57], [4.6, 53], [4.6, 49], [3, 46.5], [2.4, 44]], P.hull); k.turn([[4.02, 58.7], [4.62, 56.9], [4.66, 55.6], [4.62, 55.5]], P.glass); k.ring(4.65, 0.12, P.accent, [0, 52, 0]); k.round(8, () => k.box(0.5, 2.4, 0.4, P.second, [0, 50, 4.55]));
      k.round(12, () => k.box(0.16, 1.9, 0.2, P.steel, [0, 57.6, 4.42], [-0.3, 0, 0], 0.03)); k.cyl(3, 3, 5, P.foil, [0, 42.5, 0]);
      for (let i = 0; i < 4; i++) { const a = (i + 0.5) * TAU / 4, x = Math.cos(a) * 2.5, z = Math.sin(a) * 2.5; k.rod(V(x, 40, z), V(x, -34, z), 0.24, P.steel); const b = a + TAU / 4, x1 = Math.cos(b) * 2.5, z1 = Math.sin(b) * 2.5; for (let j = 0; j < 18; j++) { const y = 40 - j * 4.1; k.rod(V(x, y, z), V(x1, y, z1), 0.12, P.steel, 6); k.rod(V(x, y, z), V(x1, y - 4.1, z1), 0.1, P.dark, 6); } }
      for (const y of [26, 12]) k.round(5, (i) => { k.box(6, 12, 6, box[(i + (y > 20 ? 0 : 1)) % 4], [0, y, 6.7], null, 0.25); for (const e of [-1, 1]) k.box(6.4, 0.6, 6.4, P.dark, [0, y + e * 5.2, 6.7], null, 0.1); k.box(3, 1.2, 0.2, P.hull, [0, y, 9.75], null, 0.05); }, 0.3);
      for (const y of [-7, -18]) k.round(4, () => { k.ball(5, P.hull, [0, y, 7.4]); k.ring(5.04, 0.2, P.foil, [0, y, 7.4]); k.ring(5.04, 0.12, P.steel, [0, y, 7.4], [0, 0, 0]); });
      k.both(() => { for (let j = 0; j < 4; j++) { k.box(15, 5.2, 0.16, red, [11, -28 - j * 5.7, 0], null, 0.05); for (let q = 0; q < 5; q++) k.box(0.18, 5.2, 0.3, P.dark, [5 + q * 3.2, -28 - j * 5.7, 0], null, 0.05); } k.box(15.4, 0.5, 0.5, P.steel, [11, -25.1, 0], null, 0.1); });
      k.cyl(3.2, 5.4, 1.8, P.second, [0, -31, 0]); k.cyl(2.8, 2.8, 14, P.foil, [0, -41, 0]); k.ring(2.9, 0.3, P.steel, [0, -38, 0]); k.ring(2.9, 0.3, P.steel, [0, -44, 0]); k.bell(4.4, 10, P, [0, -51, 0]); k.round(4, () => k.rod(V(0, -34, 2.6), V(0, -52, 1.9), 0.22, P.steel)); k.dish(3, P, [0, 34, 7], [1.3, 0, 0]);
    });
    k.at([0, 0, -42.5], null, () => { k.ring(24, 1.9, P.hull, [0, 0, 0], [0, 0, 0], 96); k.ring(24, 1.96, P.second, [0, 0, 0], [0, 0, 0], 96); for (let i = 0; i < 4; i++) k.at([0, 0, 0], [0, 0, (i * TAU) / 4], () => { k.cyl(0.9, 0.9, 20, P.steel, [0, 13, 0]); k.box(9, 3.8, 5.6, P.hull, [0, 24.4, 0], null, 1.1); for (let q = -1; q < 2; q++) { k.box(1.6, 0.9, 5.8, P.lamp, [q * 2.6, 25, 0], null, 0.2); } }); for (let i = 0; i < 36; i++) k.at([0, 0, 0], [0, 0, (i * TAU) / 36], () => k.box(1.1, 0.5, 4.2, P.lamp, [0, 24, 0], null, 0.1)); });
    return k.done();
  },
  motherB() {
    const k = new Kit(), P = paints().B;
    k.at([0, 0, 0], [-Math.PI / 2, 0, 0], () => {
      k.at([0, 0, 0], null, () => { k.turn([[0.01, 64], [2.2, 62], [6, 50], [8.5, 34], [9.5, 10], [8, -20], [6, -38], [4.8, -44]], P.hull); k.turn([[6.2, 49.6], [7.2, 44.5], [7.25, 44]], P.glass); k.turn([[8.62, 34], [9.6, 10], [9.45, 2]], P.second); }, [1.25, 1, 0.62]);
      k.both(() => { k.slab([[8, 18], [30, -22], [33, -46], [26, -42], [9, -30]], 1.2, P.hull, [0, 0, 0], null, 0.35); k.slab([[12, 9], [29.5, -23], [31.5, -40], [30.5, -38], [28, -23], [12, 5]], 1.9, P.lamp, [0, 0, 0], null, 0.02); k.at([27, -34, 0], null, () => { k.turn([[2.2, -14], [3.2, -8], [3.4, 2], [2.2, 10], [0.01, 14]], P.second); k.ring(3.42, 0.15, P.lamp, [0, 0, 0]); k.ring(2.3, 0.25, P.engine, [0, -14, 0]); k.put(new THREE.CircleGeometry(2, 32), P.engine, [0, -13, 0], [Math.PI / 2, 0, 0]); }); k.ring(1, 0.1, P.lamp, [7, 40, 0]); });
      k.slab([[4, -16], [15, -40], [15, -48], [4, -40]], 0.9, P.hull, [0, 0, 0], [0, -Math.PI / 2, 0], 0.2); k.ring(4.6, 0.4, P.engine, [0, -44, 0]); k.put(new THREE.CircleGeometry(4.2, 32), P.engine, [0, -43, 0], [Math.PI / 2, 0, 0]);
      for (let j = 0; j < 9; j++) k.box(2.8, 0.4, 0.3, P.lamp, [0, 32 - j * 5, 6.0 - Math.abs(j - 5) * 0.08], null, 0.1);
    });
    k.ring(17, 1.1, P.hull, [0, 0, -14], [0, 0, 0], 96); k.ring(17, 0.25, P.lamp, [0, 0, -15.1], [0, 0, 0], 96); for (let i = 0; i < 3; i++) k.at([0, 0, -14], [0, 0, (i * TAU) / 3 + Math.PI / 2], () => k.box(1.4, 12, 2.4, P.second, [0, 11.5, 0], null, 0.4)); return k.done();
  },
  motherC() {
    const k = new Kit(), P = paints().C;
    k.box(13, 11, 26, P.hull, [0, 0, -46], null, 2.6); k.box(9, 6, 8, P.second, [0, 0, -60], null, 1.5); k.cyl(1.9, 1.9, 3, P.steel, [0, 0, -64], [Math.PI / 2, 0, 0]); k.box(10, 1.7, 5, P.glass, [0, 4.2, -56.5], [0.25, 0, 0], 0.4); k.box(7, 4, 11, P.second, [0, 7.4, -42], null, 0.9); k.box(6.4, 1.3, 1, P.glass, [0, 8, -47.4], null, 0.2);
    k.box(5, 5, 78, P.second, [0, 0, 0], null, 0.6); for (const x of [-1, 1]) for (const y of [-1, 1]) k.box(0.8, 0.8, 80, P.steel, [x * 6.4, y * 6.4, -2], null, 0.1);
    for (let j = 0; j < 5; j++) { const z = -26 + j * 13; k.box(15, 1.3, 1.3, P.dark, [0, 6.4, z - 6.4]); k.box(15, 1.3, 1.3, P.dark, [0, -6.4, z - 6.4]); if (j < 3) for (const x of [-1, 1]) { k.box(6, 10, 11.4, j % 2 ? P.hull : P.second, [x * 7, 0, z], null, 0.5); k.box(0.4, 7, 8, P.hazard, [x * 10, 0, z], null, 0.1); } else for (const x of [-1, 1]) for (const y of [-1, 1]) { k.cyl(3, 3, 11, P.foil, [x * 6, y * 3.6, z], [Math.PI / 2, 0, 0]); k.ring(3.05, 0.25, P.accent, [x * 6, y * 3.6, z], [0, 0, 0]); } }
    for (const x of [-1, 1]) { for (let q = 0; q < 3; q++) k.box(13, 0.35, 7, P.accent, [x * 16, 0, 26 + q * 7.6], null, 0.1); k.at([x * 10, 0, -44], [0, 0, 0], () => { k.box(8, 7, 14, P.second, [x * 1, 0, 0], null, 1.4); k.box(0.4, 4, 9, P.hazard, [x * 5.1, 0, 0], null, 0.1); for (let q = -2; q < 3; q++) k.box(0.5, 0.8, 1.3, P.lamp, [x * 5.1, 2.8, q * 2.3], null, 0.1); }); }
    k.box(15, 14, 16, P.hull, [0, 0, 45], null, 2); for (const x of [-1, 1]) for (const y of [-1, 1]) k.bell(3.3, 7, P, [x * 4, y * 4, 54], [-Math.PI / 2, 0, 0]); k.dish(3, P, [-4, 11.5, -38], [-0.5, 0, 0.4]); k.rod(V(3, 9, -38), V(3, 19, -36), 0.15, P.steel); return k.done();
  },
  /** The freighter: a long container train behind a hammerhead bridge, four engines. */
  freighter() {
    const k = new Kit(), P = paints().A, Q = paints().C, box = ['#a8452e', '#2f6f8a', '#8a8f3c', '#c9cdd2', '#c98a2a'].map((c) => std(0xffffff, 0.2, 0.6, { map: plates(12, 2, c, 0.3) }));
    k.box(34, 6.5, 11, P.hull, [0, 0, -66], null, 1.8); k.box(35, 1.6, 6, Q.hull, [0, -0.2, -66], null, 0.4); k.box(26, 1.8, 1.4, P.glass, [0, 1.6, -71.2], [0.2, 0, 0], 0.35); for (let i = -6; i < 7; i++) k.box(0.3, 2, 1.6, P.steel, [i * 2, 1.6, -71.2], [0.2, 0, 0], 0.05); k.cyl(1.8, 2.2, 5, P.steel, [0, -1.4, -73], [Math.PI / 2, 0, 0]); k.ring(1.9, 0.25, P.accent, [0, -1.4, -75.6], [0, 0, 0]);
    k.box(9, 5, 12, P.hull, [0, 5, -60], null, 1.2); k.box(6, 1.2, 0.8, P.glass, [0, 6, -66], null, 0.2); k.dish(2.6, P, [6, 7.5, -62], [-0.4, 0, -0.5]); k.box(5, 5, 100, P.second, [0, 0, -8], null, 0.5);
    for (let j = 0; j < 6; j++) for (const x of [-1, 1]) for (const y of [-1, 1]) { const z = -49 + j * 14; if (j === 5 && y > 0) continue; k.box(8.2, 7.2, 12.6, box[(j * 3 + (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0)) % 5], [x * 7.2, y * 4.2, z], null, 0.25); for (const e of [-1, 1]) k.box(8.5, 7.5, 0.6, P.dark, [x * 7.2, y * 4.2, z + e * 5.4], null, 0.1); }
    for (let j = 0; j < 7; j++) { k.box(24, 0.7, 0.9, Q.hull, [0, 8.3, -56 + j * 14], null, 0.1); k.box(24, 0.7, 0.9, Q.hull, [0, -8.3, -56 + j * 14], null, 0.1); }
    for (const x of [-1, 1]) { k.ball(5.4, P.hull, [x * 6.4, 3, 40]); k.ring(5.5, 0.25, P.foil, [x * 6.4, 3, 40], [0, 0, 0]); k.at([x * 20, 0, 48], null, () => { k.cyl(4.4, 4.4, 22, P.hull, [0, 0, 0], [Math.PI / 2, 0, 0]); k.ball(4.4, P.second, [0, 0, -11], [1, 1, 0.8]); k.ring(4.5, 0.4, Q.hull, [0, 0, -4], [0, 0, 0]); k.bell(4, 8, P, [0, 0, 12], [-Math.PI / 2, 0, 0]); }); k.box(16, 3, 9, P.second, [x * 11, 0, 48], null, 0.6); }
    k.box(12, 12, 16, P.hull, [0, 0, 50], null, 1.6); for (const y of [-1, 1]) k.bell(3.6, 7, P, [0, y * 3.6, 58], [-Math.PI / 2, 0, 0]); return k.done();
  },
  /** The carrier: a wide deck with a bay for each of five shuttles, a command tower and two engine halls. */
  carrier(gone = -1) {
    const k = new Kit(), P = paints().A, blue = std(0x2f6fb8, 0.2, 0.4), flat = [Math.PI / 2, 0, 0];
    k.slab([[-9, -78], [9, -78], [24, -44], [30, 30], [22, 52], [-22, 52], [-30, 30], [-24, -44]], 8, P.hull, [0, 0, 0], flat, 1.2); k.slab([[-7, -80], [7, -80], [20, -44], [25, 40], [-25, 40], [-20, -44]], 3, P.second, [0, -7, 0], flat, 0.8); k.slab([[-3, -70], [3, -70], [8, -40], [8, 44], [-8, 44], [-8, -40]], 0.5, P.second, [0, 5.6, 0], flat, 0.1);
    for (let j = 0; j < 12; j++) k.box(0.7, 0.2, 3, P.lamp, [0, 6.05, -62 + j * 8.5], null, 0.05); k.slab([[-25, -40], [-20.5, -40], [-26.5, 28], [-31, 28]], 0.4, blue, [0, 5.2, 0], flat, 0.05); k.slab([[25, -40], [20.5, -40], [26.5, 28], [31, 28]], 0.4, blue, [0, 5.2, 0], flat, 0.05);
    const bays = [[-15, -24], [15, -24], [-16.5, 0], [16.5, 0], [-17, 24]];
    for (const [i, [x, z]] of bays.entries()) { k.box(13.5, 1, 17, P.dark, [x, 5.6, z], null, 0.3); k.ring(4.4, 0.22, P.lamp, [x, 6.25, z]); for (const e of [-1, 1]) k.box(13, 0.4, 0.8, paints().A.hazard, [x, 6.2, z + e * 7.8], null, 0.05); if (i !== gone) k.at([x, 6.1, z], null, () => { k.cyl(1.55, 1.55, 1, P.foil, [0, 1.65, 0], null, 8); k.cyl(0.9, 1.35, 1.6, P.hull, [0, 2.9, 0], null, 8); k.cyl(0.3, 0.9, 0.5, P.accent, [0, 3.9, 0], null, 8); k.bell(0.6, 0.6, P, [0, 1.1, 0]); k.round(4, () => k.rod(V(0, 1.9, 1.4), V(0, 0.1, 2.4), 0.09, P.steel), Math.PI / 4); }, 1.55); }
    k.box(12, 9, 18, P.hull, [16, 9.5, 27], null, 1.6); k.box(10, 6, 12, P.hull, [16, 16, 27], null, 1.4); k.box(10.6, 2, 9, P.glass, [16, 17, 24], null, 0.5); k.box(8, 1.2, 8, P.second, [16, 19.6, 27], null, 0.4); k.dish(3.4, P, [13, 22.5, 30], [-0.6, 0, 0.3]); k.rod(V(19, 20, 28), V(19, 32, 28), 0.2, P.steel); for (let q = -3; q < 4; q++) k.box(0.3, 0.8, 1.4, P.lamp, [22.05, 10, 27 + q * 2.2], null, 0.05);
    k.box(12, 1.4, 1.2, P.glass, [0, 1.2, -79.2], null, 0.3); k.cyl(1.8, 2.2, 5, P.steel, [0, -2.5, -80], flat); k.ring(1.9, 0.25, P.accent, [0, -2.5, -82.6], [0, 0, 0]);
    for (const x of [-1, 1]) { k.box(17, 13, 26, P.hull, [x * 17, -2, 58], null, 2.4); k.box(17.4, 2.2, 10, P.second, [x * 17, -2, 56], null, 0.4); for (const q of [-1, 1]) k.bell(3.7, 7, P, [x * 17 + q * 4, -2, 71], [-Math.PI / 2, 0, 0]); for (let j = 0; j < 3; j++) k.box(12, 0.3, 6, std(0x7a2a1c, 0.3, 0.6, { emissive: 0x2a0800 }), [x * 32, -2, 48 + j * 6.8], null, 0.1); } return k.done();
  },
  /** Today's, for comparing. */
  oldBasic() {
    const k = new Kit(), f = (c, m) => std(c, m, 0.7, { flatShading: true }), H = f(0xc9ccd2, 0.15), D = f(0x3a3e46, 0.1), G = f(0xc8a040, 0.3);
    k.cyl(1.5, 1.5, 1.1, G, [0, 1.75, 0], null, 8); k.cyl(1.15, 1.4, 1.3, H, [0, 2.95, 0], null, 8); k.cyl(0, 1.15, 0.6, H, [0, 3.9, 0], null, 8); k.cyl(0.35, 0.6, 0.5, D, [0, 0.95, 0], null, 8); k.box(0.8, 1, 0.12, D, [0, 2.85, 1.3], [-0.1, 0, 0], 0.001); k.box(0.5, 0.18, 0.1, glow(0xffd9a0, 1), [0, 3.25, 1.27], null, 0.001); k.round(4, () => { k.rod(V(0, 1.9, 1.3), V(0, 0.12, 2), 0.08, H, 6); k.rod(V(0, 1.25, 1.45), V(0, 0.75, 1.75), 0.05, D, 6); k.cyl(0.32, 0.38, 0.1, D, [0, 0.05, 2], null, 8); }, Math.PI / 4); return k.done();
  },
};

let R, env;
/** Draws a ship into a canvas; drag turns it, and it turns slowly by itself while on the page. */
const VIEWS = [];
function setup() {
  R = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const p = new THREE.PMREMGenerator(R); env = p.fromScene(new RoomEnvironment(), 0.04).texture;
}
function view(canvas) {
  if (!R) setup();
  const id = canvas.dataset.ship, big = /mother|freighter|carrier/.test(id), s = new THREE.Scene(), ship = SHIPS[id](), b = new THREE.Box3().setFromObject(ship), c = b.getCenter(V(0, 0, 0)), size = b.getSize(V(0, 0, 0)), r = size.length() / 2;
  s.environment = env; s.environmentIntensity = big ? 0.35 : 0.45; s.background = new THREE.Color(0x05070d);
  const sun = new THREE.DirectionalLight(0xfff1dc, 3.6); sun.position.copy(c).add(V(-0.7, 0.75, 0.75).multiplyScalar(r * 3)); sun.target.position.copy(c); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -r * 1.2, right: r * 1.2, top: r * 1.2, bottom: -r * 1.2, near: r, far: r * 6 }); sun.shadow.normalBias = r * 0.004; s.add(sun, sun.target); const rim = new THREE.DirectionalLight(0x7fa8ff, 1.1); rim.position.copy(c).add(V(1, 0.4, -1).multiplyScalar(r)); rim.target.position.copy(c); s.add(rim, rim.target);
  const stars = new Float32Array(900); for (let i = 0; i < 300; i++) { const q = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(r * 40); stars.set([q.x + c.x, q.y + c.y, q.z + c.z], i * 3); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(stars, 3)); s.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, color: 0xaab8d0 })));
  if (!big) { const m = new THREE.Mesh(new THREE.CircleGeometry(r * 12, 64), std(0x77706a, 0, 1)); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; s.add(m); s.fog = new THREE.Fog(0x05070d, r * 5, r * 12); const pebbles = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), std(0x6d665f, 0, 1, { flatShading: true }), 90), o = new THREE.Object3D(); for (let i = 0; i < 90; i++) { const a = rnd() * TAU, d = r * (1.3 + rnd() * 5); o.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); o.scale.setScalar(0.04 + rnd() ** 3 * 0.4); o.rotation.set(rnd() * 6, rnd() * 6, 0); o.updateMatrix(); pebbles.setMatrixAt(i, o.matrix); } pebbles.castShadow = pebbles.receiveShadow = true; s.add(pebbles); }
  s.add(ship);
  const v = { canvas, s, c, r, cam: new THREE.PerspectiveCamera(28, 1, r * 0.05, r * 90), yaw: big ? 2.35 : /mule/.test(id) ? 0.75 : -0.35, pitch: big ? 0.32 : /mule/.test(id) ? 0.3 : 0.16, zoom: 1, held: false, seen: true, still: 0, dirty: true }; VIEWS.push(v);
  canvas.addEventListener('pointerdown', (e) => { v.held = true; v.x = v.x0 = e.clientX; v.y = v.y0 = e.clientY; delete canvas.dataset.moved; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!v.held) return; if (Math.hypot(e.clientX - v.x0, e.clientY - v.y0) > 5) canvas.dataset.moved = '1'; v.yaw -= (e.clientX - v.x) * 0.01; v.pitch = Math.max(big ? -1.2 : 0.02, Math.min(1.3, v.pitch + (e.clientY - v.y) * 0.008)); v.x = e.clientX; v.y = e.clientY; v.still = 6; v.dirty = true; });
  const up = () => (v.held = false); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  new IntersectionObserver((l) => (v.seen = l[l.length - 1].isIntersecting)).observe(canvas); return v;
}
function draw(v) {
  const w = v.canvas.clientWidth, h = v.canvas.clientHeight, d = Math.min(1.5, devicePixelRatio || 1); if (!w || !h) return; const W = Math.round(w * d), H = Math.round(h * d);
  if (v.canvas.width !== W || v.canvas.height !== H) { v.canvas.width = W; v.canvas.height = H; } R.setSize(W, H, false);
  const dist = (v.r / Math.sin((v.cam.fov * Math.PI) / 360)) * (/mother|freighter|carrier/.test(v.canvas.dataset.ship) ? 0.67 : 0.84); v.cam.aspect = W / H; v.cam.position.set(v.c.x + Math.sin(v.yaw) * Math.cos(v.pitch) * dist, v.c.y + Math.sin(v.pitch) * dist, v.c.z + Math.cos(v.yaw) * Math.cos(v.pitch) * dist); v.cam.lookAt(v.c.x, v.c.y, v.c.z); v.cam.updateProjectionMatrix(); R.render(v.s, v.cam); v.canvas.getContext('2d').drawImage(R.domElement, 0, 0);
}
let last = 0, turnNo = 0;
function loop(t) {
  const dt = Math.min(0.1, (t - last) / 1000); last = t;
  const on = VIEWS.filter((v) => v.seen); for (const v of on) { if (!v.held && (v.still -= dt) <= 0) v.yaw += dt * 0.16; }
  // Two a frame: a dozen ships on a page stay light.
  for (let i = 0; i < Math.min(2, on.length); i++) draw(on[(turnNo + i) % on.length]); turnNo += 2; for (const v of on) if (v.held) draw(v);
  requestAnimationFrame(loop);
}
window.showShips = () => { const l = [...document.querySelectorAll('canvas[data-ship]')]; const next = () => { const c = l.shift(); if (!c) return; try { draw(view(c)); } catch (e) { console.error(c.dataset.ship, e); } setTimeout(next, 20); }; next(); requestAnimationFrame(loop); };
export { SHIPS };
