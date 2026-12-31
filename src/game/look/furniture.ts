import * as THREE from 'three';
import type { Face, Stand } from '../../data/station';
import type { Mat, Pieces } from './pieces';

/**
 * The things that stand on the station (station graphics design), each kind as one model where the plan has it. Drawn in a
 * room's own u and v: x along the street, z in from the door.
 */
export interface Style { /** Its wood, its bright metal and what its seats are covered with. */ wood: number; trim: number; seat: Mat; tops: number }
export const INK = 0x1c2128, STEEL = 0xa9b2bd, BRASS = 0xe0ac4e, COPPER = 0xd0713a, PAPER = 0xe8dcc0, WARM = 0xffc890;
/** What each of the plan's colours is made of, where a thing is a mere box. */
const WOODS = new Set([0x6a4028, 0x8a5a3a, 0xc79a4a, 0xa87848]), METALS = new Set([0x474e5a, 0x8a929e, 0xc8a040]);
const boxMat = (c: number): Mat => (WOODS.has(c) ? 'wood' : METALS.has(c) ? 'steel' : 'paint');
const dim = (c: number, k: number): number => new THREE.Color(c).multiplyScalar(k).getHex();

/** The turn that has a front, its +z, face that way. */
const turn = (f: Face): number => ({ in: 0, out: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 })[f];

export function tableLamp(b: Pieces, x: number, y: number, z: number): void {
  b.cyl('steel', 0.055, 0.065, 0.015, x, y, z, BRASS);
  b.cyl('glow', 0.03, 0.034, 0.06, x, y + 0.02, z, 0xffb868, { k: 3.5, n: 10 });
  b.cyl('glass', 0.05, 0.05, 0.12, x, y + 0.015, z, 0xffe0b0, { n: 12 });
}
export function drink(b: Pieces, x: number, y: number, z: number, c: number, wine = false): void {
  if (wine) {
    b.turned('glass', [[0.035, 0], [0.005, 0.01], [0.004, 0.09], [0.03, 0.115], [0.04, 0.15], [0.034, 0.2]], x, y, z, 0xffffff, { n: 12 });
    b.turned('paint', [[0, 0.11], [0.028, 0.117], [0.036, 0.145], [0, 0.146]], x, y, z, c, { n: 12 });
  } else {
    b.turned('glass', [[0, 0], [0.038, 0], [0.042, 0.1]], x, y, z, 0xffffff, { n: 12 });
    b.cyl('paint', 0.036, 0.034, 0.055, x, y + 0.01, z, c, { n: 12 });
  }
}
const BOTTLES: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0], [0.042, 0], [0.044, 0.19], [0.03, 0.225], [0.015, 0.25], [0.014, 0.32], [0.018, 0.34], [0, 0.34]], [[0, 0], [0.05, 0], [0.056, 0.03], [0.05, 0.13], [0.02, 0.18], [0.017, 0.24], [0.022, 0.28], [0, 0.285]],
  [[0, 0], [0.036, 0], [0.036, 0.22], [0.013, 0.28], [0.013, 0.36], [0, 0.365]], [[0, 0], [0.06, 0], [0.062, 0.1], [0.045, 0.13], [0.018, 0.145], [0.03, 0.22], [0, 0.23]],
];
const LIQUOR = [0xc4681c, 0xe0a030, 0x2f8f6a, 0x2a70a8, 0xb03038, 0xd8d0b8, 0x6a3a98, 0x8fbf3a];
/** Lit from behind: some of its colour shines. */
export function bottle(b: Pieces, x: number, y: number, z: number): void {
  const s = BOTTLES[Math.floor(b.rnd() * 4)], c = LIQUOR[Math.floor(b.rnd() * 8)];
  b.turned('glow', s, x, y, z, c, { n: 9, k: 0.62 });
  if (b.rnd() < 0.6) b.cyl('paint', s[1][0] + 0.006, s[1][0] + 0.006, 0.06, x, y + 0.05, z, PAPER, { n: 9 });
}
const COVERS = [0x7a2a2e, 0x24476a, 0x3f5a38, 0x9a6a2a, 0x4a3458, 0xc2b28a, 0x2a2a30, 0x8a4a2a];
/** A row of books, `hi` m of room over them. */
export function books(b: Pieces, w: number, x: number, y: number, z: number, hi: number): void {
  let u = -w / 2 + 0.02;
  while (u < w / 2 - 0.07) {
    if (b.rnd() < 0.05) {
      u += 0.1 + b.rnd() * 0.12;
      continue;
    }
    const t = 0.03 + b.rnd() * 0.04, h = hi * (0.66 + b.rnd() * 0.3), lean = b.rnd() < 0.05 ? 0.16 : 0;
    b.box('leather', t, h, 0.19, x + u + t / 2, y, z + b.rnd() * 0.03, COVERS[Math.floor(b.rnd() * 8)], { r: 0, rz: lean });
    if (b.rnd() < 0.3) b.box('steel', t + 0.003, 0.012, 0.19, x + u + t / 2, y + h * 0.78, z + 0.004 + 0.015, BRASS, { r: 0, rz: lean });
    u += t + 0.002 + lean * 0.3;
  }
}
/** The planet's stones, cut by no one. */
export function stone(b: Pieces, r: number, x: number, y: number, z: number, c: number, metal: boolean): void {
  const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, k = b.rnd() * 9;
  for (let j = 0; j < p.count; j++) {
    const s = 0.78 + 0.36 * Math.abs(Math.sin((p.getX(j) * 5 + p.getY(j) * 3.1) / r + k));
    p.setXYZ(j, p.getX(j) * s, p.getY(j) * s * 0.85, p.getZ(j) * s);
  }
  g.computeVertexNormals();
  b.geo(metal ? 'steel' : 'stone', g.translate(x, y, z), c);
}
export function leafy(b: Pieces, x: number, y: number, z: number, n: number, size: number): void {
  for (let i = 0; i < n; i++) b.blade(x + (b.rnd() - 0.5) * 0.12, y, z + (b.rnd() - 0.5) * 0.12, i * 2.399, (0.6 + b.rnd() * 0.45) * size, 0.08 * size, 1.35 - (i / n) * 0.75, 0.8 + (i / n) * 0.9, [0x3f8a45, 0x5aa04c, 0x2f6f48][i % 3]);
}

