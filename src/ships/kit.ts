import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/random';

export type P3 = readonly [number, number, number];
type P2 = readonly [number, number];
export const TAU = Math.PI * 2;
export const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** The materials of a ship, by what they are on her. */
export const PAINT_IDS = ['hull', 'second', 'dark', 'steel', 'foil', 'accent', 'glass', 'lamp', 'engine', 'hazard'] as const;
export type PaintId = (typeof PAINT_IDS)[number];
export type Paints = Record<PaintId, THREE.Material>;
/** White plates and gold foil; pearl and dark glass; a worn yellow machine. */
export type Look = 'expedition' | 'pearl' | 'machine';

const pictures = new Map<string, THREE.Texture | null>();
/** A picture drawn once for every ship; null where nothing can be drawn (tests). */
function picture(key: string, size: number, draw: (g: CanvasRenderingContext2D, rnd: () => number) => void): THREE.Texture | null {
  let t = pictures.get(key);
  if (t !== undefined) return t;
  t = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    if (g) {
      draw(g, mulberry32(key.length * 97 + key.charCodeAt(1)));
      t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    }
  }
  pictures.set(key, t);
  return t;
}

/** Hull plates: seams, a few plates darker, rivets, and streaks on this share of them. */
export function plates(cols: number, rows: number, base: string, dirt: number): THREE.Texture | null {
  const t = picture(`p${cols} ${rows} ${base} ${dirt}`, 512, (g, rnd) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    const w = 512 / cols, h = 512 / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const wide = rnd() < 0.25 ? 2 : 1, s = rnd();
      g.fillStyle = `rgba(${s > 0.5 ? '255,255,255' : '20,28,40'},${Math.abs(s - 0.5) * 0.28})`;
      g.fillRect(i * w, j * h, w * wide, h);
      g.strokeStyle = 'rgba(15,20,28,.5)';
      g.lineWidth = 2;
      g.strokeRect(i * w, j * h, w * wide, h);
      g.fillStyle = 'rgba(15,20,28,.35)';
      for (const [x, y] of [[6, 6], [w - 6, 6], [6, h - 6], [w - 6, h - 6]]) g.fillRect(i * w + x - 1, j * h + y - 1, 2.5, 2.5);
      if (rnd() >= dirt) continue;
      const q = g.createLinearGradient(0, j * h, 0, j * h + h * 1.6);
      q.addColorStop(0, 'rgba(40,30,20,.35)');
      q.addColorStop(1, 'rgba(40,30,20,0)');
      g.fillStyle = q;
      g.fillRect(i * w + rnd() * w * 0.6, j * h, w * 0.3, h * 1.6);
    }
  });
  if (t) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Crumpled foil, as bumps. */
const foilMap = (): THREE.Texture | null => {
  const t = picture('foil', 256, (g, rnd) => {
    g.fillStyle = '#888';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      const x = rnd() * 256, y = rnd() * 256, r = 8 + rnd() * 26, a = rnd() * 6;
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.14)';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      g.lineTo(x + Math.cos(a + 1) * r, y + Math.sin(a + 1) * r);
      g.fill();
    }
  });
  t?.repeat.set(3, 2);
  return t;
};
const stripes = (a: string, b: string): THREE.Texture | null => {
  const t = picture(`s${a}${b}`, 128, (g) => {
    g.fillStyle = a;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = b;
    for (let i = -2; i < 4; i++) {
      g.beginPath();
      g.moveTo(i * 64, 128);
      g.lineTo(i * 64 + 32, 128);
      g.lineTo(i * 64 + 160, 0);
      g.lineTo(i * 64 + 128, 0);
      g.fill();
    }
  });
  if (t) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

let sheen: THREE.DataTexture | null = null;
/** What metal and glass mirror: a dark room with a bright band overhead and two long lamps. */
function mirrored(): THREE.DataTexture {
  if (sheen) return sheen;
  const w = 64, h = 32, d = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    // The first row is the lowest.
    const up = (j / (h - 1)) * 2 - 1, lamp = Math.abs(up - 0.45) < 0.16 && (i % 32) > 9 && (i % 32) < 19 ? 1 : 0;
    const v = up < 0 ? 34 + 26 * (1 + up) : 60 + 70 * up ** 2, k = (j * w + i) * 4;
    d[k] = lamp ? 255 : v * 0.94;
    d[k + 1] = lamp ? 250 : v * 0.98;
    d[k + 2] = lamp ? 238 : v * 1.08;
    d[k + 3] = 255;
  }
  sheen = new THREE.DataTexture(d, w, h);
  sheen.mapping = THREE.EquirectangularReflectionMapping;
  sheen.colorSpace = THREE.SRGBColorSpace;
  sheen.magFilter = sheen.minFilter = THREE.LinearFilter;
  sheen.needsUpdate = true;
  return sheen;
}
/** How brightly a ship mirrors by day; at night there is little to mirror (`setSheen`). */
const SHEEN = 0.55;

