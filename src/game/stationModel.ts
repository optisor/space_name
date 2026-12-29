import * as THREE from 'three';
import type { Craft } from './licences';
import { drawLicences, LICENCES_M, WALL_M } from './roomWall';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/random';
import { HANGING, CASES, MAPS, RING, ROOMS, STREET, type Face, type RoomData, type Side, type Stand } from '../data/station';
import { HALLWAY, homeAt, HOMES } from '../data/homes';
import { HALL } from './bayPlan';
import { byWall, FAR, footOf, HER_SPOTS, HOLO, inRoom, inward, MID, NEAR, PART_SPOTS, PLACES, ringFrame, ROUND, signAt, wrap, type Flat, type ZoneId } from './stationPlan';

/**
 * The street and its rooms, drawn (station design). Everything is put together flat and bent onto the ring at the end;
 * what stands still is joined into a few meshes, with the lamps' light worked out once and kept in its colours.
 */
const WALL = 0xc4c2bd, LOW = 0x66707e, FLOOR = 0x8b9099, DARK = 0x3a414c, STEEL = 0x8a929e, CEIL = 0xb4b9c1, WARM = 0xffd9a0, BRASS = 0xc8a040, CYAN = 0x7ff3ff;
type Kind = 'matte' | 'metal' | 'glow' | 'shade';
interface Lamp { x: number; y: number; z: number; c: THREE.Color; power: number }
interface Opt { kind?: Kind; m?: THREE.Matrix4; /** m between the points its light is worked out at. */ cell?: number; ry?: number; plain?: boolean }

const M = new THREE.Matrix4(), V = new THREE.Vector3(), N = new THREE.Vector3(), C = new THREE.Color();

class Baker {
  private readonly parts: Record<Kind, THREE.BufferGeometry[]> = { matte: [], metal: [], glow: [], shade: [] };
  readonly lamps: Lamp[] = [];
  /** `s`: the ring's place everything is level with, or null to follow the ring. */
  constructor(private readonly s: number | null, private readonly dim = 0.6) {}

  lamp(x: number, y: number, z: number, c: number, power: number): void {
    this.lamps.push({ x, y, z, c: new THREE.Color(c), power });
  }

  add(geo: THREE.BufferGeometry, color: number, o: Opt = {}): void {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g === geo) g = geo.clone();
    geo.dispose();
    if (o.m) g.applyMatrix4(o.m);
    const n = g.attributes.position.count;
    if (o.kind !== 'shade') g.deleteAttribute('uv');
    const c = new Float32Array(n * 3);
    C.setHex(color);
    for (let i = 0; i < n; i++) c.set([C.r, C.g, C.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (o.plain) g.userData.plain = true;
    this.parts[o.kind ?? 'matte'].push(g);
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, o: Opt = {}): void {
    const k = o.cell ?? 0.8, seg = (v: number) => Math.max(1, Math.min(60, Math.ceil(v / k - 0.01)));
    const geo = new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d)), m = new THREE.Matrix4();
    if (o.ry) m.makeRotationY(o.ry);
    m.setPosition(x, y, z);
    this.add(geo, color, { ...o, m: o.m ? m.premultiply(o.m) : m });
  }
  cyl(r0: number, r1: number, h: number, x: number, y: number, z: number, color: number, o: Opt = {}): void {
    const m = new THREE.Matrix4().setPosition(x, y, z);
    this.add(new THREE.CylinderGeometry(r0, r1, h, 16), color, { ...o, m: o.m ? m.premultiply(o.m) : m });
  }
  /** The soft dark under something. */
  shade(w: number, d: number, x: number, z: number, y = 0.012): void {
    this.add(new THREE.PlaneGeometry(w, d).applyMatrix4(M.makeRotationX(-Math.PI / 2)), 0, { kind: 'shade', m: new THREE.Matrix4().setPosition(x, y, z) });
  }

  build(mats: Record<Kind, THREE.Material>, to: THREE.Object3D): void {
    for (const kind of Object.keys(this.parts) as Kind[]) {
      const list = this.parts[kind];
      if (!list.length) continue;
      for (const g of list) this.finish(g, kind);
      const all = mergeGeometries(list)!;
      for (const g of list) g.dispose();
      const o = new THREE.Mesh(all, mats[kind]);
      o.matrixAutoUpdate = false;
      if (kind === 'shade') o.renderOrder = 1;
      to.add(o);
      list.length = 0;
    }
  }

  /** The lamps' light on every point, then the bend. */
  private finish(g: THREE.BufferGeometry, kind: Kind): void {
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, near = this.lamps;
    for (let i = 0; i < p.count; i++) {
      V.fromBufferAttribute(p, i);
      N.fromBufferAttribute(n, i);
      if ((kind === 'matte' || kind === 'metal') && !g.userData.plain) {
        let r = this.dim, gr = this.dim, b = this.dim * 1.04;
        for (const l of near) {
          const x = l.x - V.x, y = l.y - V.y, z = l.z - V.z, d2 = x * x + y * y + z * z;
          if (d2 > 90) continue;
          // Half of it comes round corners, or ceilings and backs would be black.
          const k = (l.power * (0.25 + 0.75 * Math.max(0, (x * N.x + y * N.y + z * N.z) / Math.sqrt(d2 + 0.01)))) / (d2 + 2.2);
          r += l.c.r * k;
          gr += l.c.g * k;
          b += l.c.b * k;
        }
        // Ceilings get little from the sky's light: more of the lamps'.
        if (N.y < -0.5) {
          r *= 1.35;
          gr *= 1.35;
          b *= 1.35;
        }
        // Darker down in the corner of floor and wall.
        const low = Math.abs(N.y) < 0.5 ? 0.82 + 0.18 * Math.min(1, Math.max(0, V.y) / 0.7) : 1;
        c.setXYZ(i, c.getX(i) * Math.min(2, r) * low, c.getY(i) * Math.min(2, gr) * low, c.getZ(i) * Math.min(2, b) * low);
      }
      const f = this.s === null ? ringFrame(V.x, 0, 1) : ringFrame(this.s, V.x - this.s, 0), cos = Math.cos(f.a), sin = Math.sin(f.a);
      p.setXYZ(i, f.x - sin * V.y, f.y + cos * V.y, V.z);
      n.setXYZ(i, N.x * cos - N.y * sin, N.x * sin + N.y * cos, N.z);
    }
  }
}

// ---------- what stands there ----------

const seatRy = (dir: 1 | -1, f: Face): number => {
  // The front of a seat or shelf is its +z.
  const dx = f === 'left' ? -1 : f === 'right' ? 1 : 0, dz = f === 'in' ? dir : f === 'out' ? -dir : 0;
  return Math.atan2(dx, dz);
};

