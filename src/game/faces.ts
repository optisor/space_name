import * as THREE from 'three';
import type { Looks } from '../data/people';
import type { Stage } from './itemIcons';
import { disposeGeometry } from './itemModels';

/**
 * Faces seen from near (station design, "Talking"): a head and shoulders from the same looks the crowd is drawn from, but
 * with far more shape. Every face is a little its own, from the person's id.
 */
export type Mood = 'rest' | 'say' | 'blink';
/** How somebody feels, shown on the drawn face of one who rides with you (special contracts design). */
export type Feeling = 'glad' | 'rest' | 'scared' | 'sick';
export const MOODS: readonly Mood[] = ['rest', 'say', 'blink'];
export type FacePictures = Readonly<Record<Mood, string>>;

const hash = (s: string, k: number): number => {
  let h = 2166136261 ^ Math.imul(k + 1, 0x9e3779b1);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface Shape { wide: number; jaw: number; chin: number; nose: number; brow: number; eye: number; lips: number; age: number; tilt: number }
const shapeOf = (id: string, L: Looks): Shape => {
  const r = (k: number, a: number, b: number) => a + (b - a) * hash(id, k);
  return { wide: r(1, 0.98, 1.1), jaw: r(2, 0.04, 0.24), chin: r(3, 0, 0.012), nose: r(4, 0.85, 1.2), brow: r(5, -0.2, 0.02), eye: r(6, 0.92, 1.1), lips: r(7, 0.85, 1.2), age: L.age ?? r(8, 0, 0.45), tilt: r(9, -0.05, 0.05) };
};

/** A point of the head for a direction from its middle; `out`: how far over the skin. The face looks to −z. */
function skull(x: number, y: number, z: number, s: Shape, out = 0): THREE.Vector3 {
  const low = Math.max(0, -y), front = Math.max(0, -z), v = new THREE.Vector3(x * 0.094 * s.wide, y * 0.123, z * 0.108);
  v.x *= 1 - s.jaw * low ** 1.4;
  v.z *= 1 - 0.34 * low ** 2 * (z > 0 ? 1 : 0.25);
  // The brow stands out a little, the eyes lie in, the cheeks and the chin come forward.
  v.z -= front * 0.006 * Math.exp(-(((y - 0.33) / 0.13) ** 2));
  v.z += front ** 3 * 0.0085 * Math.exp(-(((y - 0.12) / 0.12) ** 2)) * Math.exp(-(((Math.abs(x) - 0.4) / 0.2) ** 2));
  v.z -= front ** 2 * 0.005 * Math.exp(-(((y + 0.15) / 0.18) ** 2)) * Math.exp(-(((Math.abs(x) - 0.45) / 0.22) ** 2));
  v.z -= front ** 2 * (0.012 + s.chin) * Math.exp(-(((y + 0.82) / 0.17) ** 2));
  if (out) v.multiplyScalar(1 + out / v.length());
  return v;
}
/**
 * The skin, or a shell over a part of it, as hair and beards are: `over` says how much of it lies at a point, 0 to 1,
 * and it dives under the skin where that ends. `rough` pushes it in and out.
 */
function shell(s: Shape, out: number, over?: (x: number, y: number, z: number) => number, rough = 0, id = ''): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 72, 56), p = g.attributes.position, h = hash(id, 21) * 9;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = rough ? Math.sin(x * 23 + h) * Math.sin(y * 9 + h) * Math.sin(z * 21 + 1) : 0, k = over ? Math.min(1, Math.max(0, over(x, y, z))) : 1;
    const v = skull(x, y, z, s, over ? -0.005 + (out + 0.005 + rough * n) * k : 0);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

const EYES = [0x3b2a1e, 0x4a3524, 0x46603f, 0x3f6283, 0x5a5f66] as const;

