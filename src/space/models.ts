import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
  /** All of her in `root` but what is hung on it later: this is what her size scales. */
  hull: THREE.Group;
  root: THREE.Group;
  /** The two cabins that turn round her for weight. */
  spin: THREE.Object3D;
  /** The ten cargo boxes, in the order they are filled so that she stays in balance. */
  boxes: THREE.Object3D[];
  flame: THREE.Mesh;
  /** Her small jets, a flame for each of `NOZZLES` in that order; apart from `root`, to show when she is hidden. */
  jetRoot: THREE.Group;
  jets: THREE.Mesh[];
}
/**
 * Her eight round tanks, m: their radius, how far from her axis their middles are, and where along it, four at each; the
 * gold band round each, its tube and how far it lies outside the tank.
 */
export const TANKS = { r: 5, out: 7.2, z: [7, 18], band: { tube: 0.18, off: 0.05 } } as const;
/** m from her axis to the outside of a tank's band: as far as she reaches sideways by her middle. */
export const TANK_REACH = TANKS.out + TANKS.r + TANKS.band.off + TANKS.band.tube;
/** m from her middle to the ring on her nose where the shuttle docks. */
export const NOSE = -63.4;
/** m from her middle to the dock on her nose, at a size. */
export const noseOf = (size: number): number => NOSE * size;
/** Her model at a hull's size (leasing design): everything of her but the shuttle on her nose, which is added to `root`. */
export function sizeHer(m: MothershipModel, size: number): void {
  m.hull.scale.setScalar(size);
}

/**
 * The mothership (space flight design, "Weight"), in metres, her nose −z: crew in front, far from the reactor at the
 * back; everything heavy lies on the axis the engine pushes along, or in pairs across it.
 */