function furnish(b: Baker, t: Stand, at: Flat, dir: 1 | -1, rnd: () => number): void {
  const { x, z } = at, y = t.y ?? 0, c = t.c ?? STEEL, foot = footOf(t), small = { cell: 0.5 };
  if (foot && y === 0) 'r' in foot ? b.shade(foot.r * 2.9, foot.r * 2.9, x, z) : b.shade(foot.hx * 2 + 0.7, foot.hz * 2 + 0.7, x, z);
  const facing = 'face' in t ? new THREE.Matrix4().makeRotationY(seatRy(dir, t.face)).setPosition(x, y, z) : undefined;
  switch (t.kind) {
    case 'counter': {
      const h = t.h ?? 1, d = t.d ?? 0.8;
      b.box(t.w - 0.1, 0.12, d - 0.12, x, 0.06, z, DARK, small);
      b.box(t.w, h - 0.12, d, x, h / 2 + 0.06, z, c, small);
      // Panels on the side you stand at.
      const n = Math.max(2, Math.round(t.w / 1.1));
      for (let i = 0; i < n; i++) b.box(t.w / n - 0.12, h - 0.42, 0.03, x - t.w / 2 + ((i + 0.5) * t.w) / n, h / 2 + 0.06, z - dir * (d / 2 + 0.012), new THREE.Color(c).multiplyScalar(0.78).getHex(), small);
      b.box(t.w + 0.2, 0.08, d + 0.2, x, h + 0.04, z, t.top ?? DARK, small);
      break;
    }
    case 'box': b.box(t.w, t.h, t.d, x, y + t.h / 2, z, c, { cell: 0.7, kind: t.glow ? 'glow' : 'matte' }); break;
    case 'table': {
      const h = t.h ?? 0.78;
      b.cyl(t.r, t.r, 0.06, x, h, z, c);
      b.cyl(0.06, 0.07, h, x, h / 2, z, STEEL, { kind: 'metal' });
      b.cyl(0.12, 0.3, 0.05, x, 0.03, z, STEEL, { kind: 'metal' });
      if (h > 0.6) {
        for (const a of [0.6, 3.6]) b.cyl(0.04, 0.035, 0.11, x + Math.cos(a) * t.r * 0.55, h + 0.085, z + Math.sin(a) * t.r * 0.55, a < 1 ? 0xe8b060 : 0xdfe3e8);
        b.cyl(0.05, 0.06, 0.09, x, h + 0.07, z, WARM, { kind: 'glow' });
      }
      break;
    }
    case 'stool':
      b.cyl(0.2, 0.18, 0.1, x, 0.74, z, c);
      b.cyl(0.035, 0.035, 0.7, x, 0.36, z, STEEL, { kind: 'metal' });
      b.cyl(0.16, 0.19, 0.04, x, 0.02, z, STEEL, { kind: 'metal' });
      break;
    case 'chair': case 'sofa': case 'bench': {
      const w = t.kind === 'chair' ? 0.5 : t.w ?? 2, d = t.kind === 'sofa' ? 0.9 : 0.5, m = facing;
      if (t.kind === 'bench') {
        for (let i = -1; i <= 1; i++) b.box(w, 0.05, 0.13, 0, 0.45, i * 0.16, c, { m, cell: 0.6 });
        for (let i = 0; i < 2; i++) b.box(w, 0.13, 0.04, 0, 0.66 + i * 0.18, -0.25, c, { m, cell: 0.6 });
        for (const s of [-1, 1]) {
          b.box(0.07, 0.43, 0.46, s * (w / 2 - 0.2), 0.21, 0, DARK, { m });
          b.box(0.06, 0.5, 0.05, s * (w / 2 - 0.2), 0.65, -0.28, DARK, { m });
        }
      } else {
        b.box(w, t.kind === 'sofa' ? 0.32 : 0.08, d, 0, t.kind === 'sofa' ? 0.28 : 0.43, 0, c, { m });
        b.box(w, 0.5, 0.12, 0, 0.7, -d / 2 + 0.06, c, { m });
        if (t.kind === 'sofa') {
          for (const s of [-1, 1]) b.box(0.16, 0.5, d, s * (w / 2 + 0.05), 0.37, 0, c, { m });
          for (let i = 1; i < w; i++) b.box(0.02, 0.33, d - 0.1, -w / 2 + i * (w / Math.round(w)), 0.285, 0.06, DARK, { m });
        } else for (const s of [-1, 1]) for (const q of [-1, 1]) b.box(0.04, 0.42, 0.04, s * 0.21, 0.21, q * 0.21, DARK, { m });
      }
      break;
    }
    case 'bed':
      b.box(t.w, 0.3, t.d, x, 0.25, z, 0xc9ced6);
      b.box(t.w - 0.06, 0.2, t.d - 0.06, x, 0.5, z, 0xeef1f5);
      b.box(t.w, 0.12, t.d * 0.66, x, 0.57, z - dir * t.d * 0.16, c);
      b.box(t.w * 0.7, 0.14, 0.38, x, 0.65, z + dir * (t.d / 2 - 0.3), 0xffffff);
      b.box(t.w + 0.08, 0.9, 0.08, x, 0.5, z + dir * (t.d / 2 + 0.02), DARK);
      break;
    case 'plant': {
      const tall = t.tall ? 1.55 : 1, greens = [0x4c8a4a, 0x67a552, 0x3c7550];
      b.cyl(0.29, 0.22, 0.5, x, 0.25, z, 0xb98a5e);
      b.cyl(0.25, 0.25, 0.04, x, 0.49, z, 0x3a2a20);
      if (t.tall) b.cyl(0.035, 0.05, 0.9, x, 0.9, z, 0x6a4a30);
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4 + rnd(), out = 0.25 + (i % 4) * 0.2, len = 0.62 + rnd() * 0.3, m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, -a, 0)).multiply(new THREE.Matrix4().makeRotationZ(-out)).multiply(new THREE.Matrix4().makeTranslation(0, len / 2, 0));
        m.premultiply(new THREE.Matrix4().makeTranslation(x + Math.cos(a) * 0.05, t.tall ? 0.95 + (i % 3) * 0.2 : 0.48, z + Math.sin(a) * 0.05));
        b.add(new THREE.ConeGeometry(0.085, len * (0.8 + 0.2 * tall), 4).scale(1, 1, 0.35), greens[i % 3], { m });
      }
      break;
    }
    case 'crate':
      b.box(0.88, 0.88, 0.88, x, y + 0.45, z, c, small);
      for (const s of [-0.38, 0.38]) b.box(0.08, 0.93, 0.93, x + s, y + 0.46, z, DARK);
      b.box(0.3, 0.16, 0.92, x, y + 0.55, z, 0xe6edf3);
      break;
    case 'shelf': {
      const m = facing, h = 2.2, w = t.w;
      b.box(w, h, 0.04, 0, h / 2, -0.23, LOW, { m });
      for (let i = 0; i <= 4; i++) b.box(w, 0.05, 0.48, 0, 0.1 + i * 0.52, 0, STEEL, { m });
      for (let i = 0; i <= Math.round(w / 1.6); i++) b.box(0.06, h, 0.5, -w / 2 + (i * w) / Math.round(w / 1.6), h / 2, 0, DARK, { m });
      const set = { crates: [0xb8642c, 0x5f7d95, 0x8a7a3c, 0x5d6b45], bottles: [0x7ff3ff, 0xff9a5a, 0x7adf8a, 0xe8b060], tools: [BRASS, STEEL, 0xb8642c, 0x35597a], medicine: [0xffffff, 0x7fc8c0, 0xff8a7a, 0xe6edf3], books: [0x94464a, 0x35597a, 0x5d6b45, 0xb0803a] }[t.goods];
      const wide = t.goods === 'crates' ? 0.42 : t.goods === 'tools' ? 0.34 : t.goods === 'medicine' ? 0.22 : 0.12;
      for (let i = 0; i < 4; i++) for (let u = -w / 2 + wide / 2 + 0.08; u < w / 2 - wide / 2 - 0.04; u += wide * (1.12 + rnd() * 0.7)) {
        const col = set[Math.floor(rnd() * 4)], y0 = 0.125 + i * 0.52, tall = (t.goods === 'tools' ? 0.12 + rnd() * 0.22 : 0.26 + rnd() * 0.12);
        if (t.goods === 'bottles') {
          b.cyl(0.045, 0.05, tall * 0.8, 0, 0, 0, col, { m: new THREE.Matrix4().makeTranslation(u, y0 + tall * 0.4, 0.05).premultiply(m!), kind: rnd() < 0.35 ? 'glow' : 'matte' });
          b.cyl(0.018, 0.02, tall * 0.35, 0, 0, 0, col, { m: new THREE.Matrix4().makeTranslation(u, y0 + tall * 0.95, 0.05).premultiply(m!) });
        } else b.box(wide * (0.8 + rnd() * 0.18), tall, t.goods === 'books' ? 0.24 : 0.36, u, y0 + tall / 2, 0.02, col, { m });
      }
      break;
    }
    case 'ball': {
      const g = new THREE.IcosahedronGeometry(t.r, t.look === 'rough' ? 0 : 2);
      if (t.look === 'flat') g.scale(1, 1, 0.08);
      b.add(g, c, { m: new THREE.Matrix4().makeTranslation(x, y, z), kind: t.look === 'flat' ? 'glow' : 'matte' });
      break;
    }
    case 'cyl': b.cyl(t.r, t.r, t.h, x, y + t.h / 2, z, c, { kind: t.glow ? 'glow' : 'metal' }); break;
    case 'crop': growCrop(b, t, x, y, z, rnd); break;
    case 'tree': b.cyl(0.9, 1, 0.6, x, 0.3, z, 0x8a5a3a); b.cyl(0.85, 0.85, 0.02, x, 0.61, z, 0x3a2a20); break;
    case 'ring': {
      const m = new THREE.Matrix4().makeTranslation(x, y, z);
      b.add(new THREE.TorusGeometry(t.r, 0.13, 8, 40).rotateX(1.25), c, { m, kind: 'glow' });
      for (let i = 0; i < 3; i++) b.add(new THREE.BoxGeometry(t.r * 2, 0.04, 0.04).rotateY(i * 1.05).rotateX(-0.32), c, { m, kind: 'glow' });
      break;
    }
    case 'rug':
      b.box(t.w, 0.02, t.d, x, 0.012, z, c);
      b.box(t.w - 0.4, 0.024, t.d - 0.4, x, 0.013, z, new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.18).getHex());
      break;
    case 'ores': {
      const kinds = [0xc0704a, 0xe08a4a, 0xffd24a, 0xe8eef2, 0x9aa4b0, 0x6a8ac0];
      b.box(t.w, 0.05, 0.6, x, 1.1, z, DARK);
      for (let i = 0; i < 12; i++) {
        const r = 0.09 + rnd() * 0.06, m = new THREE.Matrix4().makeRotationY(rnd() * 6).setPosition(x - t.w / 2 + 0.16 + ((i % 6) * (t.w - 0.32)) / 5, 1.12 + r * 0.7, z + (i > 5 ? 0.15 : -0.14));
        b.add(new THREE.IcosahedronGeometry(r, 0), kinds[i % 6], { m, kind: i % 2 ? 'metal' : 'matte' });
      }
      break;
    }
    case 'lamp':
      b.cyl(0.03, 0.03, 1.5, x, 0.75, z, DARK, { kind: 'metal' });
      b.cyl(0.16, 0.18, 0.04, x, 0.02, z, DARK);
      b.cyl(0.13, 0.2, 0.28, x, 1.6, z, WARM, { kind: 'glow' });
      break;
    case 'stall': {
      const w = t.w;
      b.box(w, 0.92, 0.7, x, 0.46, z + dir * 0.35, 0x8a5a3a, small);
      b.box(w + 0.12, 0.07, 0.86, x, 0.95, z + dir * 0.35, BRASS, small);
      for (const s of [-1, 1]) for (const q of [-0.7, 0.72]) b.box(0.08, 2.5, 0.08, x + s * (w / 2 - 0.04), 1.25, z + dir * q, DARK);
      // The awning's stripes.
      const n = Math.round(w / 0.42), tilt = new THREE.Matrix4().makeRotationX(dir * 0.22).setPosition(x, 2.56, z + dir * 0.15);
      for (let i = 0; i < n; i++) b.box(w / n + 0.03, 0.05, 2, -w / 2 + ((i + 0.5) * w) / n, 0, 0, i % 2 ? 0xf0ead8 : c, { m: tilt });
      b.box(w - 0.3, 0.05, 0.12, x, 2.38, z, WARM, { kind: 'glow' });
      b.box(w - 0.2, 0.5, 0.05, x, 0.46, z + dir * 0.71, new THREE.Color(c).multiplyScalar(0.8).getHex());
      if (t.goods === 'fruit') for (let i = 0; i < 4; i++) {
        const cx = x - w / 2 + ((i + 0.5) * w) / 4, col = [0xd94a3a, 0xf0a030, 0x7ab84a, 0xe8d040][i];
        b.box(w / 4 - 0.1, 0.12, 0.6, cx, 1.04, z + dir * 0.36, WOOD_LIGHT, small);
        for (let k = 0; k < 9; k++) b.add(new THREE.IcosahedronGeometry(0.075, 1), col, { m: new THREE.Matrix4().makeTranslation(cx - 0.17 + (k % 3) * 0.17, 1.14 + (k === 4 ? 0.06 : 0), z + dir * (0.18 + Math.floor(k / 3) * 0.17)) });
      } else {
        for (let i = 0; i < 2; i++) b.cyl(0.24, 0.2, 0.3, x - 0.5 + i * 0.9, 1.13, z + dir * 0.34, STEEL, { kind: 'metal' });
        for (let i = 0; i < 4; i++) b.cyl(0.11, 0.07, 0.09, x - 1.35 + i * 0.16 + (i > 1 ? 2.1 : 0), 1.03, z + dir * 0.55, [0xf0ead8, 0x94464a][i % 2]);
      }
      break;
    }
  }
}
const WOOD_LIGHT = 0xa87848;

