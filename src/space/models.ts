import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HULLS, type HullId } from '../data/ships';
import { buildHer } from '../ships/motherships';
import { PLANET_TYPES, type PlanetTypeId } from '../data/planetTypes';
import { mulberry32 } from '../core/random';
import { jetFade } from '../render/jetFade';
import { NOZZLES } from './jets';

const hash = (x: number, y: number, z: number): number => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise in space, 0 to 1: on a ball it has no seam. */
function noise(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t);
  const u = s(x - xi), v = s(y - yi), w = s(z - zi), mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const row = (j: number, k: number) => mix(hash(xi, yi + j, zi + k), hash(xi + 1, yi + j, zi + k), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}

/**
 * Rows `from` to `to` of a planet's surface as a picture to wrap round a ball, in the four colours of its kind; `seed`
 * moves its lands about. In parts, so that nobody waits for it.
 */
export function ballRows(type: PlanetTypeId, w: number, h: number, seed: number, out: Uint8ClampedArray, from: number, to: number): void {
  const cols = PLANET_TYPES[type].surface, at = Object.keys(PLANET_TYPES).indexOf(type) * 17.3 + (seed % 97) * 5.1;
  for (let j = from; j < to; j++) {
    const lat = ((j + 0.5) / h - 0.5) * Math.PI, r = Math.cos(lat), y = Math.sin(lat);
    for (let i = 0; i < w; i++) {
      const a = (i / w) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      let n = 0, amp = 0.5;
      for (let o = 0, f = 2.2; o < 6; o++, f *= 2.1, amp *= 0.55) n += amp * noise(x * f + at, y * f + 9, z * f + 4);
      const v = Math.max(0, Math.min(2.999, ((n / 1.07 - 0.25) / 0.5) * 3)), k = Math.floor(v), t = v - k;
      for (let c = 0; c < 3; c++) {
        const sh = 16 - c * 8;
        out[(j * w + i) * 4 + c] = ((cols[k] >> sh) & 255) * (1 - t) + ((cols[k + 1] >> sh) & 255) * t;
      }
      out[(j * w + i) * 4 + 3] = 255;
    }
  }
}

type Paint = THREE.Material;
/** Pieces put together by their paint: a model of hundreds of them is a handful of draws. */
class Kit {
  private readonly bits = new Map<Paint, THREE.BufferGeometry[]>();
  private readonly m = new THREE.Matrix4();
  private readonly o = new THREE.Object3D();

  put(g: THREE.BufferGeometry, paint: Paint, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
    this.o.position.set(x, y, z);
    this.o.rotation.set(rx, ry, rz);
    this.o.updateMatrix();
    this.add(g, paint, this.o.matrix);
  }
  add(g: THREE.BufferGeometry, paint: Paint, m: THREE.Matrix4): void {
    const list = this.bits.get(paint) ?? [];
    list.push((g.index ? g.toNonIndexed() : g).applyMatrix4(m));
    this.bits.set(paint, list);
  }
  /** A round bar along z. */
  bar(r0: number, r1: number, l: number, paint: Paint, z: number, x = 0, y = 0, n = 24): void {
    this.put(new THREE.CylinderGeometry(r0, r1, l, n), paint, x, y, z, Math.PI / 2);
  }
  /** A strut from one point to another. */
  strut(a: THREE.Vector3, b: THREE.Vector3, w: number, paint: Paint): void {
    this.o.position.addVectors(a, b).multiplyScalar(0.5);
    this.o.lookAt(b);
    this.o.updateMatrix();
    this.add(new THREE.BoxGeometry(w, w, a.distanceTo(b)), paint, this.m.copy(this.o.matrix));
  }
  into(to: THREE.Object3D): void {
    for (const [paint, list] of this.bits) to.add(new THREE.Mesh(mergeGeometries(list), paint));
    this.bits.clear();
  }
}

const lam = (color: number, emissive = 0) => new THREE.MeshLambertMaterial({ color, emissive });
const lit = (color: number) => new THREE.MeshBasicMaterial({ color });
const TAU = Math.PI * 2;