export const std = (color: number, metalness: number, roughness: number, more: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, side: THREE.DoubleSide, shadowSide: THREE.BackSide, envMap: mirrored(), envMapIntensity: SHEEN, ...more });
const glow = (color: number, k: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false, side: THREE.DoubleSide });

/** New materials each time: a wreck burns its own. */
export function paintsOf(look: Look): Paints {
  if (look === 'pearl') return {
    hull: std(0xe9edf4, 0.25, 0.25), second: std(0x1c222d, 0.5, 0.3), dark: std(0x141922, 0.5, 0.35), steel: std(0xb8c2d0, 0.75, 0.25), foil: std(0x2b3442, 0.6, 0.3), accent: std(0x2a6cff, 0.3, 0.3),
    glass: std(0x070b13, 0.8, 0.08), lamp: glow(0x59e4ff, 1.5), engine: glow(0x59c8ff, 1.5), hazard: std(0x2a6cff, 0.3, 0.35),
  };
  if (look === 'machine') return {
    hull: std(0xffffff, 0.2, 0.62, { map: plates(6, 5, '#d39a2c', 0.4) }), second: std(0xffffff, 0.25, 0.68, { map: plates(6, 5, '#4a4f4c', 0.4) }), dark: std(0x232527, 0.3, 0.7), steel: std(0x8a9094, 0.6, 0.5),
    foil: std(0x6a6f6c, 0.5, 0.5), accent: std(0xb23a22, 0.1, 0.6), glass: std(0x16120a, 0.75, 0.14), lamp: glow(0xffb347, 1.4), engine: glow(0xff9a4a, 1.3), hazard: std(0xffffff, 0.1, 0.7, { map: stripes('#e8b52a', '#1b1d21') }),
  };
  return {
    hull: std(0xffffff, 0.08, 0.55, { map: plates(8, 6, '#e9ebee', 0.06) }), second: std(0xffffff, 0.08, 0.7, { map: plates(8, 6, '#59616d', 0.05) }), dark: std(0x2a2e36, 0.2, 0.6), steel: std(0x9aa2ad, 0.6, 0.4),
    foil: std(0xe0a83c, 0.75, 0.36, { bumpMap: foilMap(), bumpScale: 4 }), accent: std(0xe8682a, 0.05, 0.5), glass: std(0x0c1622, 0.8, 0.1), lamp: glow(0xffd9a0, 1.3), engine: glow(0x8fd8ff, 1.2),
    hazard: std(0xffffff, 0.05, 0.6, { map: stripes('#e8b52a', '#1b1d21') }),
  };
}

/** How much light there is for a ship to mirror, 0 to 1: at night she does not shine. */
export function setSheen(o: THREE.Object3D, light: number): void {
  const k = SHEEN * (0.04 + 0.96 * Math.max(0, Math.min(1, light)));
  if (o.userData.sheen === k) return;
  o.userData.sheen = k;
  o.traverse((c) => {
    if (c instanceof THREE.Mesh && c.material instanceof THREE.MeshStandardMaterial && c.material.envMap) c.material.envMapIntensity = k;
  });
}

/** Pieces put together by their paint: a ship of hundreds of them is a handful of draws. */
export class Kit {
  private readonly bits = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private readonly stack = [new THREE.Matrix4()];