/** Edda's tree, without its pot. */
function growTree(b: Baker, x: number, z: number): void {
  const rnd = mulberry32(19), to = (dx: number, y: number, dz: number) => new THREE.Matrix4().makeTranslation(x + dx, y, z + dz);
  b.cyl(0.1, 0.19, 2.1, x, 1.6, z, 0x5a4030);
  for (const [a, l] of [[0.4, 1], [2.4, 1.1], [4.4, 0.9]]) b.add(new THREE.CylinderGeometry(0.05, 0.09, l, 6).translate(0, l / 2, 0).rotateZ(0.8).rotateY(a), 0x5a4030, { m: to(0, 2.3, 0) });
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, q = Math.sqrt(i / 26) * 1.35;
    b.add(new THREE.IcosahedronGeometry(0.4 + rnd() * 0.2, 1).scale(1, 0.8, 1), [0x4c8a4a, 0x67a552, 0x3c7550][i % 3], { m: to(Math.cos(a) * q, 3.4 - q * 0.35 + (i % 4) * 0.22, Math.sin(a) * q) });
  }
}
function growCrop(b: Baker, t: Extract<Stand, { kind: 'crop' }>, x: number, y: number, z: number, rnd: () => number): void {
  const S = { cabbage: [0.5, 0x7ab85a, 0], tomato: [0.42, 0x3c7550, 1], beans: [0.4, 0x67a552, 1.7], corn: [0.4, 0x7a9a3a, 1.6], melon: [0.6, 0x4c8a4a, 0] }[t.sort], nu = Math.floor(t.w / S[0]), nv = Math.max(1, Math.floor(t.d / 0.45));
  for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) {
    const px = x - t.w / 2 + ((i + 0.5) * t.w) / nu, pz = z - t.d / 2 + ((k + 0.5) * t.d) / nv, put = (g: THREE.BufferGeometry, c: number, dy: number) => b.add(g, c, { m: new THREE.Matrix4().makeRotationY(rnd() * 6).setPosition(px, y + dy, pz) });
    if (t.sort === 'cabbage') put(new THREE.IcosahedronGeometry(0.2, 1).scale(1, 0.75, 1), S[1], 0.12);
    else if (t.sort === 'melon') {
      put(new THREE.IcosahedronGeometry(0.17, 1).scale(1.3, 1, 1), 0xe0b050, 0.15);
      put(new THREE.ConeGeometry(0.24, 0.16, 5), S[1], 0.06);
    } else {
      const h = S[2] * (0.85 + rnd() * 0.3);
      put(new THREE.ConeGeometry(0.2, h, 5), S[1], h / 2);
      if (t.sort !== 'beans') for (let j = 0; j < 3; j++) b.add(new THREE.IcosahedronGeometry(0.06, 0), t.sort === 'corn' ? 0xe8d040 : 0xd94a3a, { m: new THREE.Matrix4().makeTranslation(px + Math.cos(j * 2.1 + i) * 0.15, y + 0.3 + j * h * 0.2, pz + Math.sin(j * 2.1 + i) * 0.15) });
    }
  }
}

