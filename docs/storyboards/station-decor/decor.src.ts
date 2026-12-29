// The storyboard's live station: the game's own street with a living theme on its walls. A drawing to choose from.
// Build: npx esbuild docs/storyboards/station-decor/decor.src.ts --bundle --minify --format=iife --outfile=docs/storyboards/station-decor/decor.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAPS, RING, ROOMS } from '../../../src/data/station';
import { buildLander } from '../../../src/game/landerModel';
import { HALL, planBay } from '../../../src/game/bayPlan';
import { StationModel, streetWindows } from '../../../src/game/stationModel';
import { FAR, frameAt, inRoom, MID, NEAR, planStation, ringFrame, ROUND, walkIn, wrap, zoneAt } from '../../../src/game/stationPlan';
import { FLOORS, SCENES, VERT, VERT_UP } from './shaders';

type Theme = keyof typeof SCENES;
const rng = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const U = { uT: { value: null as THREE.Texture | null }, t: { value: 0 }, night: { value: 0 }, dusk: { value: 0 } };
{
  const r = rng(4), d = new Uint8Array(256 * 256 * 4).map(() => Math.floor(r() * 256)), t = new THREE.DataTexture(d, 256, 256);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.uT.value = t;
}

// ---------- where there is room on the walls ----------
export interface Span { near: boolean; x0: number; x1: number }
function spans(): Span[] {
  const out: Span[] = [];
  for (const near of [true, false]) {
    const cut: [number, number][] = [], side = near ? 'near' : 'far', no = (s: number, h: number) => { for (const k of [-ROUND, 0, ROUND]) cut.push([s + k - h, s + k + h]); };
    if (near) no(0, 1.95);
    for (const r of ROOMS) if (r.side === side) no(r.s, 1.95);
    for (const w of streetWindows()) if (w.side === side) no(w.s, 1.95);
    for (const m of MAPS) if (m.side === side) no(m.s, 1.95);
    for (let x = -144; x <= 144; x += 6) no(x, 0.24);
    let x = -ROUND / 2;
    for (const [a, b] of cut.sort((p, q) => p[0] - q[0])) { if (a > ROUND / 2) break; if (a - x > 0.7) out.push({ near, x0: x, x1: a }); x = Math.max(x, b); }
    if (ROUND / 2 - x > 0.7) out.push({ near, x0: x, x1: ROUND / 2 });
  }
  return out;
}
const SPANS = spans(), Y0 = 1.16, Y1 = 3.66;
/** A sheet on the wall, bent with the ring (`level` null) or flat with a room. */
function sheet(x0: number, x1: number, y0: number, y1: number, z: number, n: 1 | -1, level: number | null = null): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, level === null ? Math.max(1, Math.ceil((x1 - x0) / 0.8)) : 1, 1), p = g.attributes.position, at = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const x = x0 + (p.getX(i) + 0.5) * (x1 - x0), y = y0 + (p.getY(i) + 0.5) * (y1 - y0), f = level === null ? ringFrame(x, 0, 1) : ringFrame(level, x - level, 0);
    p.setXYZ(i, f.x - Math.sin(f.a) * y, f.y + Math.cos(f.a) * y, z); at.set([f.a, n, x, y], i * 4);
  }
  g.setAttribute('aAt', new THREE.BufferAttribute(at, 4)); return g;
}
function overhead(x0: number, x1: number, z0: number, z1: number, y: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, Math.max(1, Math.ceil((x1 - x0) / 0.8)), 1), p = g.attributes.position, at = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { const x = x0 + (p.getX(i) + 0.5) * (x1 - x0), z = z0 + (p.getY(i) + 0.5) * (z1 - z0), f = ringFrame(x, 0, 1); p.setXYZ(i, f.x - Math.sin(f.a) * y, f.y + Math.cos(f.a) * y, z); at.set([f.a, 1, x, y], i * 4); }
  g.setAttribute('aAt', new THREE.BufferAttribute(at, 4)); return g;
}

// ---------- what grows out of the walls, and what flies ----------
type Paint = (p: THREE.Vector3) => [THREE.Color, number];
const col = (h: number) => new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace);
function painted(g0: THREE.BufferGeometry, paint: Paint): THREE.BufferGeometry {
  const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, c = new Float32Array(p.count * 4), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const [k, glow] = paint(v.fromBufferAttribute(p, i)); c.set([k.r, k.g, k.b, glow], i * 4); }
  for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
  g.setAttribute('aC', new THREE.BufferAttribute(c, 4)); return g;
}
const one = (h: number, glow = 0): Paint => { const c = col(h); return () => [c, glow]; };
const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));