export function furnish(b: Pieces, t: Stand, S: Style): void {
  const x = t.u, z = t.v, y = t.y ?? 0, c = t.c ?? STEEL;
  switch (t.kind) {
    case 'counter': {
      const h = t.h ?? 1, d = t.d ?? 0.8, n = Math.max(2, Math.round(t.w / 0.9)), wood = WOODS.has(c), m = wood ? 'wood' : 'paint', p = t.w / n, body = wood ? S.wood : c;
      b.box('paint', t.w - 0.1, 0.1, d - 0.14, x, 0, z, INK);
      b.box(m, t.w, h - 0.16, d - 0.06, x, 0.1, z, dim(body, 0.72), { r: 0.01 });
      for (const q of [-1, 1]) {
        for (let i = 0; i < n; i++) b.box(m, p - 0.18, h - 0.46, 0.04, x - t.w / 2 + (i + 0.5) * p, 0.24, z + q * (d / 2 - 0.02), body, { r: 0.014 });
        for (let i = 0; i <= n; i++) b.box(m, 0.09, h - 0.2, 0.05, x - t.w / 2 + 0.045 + (i * (t.w - 0.09)) / n, 0.12, z + q * (d / 2 - 0.02), body);
        b.box('steel', t.w, 0.025, 0.012, x, h - 0.07, z + q * (d / 2 + 0.006), S.trim, { r: 0.004 });
      }
      b.box(t.top === 0xc8a040 ? 'steel' : 'stone', t.w + 0.2, 0.07, d + 0.2, x, h + 0.005, z, t.top === 0xc8a040 ? S.trim : S.tops, { r: 0.025 });
      b.box('glow', t.w - 0.1, 0.012, 0.02, x, h - 0.01, z - d / 2 - 0.05, WARM, { k: 3 });
      break;
    }
    case 'box': {
      if (t.glow) {
        // What shines and stands on edge is a screen: in a frame, with something on it.
        const screen = t.h > 0.25 && t.d < 0.12;
        b.box('glow', t.w, t.h, t.d, x, y, z, c, { k: screen ? 0.55 : 1.6 });
        if (screen) {
          b.box('steel', t.w + 0.08, t.h + 0.08, 0.05, x, y - 0.04, z + 0.035, INK, { r: 0.02 });
          for (let i = 0; i < 4; i++) b.box('glow', t.w * (0.3 + b.rnd() * 0.5), 0.02, 0.01, x - t.w * 0.05, y + t.h * (0.2 + i * 0.18), z - t.d / 2 - 0.006, 0xdff6ff, { k: 0.9 });
        }
        break;
      }
      b.box(boxMat(c), t.w, t.h, t.d, x, y, z, WOODS.has(c) ? S.wood : c === 0xc8a040 ? S.trim : METALS.has(c) ? STEEL : c, { r: Math.min(0.02, t.h * 0.2) });
      break;
    }
    case 'table': {
      const h = t.h ?? 0.78;
      b.cyl('wood', t.r, t.r - 0.03, 0.045, x, h - 0.02, z, S.wood);
      b.ring('steel', t.r, 0.014, x, h + 0.003, z, S.trim);
      b.turned('steel', [[0.3, 0], [0.3, 0.015], [0.19, 0.04], [0.06, 0.1], [0.04, 0.2], [0.035, h - 0.12], [0.12, h - 0.05], [0.14, h - 0.02]], x, 0, z, S.trim);
      if (h > 0.6) {
        tableLamp(b, x, h + 0.025, z);
        drink(b, x + t.r * 0.5, h + 0.025, z + 0.1, 0xd07020);
        drink(b, x - t.r * 0.45, h + 0.025, z - 0.2, 0xc02a3a, true);
      }
      break;
    }
    case 'stool':
      b.turned('steel', [[0.23, 0], [0.23, 0.012], [0.14, 0.03], [0.035, 0.07], [0.028, 0.2], [0.028, 0.66]], x, 0, z, S.trim);
      b.ring('steel', 0.17, 0.012, x, 0.3, z, S.trim);
      b.box('steel', 0.34, 0.012, 0.014, x, 0.295, z, S.trim, { r: 0 });
      b.turned('leather', [[0, 0.66], [0.17, 0.66], [0.2, 0.69], [0.205, 0.73], [0.18, 0.775], [0, 0.79]], x, 0, z, c, { n: 28 });
      b.ring('steel', 0.2, 0.01, x, 0.69, z, S.trim);
      break;
    case 'chair':
      b.put(x, y, z, turn(t.face), () => {
        b.box(S.seat, 0.52, 0.1, 0.5, 0, 0.38, 0.01, c, { r: 0.045 });
        for (let i = -2; i <= 2; i++) {
          const a = i * 0.36;
          b.box(S.seat, 0.185, 0.36, 0.075, Math.sin(a) * 0.29, 0.52, -Math.cos(a) * 0.27, c, { ry: -a, r: 0.036 });
        }
        b.ring('wood', 0.3, 0.018, 0, 0.89, 0, S.wood, { rz: Math.PI * 1.19, arc: Math.PI * 0.62 });
        for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl('wood', 0.02, 0.013, 0.4, s * 0.21, 0, q * 0.2, S.wood, { rx: -q * 0.1, rz: s * 0.1 });
      });
      break;
    case 'sofa': {
      const w = t.w ?? 2, n = Math.max(2, Math.round(w / 0.8)), p = w / n;
      b.put(x, y, z, turn(t.face), () => {
        b.box('wood', w + 0.2, 0.12, 0.86, 0, 0.05, 0, S.wood);
        for (let i = 0; i < n; i++) {
          b.box('leather', p, 0.25, 0.8, -w / 2 + (i + 0.5) * p, 0.19, 0.05, c, { r: 0.09 });
          b.box('leather', p, 0.54, 0.2, -w / 2 + (i + 0.5) * p, 0.41, -0.33, c, { r: 0.09, rx: -0.12 });
        }
        for (const q of [-1, 1]) b.box('leather', 0.22, 0.54, 0.9, q * (w / 2 + 0.06), 0.1, 0.02, c, { r: 0.09 });
        b.box('cloth', 0.42, 0.4, 0.14, -w * 0.36, 0.44, -0.02, 0xe0a040, { r: 0.06, rx: -0.35 });
        b.box('cloth', 0.42, 0.4, 0.14, w * 0.35, 0.44, -0.02, 0xb04a30, { r: 0.06, rx: -0.35, rz: 0.2 });
      });
      break;
    }
    case 'bench': {
      const w = t.w ?? 2;
      b.put(x, y, z, turn(t.face), () => {
        for (let i = -1; i <= 1; i++) b.box('wood', w, 0.045, 0.14, 0, 0.43, i * 0.16, c === 0x8a5a3a ? S.wood : c, { r: 0.015 });
        for (let i = 0; i < 2; i++) b.box('wood', w, 0.13, 0.035, 0, 0.6 + i * 0.17, -0.26, c === 0x8a5a3a ? S.wood : c, { r: 0.012 });
        for (const s of [-1, 1]) b.tube('steel', [[s * (w / 2 - 0.2), 0.02, 0.22], [s * (w / 2 - 0.2), 0.42, 0.22], [s * (w / 2 - 0.2), 0.42, -0.29], [s * (w / 2 - 0.2), 0.92, -0.29]], 0.022, S.trim);
        for (const s of [-1, 1]) b.cyl('steel', 0.022, 0.022, 0.42, s * (w / 2 - 0.2), 0, -0.24, S.trim);
      });
      break;
    }
    case 'bed':
      b.box('wood', t.w + 0.06, 0.22, t.d, x, 0.12, z, S.wood, { r: 0.02 });
      for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl('steel', 0.03, 0.02, 0.14, x + s * (t.w / 2 - 0.1), 0, z + q * (t.d / 2 - 0.12), S.trim);
      b.box('cloth', t.w, 0.24, t.d - 0.06, x, 0.33, z, 0xe6eaee, { r: 0.09 });
      b.box('cloth', t.w + 0.05, 0.13, t.d * 0.64, x, 0.485, z - t.d * 0.16, c, { r: 0.05 });
      b.box('cloth', t.w + 0.06, 0.05, 0.22, x, 0.6, z + t.d * 0.12, 0xf2f4f6, { r: 0.025 });
      b.box('cloth', t.w * 0.72, 0.15, 0.38, x, 0.55, z + t.d / 2 - 0.3, 0xffffff, { r: 0.07 });
      b.box('wood', t.w + 0.1, 0.95, 0.07, x, 0.1, z + t.d / 2 + 0.02, S.wood, { r: 0.03 });
      b.box('leather', t.w - 0.1, 0.42, 0.06, x, 0.56, z + t.d / 2 - 0.02, c, { r: 0.028 });
      break;
    case 'plant': {
      const big = t.tall ? 1.35 : 1;
      b.turned('paint', [[0, 0], [0.2, 0], [0.23, 0.03], [0.28, 0.36], [0.3, 0.42], [0.3, 0.48], [0.26, 0.48], [0.25, 0.42], [0, 0.42]], x, 0, z, 0xd8d2c4);
      b.ring('steel', 0.285, 0.012, x, 0.38, z, S.trim);
      b.cyl('cloth', 0.25, 0.25, 0.02, x, 0.41, z, 0x3a2a20);
      if (t.tall) {
        b.cyl('wood', 0.03, 0.045, 0.75, x, 0.42, z, 0x6a4a30);
        leafy(b, x, 1.12, z, 18, 1);
      }
      leafy(b, x, 0.43, z, t.tall ? 9 : 24, big * 0.8);
      break;
    }
    case 'crate':
      b.box('paint', 0.86, 0.86, 0.86, x, y + 0.03, z, c, { r: 0.03 });
      for (const s of [-0.4, 0.4]) for (const q of [-0.4, 0.4]) b.box('steel', 0.09, 0.92, 0.09, x + s, y, z + q, STEEL, { r: 0.02 });
      for (const h of [0.02, 0.83]) for (const q of [-0.41, 0.41]) {
        b.box('steel', 0.9, 0.07, 0.07, x, y + h, z + q, STEEL);
        b.box('steel', 0.07, 0.07, 0.9, x + q, y + h, z, STEEL);
      }
      for (const q of [-1, 1]) {
        b.box('paint', 0.34, 0.2, 0.01, x, y + 0.5, z + q * 0.436, 0xe6edf3, { r: 0 });
        b.box('paint', 0.5, 0.06, 0.012, x, y + 0.26, z + q * 0.436, INK, { r: 0 });
      }
      break;
    case 'shelf': shelf(b, t, S); break;
    case 'ball': {
      if (t.look === 'rough') stone(b, t.r, x, y, z, c, false);
      // On the board of the school: a planet drawn with chalk.
      else if (t.look === 'flat') {
        b.cyl('glow', t.r, t.r, 0.012, x, y - 0.006, z, c, { rx: Math.PI / 2, k: 0.55, n: 36 });
        b.ring('glow', t.r * 1.12, 0.008, x, y, z - 0.01, 0xf0f0e8, { rx: 0, k: 0.8 });
      } else b.ball('paint', t.r, x, y, z, c);
      break;
    }
    case 'cyl':
      if (t.glow) b.cyl('glow', t.r, t.r, t.h, x, y, z, c, { k: 0.5 });
      else {
        b.cyl('steel', t.r, t.r, t.h, x, y, z, c);
        if (t.h > 1) for (const k of [0.12, 0.5, 0.88]) b.ring('steel', t.r, 0.025, x, y + t.h * k, z, S.trim);
      }
      break;
    case 'crop': crop(b, t); break;
    case 'tree':
      b.turned('wood', [[0, 0], [0.86, 0], [0.98, 0.56], [1, 0.6], [0.9, 0.6], [0.88, 0.54], [0, 0.54]], x, 0, z, 0x8a5a3a, { n: 32 });
      for (const k of [0.12, 0.46]) b.ring('steel', 0.89 + k * 0.17, 0.018, x, k, z, S.trim);
      b.cyl('cloth', 0.88, 0.88, 0.02, x, 0.53, z, 0x3a2a20);
      break;
    // The council's station in light is drawn with what moves.
    case 'ring': break;
    case 'rug':
      b.box('cloth', t.w, 0.012, t.d, x, 0, z, dim(c, 0.8), { r: 0.003 });
      b.box('cloth', t.w - 0.24, 0.015, t.d - 0.24, x, 0, z, 0xc09a58, { r: 0.003 });
      b.box('cloth', t.w - 0.36, 0.018, t.d - 0.36, x, 0, z, c, { r: 0.003 });
      for (let i = 0; i < Math.floor((t.w - 0.8) / 0.75); i++) for (let k = 0; k < Math.floor((t.d - 0.7) / 0.75); k++) b.box('cloth', 0.26, 0.021, 0.26, x + (i - (Math.floor((t.w - 0.8) / 0.75) - 1) / 2) * 0.75, 0, z + (k - (Math.floor((t.d - 0.7) / 0.75) - 1) / 2) * 0.75, (i + k) % 2 ? 0xc09a58 : dim(c, 1.5), { ry: Math.PI / 4, r: 0.002 });
      break;
    case 'ores': {
      const kinds = [0xc0704a, 0xe08a4a, 0xffd24a, 0xe8eef2, 0x9aa4b0, 0x6a8ac0];
      b.box('cloth', t.w, 0.02, 0.6, x, 1.075, z, 0x1a2430);
      for (let i = 0; i < 12; i++) stone(b, 0.09 + b.rnd() * 0.05, x - t.w / 2 + 0.16 + ((i % 6) * (t.w - 0.32)) / 5, 1.15, z + (i > 5 ? 0.15 : -0.14), kinds[i % 6], i % 2 === 1);
      break;
    }
    case 'lamp':
      b.turned('steel', [[0.18, 0], [0.18, 0.02], [0.06, 0.05], [0.018, 0.09], [0.014, 1.5]], x, 0, z, S.trim);
      b.turned('cloth', [[0.12, 1.78], [0.21, 1.46], [0.2, 1.46], [0.11, 1.78]], x, 0, z, 0xf0d8b0, { n: 28 });
      b.ball('glow', 0.06, x, 1.58, z, WARM, { k: 6 });
      break;
    case 'stall': stall(b, t, S); break;
  }
}

