// Puts pieces together: each is of one surface and one colour; all of a surface become one mesh.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { surface, type Surf } from './surfaces';

export type Mat = Surf | 'glow' | 'glass';
export interface O { r?: number; ry?: number; rx?: number; rz?: number; turn?: boolean; k?: number }
export const rng = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const C = new THREE.Color();
/** A box with round edges, from one made once for each fineness: every point is a corner's, pushed out along its normal. */
const ROUND = new Map<number, THREE.BufferGeometry>();
function rounded(w: number, h: number, d: number, seg: number, r: number): THREE.BufferGeometry {
  let t = ROUND.get(seg); if (!t) ROUND.set(seg, (t = new RoundedBoxGeometry(1, 1, 1, seg, 0.25)));
  const g = new THREE.BufferGeometry(), p = t.attributes.position, n = t.attributes.normal, q = new Float32Array(p.count * 3), a = w / 2 - r, b = h / 2 - r, c = d / 2 - r;
  for (let i = 0; i < p.count; i++) q.set([Math.sign(p.getX(i)) * a + n.getX(i) * r, Math.sign(p.getY(i)) * b + n.getY(i) * r, Math.sign(p.getZ(i)) * c + n.getZ(i) * r], i * 3);
  return g.setAttribute('position', new THREE.BufferAttribute(q, 3)).setAttribute('normal', n.clone());
}
export class Build {
  readonly parts = new Map<Mat, THREE.BufferGeometry[]>();
  readonly rnd = rng(7);
  private at = new THREE.Matrix4();
  /** `soft`: edges are rounded; `clay`: no pictures on it; `one`: every room in the station's own white. */
  constructor(readonly soft: boolean, readonly clay: boolean, readonly one: boolean) {}
  /** What is made in `fn` stands at a place, turned. */
  put(x: number, y: number, z: number, ry: number, fn: () => void): void { const old = this.at; this.at = old.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); fn(); this.at = old; }
  geo(s: Mat, g0: THREE.BufferGeometry, color: number, turn = false, k = 1): void {
    if (this.one) { if (s === 'plank') { s = 'stone'; color = 0xc9ced4; } else if (s === 'wood') { s = 'paint'; color = 0xe4e8ec; } else if (s === 'plaster' || s === 'panel') { s = 'panel'; color = 0xdfe3e7; } else if (s === 'deck') { s = 'stone'; color = 0xc9ced4; } else if (s === 'leather' || s === 'cloth') color = 0x3a7f96; }
    const g = g0.index ? g0.toNonIndexed() : g0; g.applyMatrix4(this.at); g.computeBoundingBox();
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), c = new Float32Array(p.count * 3), m = s === 'glow' || s === 'glass' ? 1 : surface(s).m, a = this.rnd(), b = this.rnd();
    // The grain runs along the piece.
    const z = g.boundingBox!.getSize(new THREE.Vector3()), floor = s === 'plank' || s === 'deck' || s === 'stone' || s === 'tile' || s === 'panel' || s === 'plaster', o = floor ? 0 : 1;
    C.setHex(color); if (this.clay) C.offsetHSL(0, 0.06, 0.03);
    for (let i = 0; i < p.count; i++) {
      const X = Math.abs(n.getX(i)), Y = Math.abs(n.getY(i)), Z = Math.abs(n.getZ(i)); let u: number, v: number, swap: boolean;
      if (Y >= X && Y >= Z) { u = p.getX(i); v = p.getZ(i); swap = z.z > z.x; } else if (X >= Z) { u = p.getZ(i); v = p.getY(i); swap = z.y > z.z; } else { u = p.getX(i); v = p.getY(i); swap = z.y > z.x; }
      if (floor ? turn : swap !== turn) [u, v] = [v, u];
      uv[i * 2] = u / m + a * o; uv[i * 2 + 1] = v / m + b * o; c.set([C.r * k, C.g * k, C.b * k], i * 3);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    for (const q of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(q)) g.deleteAttribute(q);
    if (!this.parts.has(s)) this.parts.set(s, []); this.parts.get(s)!.push(g);
  }
  /** `y`: its foot. */
  box(s: Mat, w: number, h: number, d: number, x: number, y: number, z: number, c: number, o: O = {}): void {
    const r = Math.min(o.r ?? 0.012, w * 0.49, h * 0.49, d * 0.49), g = this.soft && r > 0.002 ? rounded(w, h, d, r > 0.03 ? 3 : 1, r) : new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)).setPosition(x, y + h / 2, z); g.applyMatrix4(m); this.geo(s, g, c, o.turn, o.k);
  }
  cyl(s: Mat, r0: number, r1: number, h: number, x: number, y: number, z: number, c: number, o: O & { n?: number } = {}): void {
    const g = new THREE.CylinderGeometry(r0, r1, h, o.n ?? (this.soft ? 28 : 14)); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)).setPosition(x, y + h / 2, z)); this.geo(s, g, c, o.turn, o.k);
  }
  turned(s: Mat, pts: [number, number][], x: number, y: number, z: number, c: number, n = 24, k = 1): void { this.geo(s, new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n).translate(x, y, z), c, false, k); }
  ring(s: Mat, R: number, r: number, x: number, y: number, z: number, c: number, o: O & { arc?: number } = {}): void { this.geo(s, new THREE.TorusGeometry(R, r, 10, 48, o.arc ?? 6.2832).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx ?? Math.PI / 2, o.ry ?? 0, o.rz ?? 0)).setPosition(x, y, z)), c, false, o.k); }
  tube(s: Mat, pts: [number, number, number][], r: number, c: number, k = 1, bend = 0.12): void {
    const path = new THREE.CurvePath<THREE.Vector3>(), v = pts.map((p) => new THREE.Vector3(...p)); let from = v[0];
    for (let i = 1; i < v.length; i++) { if (i === v.length - 1) { path.add(new THREE.LineCurve3(from, v[i])); break; } const a = v[i].clone().lerp(v[i - 1], Math.min(0.45, bend / v[i].distanceTo(v[i - 1]))), b = v[i].clone().lerp(v[i + 1], Math.min(0.45, bend / v[i].distanceTo(v[i + 1]))); path.add(new THREE.LineCurve3(from, a)); path.add(new THREE.QuadraticBezierCurve3(a, v[i], b)); from = b; }
    this.geo(s, new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, v.length * 14, r, 12), c, false, k);
  }
  ball(s: Mat, r: number, x: number, y: number, z: number, c: number, k = 1, sy = 1): void { this.geo(s, new THREE.SphereGeometry(r, 24, 16).scale(1, sy, 1).translate(x, y, z), c, false, k); }
  /** A leaf that bends over. */
  blade(x: number, y: number, z: number, a: number, len: number, wide: number, up: number, droop: number, c: number): void {
    const n = 8, p: number[] = [], q = (t: number, s: number) => { const e = up - droop * t, l = len * t, w = wide * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) * s, r = Math.cos(up) * l * (1 + 0.15 * droop * t), h = Math.sin(up) * l - droop * 0.42 * l * t; return [x + Math.cos(a) * r - Math.sin(a) * w, y + h + Math.abs(s) * wide * 0.25 + 0 * e, z + Math.sin(a) * r + Math.cos(a) * w]; };
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const A = q(i / n, 0), B = q((i + 1) / n, 0), D = q(i / n, s), E = q((i + 1) / n, s); s > 0 ? p.push(...A, ...D, ...B, ...D, ...E, ...B) : p.push(...A, ...B, ...D, ...D, ...B, ...E); }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); this.geo('leaf', g, c);
  }
  done(): Map<Mat, THREE.BufferGeometry> { return new Map([...this.parts].map(([k, l]) => { const g = mergeGeometries(l)!; for (const x of l) x.dispose(); return [k, g]; })); }
}
