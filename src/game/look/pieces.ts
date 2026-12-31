import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mulberry32 } from '../../core/random';
import { RING } from '../../data/station';
import { sizeOf, type Surf } from './surfaces';

/**
 * Puts a place of the station together out of pieces (station graphics design): each is of one surface and one colour, and
 * all of one surface become one mesh. Pieces are placed flat, as the plan has them, and bent onto the ring at the end.
 * Nothing here needs a page: it runs in a worker.
 */
export type Mat = Surf | 'glow' | 'neon' | 'glass';
/** `r`: how round its edges are; `turn`: the grain runs across it; `k`: how bright; `n`: sides of what is round. */
export interface Opt { r?: number; ry?: number; rx?: number; rz?: number; turn?: boolean; k?: number; n?: number }
/** What a mesh is made of; the colour of what shines is not held to 1. */
export interface Part { sub: string; mat: Mat; floor: boolean; pos: Float32Array; nor: Int8Array; uv: Float32Array; col: Uint8Array | Float32Array; idx: Uint32Array }

const C = new THREE.Color(), M = new THREE.Matrix4(), E = new THREE.Euler(), V = new THREE.Vector3(), N = new THREE.Vector3();
const lit = (m: Mat): boolean => m === 'glow' || m === 'neon';
/** Surfaces whose picture lies the same way over all pieces, as tiles do; on the others the grain runs along each piece. */
const LAID = new Set<Mat>(['plank', 'deck', 'stone', 'tile', 'panel', 'plaster', 'brick']);

/** A box whose edges are cut off, 24 points as any box has: the light runs over the cuts as if they were round. */
function cut(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], i: number[] = [], H = [w / 2, h / 2, d / 2];
  // Of every corner three points, one on each of its faces.
  for (let k = 0; k < 8; k++) for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) {
    const s = (k >> c) & 1 ? 1 : -1;
    p.push(s * (H[c] - (c === a ? 0 : r)));
    n.push(c === a ? s : 0);
  }
  const at = (k: number, a: number) => k * 3 + a, face = (q: number[], out: number[]) => {
    const [A, B, D] = q.map((k) => new THREE.Vector3(p[k * 3], p[k * 3 + 1], p[k * 3 + 2])), up = B.clone().sub(A).cross(D.clone().sub(A));
    if (up.dot(V.set(out[0], out[1], out[2])) < 0) q.reverse();
    for (let k = 2; k < q.length; k++) i.push(q[0], q[k - 1], q[k]);
  };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, c = (a + 2) % 3, B = 1 << b, D = 1 << c;
    for (const s of [0, 1]) {
      const o = [0, 0, 0], k = s << a;
      o[a] = s ? 1 : -1;
      face([at(k, a), at(k | B, a), at(k | B | D, a), at(k | D, a)], o);
    }
    // The cuts along axis a, between the faces b and c.
    for (const x of [0, 1]) for (const y of [0, 1]) {
      const o = [0, 0, 0], k = (x << b) | (y << c), l = k | (1 << a);
      o[b] = x ? 1 : -1;
      o[c] = y ? 1 : -1;
      face([at(k, b), at(l, b), at(l, c), at(k, c)], o);
    }
  }
  for (let k = 0; k < 8; k++) face([at(k, 0), at(k, 1), at(k, 2)], [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1]);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)).setIndex(i);
}