/** A shelf to the wall, 2.2 m high, with what is kept there. */
function shelf(b: Pieces, t: Extract<Stand, { kind: 'shelf' }>, S: Style): void {
  const w = t.w, fine = t.goods === 'books' || t.goods === 'bottles', m: Mat = fine ? 'wood' : 'steel', c = fine ? S.wood : STEEL, n = Math.max(1, Math.round(w / 1.3));
  b.put(t.u, t.y ?? 0, t.v, turn(t.face), () => {
    b.box(fine ? 'wood' : 'paint', w, 2.2, 0.03, 0, 0, -0.24, fine ? dim(S.wood, 0.55) : 0x3a424d);
    b.box(m, w, 0.1, 0.46, 0, 0, 0, dim(c, 0.6));
    for (let i = 0; i < 5; i++) b.box(m, w, 0.035, 0.46, 0, 0.08 + i * 0.52, 0, c);
    for (let i = 0; i <= n; i++) b.box(m, 0.055, 2.2, 0.48, -w / 2 + 0.0275 + (i * (w - 0.055)) / n, 0, 0, c);
    if (fine) b.box('wood', w + 0.14, 0.09, 0.54, 0, 2.18, 0, S.wood, { r: 0.03 });
    for (let i = 0; i < 4; i++) {
      const y = 0.118 + i * 0.52;
      if (t.goods === 'bottles') b.box('glow', w - 0.1, 0.012, 0.03, 0, y, -0.19, 0xffb060, { k: 3 });
      if (t.goods === 'books') {
        for (let k = 0; k < n; k++) books(b, w / n - 0.07, -w / 2 + ((k + 0.5) * w) / n, y, 0, 0.42);
        continue;
      }
      const wide = { crates: 0.42, bottles: 0.13, tools: 0.3, medicine: 0.2 }[t.goods];
      for (let u = -w / 2 + wide / 2 + 0.08; u < w / 2 - wide / 2 - 0.04; u += wide * (1.1 + b.rnd() * 0.5)) {
        if (t.goods === 'bottles') bottle(b, u, y, (b.rnd() - 0.5) * 0.14);
        else if (t.goods === 'crates') {
          const h = 0.24 + b.rnd() * 0.14, col = [0xb8642c, 0x5f7d95, 0x8a7a3c, 0x5d6b45][Math.floor(b.rnd() * 4)];
          b.box('paint', 0.38, h, 0.36, u, y, 0.02, col, { r: 0.025 });
          b.box('steel', 0.4, 0.03, 0.38, u, y + h - 0.05, 0.02, STEEL);
          b.box('paint', 0.14, 0.07, 0.01, u, y + h * 0.35, 0.205, PAPER, { r: 0 });
        } else if (t.goods === 'medicine') {
          const col = [0xf4f6f8, 0x7fc8c0, 0xff8a7a, 0xe6edf3][Math.floor(b.rnd() * 4)];
          if (b.rnd() < 0.5) {
            b.box('paint', 0.18, 0.2 + b.rnd() * 0.14, 0.24, u, y, 0.04, 0xf4f6f8, { r: 0.01 });
            b.box('paint', 0.1, 0.03, 0.01, u, y + 0.1, 0.165, col, { r: 0 });
          } else for (const q of [-0.05, 0.05]) {
            b.cyl('paint', 0.04, 0.04, 0.13, u + q, y, 0.1, col, { n: 14 });
            b.cyl('paint', 0.03, 0.03, 0.03, u + q, y + 0.13, 0.1, 0xffffff, { n: 14 });
          }
        } else tool(b, u, y);
      }
    }
  });
}
function tool(b: Pieces, u: number, y: number): void {
  const k = Math.floor(b.rnd() * 4), col = [0xc8642c, 0x35597a, 0xd8a030, 0x9a3038][Math.floor(b.rnd() * 4)];
  if (k === 0) {
    b.box('paint', 0.28, 0.16, 0.2, u, y, 0.05, col, { r: 0.02 });
    b.tube('steel', [[u - 0.09, y + 0.15, 0.05], [u - 0.09, y + 0.23, 0.05], [u + 0.09, y + 0.23, 0.05], [u + 0.09, y + 0.15, 0.05]], 0.012, STEEL, { bend: 0.03 });
  } else if (k === 1) {
    b.cyl('paint', 0.055, 0.055, 0.2, u, y + 0.03, 0.05, col, { rz: Math.PI / 2 });
    b.box('paint', 0.05, 0.12, 0.05, u + 0.06, y - 0.0, 0.05, INK);
    b.cyl('steel', 0.015, 0.02, 0.12, u - 0.15, y + 0.07, 0.05, STEEL, { rz: Math.PI / 2 });
  } else if (k === 2) for (let i = 0; i < 3; i++) b.box('steel', 0.03, 0.3 - i * 0.05, 0.02, u - 0.07 + i * 0.07, y, 0, STEEL, { rx: -0.2 });
  else {
    b.ring('steel', 0.1, 0.03, u, y + 0.13, 0, COPPER, { rx: 0 });
    b.ring('steel', 0.1, 0.03, u, y + 0.13, 0.07, COPPER, { rx: 0 });
  }
}