/** Somebody's head and shoulders, the top of the shoulders at 0, looking to −z. */
export function buildBust(id: string, L: Looks, mood: Mood = 'rest', feels: Feeling = 'rest'): THREE.Group {
  const s = shapeOf(id, L), g = new THREE.Group(), head = new THREE.Group(), mats = new Map<string, THREE.MeshStandardMaterial>();
  const mat = (color: number, rough = 0.75, side: THREE.Side = THREE.FrontSide) => {
    const key = `${color}/${rough}/${side}`;
    let m = mats.get(key);
    if (!m) mats.set(key, (m = new THREE.MeshStandardMaterial({ color, roughness: rough, side })));
    return m;
  };
  const shade = (hex: number, k: number) => new THREE.Color(hex).multiplyScalar(k).getHex();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, to: THREE.Object3D = head) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    to.add(o);
    return o;
  };
  const skin = mat(L.skin, 0.62), hair = mat(L.hair, 0.85, THREE.DoubleSide), lip = mat(new THREE.Color(L.skin).multiply(new THREE.Color(0xdca098)).getHex(), 0.5), line = mat(shade(L.skin, 0.72), 0.8);
  head.position.set(0, 0.192, -0.012);
  head.rotation.set(0.02, s.tilt, s.tilt * 0.7);
  g.add(head);
  add(shell(s, 0), skin);
  for (const e of [-1, 1]) {
    const x = e * 0.036 * s.wide, y = 0.014, z = skull(e * 0.383, 0.114, -0.917, s).z + 0.0075, open = mood === 'blink' ? 0 : s.eye * (1 - s.age * 0.18) * { glad: 0.92, rest: 1, scared: 1.55, sick: 0.45 }[feels];
    add(new THREE.SphereGeometry(0.0172, 28, 20), mat(0xf1efea, 0.25), x, y, z);
    if (open) {
      // Looking at you, a little inwards.
      const px = x + 0.0025, k = 0.0145;
      add(new THREE.SphereGeometry(0.0092, 22, 16).scale(1, 1, 0.42), mat(EYES[Math.floor(hash(id, 11) * ((L.skin >> 16) < 0xc0 ? 2 : EYES.length))], 0.2), px, y, z - k);
      add(new THREE.SphereGeometry(0.0046, 16, 12).scale(1, 1, 0.42), mat(0x0c0b0d, 0.1), px, y, z - k - 0.0024);
      add(new THREE.SphereGeometry(0.0015, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), px + 0.003, y + 0.0036, z - k - 0.0032);
    }
    // The lids: half balls a little bigger than the eye, met in the middle when they are shut.
    const lid = (from: number) => add(new THREE.SphereGeometry(0.0186, 28, 16, 0, Math.PI * 2, from, Math.PI / 2).scale(1.1, 1, 1), skin, x, y, z), up = lid(0), low = lid(Math.PI / 2);
    up.rotation.x = open ? 0.36 * open : -0.22;
    low.rotation.x = open ? -0.44 * open : -0.24;
    const lash = add(new THREE.TorusGeometry(0.0187, 0.001, 6, 28, Math.PI).rotateX(-Math.PI / 2).scale(1.1, 1, 1), mat(0x1c1512), x, y, z);
    lash.rotation.x = up.rotation.x;
    // The brow: an arc over the eye.
    const pts = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8, u = (e * (0.014 + t * 0.043)) / 0.094, v = 0.36 + Math.sin(t * 2.5) * 0.055 + (t - 0.4) * s.brow + { glad: 0.03, rest: 0, scared: 0.17 * (1 - t) + 0.03, sick: 0.09 * (1 - t) - 0.03 }[feels], q = skull(u, v, -Math.sqrt(Math.max(0, 1 - u * u - v * v)), s, 0.0015);
      return q;
    });
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0026 + hash(id, 12) * 0.0013, 6).scale(1, 1, 1), L.style === 'bald' || L.age && L.age > 0.7 ? mat(shade(L.hair, 0.85)) : hair);
    // An ear.
    const ear = add(new THREE.SphereGeometry(0.021, 16, 12).scale(0.38, 1.15, 0.8), skin, e * 0.0935 * s.wide, 0.001, 0.008);
    ear.rotation.y = e * 0.35;
    add(new THREE.TorusGeometry(0.0125, 0.0028, 8, 16).scale(0.8, 1.2, 1).rotateY(Math.PI / 2), line, e * 0.1 * s.wide, 0.003, 0.004).rotation.y = e * 0.35;
    if (s.age > 0.55) {
      // Lines from the nose to the mouth, and under the eyes.
      const crease = [[0.2, -0.22], [0.3, -0.33], [0.34, -0.45]].map(([u, v]) => skull(e * u, v, -Math.sqrt(1 - u * u - v * v), s, 0.0002));
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crease), 10, 0.0012, 5), line);
      const bag = [[0.24, -0.06], [0.38, -0.11], [0.52, -0.06]].map(([u, v]) => skull(e * u, v, -Math.sqrt(1 - u * u - v * v), s, 0.0002));
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bag), 10, 0.001, 5), line);
    }
  }
  // The nose: a bridge, a tip and two wings.
  const N = s.nose, bridge = new THREE.CylinderGeometry(0.0062, 0.0112 * N, 0.05, 14).scale(1, 1, 0.9);
  add(bridge, skin, 0, -0.008, -0.1045).rotation.x = 0.27;
  add(new THREE.SphereGeometry(0.0125 * N, 20, 14).scale(1.02, 0.86, 1), skin, 0, -0.0325, -0.1145);
  for (const e of [-1, 1]) {
    add(new THREE.SphereGeometry(0.0082 * N, 14, 10).scale(1, 0.85, 1.1), skin, e * 0.0115 * N, -0.0345, -0.1065);
    add(new THREE.SphereGeometry(0.0032, 8, 6).scale(1, 0.5, 1), mat(shade(L.skin, 0.35)), e * 0.0062 * N, -0.0412, -0.1135);
  }
  // The mouth.
  const W = 0.0245 * s.lips, my = -0.0645, up = mood === 'say' ? 0.004 : 0.0012, down = mood === 'say' ? 0.0085 : 0.0018, smile = feels === 'rest' ? 0.0035 * (0.4 + hash(id, 13)) : { glad: 0.0105, scared: -0.004, sick: -0.0075 }[feels];
  const lipLine = (k: number, dy: number, dz: number) => new THREE.CatmullRomCurve3([-1, -0.55, 0, 0.55, 1].map((t) => new THREE.Vector3(t * W, my + dy * (1 - t * t) + t * t * smile + (k > 0 && t === 0 ? -0.0008 : 0), -0.1025 - dz * (1 - t * t) + Math.abs(t) * 0.0105)));
  if (mood === 'say') add(new THREE.SphereGeometry(1, 20, 12).scale(W * 0.82, 0.0075, 0.006), mat(0x3a1518), 0, my - 0.0025, -0.1015);
  if (mood === 'say') add(new THREE.BoxGeometry(W * 1.05, 0.0035, 0.002), mat(0xe8e2d8, 0.4), 0, my + 0.0022, -0.1068);
  add(new THREE.TubeGeometry(lipLine(1, up, 0.0022), 24, 0.0027 * s.lips, 8), lip);
  add(new THREE.TubeGeometry(lipLine(-1, -down, 0.0022), 24, 0.0034 * s.lips, 8), lip);
  // The neck and the shoulders.
  add(new THREE.CylinderGeometry(0.047, 0.058, 0.13, 24), skin, 0, 0.085, 0.012, g);
  if (L.beard) {
    const long = L.beard === 2;
    // From the ears down over the cheeks, round the mouth and under the chin.
    const over = (x: number, y: number, z: number) => {
      const ax = Math.abs(x), edge = ax > 0.8 ? 0.2 : ax > 0.3 ? -0.2 - (0.8 - ax) * 0.34 : -0.3, mouth = z < 0 ? Math.exp(-((x / 0.29) ** 4)) * Math.exp(-(((y + 0.52) / 0.115) ** 4)) : 0;
      return smooth(edge + 0.05, edge - 0.06, y) * smooth(0.2, 0, z) * (1 - mouth);
    };
    add(shell(s, long ? 0.014 : 0.0045, over, long ? 0.004 : 0.001, id), hair);
    if (long) add(new THREE.SphereGeometry(0.05, 24, 16).scale(0.95, 1.05, 0.7), hair, 0, -0.118, -0.055);
  }
  if (L.glasses) {
    const wire = mat(0x2a2c30, 0.35);
    for (const g of glassesPieces(s.wide)) add(g, wire);
  }
  hairOn(head, id, L, s, hair, add, mat);
  clothesOn(g, L, mat, shade);
  // The side the lamp leaves dark.
  const fill = new THREE.DirectionalLight(0xffe6cc, 0.9), soft = new THREE.AmbientLight(0xffffff, 0.55);
  fill.position.set(-1.6, 0.6, -2);
  g.add(fill, fill.target, soft);
  return g;
}