/** What weighs, t, and where on the axis, m: cargo and fuel by what is in them. */
export const WEIGHTS: readonly { t: number; z: number; of?: 'cargo' | 'fuel' }[] = [
  { t: 56, z: -68 }, { t: 100, z: -55 }, { t: 110, z: -42 }, { t: 60, z: -5 }, { t: 0, z: -19, of: 'cargo' }, { t: 0, z: 12, of: 'fuel' }, { t: 74, z: 36 }, { t: 300, z: 47 },
];

export interface MothershipModel {
  /** All of her in `root` but what is hung on it later. */
  hull: THREE.Group;
  root: THREE.Group;
  /** What turns round her for weight. */
  spin: THREE.Object3D;
  /** Her cargo boxes, in the order they are filled so that she stays in balance. */
  boxes: THREE.Object3D[];
  /** The shuttles on her deck. */
  bays: THREE.Object3D[];
  flame: THREE.Mesh;
  /** Her small jets, a flame for each of her `NOZZLES` in that order; apart from `root`, to show when she is hidden. */
  jetRoot: THREE.Group;
  jets: THREE.Mesh[];
}
/**
 * Each hull in her own metres: how far from her middle the dock on her nose is, how far she reaches sideways where the
 * station's port is beside her, and where her pilot sits.
 */
export const HER: Readonly<Record<HullId, { nose: number; reach: number; seat: number }>> = {
  standard: { nose: -64.2, reach: 12.65, seat: -58 },
  ox: { nose: -65.5, reach: 10.25, seat: -58 },
  clipper: { nose: -64.4, reach: 24.8, seat: -50 },
  freighter: { nose: -75.9, reach: 12.05, seat: -70 },
  carrier: { nose: -82.9, reach: 28.25, seat: -78 },
};
/** m from her middle to the dock on her nose, as she is drawn. */
export const noseOf = (hull: HullId): number => HER[hull].nose * HULLS[hull].size;

/**
 * A mothership (space flight design, "Weight"; ship looks design), in metres, her nose −z: crew in front, far from the
 * reactor at the back; everything heavy lies on the axis the engine pushes along, or in pairs across it.
 */