/** Edda's tree, without its pot. */
export function tree(b: Pieces, x: number, z: number): void {
  b.turned('wood', [[0.24, 0], [0.16, 0.25], [0.12, 1], [0.09, 2]], x, 0.54, z, 0x6a4a34, { n: 14 });
  for (const [a, l] of [[0.4, 1], [2.4, 1.1], [4.4, 0.9]]) b.tube('wood', [[x, 2.3, z], [x + Math.cos(a) * 0.3, 2.7, z + Math.sin(a) * 0.3], [x + Math.cos(a) * l, 3.2, z + Math.sin(a) * l]], 0.05, 0x6a4a34, { bend: 0.3 });
  for (let i = 0; i < 420; i++) {
    const a = i * 2.399, q = Math.sqrt((i + 0.5) / 420) * 1.55, h = 3.05 + Math.sqrt(Math.max(0, 1 - (q / 1.7) ** 2)) * 1.15 * (0.55 + b.rnd() * 0.5);
    b.blade(x + Math.cos(a) * q, h, z + Math.sin(a) * q, b.rnd() * 6.3, 0.34, 0.09, 0.7 - b.rnd() * 0.9, 0.7, [0x4c8a4a, 0x67a552, 0x3c7550, 0x7ab85a][i % 4]);
  }
}
function crop(b: Pieces, t: Extract<Stand, { kind: 'crop' }>): void {
  const y = t.y ?? 0, step = { cabbage: 0.5, tomato: 0.42, beans: 0.4, corn: 0.4, melon: 0.6 }[t.sort], nu = Math.floor(t.w / step), nv = Math.max(1, Math.floor(t.d / 0.45));
  b.box('cloth', t.w + 0.2, 0.03, t.d + 0.15, t.u, y - 0.01, t.v, 0x3a2a20, { r: 0.004 });
  for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) {
    const x = t.u - t.w / 2 + ((i + 0.5) * t.w) / nu + (b.rnd() - 0.5) * 0.06, z = t.v - t.d / 2 + ((k + 0.5) * t.d) / nv, a = b.rnd() * 6;
    if (t.sort === 'cabbage') {
      b.ball('leaf', 0.12, x, y + 0.12, z, 0x9cc86a, { flat: 0.85 });
      for (let j = 0; j < 9; j++) b.blade(x, y + 0.04, z, a + j * 0.72, 0.27, 0.13, 0.9 - (j % 2) * 0.45, 0.5, j % 2 ? 0x6fa84e : 0x86bc5c);
    } else if (t.sort === 'melon') {
      b.ball('paint', 0.17, x, y + 0.13, z, 0xe0b050, { flat: 0.85 });
      for (let j = 0; j < 7; j++) b.blade(x + Math.cos(a + j) * 0.12, y + 0.02, z + Math.sin(a + j) * 0.12, a + j * 0.9, 0.3, 0.1, 0.9, 0.9, 0x4c8a4a);
    } else {
      const h = { corn: 1.6, beans: 1.6, tomato: 0.95 }[t.sort] * (0.85 + b.rnd() * 0.3);
      b.cyl('leaf', 0.012, 0.018, h, x, y, z, 0x5a8a44, { n: 5 });
      for (let j = 0; j < 9; j++) b.blade(x, y + 0.1 + (j * h) / 10, z, a + j * 2.4, t.sort === 'corn' ? 0.5 : 0.24, t.sort === 'corn' ? 0.045 : 0.08, 0.7, 1.1, { corn: 0x7a9a3a, beans: 0x67a552, tomato: 0x3f7a48 }[t.sort]);
      if (t.sort === 'tomato') for (let j = 0; j < 4; j++) b.ball('paint', 0.05, x + Math.cos(j * 2.1 + i) * 0.1, y + 0.3 + j * 0.16, z + Math.sin(j * 2.1 + i) * 0.1, 0xd94a3a, { n: 10 });
      if (t.sort === 'corn') for (let j = 0; j < 2; j++) b.cyl('paint', 0.025, 0.035, 0.2, x + Math.cos(a + j * 3) * 0.05, y + 0.75 + j * 0.25, z + Math.sin(a + j * 3) * 0.05, 0xe8d040, { n: 8, rz: 0.2 });
    }
  }
}