  /** What `f` puts down is moved, turned and sized by this. */
  at(p: P3, r: P3 | null, f: () => void, s: number | P3 = 1): this {
    const o = new THREE.Object3D();
    o.position.set(...p);
    if (r) o.rotation.set(...r);
    if (typeof s === 'number') o.scale.setScalar(s);
    else o.scale.set(...s);
    o.updateMatrix();
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(o.matrix));
    f();
    this.stack.pop();
    return this;
  }
  /** `n` times round the axis. */
  round(n: number, f: (i: number) => void, off = 0): void {
    for (let i = 0; i < n; i++) this.at([0, 0, 0], [0, off + (i / n) * TAU, 0], () => f(i));
  }
  /** Here and mirrored across x. */
  both(f: (s: 1 | -1) => void): void {
    f(1);
    this.at([0, 0, 0], null, () => f(-1), [-1, 1, 1]);
  }
  put(g: THREE.BufferGeometry, paint: THREE.Material, p: P3 = [0, 0, 0], r: P3 | null = null): void {
    this.at(p, r, () => {
      const flat = g.index ? g.toNonIndexed() : g, m = this.stack[this.stack.length - 1];
      if (!flat.attributes.uv) flat.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2));
      flat.applyMatrix4(m);
      // Mirrored, a face would show its back.
      if (m.determinant() < 0) turnOver(flat);
      const l = this.bits.get(paint);
      if (l) l.push(flat);
      else this.bits.set(paint, [flat]);
      if (flat !== g) g.dispose();
    });
  }
  box(w: number, h: number, d: number, paint: THREE.Material, p: P3, r: P3 | null = null, bevel = 0.06): void {
    const g = new RoundedBoxGeometry(w, h, d, 1, Math.min(bevel, w / 2.1, h / 2.1, d / 2.1)), u = g.attributes.uv;
    if (!paint.userData.whole) for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.34, u.getY(i) * 0.34);
    this.put(g, paint, p, r);
  }
  /** Eight sides and fewer stay flat ones. */
  cyl(r1: number, r0: number, h: number, paint: THREE.Material, p: P3, r: P3 | null = null, n = 28): void {
    let g: THREE.BufferGeometry = new THREE.CylinderGeometry(r1, r0, h, n);
    if (n <= 8) {
      g = g.toNonIndexed();
      g.computeVertexNormals();
    }
    this.put(g, paint, p, r);
  }
  turn(pts: readonly P2[], paint: THREE.Material, p: P3 = [0, 0, 0], r: P3 | null = null, n = 40): void {
    this.put(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), paint, p, r);
  }
  ball(r: number, paint: THREE.Material, p: P3, s: P3 = [1, 1, 1], n = 28): void {
    this.at(p, null, () => this.put(new THREE.SphereGeometry(r, n, Math.round(n * 0.64)), paint), s);
  }
  ring(R: number, t: number, paint: THREE.Material, p: P3, r: P3 = [Math.PI / 2, 0, 0], n = 48): void {
    this.put(new THREE.TorusGeometry(R, t, 8, n), paint, p, r);
  }
  rod(a: THREE.Vector3, b: THREE.Vector3, w: number, paint: THREE.Material, n = 8): void {
    const d = b.clone().sub(a), g = new THREE.CylinderGeometry(w, w, d.length(), n), q = a.clone().add(b).multiplyScalar(0.5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    this.put(g, paint, [q.x, q.y, q.z]);
  }
  /** A flat outline (x, y) given a thickness along z. */
  slab(pts: readonly P2[], t: number, paint: THREE.Material, p: P3 = [0, 0, 0], r: P3 | null = null, bevel = 0.04): void {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
    g.translate(0, 0, -t / 2);
    this.put(g, paint, p, r);
  }
  disc(r: number, paint: THREE.Material, p: P3, rot: P3 | null = null): void {
    this.put(new THREE.CircleGeometry(r, 28), paint, p, rot);
  }
  /** An engine's bell, its throat at `p`. */
  bell(r: number, h: number, P: Paints, p: P3, rot: P3 | null = null): void {
    this.at(p, rot, () => {
      this.turn([[r * 0.35, 0], [r * 0.45, -h * 0.25], [r * 0.75, -h * 0.65], [r, -h], [r * 0.94, -h], [r * 0.4, -h * 0.25]], P.dark, undefined, null, 32);
      this.ring(r * 0.98, r * 0.05, P.steel, [0, -h, 0], undefined, 32);
      this.ring(r * 0.62, r * 0.035, P.steel, [0, -h * 0.5, 0], undefined, 32);
      this.cyl(r * 0.42, r * 0.5, h * 0.3, P.steel, [0, h * 0.12, 0]);
      this.disc(r * 0.62, P.engine, [0, -h * 0.55, 0], [Math.PI / 2, 0, 0]);
    });
  }
  /** A block of four little steering jets. */
  quad(P: Paints, p: P3, r: P3 | null = null): void {
    this.at(p, r, () => {
      this.box(0.2, 0.2, 0.2, P.second, [0, 0, 0]);
      for (const [x, y, a] of [[0, 0.17, 0], [0, -0.17, Math.PI], [0.17, 0, -Math.PI / 2], [-0.17, 0, Math.PI / 2]]) this.cyl(0.075, 0.03, 0.14, P.dark, [x, y, 0.02], [0, 0, a], 12);
    });
  }
  dish(R: number, P: Paints, p: P3, r: P3 | null = null): void {
    this.at(p, r, () => {
      this.turn([[0.01, 0], [R * 0.5, R * 0.1], [R, R * 0.42]], P.hull, undefined, null, 28);
      this.rod(V(0, 0, 0), V(0, R * 0.7, 0), R * 0.03, P.steel);
      this.ball(R * 0.08, P.accent, [0, R * 0.7, 0], undefined, 10);
      this.rod(V(0, 0, 0), V(0, -R * 0.7, 0), R * 0.07, P.steel);
    });
  }
  ladder(P: Paints, z0: number, y0: number, z1: number, y1: number, w = 0.24): void {
    for (const s of [-1, 1]) this.rod(V(s * w, y0, z0), V(s * w, y1, z1), 0.025, P.steel, 6);
    const n = Math.round((y1 - y0) / 0.28);
    for (let i = 1; i < n; i++) {
      const y = y0 + ((y1 - y0) * i) / n, z = z0 + ((z1 - z0) * i) / n;
      this.rod(V(-w, y, z), V(w, y, z), 0.022, P.steel, 6);
    }
  }
  /** Everything put down so far, a mesh for each paint. */
  into(to: THREE.Object3D): void {
    for (const [paint, l] of this.bits) {
      to.add(new THREE.Mesh(mergeGeometries(l), paint));
      for (const g of l) g.dispose();
    }
    this.bits.clear();
  }
}