function branching(seed: number, depth: number, len: number, thick: number, spread: number, a: number, b: number): THREE.BufferGeometry {
  const r = rng(seed), out: THREE.BufferGeometry[] = [], up = new THREE.Vector3(0, 1, 0), ca = col(a), cb = col(b);
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, l: number, w: number, k: number) => {
    const to = from.clone().addScaledVector(dir, l), g = new THREE.CylinderGeometry(w * 0.72, w, l, 6, 1).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir)).translate(from.x, from.y, from.z), q = 1 - k / depth, c = ca.clone().lerp(cb, q);
    out.push(painted(g, () => [c, q * q]));
    if (k === 0) { out.push(painted(new THREE.IcosahedronGeometry(w * 1.05, 1).translate(to.x, to.y, to.z), () => [cb, 1])); return; }
    const n = k === depth ? 4 : 2 + Math.floor(r() * 1.6);
    for (let i = 0; i < n; i++) { const d = dir.clone().add(new THREE.Vector3(r() - 0.5, r() * 0.5, r() - 0.35).multiplyScalar(spread)).normalize(); grow(to, d, l * (0.72 + r() * 0.2), w * 0.74, k - 1); }
  };
  grow(new THREE.Vector3(), new THREE.Vector3(0, 0.75, 0.65).normalize(), len, thick, depth);
  return mergeGeometries(out)!;
}
function tubes(seed: number, a: number, b: number): THREE.BufferGeometry {
  const r = rng(seed), out: THREE.BufferGeometry[] = [], ca = col(a), cb = col(b);
  for (let i = 0; i < 9; i++) { const h = 0.2 + r() * 0.5, w = 0.045 + r() * 0.035, g = new THREE.LatheGeometry([[w * 0.8, 0], [w, h * 0.8], [w * 1.25, h], [w * 0.9, h + 0.01], [w * 0.7, h * 0.6]].map(([x, y]) => new THREE.Vector2(x, y)), 9); out.push(painted(put(g, (r() - 0.5) * 0.45, 0, 0.05 + r() * 0.18, 0.35 + r() * 0.4, 0, (r() - 0.5) * 0.7), (p) => { const k = Math.min(1, Math.max(0, p.y / 0.6)); return [ca.clone().lerp(cb, k), k * k * 1.2]; })); }
  return mergeGeometries(out)!;
}
function hanging(seed: number, len: number, a: number, b: number, leaf: number, bloom: number): THREE.BufferGeometry {
  const r = rng(seed), out: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 6; s++) {
    const l = len * (0.45 + r() * 0.6), x = (r() - 0.5) * 1.1, z = 0.06 + r() * 0.3, pts = Array.from({ length: 6 }, (_, i) => new THREE.Vector3(x + Math.sin(i * 1.1 + s) * 0.05, -(i * l) / 5, z + Math.cos(i + s) * 0.03));
    out.push(painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.008, 4), one(a)));
    for (let y = 0.05; y < l; y += 0.055) { const w = leaf * (0.7 + r() * 0.6), g = new THREE.CircleGeometry(w, 5).scale(0.55, 1, 1).translate(0, -w, 0), c = col(a).lerp(col(b), r()); out.push(painted(put(g, x + Math.sin((y / l) * 5.5 + s) * 0.05, -y, z, 0.4 - r() * 0.8, r() * 6, (r() - 0.5) * 1.8), () => [c, 0.05])); }
    if (bloom) for (let i = 0; i < 2; i++) out.push(painted(new THREE.IcosahedronGeometry(0.035 + r() * 0.02, 1).translate(x, -l * (0.6 + 0.4 * i) - 0.02, z + 0.02), one(bloom, 1.3)));
  }
  return mergeGeometries(out)!;
}
function shelfCaps(seed: number, a: number, b: number): THREE.BufferGeometry {
  const r = rng(seed), out: THREE.BufferGeometry[] = [], ca = col(a), cb = col(b);
  for (let i = 0; i < 7; i++) { const w = 0.09 + r() * 0.15, x = (r() - 0.5) * 0.6, y = i * 0.13 + r() * 0.05; out.push(painted(new THREE.SphereGeometry(w, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1).translate(x, y, 0.02), (p) => { const k = Math.min(1, Math.hypot(p.x - x, p.z) / w); return [ca.clone().lerp(cb, k), 0.35 + k]; })); out.push(painted(new THREE.CircleGeometry(w, 14).rotateX(Math.PI / 2).translate(x, y, 0.02), one(0xffe9c0, 1.2))); }
  return mergeGeometries(out)!;
}
function puffs(seed: number): THREE.BufferGeometry {
  const r = rng(seed), out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 13; i++) { const w = 0.14 + r() * 0.2; out.push(painted(new THREE.IcosahedronGeometry(w, 2).translate((r() - 0.5) * 1.6, (r() - 0.5) * 0.24, 0.05 + r() * 0.2), (p) => { const k = Math.min(1, Math.max(0, p.y * 1.6 + 0.5)); return [col(0xc9b8dd).lerp(col(0xffffff), k), 0.1 * (1 - k)]; })); }
  return mergeGeometries(out)!;
}
function mobile(seed: number): THREE.BufferGeometry {
  const r = rng(seed), out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.3, l = 0.3 + r() * 0.75, z = 0.25 + r() * 0.2, w = 0.07 + r() * 0.035; out.push(painted(new THREE.CylinderGeometry(0.004, 0.004, l, 3).translate(x, -l / 2, z), one(0xc8a040))); out.push(painted(new THREE.SphereGeometry(w, 12, 9).scale(1, 1.25, 1).translate(x, -l - w, z), (p) => [col([0xff8a4a, 0xffc060, 0xf06a7a, 0x8fd0ff][i]), 1.25])); out.push(painted(new THREE.CylinderGeometry(w * 0.5, w * 0.5, 0.02, 8).translate(x, -l + 0.02, z), one(0xc8a040))); }
  return mergeGeometries(out)!;
}
const wing = (pts: [number, number][], y = 0) => { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))); return new THREE.ShapeGeometry(s, 4).rotateX(Math.PI / 2).translate(0, y, 0); };
const both = (pts: [number, number][]) => mergeGeometries([wing(pts), wing(pts.map(([x, z]) => [x, -z] as [number, number]).reverse())])!;
const FISH = (a: number, b: number) => mergeGeometries([painted(new THREE.SphereGeometry(0.5, 14, 9).scale(1, 0.46, 0.2), (p) => [Math.abs(p.x - 0.12) < 0.06 ? col(0xffffff) : col(a).lerp(col(b), Math.max(0, 0.5 - p.y * 2)), 0.25]), painted(new THREE.ShapeGeometry(new THREE.Shape([[-0.42, 0], [-0.82, 0.3], [-0.72, 0], [-0.82, -0.3]].map(([x, y]) => new THREE.Vector2(x, y)))), one(b, 0.5)), painted(new THREE.ShapeGeometry(new THREE.Shape([[0.2, 0.2], [-0.2, 0.4], [-0.3, 0.15]].map(([x, y]) => new THREE.Vector2(x, y)))), one(b, 0.5))])!;
const MANTA = () => mergeGeometries([painted(both([[0.5, 0], [0.28, 0.35], [-0.05, 1.05], [-0.2, 0.5], [-0.42, 0]]), (p) => [col(0x1b4a70).lerp(col(0x7fd8f0), Math.min(1, Math.abs(p.z))), 0.3 + Math.abs(p.z)]), painted(new THREE.SphereGeometry(0.5, 14, 8).scale(1, 0.2, 0.42), (p) => [p.y < 0 ? col(0xe6f6fa) : col(0x1b4a70), 0.25]), painted(new THREE.CylinderGeometry(0.004, 0.03, 0.9, 5).rotateZ(Math.PI / 2).translate(-0.85, 0, 0), one(0x1b4a70, 0.3))])!;
const JELLY = (a: number) => { const out = [painted(new THREE.SphereGeometry(0.5, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 1), (p) => [col(a), 0.5 + 0.7 * (1 - p.y * 2)])]; for (let i = 0; i < 9; i++) { const q = i * 0.7, w = 0.36; out.push(painted(new THREE.PlaneGeometry(0.035, 1.5 + (i % 3) * 0.3, 1, 9).translate(0, -0.75, 0).rotateY(q).translate(Math.cos(q) * w, 0, Math.sin(q) * w), (p) => [col(a), 1 + p.y * 0.4])); } return mergeGeometries(out)!; };
const BUTTER = (a: number, b: number) => mergeGeometries([painted(both([[0.05, 0.02], [0.45, 0.35], [0.4, 0.8], [0.05, 0.62], [-0.3, 0.55], [-0.35, 0.2]]), (p) => [Math.abs(p.z) > 0.6 ? col(0x20140c) : col(a).lerp(col(b), Math.abs(p.z)), 0.9]), painted(new THREE.CapsuleGeometry(0.035, 0.42, 3, 6).rotateZ(Math.PI / 2), one(0x20140c))])!;
const BIRD = (a: number, b: number) => mergeGeometries([painted(both([[0.22, 0.02], [0.18, 0.5], [-0.18, 1.05], [-0.12, 0.45], [-0.2, 0.02]]), (p) => [col(a).lerp(col(b), Math.min(1, Math.abs(p.z))), 0.25]), painted(new THREE.SphereGeometry(0.5, 10, 7).scale(0.85, 0.26, 0.24), (p) => [p.x > 0.25 ? col(b) : col(a), 0.2]), painted(both([[-0.3, 0], [-0.8, 0.2], [-0.66, 0]]), one(b, 0.3)), painted(new THREE.ConeGeometry(0.05, 0.16, 6).rotateZ(-Math.PI / 2).translate(0.48, 0, 0), one(0xf0a030))])!;
const LAMP = () => mergeGeometries([painted(new THREE.CylinderGeometry(0.34, 0.24, 0.8, 12, 1, true), (p) => [col(0xff9a4a).lerp(col(0xffe2a0), 0.5 - p.y), 1.15]), painted(new THREE.CircleGeometry(0.34, 12).rotateX(-Math.PI / 2).translate(0, 0.4, 0), one(0xd86a30, 0.8))])!;
/** A whale of stars: points and lines of light. */
const WHALE = () => {
  const g: THREE.BufferGeometry[] = [], P: [number, number, number][] = [[1, 0, 0], [0.75, 0.22, 0.1], [0.75, 0.22, -0.1], [0.7, -0.16, 0.12], [0.7, -0.16, -0.12], [0.2, 0.3, 0.2], [0.2, 0.3, -0.2], [0.2, -0.26, 0.2], [0.2, -0.26, -0.2], [-0.4, 0.16, 0], [-0.4, -0.08, 0], [-0.85, 0.08, 0], [-1.15, 0.16, 0.34], [-1.15, 0.16, -0.34], [0.1, -0.3, 0.62], [0.1, -0.3, -0.62]];
  for (const p of P) g.push(painted(new THREE.OctahedronGeometry(0.035, 0).translate(...p), one(0xffffff, 1.6)));
  for (const [a, b] of [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5], [2, 6], [3, 7], [4, 8], [1, 3], [2, 4], [5, 7], [6, 8], [5, 6], [7, 8], [5, 9], [6, 9], [7, 10], [8, 10], [9, 11], [10, 11], [9, 10], [11, 12], [11, 13], [7, 14], [8, 15], [3, 14], [4, 15]]) { const u = new THREE.Vector3(...P[a]), v = new THREE.Vector3(...P[b]), d = v.clone().sub(u), l = d.length(); g.push(painted(new THREE.CylinderGeometry(0.006, 0.006, l, 4, 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((u.x + v.x) / 2, (u.y + v.y) / 2, (u.z + v.z) / 2), one(0x6fc8ff, 1))); }
  return mergeGeometries(g)!;
};
type Motion = 'fish' | 'wings' | 'jelly' | 'float';
interface Sort { geo: THREE.BufferGeometry; n: number; size: [number, number]; y: [number, number]; lane: number; speed: number; when: 'day' | 'night'; move: Motion; beat?: number; flock?: number }
interface Look { grow: { geo: THREE.BufferGeometry; at: 'foot' | 'top'; every: number; size: [number, number]; sway: number }[]; life: Sort[]; edge: [number, number] }
const LOOKS: Record<Theme, () => Look> = {
  reef: () => ({
    grow: [{ geo: branching(3, 4, 0.17, 0.034, 1.5, 0xc23a4a, 0xff9a7a), at: 'foot', every: 1, size: [0.75, 1.25], sway: 0.01 }, { geo: tubes(8, 0x6a3ac0, 0xe0a0ff), at: 'foot', every: 1.3, size: [0.8, 1.3], sway: 0.01 }, { geo: branching(9, 3, 0.2, 0.03, 1.9, 0xc07a18, 0xffe070), at: 'foot', every: 1.7, size: [0.7, 1.1], sway: 0.02 }, { geo: hanging(5, 0.85, 0x2f7a3a, 0x9ac040, 0.05, 0), at: 'top', every: 1.5, size: [0.9, 1.2], sway: 0.1 }],
    life: [{ geo: FISH(0xff9a1a, 0xffd860), n: 380, size: [0.16, 0.26], y: [1.9, 3.3], lane: 2.7, speed: 0.75, when: 'day', move: 'fish', beat: 9, flock: 10 }, { geo: FISH(0x2a7af0, 0x9ae8ff), n: 340, size: [0.14, 0.22], y: [2, 3.4], lane: 2.8, speed: 0.95, when: 'day', move: 'fish', beat: 11, flock: 12 }, { geo: MANTA(), n: 9, size: [0.8, 1.1], y: [2.85, 3.3], lane: 1.4, speed: 0.8, when: 'day', move: 'wings', beat: 1.6 }, { geo: JELLY(0x40e8ff), n: 110, size: [0.26, 0.5], y: [2.5, 3.5], lane: 2.9, speed: 0.07, when: 'night', move: 'jelly', beat: 1.7 }, { geo: JELLY(0xff5ae0), n: 80, size: [0.22, 0.42], y: [2.4, 3.5], lane: 2.9, speed: 0.06, when: 'night', move: 'jelly', beat: 2 }], edge: [0x9af4ff, 0x18c8e8],
  }),
  forest: () => ({
    grow: [{ geo: hanging(2, 1.15, 0x2c5a1e, 0x9ccc3a, 0.055, 0xffa0d0), at: 'top', every: 0.8, size: [0.8, 1.2], sway: 0.09 }, { geo: shelfCaps(4, 0x1fa8b8, 0x9afff0), at: 'foot', every: 1.5, size: [0.8, 1.3], sway: 0 }, { geo: shelfCaps(11, 0xd0602a, 0xffc890), at: 'foot', every: 1.9, size: [0.7, 1.2], sway: 0 }, { geo: hanging(12, 0.7, 0x3a6a24, 0xb8dc50, 0.07, 0).rotateX(Math.PI * 0.86).translate(0, 0, 0.32), at: 'foot', every: 1, size: [0.55, 0.9], sway: 0.05 }],
    life: [{ geo: BUTTER(0xff8a20, 0xffd040), n: 240, size: [0.13, 0.2], y: [1.5, 3.2], lane: 2.9, speed: 0.4, when: 'day', move: 'wings', beat: 13 }, { geo: BUTTER(0x3a80ff, 0x9ae0ff), n: 180, size: [0.13, 0.2], y: [1.5, 3.2], lane: 2.9, speed: 0.4, when: 'day', move: 'wings', beat: 12 }, { geo: BIRD(0x2aa84a, 0xffd23a), n: 60, size: [0.26, 0.36], y: [2.7, 3.4], lane: 2, speed: 2.2, when: 'day', move: 'wings', beat: 11, flock: 3 }, { geo: BUTTER(0x7affd8, 0xd8fff0), n: 220, size: [0.14, 0.24], y: [1.7, 3.3], lane: 2.8, speed: 0.25, when: 'night', move: 'wings', beat: 6 }, { geo: painted(new THREE.IcosahedronGeometry(0.5, 1), one(0xffe860, 1.5)), n: 900, size: [0.022, 0.04], y: [0.5, 3.6], lane: 3.6, speed: 0.1, when: 'night', move: 'float' }], edge: [0xe8f08a, 0x30d8a0],
  }),
  sky: () => ({
    grow: [{ geo: puffs(3), at: 'foot', every: 1.1, size: [0.55, 0.85], sway: 0.015 }, { geo: puffs(9), at: 'top', every: 1.4, size: [0.55, 0.9], sway: 0.015 }, { geo: mobile(6), at: 'top', every: 1.2, size: [0.8, 1.1], sway: 0.06 }],
    life: [{ geo: BIRD(0xf6f2ea, 0xff7a5a), n: 210, size: [0.24, 0.36], y: [2.3, 3.4], lane: 2.6, speed: 1.6, when: 'day', move: 'wings', beat: 6, flock: 7 }, { geo: MANTA(), n: 8, size: [0.8, 1.15], y: [2.9, 3.3], lane: 1.3, speed: 0.6, when: 'day', move: 'wings', beat: 1.3 }, { geo: LAMP(), n: 200, size: [0.24, 0.4], y: [2.3, 3.5], lane: 2.9, speed: 0.12, when: 'night', move: 'float' }, { geo: WHALE(), n: 9, size: [0.9, 1.25], y: [2.75, 3.2], lane: 1.4, speed: 0.5, when: 'night', move: 'wings', beat: 1.1 }], edge: [0xffe2b0, 0x6a7cff],
  }),
};
const LIFE_V = `attribute vec4 aC; uniform float t,sway,beat,mode; varying vec4 vC; varying vec3 vN,vW;
void main(){ vec3 p=position; vec3 o=instanceMatrix[3].xyz; float ph=o.x*3.1+o.z*5.3;
 if(mode>.5&&mode<1.5){ p.z+=sin(t*beat+ph*.1-p.x*4.)*.09*(.4-p.x); }
 if(mode>1.5&&mode<2.5){ float a=sin(t*beat+float(gl_InstanceID)*2.4)*.75; p.y+=abs(position.z)*sin(a); p.z*=cos(a); }
 if(mode>2.5&&mode<3.5){ float s=1.+.13*sin(t*beat+float(gl_InstanceID)-position.y*1.6); p.xz*=s; p.x+=sin(t*1.1+p.y*3.+float(gl_InstanceID))*.09*min(0.,p.y); }
 p.xz+=sway*abs(position.y)*vec2(sin(t*.9+ph),cos(t*.7+ph)*.5);
 vec4 w=instanceMatrix*vec4(p,1.); vN=normalize(mat3(instanceMatrix)*normal); vW=w.xyz; vC=aC; gl_Position=projectionMatrix*viewMatrix*w; }`;