export function buildMothership(): MothershipModel {
  const root = new THREE.Group(), spin = new THREE.Group(), k = new Kit(), s = new Kit(), body = new THREE.Group();
  root.add(body);
  const hull = lam(0xc3c8cf), white = lam(0xdfe3e8), dark = lam(0x474e5a), truss = lam(0x808894), foil = lam(0xc8a040), red = lam(0x8a3a2c, 0x2a0a04), glow = lit(0xffd58a);
  // The dock on the nose, the bridge with its windows, and the bearing the cabins turn on.
  k.bar(1.7, 1.7, 1.4, foil, -62.7);
  k.bar(4, 4, 12, hull, -55);
  k.bar(4.1, 4.1, 0.6, glow, -58.5);
  k.bar(4, 2.2, 4, dark, -47);
  s.bar(3, 3, 5, foil, -42.5);
  for (const y of [-1, 1]) {
    s.put(new THREE.CylinderGeometry(0.9, 0.9, 20, 10), truss, 0, y * 13, -42.5);
    s.put(new THREE.CylinderGeometry(3.4, 3.4, 13, 20), hull, 0, y * 25, -42.5, 0, 0, Math.PI / 2);
    for (let i = -2; i < 3; i++) s.put(new THREE.BoxGeometry(1, 0.3, 1.1), glow, i * 2.3, y * 28.35, -42.5);
  }
  // The spine: four long beams and what holds them together.
  const V = (i: number, z: number) => new THREE.Vector3(Math.cos((i / 4 + 0.125) * TAU) * 2.4, Math.sin((i / 4 + 0.125) * TAU) * 2.4, z), n = 18;
  for (let i = 0; i < 4; i++) {
    k.strut(V(i, -40), V(i, 34), 0.35, truss);
    for (let j = 0; j < n; j++) {
      const a = -40 + (74 * j) / n, b = -40 + (74 * (j + 1)) / n;
      k.strut(V(i, a), V(i + 1, a), 0.2, truss);
      k.strut(V(i + (j % 2), a), V(i + 1 - (j % 2), b), 0.2, truss);
    }
  }
  // Two rings of five cargo boxes.
  const paints = [lam(0xb8642c), lam(0x3f6f8f), lam(0x8a8f3c), lam(0xa3a8ae)], boxes: THREE.Object3D[] = [];
  [-26, -12].forEach((z, j) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + Math.PI / 5, g = new THREE.Group(), b = new Kit();
      b.put(new THREE.BoxGeometry(6, 6, 12), paints[(i + j) % 4], 0, 0, 0);
      for (const e of [-1, 1]) b.put(new THREE.BoxGeometry(6.3, 6.3, 0.5), dark, 0, 0, e * 5.6);
      b.into(g);
      g.position.set(Math.cos(a) * 6.4, Math.sin(a) * 6.4, z);
      g.rotation.z = a;
      body.add(g);
      boxes[i * 2 + j] = g;
    }
  });
  // Eight round tanks.
  for (const z of TANKS.z) for (let i = 0; i < 4; i++) {
    const x = Math.cos((i / 4) * TAU) * TANKS.out, y = Math.sin((i / 4) * TAU) * TANKS.out;
    k.put(new THREE.SphereGeometry(TANKS.r, 24, 16), white, x, y, z);
    k.put(new THREE.TorusGeometry(TANKS.r + TANKS.band.off, TANKS.band.tube, 6, 32), foil, x, y, z);
  }
  // The two wings that carry the reactor's heat off, the shield before it, the reactor and the engine.
  for (const x of [-1, 1]) {
    for (let j = -1; j < 2; j++) k.put(new THREE.BoxGeometry(15, 0.18, 22 / 3 - 0.5), red, x * 10.5, 0, 36 + (j * 22) / 3);
    k.put(new THREE.BoxGeometry(15, 0.4, 0.4), dark, x * 10.5, 0, 36);
  }
  k.bar(3.2, 5, 1.6, dark, 31);
  k.bar(2.6, 2.6, 7, foil, 47);
  k.bar(1.5, 4.2, 9.2, dark, 57.6);
  k.bar(2.1, 2.1, 4.2, foil, 51.3);
  k.into(body);
  s.into(spin);
  body.add(spin);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(3.6, 55, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  flame.rotation.x = Math.PI / 2;
  flame.position.z = 62 + 27;
  body.add(flame);
  // The small jets: narrow and bright at the nozzle, spreading and fading out, 18 m long at full.
  const jetRoot = new THREE.Group(), cone = new THREE.ConeGeometry(1.5, 18, 12, 1, true).rotateX(Math.PI).translate(0, 9, 0), up = new THREE.Vector3(0, 1, 0);
  const blue = new THREE.MeshBasicMaterial({ color: 0x8fdcff, map: jetFade(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const jets = NOZZLES.map((n) => {
    const m = new THREE.Mesh(cone, blue);
    m.position.set(...n.at);
    m.quaternion.setFromUnitVectors(up, new THREE.Vector3(...n.dir));
    m.visible = false;
    jetRoot.add(m);
    return m;
  });
  return { root, hull: body, spin, boxes, flame, jetRoot, jets };
}

/** The station's model is drawn this many times its measures. */
export const STATION_SCALE = 3.5;
/**
 * The port at the end of the station's arm, in the station's own measures: the middle of its ring, the ring's radius and
 * tube, and the gold collar behind it (its radius, middle and length along the arm).
 */
export const PORT = { x: 0, y: -34, z: 66.2, r: 3.4, tube: 0.4, collar: { r: 3.2, z: 64, l: 4 } } as const;
/** m between the port's ring and her tank that faces it, when she is docked. */
const BERTH_GAP = 0.5;
/**
 * Where her middle lies against the station's when she is docked, at a size, m: on the port's axis, her side towards it,
 * so far out that the tank facing the station is just clear of the ring and its collar.
 */
export const berthOf = (size: number, out: THREE.Vector3): THREE.Vector3 =>
  out.set(PORT.x, PORT.y, PORT.z + PORT.tube).multiplyScalar(STATION_SCALE).setZ(out.z + BERTH_GAP + TANK_REACH * size);
/** `berthOf` her at size 1. */
export const BERTH: Readonly<THREE.Vector3> = berthOf(1, new THREE.Vector3());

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