/** Turns every triangle over. */
function turnOver(g: THREE.BufferGeometry): void {
  for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) {
    const n = a.itemSize, l = a.array;
    for (let i = 0; i < l.length; i += n * 3) for (let k = 0; k < n; k++) {
      const t = l[i + n + k];
      l[i + n + k] = l[i + 2 * n + k];
      l[i + 2 * n + k] = t;
    }
  }
}

export type LegShape = 'truss' | 'heavy' | 'blade';
/** A leg towards +z from the axis: a shock strut, two braces and a dished foot, or one blade. `sleeves`: gold ones for each step stronger. */
export function legInto(k: Kit, P: Paints, o: { out: number; up: number; foot: number; w: number; shape: LegShape; from: P2; sleeves: number }): void {
  const { out, up, foot, shape } = o, w = o.w * (1 + 0.2 * o.sleeves), a = V(0, up, out), b = V(0, 0.16, foot);
  if (shape === 'blade') {
    k.slab([[out - 0.1, up + 0.35], [out + 0.25, up + 0.3], [foot + 0.12, 0.2], [foot - 0.12, 0.2], [out - 0.1, up - 0.45]], w, P.hull, [0, 0, 0], [0, -Math.PI / 2, 0]);
    k.slab([[out + 0.1, up + 0.1], [out + 0.22, up + 0.08], [foot, 0.5], [foot - 0.06, 0.5]], w * 1.5, P.lamp, [0, 0, 0], [0, -Math.PI / 2, 0], 0.005);
  } else {
    const m = a.clone().lerp(b, 0.52);
    k.rod(a, m, w * 1.5, shape === 'heavy' ? P.hull : P.steel, 14);
    k.rod(m, b, w * 0.85, P.steel, 14);
    k.ring(w * 1.55, w * 0.3, P.accent, [m.x, m.y, m.z], [Math.PI / 2 + Math.atan2(foot - out, up), 0, 0], 20);
    for (const s of [-1, 1]) k.rod(V(s * o.from[0] * 0.42, o.from[1], o.from[0] * 0.86), a.clone().lerp(b, 0.7), w * 0.6, P.dark);
  }
  for (let i = 0; i < o.sleeves; i++) k.rod(a.clone().lerp(b, 0.2 + i * 0.2), a.clone().lerp(b, 0.3 + i * 0.2), w * 2, shape === 'blade' ? P.accent : P.foil, 14);
  const r = Math.min(0.36, w * 5.2);
  k.turn([[0.01, 0], [r * 0.93, 0.02], [r, 0.1], [r * 0.4, 0.16], [0.01, 0.2]], shape === 'blade' ? P.second : P.steel, [0, 0, foot], null, 24);
}