/** Wire glasses in the head's frame (eyes at y 0.012, the face to −z), for a head `wide` times the usual width. Their colour is 0x2a2c30. */
export function glassesPieces(wide = 1): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const e of [-1, 1]) {
    out.push(new THREE.TorusGeometry(0.0235, 0.0016, 8, 32).scale(1, 0.88, 1).translate(e * 0.036 * wide, 0.012, -0.112));
    const from = new THREE.Vector3(e * 0.0585 * wide, 0.018, -0.106), to = new THREE.Vector3(e * 0.099 * wide, 0.014, 0.004);
    out.push(new THREE.TubeGeometry(new THREE.LineCurve3(from, to), 1, 0.0014, 6));
  }
  out.push(new THREE.CylinderGeometry(0.0014, 0.0014, 0.028, 6).rotateZ(Math.PI / 2).translate(0, 0.018, -0.114));
  return out;
}

type Add = (geo: THREE.BufferGeometry, m: THREE.Material, x?: number, y?: number, z?: number, to?: THREE.Object3D) => THREE.Mesh;
type Mat = (color: number, rough?: number, side?: THREE.Side) => THREE.MeshStandardMaterial;

function hairOn(head: THREE.Object3D, id: string, L: Looks, s: Shape, hair: THREE.Material, add: Add, mat: Mat): void {
  /** Over the skin above the hairline: high at the brow, down to the ears and the neck behind. */
  const cap = (high: number, side: number, back: number) => (x: number, y: number, z: number) => {
    const front = smooth(0.1, -0.7, z), parting = 0.05 * Math.sin((x + 0.35) * 5) * front, line = front * (high + parting) + (1 - front) * (z > 0.35 ? back : side);
    return smooth(line - 0.03, line + 0.05, y);
  };
  const locks = (n: number, r: number, at: (a: number, k: number) => [number, number, number], sy = 1) => {
    for (let i = 0; i < n; i++) {
      const [x, y, z] = at((i / n) * Math.PI * 2, hash(id, 40 + i));
      add(new THREE.IcosahedronGeometry(r * (0.85 + hash(id, 70 + i) * 0.35), 2).scale(1, sy, 1), hair, x, y, z);
    }
  };
  switch (L.style) {
    case 'short': add(shell(s, 0.011, cap(0.58, 0.16, -0.42), 0.0035, id), hair); break;
    case 'bald':
      add(shell(s, 0.005, (x, y, z) => smooth(0.36, 0.26, y) * smooth(-0.42, -0.32, y) * smooth(-0.2, -0.1, z) * (z > 0.4 ? 1 : smooth(0.55, 0.65, Math.abs(x))), 0.001, id), hair);
      break;
    case 'long': {
      add(shell(s, 0.014, cap(0.57, 0, -0.5), 0.002, id), hair);
      // A curtain from the crown over the ears and down the back, open to the front.
      const n = 60, m = 26, pos: number[] = [], idx: number[] = [];
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
        const t = j / m, a = (i / n - 0.5) * 2, turn = a * (2.18 - 0.16 * Math.sin(t * Math.PI)), y = 0.1 - t * 0.3, full = 0.07 + 0.045 * Math.sin(Math.min(1, t * 3.4) * Math.PI * 0.5) - 0.012 * t * t, wave = 0.0024 * Math.sin(i * 1.05 + t * 3) + 0.0012 * Math.sin(i * 2.7);
        const k = (full + wave) * (1 - 0.13 * Math.abs(a) ** 6);
        pos.push(Math.sin(turn) * k * s.wide * 1.02, y, Math.cos(turn) * k * 1.02 + 0.004);
        if (i < n && j < m) {
          const q = j * (n + 1) + i;
          idx.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2);
        }
      }
      const c = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(idx);
      c.computeVertexNormals();
      add(c, hair);
      break;
    }
    case 'bun':
      add(shell(s, 0.009, cap(0.62, 0.02, -0.55), 0.0015, id), hair);
      add(new THREE.SphereGeometry(0.043, 22, 16).scale(1.1, 0.95, 0.9), hair, 0.012, 0.142, 0.03);
      break;
    case 'cap': {
      const cloth = mat(L.trim, 0.8, THREE.DoubleSide);
      add(shell(s, 0.008, cap(0.75, 0.02, -0.45), 0.002, id), hair);
      add(shell(s, 0.016, (_x, y, z) => smooth(0.36, 0.42, y + z * 0.1) * 1), cloth);
      const peak = add(new THREE.CylinderGeometry(0.082, 0.086, 0.007, 32, 1, false, Math.PI * 0.5, Math.PI), cloth, 0, 0.06, -0.07);
      peak.rotation.set(0.14, 0, 0);
      peak.scale.set(1, 1, 0.95);
      break;
    }
    case 'curly':
      add(shell(s, 0.012, cap(0.56, 0.05, -0.45), 0.004, id), hair);
      for (const [n, y, r] of [[13, 0.075, 0.03], [11, 0.118, 0.032], [6, 0.15, 0.03]] as const) locks(n, r, (a, k) => {
        const w = Math.sqrt(Math.max(0.02, 1 - (y / 0.185) ** 2)), z = Math.sin(a) * 0.112 * w + 0.014;
        return [Math.cos(a) * 0.104 * w * s.wide, y + (k - 0.5) * 0.016 + (z < -0.05 ? 0.018 : 0), z];
      });
      locks(9, 0.024, (a, k) => [Math.cos(a * 0.5 + 0.17) * 0.09, 0.03 - k * 0.06, 0.05 + Math.sin(a * 0.5) * 0.058]);
  }
}