const LIFE_F = `uniform float night,dusk; varying vec4 vC; varying vec3 vN,vW;
void main(){ vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.), up=normalize(vec3(0.,${RING.r}.,0.)-vec3(vW.xy,0.)), V=normalize(cameraPosition-vW); float l=.55+.45*dot(N,up),r=pow(1.-abs(dot(N,V)),2.5);
 vec3 d=vC.rgb*(.42+.75*l)+r*.12, n=vC.rgb*(.1+.12*l)*vec3(.6,.8,1.4)+vC.rgb*vC.a*(.75+.6*r); gl_FragColor=vec4(mix(d,n,night)*mix(vec3(1.),vec3(1.15,.88,.72),dusk*.6),1.); }`;
const lifeMat = (mode: number, sway = 0, beat = 1) => new THREE.ShaderMaterial({ uniforms: { ...U, sway: { value: sway }, beat: { value: beat }, mode: { value: mode } }, vertexShader: LIFE_V, fragmentShader: LIFE_F, side: THREE.DoubleSide });

class Dress {
  readonly root = new THREE.Group();
  private readonly life: { s: Sort; m: THREE.InstancedMesh; x: Float32Array }[] = [];
  private readonly edge: THREE.MeshBasicMaterial;
  private readonly look: Look;
  constructor(id: Theme) {
    const [wall, up] = SCENES[id], look = (this.look = LOOKS[id]()), mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: wall, side: THREE.DoubleSide }), over = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT_UP, fragmentShader: up, side: THREE.DoubleSide });
    const walls: THREE.BufferGeometry[] = [], edges: THREE.BufferGeometry[] = [], n = 40, step = ROUND / n, r = rng(77);
    for (const s of SPANS) { const d = s.near ? 1 : -1, z = (s.near ? NEAR : FAR) + d * 0.035; walls.push(sheet(s.x0, s.x1, Y0, Y1, z, d)); for (const [a, b, c, e] of [[s.x0, s.x1, Y0 - 0.03, Y0], [s.x0, s.x1, Y1, Y1 + 0.03], [s.x0 - 0.03, s.x0, Y0, Y1], [s.x1, s.x1 + 0.03, Y0, Y1]]) edges.push(sheet(a, b, c, e, z + d * 0.004, d)); }
    // The rooms' side walls, where nothing hangs; and the bay's great wall.
    for (const m of ROOMS) if (!m.homes && !['room', 'council', 'simulator'].includes(m.id)) { const far = m.side === 'far', z0 = inRoom(m, 0, 0.5).z, z1 = inRoom(m, 0, m.d - 0.5).z; for (const q of [-1, 1]) walls.push(side(m.s, m.s + q * (m.w / 2 - 0.03), Math.min(z0, z1), Math.max(z0, z1), 1.12, m.h - 0.25, q)); void far; }
    for (const [a, b] of [[-31, -2.4], [2.4, 31]]) walls.push(big(sheet(a, b, 1.2, 10.2, HALL.z1 - 0.06, -1, 0)));
    for (const q of [-1, 1]) walls.push(big(side(0, q * 31.9, HALL.z0 + 1, HALL.z1 - 0.5, 3.4, 10.2, q)));
    const ceil: THREE.BufferGeometry[] = [];
    for (let k = 0; k < n; k++) { const x = wrap(k * step + step / 2); for (const q of [-1, 1]) for (const e of [-1, 1]) { const a = x + (e < 0 ? -step / 2 + 0.14 : 0.3), b = x + (e < 0 ? -0.3 : step / 2 - 0.14); if (q > 0) ceil.push(overhead(a, b, MID - 3.3, MID + 3.3, 3.955)); } }
    const add = (g: THREE.BufferGeometry[], m: THREE.Material) => { const o = new THREE.Mesh(mergeGeometries(g)!, m); o.frustumCulled = false; this.root.add(o); };
    add(walls, mat); add(ceil, over); const floor: THREE.BufferGeometry[] = []; for (let k = 0; k < n; k++) floor.push(overhead(-ROUND / 2 + k * step, -ROUND / 2 + (k + 1) * step, NEAR, FAR, 0.022)); add(floor, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT_UP, fragmentShader: FLOORS[id].replace('MIDZ', MID.toFixed(2)), side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); add(edges, (this.edge = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false })));
    // What grows out of them: at a sheet's foot and head, thicker towards its ends.
    const M = new THREE.Matrix4(), Q = new THREE.Matrix4();
    for (const g of look.grow) {
      const at: THREE.Matrix4[] = [];
      for (const s of SPANS) { const w = s.x1 - s.x0, c = Math.max(1, Math.round(w / (g.every * 1.5))); for (let i = 0; i < c; i++) { const e = r(), x = s.x0 + 0.15 + (w - 0.3) * (i % 2 ? 1 - e * e * 0.5 : e * e * 0.5), y = g.at === 'foot' ? 1.1 + r() * 0.05 : 3.72, k = g.size[0] + r() * (g.size[1] - g.size[0]), f = ringFrame(x, 0, 1); M.makeRotationZ(f.a).setPosition(f.x - Math.sin(f.a) * y, f.y + Math.cos(f.a) * y, s.near ? NEAR + 0.03 : FAR - 0.03); at.push(M.clone().multiply(Q.makeRotationY((s.near ? 0 : Math.PI) + (r() - 0.5) * 0.5)).multiply(Q.makeScale(k * (r() < 0.5 ? -1 : 1), k, k))); } }
      const m = new THREE.InstancedMesh(g.geo, lifeMat(0, g.sway), at.length); at.forEach((a, i) => m.setMatrixAt(i, a)); m.frustumCulled = false; this.root.add(m);
    }
    const mode = { fish: 1, wings: 2, jelly: 3, float: 0 } as const;
    for (const s of look.life) {
      const m = new THREE.InstancedMesh(s.geo, lifeMat(mode[s.move], 0, s.beat ?? 1), s.n), x = new Float32Array(s.n * 6), fl = s.flock ?? 1; m.frustumCulled = false;
      let c = [0, 0, 0, 1];
      for (let i = 0; i < s.n; i++) { if (i % fl === 0) c = [r() * ROUND, s.y[0] + r() * (s.y[1] - s.y[0]), (r() * 2 - 1) * s.lane, r() < 0.5 ? -1 : 1]; const j = fl > 1 ? 1 : 0; x.set([c[0] + j * (r() - 0.5) * fl * 0.22, Math.min(s.y[1], Math.max(s.y[0], c[1] + j * (r() - 0.5) * 0.7)), Math.max(-s.lane, Math.min(s.lane, c[2] + j * (r() - 0.5) * 0.9)), c[3], s.size[0] + r() * (s.size[1] - s.size[0]), r() * 9], i * 6); }
      this.root.add(m); this.life.push({ s, m, x });
    }
  }
  step(t: number, night: number): void {
    this.edge.color.copy(col(this.look.edge[0])).lerp(col(this.look.edge[1]), night);
    const M = new THREE.Matrix4(), Q = new THREE.Matrix4(), E = new THREE.Euler();
    for (const { s, m, x } of this.life) {
      const on = s.when === 'day' ? 1 - Math.min(1, night * 2) : Math.max(0, night * 2 - 1); m.visible = on > 0.01; if (!m.visible) continue;
      const wild = s.move === 'wings' && (s.beat ?? 0) > 5 && !s.flock ? 1 : 0.35;
      for (let i = 0; i < s.n; i++) {
        const [x0, y0, z0, d, k, h] = x.subarray(i * 6, i * 6 + 6), px = x0 + d * s.speed * t + wild * Math.sin(t * 0.7 + h), py = y0 + 0.1 * Math.sin(t * 0.6 + h) + wild * 0.12 * Math.sin(t * 1.7 + h * 2), pz = MID + z0 + wild * 0.35 * Math.sin(t * 0.45 + h), f = ringFrame(wrap(px), 0, 1);
        M.makeRotationZ(f.a).setPosition(f.x - Math.sin(f.a) * py, f.y + Math.cos(f.a) * py, pz); const turn = s.move === 'jelly' || s.move === 'float' ? h : (d > 0 ? 0 : Math.PI) - d * wild * 0.35 * Math.cos(t * 0.45 + h);
        m.setMatrixAt(i, M.multiply(Q.makeRotationFromEuler(E.set(0, turn, s.move === 'fish' ? 0.1 * Math.sin(t + h) : 0))).multiply(Q.makeScale(k * on, k * on, k * on)));
      }
      m.instanceMatrix.needsUpdate = true;
    }
  }
}
/** The same picture for a hall 11 m high: all in it 3 times as large. */
function big(g: THREE.BufferGeometry): THREE.BufferGeometry { const a = g.attributes.aAt; for (let i = 0; i < a.count; i++) { a.setZ(i, a.getZ(i) / 3); a.setW(i, 0.75 + (a.getW(i) - 1.2) / 3); }; return g; }
/** A sheet on a wall across the street: x stays, z runs. Its way into the wall is ±x, so it takes the frame turned. */
function side(level: number, x: number, z0: number, z1: number, y0: number, y1: number, q: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1), p = g.attributes.position, at = new Float32Array(p.count * 4), f = ringFrame(level, x - level, 0);
  for (let i = 0; i < p.count; i++) { const z = z0 + (p.getX(i) + 0.5) * (z1 - z0), y = y0 + (p.getY(i) + 0.5) * (y1 - y0); p.setXYZ(i, f.x - Math.sin(f.a) * y, f.y + Math.cos(f.a) * y, z); at.set([f.a, q * 2, z, y], i * 4); }
  g.setAttribute('aAt', new THREE.BufferAttribute(at, 4)); return g;
}