let soft: { p: THREE.BufferAttribute; n: THREE.BufferAttribute; i: number[] } | null = null;
/** A cushion: a box that is truly round at its edges, from one made once. */
function cushion(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  if (!soft) {
    const g = new RoundedBoxGeometry(1, 1, 1, 2, 0.25), p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute, seen = new Map<string, number>(), at: number[] = [], i: number[] = [];
    for (let k = 0; k < p.count; k++) {
      const key = [p.getX(k), p.getY(k), p.getZ(k)].map((v) => v.toFixed(4)).join();
      if (!seen.has(key)) {
        seen.set(key, at.length);
        at.push(k);
      }
      i.push(seen.get(key)!);
    }
    const pick = (a: THREE.BufferAttribute) => new THREE.Float32BufferAttribute(at.flatMap((k) => [a.getX(k), a.getY(k), a.getZ(k)]), 3);
    soft = { p: pick(p), n: pick(n), i };
  }
  const { p, n, i } = soft, q = new Float32Array(p.count * 3), H = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let k = 0; k < p.count; k++) q.set([Math.sign(p.getX(k)) * H[0] + n.getX(k) * r, Math.sign(p.getY(k)) * H[1] + n.getY(k) * r, Math.sign(p.getZ(k)) * H[2] + n.getZ(k) * r], k * 3);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(q, 3)).setAttribute('normal', n.clone()).setIndex([...i]);
}

/** Where a flat place stands on the ring, as `ringFrame` has it. */
function onRing(level: number | null, x: number): [number, number, number] {
  if (level === null) {
    const a = x / RING.r;
    return [a, RING.r * Math.sin(a), RING.r * (1 - Math.cos(a))];
  }
  const a = level / RING.r, u = x - level;
  return [a, RING.r * Math.sin(a) + u * Math.cos(a), RING.r * (1 - Math.cos(a)) + u * Math.sin(a)];
}

export class Pieces {
  private readonly parts = new Map<string, { sub: string; mat: Mat; floor: boolean; list: THREE.BufferGeometry[] }>();
  /** What pieces belong to that come and go on their own: a door, a tree. */
  sub = '';
  private at = new THREE.Matrix4();
  readonly rnd: () => number;
  /**
   * `level`: the ring's place all of it is level with, or null to follow the ring. `from`: where 0, 0 of what is put is, and
   * `way` −1 when its z goes the other way, as in the rooms on the bay's side.
   */
  constructor(private readonly level: number | null, seed = 7, private readonly from = { x: 0, z: 0, way: 1 as 1 | -1 }) {
    this.rnd = mulberry32(seed);
    this.at = this.home();
  }
  private home(): THREE.Matrix4 {
    return new THREE.Matrix4().makeScale(1, 1, this.from.way).setPosition(this.from.x, 0, this.from.z);
  }
  /** What `fn` makes is by the street's wall at x: z goes out from the wall into the street. */
  byWall(x: number, z: number, way: 1 | -1, fn: () => void): void {
    const old = this.at;
    this.at = new THREE.Matrix4().makeScale(1, 1, way).setPosition(x, 0, z);
    fn();
    this.at = old;
  }

  /** What `fn` makes stands at a place, turned. */
  put(x: number, y: number, z: number, ry: number, fn: () => void): void {
    const old = this.at;
    this.at = old.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    fn();
    this.at = old;
  }