// ---------- signs ----------

function board(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = w;
  c.height = h;
  if (g) draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const FONT = "'Work Sans', system-ui, sans-serif", hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export function nameBoard(name: string, colour: number): THREE.CanvasTexture {
  return board(512, 112, (g) => {
    g.fillStyle = '#10151f';
    g.fillRect(0, 0, 512, 112);
    g.fillStyle = hex(colour);
    g.fillRect(0, 100, 512, 12);
    g.fillStyle = '#ffe2ae';
    g.font = `700 66px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name, 256, 52, 480);
  });
}

/** The ring from above, its places in their colours and where you stand. */
function mapPicture(s: number): THREE.CanvasTexture {
  return board(1024, 640, (g) => {
    const cx = 512, cy = 320, r = 238, at = (x: number, k: number): [number, number] => {
      // The map's own place is at the bottom; more x is to the right of who reads it on the far wall.
      const a = (-(x - s) / RING.r) + Math.PI / 2;
      return [cx + Math.cos(a) * k * -1, cy + Math.sin(a) * k];
    };
    g.fillStyle = '#0e1420';
    g.fillRect(0, 0, 1024, 640);
    g.strokeStyle = '#39445c';
    g.lineWidth = 50;
    g.beginPath();
    g.arc(cx, cy, r, 0, 7);
    g.stroke();
    g.strokeStyle = '#566380';
    g.lineWidth = 2;
    for (const k of [r - 25, r + 25]) {
      g.beginPath();
      g.arc(cx, cy, k, 0, 7);
      g.stroke();
    }
    g.textBaseline = 'middle';
    for (const p of PLACES) {
      const near = p.side === 'near', [x, y] = at(p.s, near ? r - 46 : r + 46), [tx, ty] = at(p.s, near ? r - 76 : r + 62);
      g.fillStyle = hex(p.colour);
      g.beginPath();
      g.arc(x, y, 17, 0, 7);
      g.fill();
      g.fillStyle = '#e6edf3';
      g.font = `700 27px ${FONT}`;
      g.textAlign = near ? 'center' : tx < cx - 20 ? 'right' : tx > cx + 20 ? 'left' : 'center';
      g.fillText(p.name, tx, near ? ty - (ty > cy ? 8 : -8) : ty);
    }
    const [x, y] = at(s, r);
    g.fillStyle = '#7ff3ff';
    g.beginPath();
    g.arc(x, y, 15, 0, 7);
    g.fill();
    g.font = `700 26px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('You are here', cx, cy - 6);
    g.strokeStyle = '#7ff3ff';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, cy + 20);
    g.lineTo(x, y - 20);
    g.stroke();
  });
}

function wayBoard(s: number, dir: 1 | -1): THREE.CanvasTexture {
  const list = signAt(s, dir);
  return board(768, 200, (g) => {
    g.fillStyle = '#10151f';
    g.fillRect(0, 0, 768, 200);
    g.fillStyle = '#ffd27a';
    g.beginPath();
    g.moveTo(60, 30);
    g.lineTo(105, 90);
    g.lineTo(75, 90);
    g.lineTo(75, 165);
    g.lineTo(45, 165);
    g.lineTo(45, 90);
    g.lineTo(15, 90);
    g.fill();
    g.textBaseline = 'middle';
    list.forEach((p, i) => {
      g.textAlign = 'left';
      g.fillStyle = i ? '#c4cbd8' : '#ffffff';
      g.font = `700 50px ${FONT}`;
      g.fillText(p.name, 140, 40 + i * 60, 400);
      g.textAlign = 'right';
      g.fillStyle = '#8f9ab0';
      g.fillText(`${p.m} m`, 745, 40 + i * 60);
    });
  });
}

// ---------- the walls ----------

interface Gap { x0: number; x1: number; y0: number; y1: number }
/** A wall along the street from x0 to x1 with openings in it; its lower part in another colour. */
function wall(b: Baker, x0: number, x1: number, h: number, z: number, thick: number, gaps: readonly Gap[], upper: number, lower: number, split = 1.05): void {
  const put = (a: number, c: number, y0: number, y1: number) => {
    if (c - a < 1e-3) return;
    for (const [p, q, col] of [[y0, Math.min(y1, split), lower], [Math.max(y0, split), y1, upper]] as const) if (q - p > 1e-3) b.box(c - a, q - p, thick, (a + c) / 2, (p + q) / 2, z, col);
  };
  let at = x0;
  for (const g of [...gaps].sort((p, q) => p.x0 - q.x0)) {
    if (g.x1 <= x0 || g.x0 >= x1) continue;
    const l = Math.max(x0, g.x0), r = Math.min(x1, g.x1);
    put(at, l, 0, h);
    put(l, r, 0, g.y0);
    put(l, r, g.y1, h);
    at = r;
  }
  put(at, x1, 0, h);
}