// ---------- the live picture ----------
export const nightOf = (h: number) => { const s = (a: number, b: number) => { const k = Math.min(1, Math.max(0, (h - a) / (b - a))); return k * k * (3 - 2 * k); }; return 1 - s(5, 7.5) + s(18.5, 21); };
export const duskOf = (h: number) => Math.max(0, 1 - Math.abs(h - 6.4) / 1.5) + Math.max(0, 1 - Math.abs(h - 19.2) / 1.7);
class Live {
  readonly renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  readonly scene = new THREE.Scene(); readonly cam = new THREE.PerspectiveCamera(66, 1, 0.05, 900);
  readonly model = new StationModel(); readonly hemi = new THREE.HemisphereLight(0xdfe8f5, 0x8a8278, 1.7); readonly sun = new THREE.DirectionalLight(0xfff2dd, 1.7);
  readonly plan = planStation(planBay([])); readonly dress: Partial<Record<Theme, Dress>> = {};
  theme: Theme | 'none' = 'reef'; hour = 10; play = true; walk = true; at = { x: 20, z: MID }; yaw = -1.25; pitch = 0.1; hop = 0; vy = 0; keys = new Set<string>(); v = { x: 0, z: 0 }; t = 40; onHour = (_: number) => {};
  constructor(readonly host: HTMLElement) {
    host.prepend(this.renderer.domElement); this.renderer.domElement.tabIndex = 0; this.scene.background = new THREE.Color(0x02030a); this.scene.add(this.model.root, this.hemi, this.sun);
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, glow = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glow ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })); m.position.set(x, y, z); this.scene.add(m); }, H = HALL.height, D = HALL.z1 - HALL.z0, zm = (HALL.z0 + HALL.z1) / 2;
    box(64, 0.4, D, 0, -0.2, zm, 0x6b7078); box(64, 0.4, D, 0, H + 0.2, zm, 0x7d8694); for (const s of [-1, 1]) { box(0.4, H, D, s * 32.2, H / 2, zm, 0x59616d); box(30.7, H, 0.2, s * 16.65, H / 2, HALL.z1 + 0.1, 0x59616d); } box(2.6, H - 2.9, 0.2, 0, 2.9 + (H - 2.9) / 2, HALL.z1 + 0.1, 0x59616d);
    for (let z = HALL.z0 + 3; z < HALL.z1; z += 6) { box(64, 0.5, 0.5, 0, H - 0.2, z, 0x3a414c); for (const x of [-16, 0, 16]) box(7, 0.1, 0.5, x, H - 0.5, z, 0xffd9a0, true); }
    for (const [id, x] of [['basic', -9], ['scout', 9], ['hauler', 20]] as const) { const l = buildLander(id); l.position.set(x, 0, 5); this.scene.add(l); }
    const c = this.renderer.domElement; let drag: [number, number] | null = null;
    c.onpointerdown = (e) => { drag = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); c.focus(); this.walk = false; };
    c.onpointermove = (e) => { if (!drag) return; this.yaw += (e.clientX - drag[0]) * 0.004; this.pitch = Math.max(-1.3, Math.min(1.3, this.pitch + (e.clientY - drag[1]) * 0.004)); drag = [e.clientX, e.clientY]; };
    c.onpointerup = () => (drag = null);
    c.onkeydown = (e) => { if (/^(Key[WASD]|Space|Shift.*|Arrow.*)$/.test(e.code)) { e.preventDefault(); this.keys.add(e.code); this.walk = false; } }; c.onkeyup = (e) => void this.keys.delete(e.code); c.onblur = () => this.keys.clear();
    let last = performance.now(), seen = true; new IntersectionObserver((e) => (seen = e[0].isIntersecting)).observe(host);
    const loop = (now: number) => { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (seen && !this.held) this.frame(dt); }; requestAnimationFrame(loop);
  }
  held = false;
  frame(dt: number): void {
    const el = this.renderer.domElement, w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight), pr = Math.min(1.5, devicePixelRatio);
    if (el.width !== Math.floor(w * pr) || el.height !== Math.floor(h * pr)) { this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    this.t += dt; if (this.play) { this.hour = (this.hour + dt * 0.8) % 24; this.onHour(this.hour); }
    const K = this.keys, f = this.walk ? 0.35 : +(K.has('KeyW') || K.has('ArrowUp')) - +(K.has('KeyS') || K.has('ArrowDown')), s = +(K.has('KeyD') || K.has('ArrowRight')) - +(K.has('KeyA') || K.has('ArrowLeft')), sp = K.has('ShiftLeft') ? 7 : 4, c = Math.cos(this.yaw), q = Math.sin(this.yaw), k = 1 - Math.exp(-12 * dt);
    this.v.x += ((s * c - f * q) * sp - this.v.x) * k; this.v.z += ((-s * q - f * c) * sp - this.v.z) * k; if (this.walk) { this.v.x = 1.3; this.v.z = (MID - this.at.z) * 0.5; } walkIn(this.plan, this.at, this.v.x * dt, this.v.z * dt);
    if (K.has('Space') && this.hop === 0) this.vy = 4.4; this.hop = Math.max(0, this.hop + this.vy * dt); this.vy = this.hop > 0 ? this.vy - 9.8 * dt : 0;
    this.draw();
  }
  draw(): void {
    const n = nightOf(this.hour), z = zoneAt(this.plan, this.at), f = frameAt(this.plan, this.at), eye = 1.65 + this.hop, ux = -Math.sin(f.a), uy = Math.cos(f.a), M = (this.model as unknown as { mats: Record<string, THREE.MeshBasicMaterial> }).mats, on = this.theme !== 'none';
    U.t.value = this.t; U.night.value = n; U.dusk.value = Math.min(1, duskOf(this.hour));
    const tint = { reef: 0x5aa8ff, forest: 0x62c8c0, sky: 0x7a86ff, none: 0xffffff }[this.theme], d = on ? n : 0;
    for (const m of [M.matte, M.metal]) m.color.setHex(0xffffff).lerp(new THREE.Color(tint).multiplyScalar(0.42), d); M.glow.color.setHex(0xffffff).lerp(new THREE.Color(tint).multiplyScalar(0.75), d * 0.8);
    this.hemi.intensity = 1.7 * (1 - 0.38 * n); this.sun.intensity = this.hemi.intensity;
    this.cam.position.set(f.x + ux * eye, f.y + uy * eye, this.at.z); this.hemi.position.set(ux, uy, 0); this.sun.position.set(12 * uy + 30 * ux, -12 * ux + 30 * uy, 18);
    this.cam.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), f.a).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')));
    for (const id of Object.keys(SCENES) as Theme[]) { if (id === this.theme && !this.dress[id]) this.scene.add((this.dress[id] = new Dress(id)).root); const o = this.dress[id]; if (o) { o.root.visible = id === this.theme; if (o.root.visible) o.step(this.t, n); } }
    this.model.sight(z.id, z.s ?? this.at.x); this.renderer.render(this.scene, this.cam);
  }
  shot(o: { theme: Theme | 'none'; hour: number; x: number; z: number; yaw: number; pitch: number; t?: number }): void { this.held = true; this.play = this.walk = false; this.theme = o.theme; this.hour = o.hour; this.at = { x: o.x, z: o.z }; this.yaw = o.yaw; this.pitch = o.pitch; this.t = o.t ?? 40; this.hop = 0; this.frame(0); }
}
Object.assign(window, { StationLive: Live, MIDZ: MID, SPANS });