  geo(s: Mat, g: THREE.BufferGeometry, color: number, o: { turn?: boolean; k?: number; floor?: boolean } = {}): void {
    g.applyMatrix4(this.at);
    // Seen in a mirror, a face goes round the other way.
    if (this.at.determinant() < 0) {
      if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
      const q = g.index!;
      for (let i = 0; i < q.count; i += 3) {
        const a = q.getX(i);
        q.setX(i, q.getX(i + 1));
        q.setX(i + 1, a);
      }
    }
    g.computeBoundingBox();
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), c = lit(s) ? new Float32Array(p.count * 4) : new Uint8Array(p.count * 4);
    const m = s === 'glow' || s === 'neon' || s === 'glass' ? 1 : sizeOf(s), laid = LAID.has(s), a = laid ? 0 : this.rnd(), b = laid ? 0 : this.rnd(), z = g.boundingBox!.getSize(new THREE.Vector3()), k = o.k ?? 1;
    C.setHex(color);
    const col = lit(s) ? [C.r * k, C.g * k, C.b * k, 1] : [C.r * k, C.g * k, C.b * k, 1].map((v) => Math.min(255, Math.round(Math.sqrt(v) * 255)));
    for (let i = 0; i < p.count; i++) {
      const X = Math.abs(n.getX(i)), Y = Math.abs(n.getY(i)), Z = Math.abs(n.getZ(i));
      let u: number, v: number, long: boolean;
      if (Y >= X && Y >= Z) [u, v, long] = [p.getX(i), p.getZ(i), z.z > z.x];
      else if (X >= Z) [u, v, long] = [p.getZ(i), p.getY(i), z.y > z.z];
      else [u, v, long] = [p.getX(i), p.getY(i), z.y > z.x];
      if (laid ? o.turn : long !== !!o.turn) [u, v] = [v, u];
      uv[i * 2] = u / m + a;
      uv[i * 2 + 1] = v / m + b;
      c.set(col, i * 4);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(c, 4));
    const key = `${this.sub}|${s}|${!!o.floor}`;
    if (!this.parts.has(key)) this.parts.set(key, { sub: this.sub, mat: s, floor: !!o.floor, list: [] });
    this.parts.get(key)!.list.push(g);
  }

  private place(g: THREE.BufferGeometry, x: number, y: number, z: number, o: Opt): THREE.BufferGeometry {
    return g.applyMatrix4(M.makeRotationFromEuler(E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)).setPosition(x, y, z));
  }

  /** `y`: its foot. */
  box(s: Mat, w: number, h: number, d: number, x: number, y: number, z: number, c: number, o: Opt = {}): void {
    const r = Math.min(o.r ?? 0.012, w * 0.45, h * 0.45, d * 0.45), along = this.level === null ? Math.max(1, Math.ceil(w / 1.2)) : 1;
    const g = along > 1 || r < 0.002 || lit(s) ? new THREE.BoxGeometry(w, h, d, along) : r > 0.035 ? cushion(w, h, d, r) : cut(w, h, d, r);
    this.geo(s, this.place(g, x, y + h / 2, z, o), c, o);
  }
  cyl(s: Mat, r0: number, r1: number, h: number, x: number, y: number, z: number, c: number, o: Opt = {}): void {
    this.geo(s, this.place(new THREE.CylinderGeometry(r0, r1, h, o.n ?? (Math.max(r0, r1) > 0.3 ? 40 : Math.max(r0, r1) > 0.06 ? 20 : 10)), x, y + h / 2, z, o), c, o);
  }
  /** Turned on a lathe: points of its outline (out from the middle, up). */
  turned(s: Mat, pts: readonly (readonly [number, number])[], x: number, y: number, z: number, c: number, o: Opt = {}): void {
    this.geo(s, this.place(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), o.n ?? 24), x, y, z, o), c, o);
  }
  /** Lies flat unless turned. */
  ring(s: Mat, R: number, r: number, x: number, y: number, z: number, c: number, o: Opt & { arc?: number } = {}): void {
    this.geo(s, this.place(new THREE.TorusGeometry(R, r, 8, o.n ?? (R > 0.5 ? 56 : 28), o.arc ?? Math.PI * 2), x, y, z, { rx: Math.PI / 2, ...o }), c, o);
  }
  ball(s: Mat, r: number, x: number, y: number, z: number, c: number, o: Opt & { flat?: number } = {}): void {
    this.geo(s, this.place(new THREE.SphereGeometry(r, o.n ?? (r > 0.15 ? 28 : 12), r > 0.15 ? 18 : 8).scale(1, o.flat ?? 1, 1), x, y, z, o), c, o);
  }
  /** A pipe through points, its corners bent. */
  tube(s: Mat, pts: readonly (readonly [number, number, number])[], r: number, c: number, o: Opt & { bend?: number } = {}): void {
    const path = new THREE.CurvePath<THREE.Vector3>(), v = pts.map((p) => new THREE.Vector3(...p)), bend = o.bend ?? 0.12;
    let from = v[0];
    for (let i = 1; i < v.length; i++) {
      if (i === v.length - 1) {
        path.add(new THREE.LineCurve3(from, v[i]));
        break;
      }
      const a = v[i].clone().lerp(v[i - 1], Math.min(0.45, bend / v[i].distanceTo(v[i - 1]))), b = v[i].clone().lerp(v[i + 1], Math.min(0.45, bend / v[i].distanceTo(v[i + 1])));
      path.add(new THREE.LineCurve3(from, a));
      path.add(new THREE.QuadraticBezierCurve3(a, v[i], b));
      from = b;
    }
    this.geo(s, new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, v.length === 2 ? 1 : v.length * 10, r, r > 0.08 ? 14 : 8), c, o);
  }
  /** A leaf that bends over; `a`: which way, `up`: how steep it starts. */
  blade(x: number, y: number, z: number, a: number, len: number, wide: number, up: number, droop: number, c: number): void {
    const n = 5, p: number[] = [], i: number[] = [];
    for (let k = 0; k <= n; k++) for (const s of [-1, 0, 1]) {
      const t = k / n, l = len * t, w = wide * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) * s, r = Math.cos(up) * l * (1 + 0.15 * droop * t), h = Math.sin(up) * l - droop * 0.42 * l * t;
      p.push(x + Math.cos(a) * r - Math.sin(a) * w, y + h + Math.abs(s) * wide * 0.25, z + Math.sin(a) * r + Math.cos(a) * w);
    }
    for (let k = 0; k < n; k++) for (const s of [0, 1]) {
      const q = k * 3 + s;
      i.push(q, q + 1, q + 3, q + 1, q + 4, q + 3);
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setIndex(i);
    g.computeVertexNormals();
    this.geo('leaf', g, c);
  }
  /** A flat sheet: a floor (`up` 1) or a ceiling (−1). */
  sheet(s: Mat, x0: number, x1: number, z0: number, z1: number, y: number, up: 1 | -1, c: number, o: { turn?: boolean; floor?: boolean; k?: number } = {}): void {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, this.level === null ? Math.ceil((x1 - x0) / 0.8) : 1, 1).rotateX((-up * Math.PI) / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    this.geo(s, g, c, o);
  }

  /** All of it, bent onto the ring. */
  done(): Part[] {
    return [...this.parts.values()].map(({ sub, mat, floor, list }) => {
      const count = list.reduce((a, g) => a + g.attributes.position.count, 0), tris = list.reduce((a, g) => a + (g.index ? g.index.count : g.attributes.position.count), 0);
      const pos = new Float32Array(count * 3), nor = new Int8Array(count * 4), uv = new Float32Array(count * 2), col = lit(mat) ? new Float32Array(count * 4) : new Uint8Array(count * 4), idx = new Uint32Array(tris);
      let v = 0, t = 0;
      for (const g of list) {
        const p = g.attributes.position, n = g.attributes.normal;
        for (let i = 0; i < p.count; i++) {
          V.fromBufferAttribute(p, i);
          N.fromBufferAttribute(n, i).normalize();
          const [a, x, y] = onRing(this.level, V.x), cos = Math.cos(a), sin = Math.sin(a);
          pos.set([x - sin * V.y, y + cos * V.y, V.z], (v + i) * 3);
          nor.set([(N.x * cos - N.y * sin) * 127, (N.x * sin + N.y * cos) * 127, N.z * 127, 0], (v + i) * 4);
        }
        uv.set(g.attributes.uv.array, v * 2);
        col.set(g.attributes.color.array, v * 4);
        if (g.index) for (let i = 0; i < g.index.count; i++) idx[t++] = g.index.getX(i) + v;
        else for (let i = 0; i < p.count; i++) idx[t++] = v + i;
        v += p.count;
        g.dispose();
      }
      return { sub, mat, floor, pos, nor, uv, col, idx };
    });
  }
}