function clothesOn(g: THREE.Object3D, L: Looks, mat: Mat, shade: (hex: number, k: number) => number): void {
  const cloth = mat(L.cloth, 0.9), trim = mat(L.trim, 0.85), put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  const wide = L.suit ? 1.12 : 1;
  put(new THREE.SphereGeometry(1, 40, 28).scale(0.2 * wide, 0.115, 0.115), cloth, 0, -0.055, 0.02);
  put(new THREE.CylinderGeometry(0.155 * wide, 0.15 * wide, 0.22, 36).scale(1, 1, 0.68), cloth, 0, -0.16, 0.02);
  for (const e of [-1, 1]) put(new THREE.CapsuleGeometry(0.062 * wide, 0.16, 8, 20), cloth, e * 0.182 * wide, -0.15, 0.025).rotation.z = e * 0.16;
  if (L.suit) {
    // A pressure suit: the ring the helmet locks on, and a badge.
    const steel = mat(0x9aa2ae, 0.35);
    put(new THREE.TorusGeometry(0.083, 0.013, 14, 40).rotateX(Math.PI / 2), steel, 0, 0.052, 0.01).rotation.x = 0.1;
    put(new THREE.TorusGeometry(0.085, 0.006, 10, 40).rotateX(Math.PI / 2), trim, 0, 0.034, 0.01).rotation.x = 0.1;
    put(new THREE.BoxGeometry(0.05, 0.03, 0.01), trim, 0.075, -0.1, -0.088);
    for (const e of [-1, 1]) put(new THREE.TorusGeometry(0.066 * wide, 0.009, 8, 28).rotateX(Math.PI / 2), trim, e * 0.187 * wide, -0.15, 0.025);
    return;
  }
  const collar = put(new THREE.TorusGeometry(0.063, 0.014, 12, 36).rotateX(Math.PI / 2).scale(1, 0.95, 0.95), L.coat ? mat(shade(L.trim, 1.1), 0.9) : trim, 0, 0.034, 0.01);
  collar.rotation.x = 0.16;
  if (L.coat) {
    // An open coat over a shirt.
    put(new THREE.SphereGeometry(1, 24, 16).scale(0.06, 0.12, 0.1), trim, 0, -0.07, -0.018);
    for (const e of [-1, 1]) {
      const flap = put(new THREE.BoxGeometry(0.045, 0.19, 0.012), mat(shade(L.cloth, 0.88), 0.9), e * 0.057, -0.075, -0.094);
      flap.rotation.set(-0.24, -e * 0.3, e * 0.26);
    }
  }
}