const WINDOW = { w: 3.4, y0: 1.05, y1: 2.85 } as const;
/** Where the street has windows: wherever nothing is behind its walls. */
export function streetWindows(): { s: number; side: Side }[] {
  const out: { s: number; side: Side }[] = [], n = 48;
  for (const side of ['near', 'far'] as const) for (let i = 0; i < n; i++) {
    const s = wrap(((i + 0.5) * ROUND) / n), clear = (x: number, half: number) => Math.abs(wrap(s - x)) > half + WINDOW.w / 2 + 0.3;
    if (side === 'near' && !clear(0, HALL.x + 0.8)) continue;
    if (!ROOMS.every((r) => r.side !== side || clear(r.s, r.w / 2 + 0.3))) continue;
    if (!MAPS.every((m) => m.side !== side || clear(m.s, 1.8)) || !STREET.every((t) => t.kind !== 'stall' || t.side !== side || clear(t.u, t.w / 2))) continue;
    out.push({ s, side });
  }
  return out;
}

export const CHUNK = 24;

export class StationModel {
  readonly root = new THREE.Group();
  /** The street by stretches, and the rooms; what is out of sight is not drawn. */
  private readonly stretches: { s: number; g: THREE.Group }[] = [];
  private readonly rooms = new Map<ZoneId, { s: number; w: number; g: THREE.Group }>();
  /** The stars, turned slowly about the ring's middle. */
  readonly sky = new THREE.Group();
  /** Of the workshop: where the shuttle whose parts lie there hangs in light. */
  readonly holo = new THREE.Group();
  /** On the trader's wall: today's prices. */
  readonly prices: { canvas: HTMLCanvasElement; map: THREE.CanvasTexture };
  /** On the wall of your room: what you have done (`roomWall.ts`). */
  readonly wall = document.createElement('canvas');
  readonly wallMap = new THREE.CanvasTexture(this.wall);
  /** The board of licences, on the wall across from it, and the ships' pictures on it. */
  readonly licences = new THREE.CanvasTexture(document.createElement('canvas'));
  private readonly ships = new Map<Craft, HTMLImageElement>();
  private hung = '';
  /** A soft round dark, for what stands on a floor. */
  readonly soft: THREE.Texture;
  private readonly mats: Record<Kind, THREE.Material>;
  /** The doors of the homes; Edda's tree, where it stands or may come to stand; and the stones in the library's cases. */
  private readonly leaves: { who: string | null; leaf: THREE.Group }[] = [];
  private readonly trees: Partial<Record<'gardens' | 'school', THREE.Group>> = {};
  private readonly stones = new THREE.Group();