/** A stall by the street's wall: z out from it. */
function stall(b: Pieces, t: Extract<Stand, { kind: 'stall' }>, S: Style): void {
  const x = t.u, z = t.v, w = t.w, c = t.c ?? 0x5d8a4a, n = Math.round(w / 0.42);
  b.box('wood', w, 0.9, 0.66, x, 0, z + 0.35, S.wood);
  for (let i = 0; i < n; i++) b.box('wood', w / n - 0.03, 0.72, 0.03, x - w / 2 + ((i + 0.5) * w) / n, 0.1, z + 0.695, i % 2 ? c : 0xf0ead8);
  b.box('wood', w + 0.12, 0.06, 0.86, x, 0.92, z + 0.35, 0x9a6a44, { r: 0.02 });
  for (const s of [-1, 1]) for (const q of [-0.7, 0.72]) b.cyl('steel', 0.03, 0.03, 2.5, x + s * (w / 2 - 0.04), 0, z + q, S.trim);
  // The awning's stripes, each hanging down at the front in a round flap.
  for (let i = 0; i < n; i++) {
    const u = x - w / 2 + ((i + 0.5) * w) / n, col = i % 2 ? 0xf0ead8 : c;
    b.box('cloth', w / n, 0.03, 2, u, 2.55, z + 0.15, col, { rx: 0.22, r: 0 });
    b.cyl('cloth', w / n / 2, w / n / 2, 0.02, u, 2.28, z + 1.13, col, { rx: Math.PI / 2, n: 16 });
  }
  for (let i = 0; i < 6; i++) {
    const u = x - w / 2 + 0.25 + (i * (w - 0.5)) / 5;
    b.ball('glow', 0.045, u, 2.26, z + 0.95, WARM, { k: 6 });
  }
  if (t.goods === 'fruit') for (let i = 0; i < 4; i++) {
    const u = x - w / 2 + ((i + 0.5) * w) / 4, col = [0xd94a3a, 0xf0a030, 0x7ab84a, 0xe8d040][i];
    b.box('wood', w / 4 - 0.1, 0.1, 0.6, u, 0.98, z + 0.36, 0xa87848, { rx: 0.12 });
    for (let k = 0; k < 16; k++) b.ball('paint', 0.07, u - 0.22 + (k % 4) * 0.145, 1.11 + (k % 3) * 0.02 - Math.floor(k / 4) * 0.018, z + 0.15 + Math.floor(k / 4) * 0.14, col, { n: 12 });
  } else {
    for (let i = 0; i < 2; i++) {
      b.turned('steel', [[0.18, 0], [0.24, 0.05], [0.25, 0.28], [0.27, 0.3]], x - 0.5 + i * 0.9, 0.98, z + 0.34, STEEL);
      b.cyl('paint', 0.24, 0.24, 0.01, x - 0.5 + i * 0.9, 1.22, z + 0.34, 0xd89a50);
    }
    for (let i = 0; i < 6; i++) b.turned('paint', [[0.04, 0], [0.05, 0.01], [0.11, 0.07], [0.105, 0.07], [0.04, 0.02], [0, 0.02]], x - w / 2 + 0.3 + (i % 3) * 0.05 + (i > 2 ? w - 0.65 : 0), 0.98 + (i % 3) * 0.035, z + 0.55, [0xf0ead8, 0x94464a][i % 2]);
  }
}