const BACK = { x: 0.32, y: 0.06, z: -1 };
/** Which side somebody's face is seen a little from: −1 or 1, from their id. */
export const faceSide = (id: string): 1 | -1 => (hash(id, 31) < 0.5 ? -1 : 1);
/** The drawn face of somebody who feels like this. */
export function feelingPicture(stage: Stage, id: string, L: Looks, feels: Feeling, px: number): string {
  const bust = buildBust(id, L, feels === 'scared' ? 'say' : 'rest', feels), cam = stage.camera;
  cam.fov = 22.6;
  cam.aspect = 1;
  cam.updateProjectionMatrix();
  cam.position.set(BACK.x * faceSide(id), 0.19 + BACK.y, BACK.z * 0.94);
  cam.lookAt(0, 0.17, 0);
  stage.render(bust, px, px);
  const out = stage.canvas().toDataURL();
  disposeGeometry(bust);
  return out;
}
/** Somebody's face in each mood, `px` CSS pixels square: the drawn bust, for before the real people have loaded. */
export function facePictures(stage: Stage, id: string, L: Looks, px: number): FacePictures {
  const out = { rest: '', say: '', blink: '' }, cam = stage.camera, side = faceSide(id);
  for (const mood of MOODS) {
    const bust = buildBust(id, L, mood);
    cam.fov = 22.6;
    cam.aspect = 1;
    cam.updateProjectionMatrix();
    cam.position.set(BACK.x * side, 0.19 + BACK.y, BACK.z * 0.94);
    cam.lookAt(0, 0.17, 0);
    stage.render(bust, px, px);
    out[mood] = stage.canvas().toDataURL();
    disposeGeometry(bust);
  }
  return out;
}