export function buildMothership(id: HullId = 'standard'): MothershipModel {
  const root = new THREE.Group(), { body, spin, boxes, bays, flame } = buildHer(id);
  body.scale.setScalar(HULLS[id].size);
  root.add(body);
  // The small jets: narrow and bright at the nozzle, spreading and fading out, 18 m long at full.
  const jetRoot = new THREE.Group(), cone = new THREE.ConeGeometry(1.5, 18, 12, 1, true).rotateX(Math.PI).translate(0, 9, 0), up = new THREE.Vector3(0, 1, 0);
  const blue = new THREE.MeshBasicMaterial({ color: 0x8fdcff, map: jetFade(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const jets = NOZZLES[id].map((n) => {
    const m = new THREE.Mesh(cone, blue);
    m.position.set(...n.at);
    m.quaternion.setFromUnitVectors(up, new THREE.Vector3(...n.dir));
    m.visible = false;
    jetRoot.add(m);
    return m;
  });
  return { root, hull: body, spin, boxes, bays, flame, jetRoot, jets };
}

/** The station's model is drawn this many times its measures. */
export const STATION_SCALE = 3.5;
/**
 * The port at the end of the station's arm, in the station's own measures: the middle of its ring, the ring's radius and
 * tube, and the gold collar behind it (its radius, middle and length along the arm).
 */
export const PORT = { x: 0, y: -34, z: 66.2, r: 3.4, tube: 0.4, collar: { r: 3.2, z: 64, l: 4 } } as const;
/** m between the port's ring and what of her is nearest to it, when she is docked. */
const BERTH_GAP = 0.5;
/**
 * Where a hull's middle lies against the station's when she is docked, m: on the port's axis, her side towards it, so far
 * out that she is just clear of the ring and its collar.
 */
export const berthOf = (hull: HullId, out: THREE.Vector3): THREE.Vector3 =>
  out.set(PORT.x, PORT.y, PORT.z + PORT.tube).multiplyScalar(STATION_SCALE).setZ(out.z + BERTH_GAP + HER[hull].reach * HULLS[hull].size);

/** The station, in metres of a small one: a tower, a turning ring, wings, and the arm ships dock at. */
export function buildStation(): { root: THREE.Group; ring: THREE.Group } {
  const root = new THREE.Group(), ring = new THREE.Group(), k = new Kit(), r = new Kit();
  const hull = lam(0xb4bcc8, 0x0c0e12), dark = lam(0x4b5362), gold = lam(0xc8a040), pan = lam(0x20407a, 0x08142e), glow = lit(0xffd58a), blue = lit(0x7fe0ff);
  k.put(new THREE.CylinderGeometry(7, 7, 96, 20), hull, 0, 0, 0);
  for (const y of [-40, -22, 22, 40]) k.put(new THREE.CylinderGeometry(7.8, 7.8, 3, 20), dark, 0, y, 0);
  k.put(new THREE.CylinderGeometry(4, 8, 10, 20), gold, 0, 53, 0);
  k.put(new THREE.CylinderGeometry(0.4, 0.4, 26, 6), dark, 0, 70, 0);
  k.put(new THREE.SphereGeometry(1.2, 10, 8), glow, 0, 83, 0);
  r.put(new THREE.TorusGeometry(46, 5, 12, 64), hull, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3, c = Math.cos(a) * 46, z = -Math.sin(a) * 46;
    r.strut(new THREE.Vector3(c, 0, z), new THREE.Vector3(-c, 0, -z), 2.4, dark);
  }
  for (let i = 0; i < 56; i++) {
    if (i % 7 === 3) continue;
    const a = (i / 56) * TAU;
    r.put(new THREE.BoxGeometry(2.6, 1.3, 0.5), glow, Math.cos(a) * 50.9, 1.2, Math.sin(a) * 50.9, 0, -a + Math.PI / 2);
  }
  for (const s of [-1, 1]) {
    k.put(new THREE.BoxGeometry(76, 1.4, 1.4), dark, s * 44, 34, 0);
    for (let j = 0; j < 4; j++) for (const z of [-1, 1]) k.put(new THREE.BoxGeometry(13, 0.4, 22), pan, s * (30 + j * 15), 34, z * 12.5);
  }
  k.put(new THREE.BoxGeometry(5, 5, 58), dark, 0, -34, 34);
  for (let j = 0; j < 6; j++) k.put(new THREE.BoxGeometry(5.6, 0.7, 0.7), glow, 0, -31.4, 14 + j * 9);
  k.bar(PORT.collar.r, PORT.collar.r, PORT.collar.l, gold, PORT.collar.z, PORT.x, PORT.y, 18);
  k.put(new THREE.TorusGeometry(PORT.r, PORT.tube, 8, 24), blue, PORT.x, PORT.y, PORT.z);
  for (const x of [-1, 1]) {
    k.put(new THREE.BoxGeometry(24, 2, 2), dark, x * 18, -34, 30);
    k.put(new THREE.CylinderGeometry(3, 3, 9, 14), hull, x * 30, -34, 30);
  }
  k.into(root);
  r.into(ring);
  root.add(ring);
  return { root, ring };
}

/** An uneven lump, about `r` across from its middle. */
export function rock(r: number, k: number, detail: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, q = new THREE.Vector3(), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i).normalize();
    const n = Math.sin(q.x * 3.1 + k) * 0.13 + Math.sin(q.y * 4.7 + k * 2) * 0.1 + Math.sin(q.z * 5.9 + k * 3) * 0.08 + Math.sin(q.x * 11 + q.y * 9 + k) * 0.04;
    uv[i * 2] = Math.atan2(q.z, q.x) / TAU + 0.5;
    uv[i * 2 + 1] = Math.asin(q.y) / Math.PI + 0.5;
    q.multiplyScalar(r * (1 + n));
    p.setXYZ(i, q.x, q.y, q.z);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** The loose rocks round an asteroid of `R`, in the same measure: most of them small, none where she circles. */
export function rockField(R: number): THREE.InstancedMesh {
  const n = 320, rnd = mulberry32(77), m = new THREE.InstancedMesh(rock(1, 1.3, 2), lam(0x8d8273), n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, d = R * (2.2 + rnd() * 6), s = R * (0.008 + rnd() ** 4 * 0.16);
    o.position.set(Math.cos(a) * d, (rnd() - 0.5) * R * 2.6, Math.sin(a) * d);
    o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
    o.scale.setScalar(s);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  }
  m.frustumCulled = false;
  return m;
}