  constructor() {
    const soft = this.soft = board(64, 64, (g) => {
      const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      r.addColorStop(0, 'rgba(0,0,0,.62)');
      r.addColorStop(0.55, 'rgba(0,0,0,.4)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    });
    this.mats = {
      matte: new THREE.MeshLambertMaterial({ vertexColors: true }),
      metal: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.42 }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
      shade: new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    };
    this.street();
    for (const r of ROOMS) this.room(r);
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 190;
    this.prices = { canvas, map: new THREE.CanvasTexture(canvas) };
    this.prices.map.colorSpace = THREE.SRGBColorSpace;
    this.prices.map.anisotropy = 8;
    const trade = ROOMS.find((r) => r.id === 'trade')!, p = inRoom(trade, 0, trade.d - 0.04);
    this.plane(this.rooms.get('trade')!.g, this.prices.map, 7.6, 1.41, p.x, 3.05, p.z, Math.PI, trade.s);
    const shop = ROOMS.find((r) => r.id === 'workshop')!, h = inRoom(shop, HOLO.u, HOLO.v), f = ringFrame(shop.s, h.x - shop.s, 0);
    this.holo.position.set(f.x - Math.sin(f.a) * 0.62, f.y + Math.cos(f.a) * 0.62, h.z);
    this.wallMap.colorSpace = THREE.SRGBColorSpace;
    this.wallMap.anisotropy = 8;
    const own = ROOMS.find((r) => r.id === 'room')!, w = inRoom(own, own.w / 2 - 0.04, 3.3);
    this.plane(this.rooms.get('room')!.g, this.wallMap, WALL_M.w, WALL_M.h, w.x, 1.95, w.z, w.x > own.s ? -Math.PI / 2 : Math.PI / 2, own.s, true);
    const l = inRoom(own, -own.w / 2 + 0.05, 3.3);
    this.licences.colorSpace = THREE.SRGBColorSpace;
    this.licences.anisotropy = 8;
    this.plane(this.rooms.get('room')!.g, this.licences, LICENCES_M.w, LICENCES_M.h, l.x, 1.98, l.z, Math.PI / 2, own.s, true);
    this.holo.rotation.z = f.a;
    this.rooms.get('workshop')!.g.add(this.holo);
    this.stars();
  }

  /** A flat picture on a wall, facing `ry`; `level`: the place it is level with, or null on the street. */
  private plane(to: THREE.Object3D, map: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry: number, level: number | null, clear = false): void {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: clear })), f = level === null ? ringFrame(x, 0, 1) : ringFrame(level, x - level, 0);
    m.position.set(f.x - Math.sin(f.a) * y, f.y + Math.cos(f.a) * y, z);
    m.quaternion.setFromAxisAngle(V.set(0, 0, 1), f.a).multiply(new THREE.Quaternion().setFromAxisAngle(V.set(0, 1, 0), ry));
    to.add(m);
  }

  private street(): void {
    const n = Math.round(ROUND / CHUNK), len = ROUND / n, windows = streetWindows(), lampStep = ROUND / 40;
    const openings: { side: Side; g: Gap; colour: number; light: number; id: ZoneId | null; name: string }[] = [
      { side: 'near', g: { x0: -RING.door / 2, x1: RING.door / 2, y0: 0, y1: RING.doorHigh }, colour: 0xc8a040, light: 0xffe8c8, id: 'bay', name: 'Bay' },
      ...ROOMS.map((r) => ({ side: r.side, g: { x0: r.s - RING.door / 2, x1: r.s + RING.door / 2, y0: 0, y1: RING.doorHigh }, colour: r.colour, light: r.light, id: r.id, name: r.name })),
    ];
    for (let i = 0; i < n; i++) {
      const s = wrap((i + 0.5) * len), x0 = s - len / 2, x1 = s + len / 2, g = new THREE.Group(), b = new Baker(null, 0.72), rnd = mulberry32(700 + i), here = (x: number) => Math.abs(wrap(x - s)) < len / 2, local = (x: number) => s + wrap(x - s);
      // Lamps of the next stretches too, or the light would step at the seam.
      for (let k = 0; k < 40; k++) {
        const x = local((k + 0.5) * lampStep);
        if (Math.abs(x - s) < len / 2 + 9) b.lamp(x, RING.high - 0.3, MID, 0xffe4bd, 6.4);
      }
      for (const o of openings) {
        const x = local((o.g.x0 + o.g.x1) / 2);
        if (Math.abs(x - s) < len / 2 + 7) b.lamp(x, 1.9, o.side === 'near' ? NEAR - 0.6 : FAR + 0.6, o.light, 4);
      }
      for (const w of windows) if (Math.abs(local(w.s) - s) < len / 2 + 6) b.lamp(local(w.s), 2, w.side === 'near' ? NEAR - 0.3 : FAR + 0.3, 0x8fc4ff, 0.9);
      for (const t of STREET) if (t.kind === 'stall' && Math.abs(local(t.u) - s) < len / 2 + 6) b.lamp(local(t.u), 2.3, byWall(t.side, 0, 1.4).z, WARM, 2.4);

      b.box(len, 0.2, RING.wide, s, -0.1, MID, FLOOR);
      b.box(len, 0.2, RING.wide, s, RING.high + 0.1, MID, CEIL, { cell: 1.2 });
      // The floor's plates, a lit line along each side and a darker walk in the middle.
      b.box(len, 0.012, 3.6, s, 0.004, MID, 0x747b87);
      for (let x = Math.ceil(x0 / 3) * 3; x < x1; x += 3) b.box(0.05, 0.016, RING.wide, x, 0.006, MID, 0x565d68);
      for (const q of [-1, 1]) {
        b.box(len, 0.02, 0.07, s, 0.008, MID + q * 1.85, BRASS, { cell: 2 });
        // Pipes and a lit cove along the ceiling.
        b.box(len, 0.22, 0.5, s, RING.high - 0.11, MID + q * (RING.wide / 2 - 0.25), 0x6b7480, { cell: 2 });
        b.box(len, 0.05, 0.06, s, RING.high - 0.26, MID + q * (RING.wide / 2 - 0.52), 0xffe6bf, { kind: 'glow', cell: 2 });
      }
      for (const side of ['near', 'far'] as const) {
        const z = side === 'near' ? NEAR - RING.wall / 4 : FAR + RING.wall / 4, out = -inward(side) as 1 | -1, face = side === 'near' ? NEAR : FAR;
        const gaps: Gap[] = [...openings.filter((o) => o.side === side).map((o) => ({ ...o.g, x0: local((o.g.x0 + o.g.x1) / 2) - RING.door / 2, x1: local((o.g.x0 + o.g.x1) / 2) + RING.door / 2 })), ...windows.filter((w) => w.side === side).map((w) => ({ x0: local(w.s) - WINDOW.w / 2, x1: local(w.s) + WINDOW.w / 2, y0: WINDOW.y0, y1: WINDOW.y1 }))];
        wall(b, x0, x1, RING.high, z, RING.wall / 2, gaps, WALL, LOW);
        // The rail and the skirting stop at the doors.
        const doors = gaps.filter((q) => q.y0 === 0).sort((p, q) => p.x0 - q.x0);
        let from = x0;
        for (const d of [...doors, { x0: x1, x1 }]) {
          const to = Math.min(x1, d.x0 - (d.x0 === x1 ? 0 : 0.18));
          if (to - from > 0.02) {
            b.box(to - from, 0.06, 0.05, (from + to) / 2, 1.05, face + out * 0.02, BRASS, { cell: 2 });
            b.box(to - from, 0.16, 0.05, (from + to) / 2, 0.08, face + out * 0.02, DARK, { cell: 2 });
          }
          from = Math.max(from, d.x1 + 0.18);
        }
        for (let x = Math.ceil(x0 / 6) * 6; x < x1; x += 6) if (!gaps.some((q) => x > q.x0 - 0.25 && x < q.x1 + 0.25) && !MAPS.some((m) => m.side === side && Math.abs(wrap(x - m.s)) < 2)) b.box(0.26, RING.high, 0.12, x, RING.high / 2, face + out * 0.05, 0x6b7480);
        for (const w of windows) if (w.side === side && here(w.s)) this.windowFrame(b, local(w.s), face, out);
      }
      for (let k = 0; k < 40; k++) {
        const x = local((k + 0.5) * lampStep);
        if (!here(x)) continue;
        b.box(0.34, 0.07, 3, x, RING.high - 0.06, MID, 0xfff1d8, { kind: 'glow' });
        b.box(0.5, 0.05, 3.2, x, RING.high - 0.03, MID, DARK);
        b.box(0.22, 0.24, RING.wide, x + lampStep / 2, RING.high - 0.12, MID, 0x6b7480);
      }
      for (const o of openings) if (here((o.g.x0 + o.g.x1) / 2)) this.doorway(b, g, local((o.g.x0 + o.g.x1) / 2), o.side, o.colour, o.name);
      for (const t of STREET) if (here(t.u)) {
        const at = byWall(t.side, local(t.u), t.v), out = -inward(t.side) as 1 | -1;
        furnish(b, t, at, out, rnd);
        if (t.kind === 'stall') this.plane(g, nameBoard(t.goods === 'fruit' ? 'Fruit' : 'Noodles', t.c ?? BRASS), 1.5, 0.33, at.x, 0.5, at.z + out * 0.745, out > 0 ? 0 : Math.PI, null);
      }
      for (const m of MAPS) if (here(m.s)) {
        const x = local(m.s), out = -inward(m.side), z = (m.side === 'near' ? NEAR : FAR) + out * 0.05;
        b.box(3.4, 2.2, 0.08, x, 1.7, z, DARK);
        this.plane(g, mapPicture(m.s), 3.2, 2, x, 1.7, z + out * 0.05, m.side === 'near' ? 0 : Math.PI, null);
      }
      for (const h of HANGING) if (here(h)) {
        const x = local(h);
        b.box(0.1, 0.72, 2.6, x, 3.12, MID, DARK);
        for (const q of [-1, 1]) b.box(0.04, 0.6, 0.04, x, 3.7, MID + q * 1.1, STEEL);
        for (const dir of [1, -1] as const) this.plane(g, wayBoard(h, dir), 2.5, 0.65, x - dir * 0.06, 3.12, MID, -dir * Math.PI / 2, null);
      }
      b.build(this.mats, g);
      this.root.add(g);
      this.stretches.push({ s, g });
    }
  }

  private windowFrame(b: Baker, x: number, face: number, out: 1 | -1): void {
    const { w, y0, y1 } = WINDOW, z = face - out * 0.1;
    for (const y of [y0, y1]) b.box(w + 0.2, 0.1, 0.34, x, y, z, DARK);
    for (const q of [-1, 0, 1]) b.box(q ? 0.1 : 0.06, y1 - y0, q ? 0.34 : 0.1, x + q * (w / 2), (y0 + y1) / 2, z, DARK);
    b.box(w, 0.03, 0.03, x, y1 - 0.07, face + out * 0.02, 0x9fd4ff, { kind: 'glow' });
  }

  private doorway(b: Baker, g: THREE.Group, x: number, side: Side, colour: number, name: string): void {
    const out = -inward(side) as 1 | -1, face = side === 'near' ? NEAR : FAR, W = RING.door, H = RING.doorHigh, deep = RING.wall + 0.24, z = face - out * (RING.wall / 2);
    for (const q of [-1, 1]) b.box(0.2, H + 0.1, deep, x + q * (W / 2 + 0.08), (H + 0.1) / 2, z, colour);
    b.box(W + 0.36, 0.2, deep, x, H + 0.1, z, colour);
    b.box(W, 0.02, deep, x, 0.012, z, DARK);
    for (const q of [-1, 1]) b.box(0.04, H - 0.1, 0.04, x + q * (W / 2 - 0.03), H / 2, face + out * 0.1, 0xffe6bf, { kind: 'glow' });
    // A canopy, so that a door is seen from afar.
    b.box(W + 1, 0.07, 0.9, x, 3.62, face + out * 0.48, colour);
    b.box(W + 0.6, 0.03, 0.06, x, 3.57, face + out * 0.8, 0xfff1d8, { kind: 'glow' });
    this.plane(g, nameBoard(name, colour), 2.3, 0.5, x, 3.3, face + out * 0.09, out > 0 ? 0 : Math.PI, null);
    // The same across the street's length, for those who walk along it.
    const bx = x + W / 2 + 0.5;
    b.box(0.07, 0.46, 1.5, bx, 2.95, face + out * 0.85, DARK);
    for (const dir of [1, -1] as const) this.plane(g, nameBoard(name, colour), 1.44, 0.4, bx - dir * 0.045, 2.95, face + out * 0.85, -dir * Math.PI / 2, null);
  }

  private room(r: RoomData): void {
    const g = new THREE.Group(), b = new Baker(r.s, 0.66), dir = inward(r.side), rnd = mulberry32(r.s + 900), at = (u: number, v: number) => inRoom(r, u, v), c = at(0, r.d / 2), soft = new THREE.Color(r.colour).lerp(new THREE.Color(0x9aa1ad), 0.45).getHex();
    const nx = Math.max(1, Math.round(r.w / 4.6)), nz = Math.max(1, Math.round(r.d / 3.6)), wide = r.w / nx;
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const p = at(-r.w / 2 + (i + 0.5) * wide, ((k + 0.5) * r.d) / nz);
      b.lamp(p.x, r.h - 0.35, p.z, r.light, 5.2);
      b.box(wide * 0.5, 0.06, 0.26, p.x, r.h - 0.04, p.z, r.light, { kind: 'glow' });
      b.box(wide * 0.5 + 0.12, 0.05, 0.38, p.x, r.h - 0.02, p.z, DARK);
    }
    for (const t of r.things) if (t.kind === 'lamp') b.lamp(at(t.u, 0).x, 1.6, at(0, t.v).z, WARM, 1.6);
    const wood = r.id === 'bar' || r.id === 'room' || r.id === 'library' || r.id === 'theatre' || !!r.homes;
    b.box(r.w, 0.2, r.d + 0.02, c.x, -0.1, c.z, wood ? 0x7a5a42 : r.id === 'clinic' ? 0xb4bdc6 : FLOOR);
    for (let u = -r.w / 2 + (wood ? 0.5 : 2); u < r.w / 2; u += wood ? 0.5 : 2) b.box(0.025, 0.008, r.d, c.x + u, 0.003, c.z, wood ? 0x5a4030 : 0x5b626e, { cell: 2 });
    b.box(r.w, 0.2, r.d, c.x, r.h + 0.1, c.z, CEIL, { cell: 1.2 });
    // Its front wall is the other half of the street's, its opening the same.
    wall(b, r.s - r.w / 2, r.s + r.w / 2, r.h, at(0, -RING.wall / 4).z, RING.wall / 2, [{ x0: r.s - RING.door / 2, x1: r.s + RING.door / 2, y0: 0, y1: RING.doorHigh }], WALL, soft);
    for (const q of [-1, 1]) for (const [y0, y1, col] of [[0, 1.05, soft], [1.05, r.h, WALL]] as const) b.box(0.2, y1 - y0, r.d, c.x + q * (r.w / 2 + 0.1), (y0 + y1) / 2, c.z, col);
    const back = at(0, r.d + 0.1).z, gap: Gap[] = r.window ? [{ x0: r.s + r.window[0], x1: r.s + r.window[1], y0: 1.05, y1: r.h - 0.6 }] : [];
    wall(b, r.s - r.w / 2, r.s + r.w / 2, r.h, back, 0.2, gap, WALL, soft);
    b.box(r.w, 0.06, 0.05, c.x, 1.05, at(0, r.d - 0.02).z, r.colour);
    for (const q of [-1, 1]) b.box(0.05, 0.06, r.d, c.x + q * (r.w / 2 - 0.02), 1.05, c.z, r.colour);
    if (r.window) {
      const [u0, u1] = r.window, wide = u1 - u0, n = Math.round(wide / 2.4);
      for (let i = 0; i <= n; i++) b.box(0.12, r.h - 1.65, 0.3, c.x + u0 + (i * wide) / n, (r.h + 0.45) / 2, back, DARK);
      for (const y of [1.05, r.h - 0.6]) b.box(wide + 0.1, 0.1, 0.34, c.x + (u0 + u1) / 2, y, back, DARK);
    }
    for (const t of r.things) furnish(b, t, at(t.u, t.v), dir, rnd);
    this.extras(b, r, g);
    b.build(this.mats, g);
    this.root.add(g);
    this.rooms.set(r.id, { s: r.s, w: r.w, g });
  }

  /** What only one of the rooms has. */
  private extras(b: Baker, r: RoomData, g: THREE.Group): void {
    const at = (u: number, v: number) => inRoom(r, u, v), ryOut = r.side === 'near' ? 0 : Math.PI;
    if (r.homes) for (const home of HOMES.filter((k) => k.hall === r.id)) {
      const { q, v } = homeAt(home), p = at(q * HALLWAY.half, v), leaf = new THREE.Group(), l = new Baker(r.s, 0.66);
      l.lamps.push(...b.lamps);
      l.box(0.1, 2.3, HALLWAY.door, p.x, 1.15, p.z, home.door);
      l.box(0.13, 0.7, HALLWAY.door - 0.4, p.x, 1.6, p.z, new THREE.Color(home.door).multiplyScalar(0.8).getHex());
      l.box(0.16, 0.05, 0.16, p.x, 1.05, p.z + 0.45, BRASS, { kind: 'metal' });
      l.build(this.mats, leaf);
      g.add(leaf);
      this.leaves.push({ who: home.who, leaf });
      // It has a lamp of its own, or the hall's would be all its light.
      if (home.who) b.lamp(at(q * (HALLWAY.half + 2.6), v).x, 2.6, p.z, WARM, 2.2);
    }
    for (const t of r.things) if (t.kind === 'tree') {
      const tree = new THREE.Group(), l = new Baker(r.s, 0.66), p = at(t.u, t.v);
      l.lamps.push(...b.lamps);
      growTree(l, p.x, p.z);
      l.build(this.mats, tree);
      g.add(tree);
      this.trees[t.at] = tree;
    }
    if (r.id === 'library') {
      const f = ringFrame(r.s, 0, 0);
      this.stones.position.set(f.x, f.y, 0);
      this.stones.rotation.z = f.a;
      g.add(this.stones);
      }
    if (r.id === 'workshop') {
      const h = at(HOLO.u, HOLO.v);
      b.cyl(HOLO.r - 0.05, HOLO.r + 0.05, 0.5, h.x, 0.25, h.z, DARK);
      b.cyl(HOLO.r - 0.15, HOLO.r - 0.15, 0.04, h.x, 0.52, h.z, CYAN, { kind: 'glow' });
      b.shade(3.2, 3.2, h.x, h.z);
      for (const k of PART_SPOTS) {
        const p = at(k.u, k.v);
        b.shade(2.2, 2.2, p.x, p.z);
        b.box(1.5, 0.1, 1.45, p.x, 0.76, p.z, BRASS);
        b.box(1.35, 0.7, 1.3, p.x, 0.36, p.z, 0x474e5a);
        b.box(0.03, 0.06, 1.2, p.x + 0.7, 0.6, p.z, CYAN, { kind: 'glow' });
      }
      for (const k of HER_SPOTS) {
        const p = at(k.u, k.v);
        b.shade(2.6, 2.6, p.x, p.z);
        b.box(1.8, 0.45, 1.8, p.x, 0.22, p.z, 0x474e5a);
        b.box(0.03, 0.06, 1.6, p.x - 0.92, 0.3, p.z, 0xffb060, { kind: 'glow' });
      }
      // A crane rail under the ceiling, and yellow marks on the floor.
      const c = at(0, r.d / 2);
      b.box(r.w, 0.22, 0.16, c.x, r.h - 0.5, at(0, 7).z, BRASS);
      b.box(0.5, 0.3, 0.4, c.x + 2.6, r.h - 0.72, at(0, 7).z, DARK);
      b.box(0.03, 1.1, 0.03, c.x + 2.6, r.h - 1.4, at(0, 7).z, STEEL);
      for (const q of [-1, 1]) b.box(0.1, 0.012, 9.5, c.x + q * 5.4, 0.006, at(0, 5.6).z, BRASS);
    }
    if (r.id === 'clinic') {
      const z = at(0, r.d - 0.02).z, x = at(-2.6, 0).x;
      b.box(0.9, 0.26, 0.05, x, 2.85, z, 0xff6a5a, { kind: 'glow' });
      b.box(0.26, 0.9, 0.05, x, 2.85, z, 0xff6a5a, { kind: 'glow' });
      for (const u of [2.1, 6.3]) b.box(0.03, 2.2, 2.6, at(u, 0).x, 1.1, at(0, 5.9).z, 0xa9dcd6);
      b.box(0.03, 0.03, 0.03, x, 0.1, at(0, 1).z, DARK);
    }
    if (r.id === 'room') {
      b.box(0.5, 0.34, 0.05, at(1.9, 0).x, 0.98, at(0, 6.15).z, 0x1f6f86, { kind: 'glow' });
    }
    if (r.id === 'bar') {
      const x = at(-3.4, 0).x;
      for (let i = 0; i < 4; i++) {
        const lx = x - 3 + i * 2, z = at(0, 7.9).z;
        b.box(0.02, 0.9, 0.02, lx, r.h - 0.45, z, DARK);
        b.cyl(0.07, 0.2, 0.2, lx, r.h - 0.95, z, 0xffc070, { kind: 'glow' });
        b.lamp(lx, r.h - 1.2, z, 0xffb060, 1.5);
      }
      b.box(7.4, 0.05, 0.05, at(-3.8, 0).x, 2.32, at(0, 11.3).z, 0xff9a5a, { kind: 'glow' });
      this.plane(g, nameBoard('The Low Orbit', 0xff9a5a), 2.6, 0.57, at(-r.w / 2 + 0.02, 0).x, 2.6, at(0, 5).z, Math.PI / 2, r.s);
    }
  }

  private stars(): void {
    const rnd = mulberry32(5), n = 2600, p = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, q = Math.sqrt(1 - z * z), k = 0.45 + rnd() * 0.75, warm = rnd();
      p.set([q * Math.cos(a) * 700, q * Math.sin(a) * 700, z * 700], i * 3);
      c.set([k, k * (0.9 + warm * 0.08), k * (1.12 - warm * 0.3)], i * 3);
    }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.sky.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.9, sizeAttenuation: false, vertexColors: true })));
    this.sky.position.set(0, RING.r, 0);
    this.root.add(this.sky);
  }

  /** The licences on the wall of your room; a ship's picture comes onto hers when it has loaded. */
  license(has: readonly Craft[], diploma: boolean, picture: (id: Craft) => string): void {
    const key = `${has} ${diploma}`;
    if (key === this.hung) return;
    this.hung = key;
    const draw = () => {
      drawLicences(this.licences.image as HTMLCanvasElement, has, diploma, this.ships);
      this.licences.needsUpdate = true;
    };
    for (const id of has) {
      const src = this.ships.has(id) ? '' : picture(id);
      if (!src) continue;
      const img = new Image();
      img.onload = () => {
        this.ships.set(id, img);
        if (this.hung === key) draw();
      };
      img.src = src;
    }
    draw();
  }

  /** What changes in the rooms: whose homes are open, where the tree is, and the colours of the stones you found. */
  dress(open: ReadonlySet<string>, tree: 'gardens' | 'school' | null, found: readonly number[]): void {
    for (const k of this.leaves) k.leaf.visible = !(k.who && open.has(k.who));
    for (const at of ['gardens', 'school'] as const) this.trees[at]!.visible = tree === at;
    if (this.stones.children.length === Math.min(found.length, CASES.length * 6)) return;
    for (const m of this.stones.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.stones.clear();
    const room = ROOMS.find((r) => r.id === 'library')!;
    found.slice(0, CASES.length * 6).forEach((c, i) => {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), new THREE.MeshLambertMaterial({ color: c, flatShading: true })), p = inRoom(room, 6.12 + (i % 2) * 0.36, CASES[Math.floor(i / 6)] - 0.36 + (Math.floor(i / 2) % 3) * 0.36);
      m.position.set(p.x - room.s, 1.1, p.z);
      m.rotation.set(i, i * 2.1, 0);
      this.stones.add(m);
    });
  }

  /** The station's own colours, and those of its lamps, by night. */
  tint(things: THREE.Color, lamps: THREE.Color): void {
    for (const k of ['matte', 'metal'] as const) (this.mats[k] as THREE.MeshLambertMaterial).color.copy(things);
    (this.mats.glow as THREE.MeshBasicMaterial).color.copy(lamps);
  }

  /** Draws only what can be seen from a place: the ceiling hides the street beyond about 34 m, walls hide the rooms. */
  sight(zone: ZoneId, x: number): void {
    const far = (s: number) => Math.abs(wrap(s - x)), out = zone === 'street';
    for (const k of this.stretches) k.g.visible = far(k.s) < CHUNK / 2 + (out ? 36 : 26);
    for (const [id, k] of this.rooms) k.g.visible = id === zone || (out ? far(k.s) < 36 : far(k.s) < 24);
  }
}
