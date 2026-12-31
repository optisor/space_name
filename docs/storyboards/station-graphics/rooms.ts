// Three of the station's rooms, drawn anew: x along the street, z from the door inwards, y up. `level` 1: the furniture of
// now in the new light; 2: new furniture; 3: and in each a great thing that moves.
import * as THREE from 'three';
import type { Build } from './build';

export type RoomName = 'bar' | 'library' | 'machine';
export interface Light { x: number; y: number; z: number; c: number; p: number; spot?: { to: [number, number, number]; angle: number; shadow?: boolean }; r?: number }
export interface Room { w: number; d: number; h: number; lights: Light[]; fog: number; move: ((t: number, night: number) => void)[]; view: [number, number, number, number, number]; tour: [number, number, number, number, number]; wall?: { x: number; z0: number; z1: number; y0: number; y1: number }; extra: THREE.Object3D[]; motes: number; people: [number, number, number, number][] }
const WOOD = 0x86604a, DARKWOOD = 0x4e3a30, BRASS = 0xe0ac4e, STEEL = 0xa9b2bd, INK = 0x22272f, RED = 0x9a3038, TEAL = 0x1f6a72, GREEN = 0x2f5f48;

// ---------- pieces ----------
function shell(b: Build, w: number, d: number, h: number, o: { floor: Parameters<Build['box']>[0]; floorC: number; wall: number; low: Parameters<Build['box']>[0]; lowC: number; ceil: number; back?: [number, number, number, number] }): void {
  b.geo('plaster', new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2).translate(0, h, d / 2), o.ceil);
  const side = (q: number) => { b.geo('plaster', new THREE.PlaneGeometry(d, h).rotateY(-q * Math.PI / 2).translate(q * w / 2, h / 2, d / 2), o.wall); };
  side(1); side(-1);
  // The front with its door.
  for (const q of [-1, 1]) b.box('plaster', w / 2 - 1.3, h, 0.2, q * (w / 4 + 0.65), 0, -0.1, o.wall, { r: 0 });
  b.box('plaster', 2.6, h - 2.9, 0.2, 0, 2.9, -0.1, o.wall, { r: 0 });
  if (o.back) { const [u0, u1, y0, y1] = o.back; b.box('plaster', u0 + w / 2, h, 0.2, (u0 - w / 2) / 2, 0, d + 0.1, o.wall, { r: 0 }); b.box('plaster', w / 2 - u1, h, 0.2, (u1 + w / 2) / 2, 0, d + 0.1, o.wall, { r: 0 }); b.box('plaster', u1 - u0, y0, 0.2, (u0 + u1) / 2, 0, d + 0.1, o.wall, { r: 0 }); b.box('plaster', u1 - u0, h - y1, 0.2, (u0 + u1) / 2, y1, d + 0.1, o.wall, { r: 0 }); }
  else b.box('plaster', w, h, 0.2, 0, 0, d + 0.1, o.wall, { r: 0 });
}
/** Wainscot: panels in frames, along x at z (ry 0) or a side wall. */
function wains(b: Build, len: number, x: number, z: number, ry: number, s: 'wood' | 'panel' | 'paint', c: number, hi = 1.05): void {
  b.put(x, 0, z, ry, () => {
    const n = Math.max(1, Math.round(len / 0.9)), w = len / n; b.box(s, len, hi, 0.04, 0, 0, 0.02, c, { r: 0.004, k: 0.75 });
    for (let i = 0; i < n; i++) b.box(s, w - 0.2, hi - 0.36, 0.035, -len / 2 + (i + 0.5) * w, 0.22, 0.05, c, { r: 0.015 });
    for (let i = 0; i <= n; i++) b.box(s, 0.09, hi - 0.16, 0.05, -len / 2 + i * w, 0.14, 0.05, c, { r: 0.01 });
    b.box(s, len, 0.15, 0.07, 0, 0, 0.05, c, { r: 0.015 }); b.box(s, len, 0.07, 0.1, 0, hi - 0.03, 0.05, c, { r: 0.02 });
  });
}
function chair(b: Build, x: number, z: number, ry: number, c: number, lvl: number): void {
  b.put(x, 0, z, ry, () => {
    if (lvl < 2) { b.box('cloth', 0.5, 0.08, 0.5, 0, 0.39, 0, c); b.box('cloth', 0.5, 0.5, 0.12, 0, 0.45, -0.19, c); for (const s of [-1, 1]) for (const q of [-1, 1]) b.box('wood', 0.04, 0.42, 0.04, s * 0.21, 0, q * 0.21, INK); return; }
    b.box('leather', 0.52, 0.11, 0.5, 0, 0.4, 0.01, c, { r: 0.05 });
    // A round back that holds you.
    for (let i = -3; i <= 3; i++) { const a = i * 0.27; b.box('leather', 0.135, 0.36, 0.07, Math.sin(a) * 0.29, 0.53, -Math.cos(a) * 0.27, c, { ry: a, r: 0.03 }); }
    b.ring('wood', 0.3, 0.018, 0, 0.9, 0.0, WOOD, { rx: Math.PI / 2, rz: Math.PI * 1.19, arc: Math.PI * 0.62 });
    for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl('wood', 0.02, 0.013, 0.42, s * 0.21, 0, q * 0.2, WOOD, { rx: -q * 0.1, rz: s * 0.1 });
  });
}
function lampSmall(b: Build, x: number, y: number, z: number, c = 0xffb868): void { b.cyl('steel', 0.055, 0.065, 0.015, x, y, z, BRASS); b.cyl('glow', 0.032, 0.036, 0.07, x, y + 0.02, z, c, { k: 5 }); b.cyl('glass', 0.05, 0.05, 0.12, x, y + 0.015, z, 0xffe0b0); }
function table(b: Build, x: number, z: number, r: number, h: number, lvl: number): void {
  b.cyl('wood', r, lvl < 2 ? r : r - 0.03, 0.05, x, h - 0.05, z, WOOD, { n: 48 }); if (lvl >= 2) b.ring('steel', r, 0.016, x, h - 0.025, z, BRASS);
  if (lvl < 2) { b.cyl('steel', 0.06, 0.07, h, x, 0, z, STEEL); b.cyl('steel', 0.12, 0.3, 0.05, x, 0, z, STEEL); } else b.turned('steel', [[0.32, 0], [0.32, 0.015], [0.2, 0.04], [0.06, 0.1], [0.04, 0.2], [0.035, h - 0.12], [0.12, h - 0.06], [0.14, h - 0.05]], x, 0, z, BRASS);
  if (h > 0.6) { lampSmall(b, x, h, z); glass(b, x + r * 0.5, h, z + 0.1, 0xd07020); glass(b, x - r * 0.45, h, z - 0.2, 0xc02a3a, true); }
}
function glass(b: Build, x: number, y: number, z: number, c: number, wine = false): void {
  if (wine) { b.turned('glass', [[0.035, 0], [0.035, 0.004], [0.005, 0.01], [0.004, 0.09], [0.03, 0.115], [0.04, 0.15], [0.034, 0.2]], x, y, z, 0xffffff, 18); b.turned('paint', [[0, 0.11], [0.028, 0.117], [0.036, 0.145], [0, 0.146]], x, y, z, c, 18); }
  else { b.turned('glass', [[0, 0], [0.038, 0], [0.042, 0.1]], x, y, z, 0xffffff, 18); b.cyl('paint', 0.036, 0.034, 0.055, x, y + 0.01, z, c, { n: 18 }); }
}
const BOTTLES: [number, number][][] = [[[0, 0], [0.042, 0], [0.044, 0.02], [0.044, 0.19], [0.03, 0.225], [0.015, 0.25], [0.014, 0.32], [0.017, 0.325], [0.017, 0.34], [0, 0.34]], [[0, 0], [0.05, 0], [0.056, 0.03], [0.05, 0.13], [0.02, 0.18], [0.017, 0.24], [0.022, 0.245], [0.022, 0.28], [0, 0.285]], [[0, 0], [0.036, 0], [0.036, 0.22], [0.032, 0.25], [0.013, 0.28], [0.013, 0.36], [0, 0.365]], [[0, 0], [0.06, 0], [0.062, 0.1], [0.045, 0.13], [0.018, 0.145], [0.018, 0.18], [0.03, 0.185], [0.03, 0.22], [0, 0.23]]];
const LIQUOR = [0xc4681c, 0xe0a030, 0x2f8f6a, 0x2a70a8, 0xb03038, 0xd8d0b8, 0x6a3a98, 0x8fbf3a];
function plant(b: Build, x: number, z: number, big: number, lvl: number): void {
  const r = b.rnd, c = [0x3f8a45, 0x5aa04c, 0x2f6f48];
  if (lvl < 2) { b.cyl('paint', 0.29, 0.22, 0.5, x, 0, z, 0xb98a5e); for (let i = 0; i < 13; i++) b.blade(x, 0.48, z, i * 2.4 + r(), 0.8, 0.06, 1.1 - (i % 4) * 0.2, 0.3, c[i % 3]); return; }
  b.turned('paint', [[0, 0], [0.2, 0], [0.24, 0.03], [0.31, 0.38], [0.33, 0.44], [0.33, 0.5], [0.29, 0.5], [0.28, 0.44], [0, 0.44]], x, 0, z, 0xe6e0d4); b.cyl('cloth', 0.28, 0.28, 0.02, x, 0.43, z, 0x3a2a20);
  for (let i = 0; i < 30; i++) { const f = i / 30; b.blade(x + (r() - 0.5) * 0.12, 0.45, z + (r() - 0.5) * 0.12, i * 2.399, (0.7 + r() * 0.5) * big, 0.075 * big, 1.35 - f * 0.75, 0.8 + f * 0.9, c[i % 3]); }
}
function books(b: Build, w: number, x: number, y: number, z: number, hi: number): void {
  const pal = [0x7a2a2e, 0x24476a, 0x3f5a38, 0x9a6a2a, 0x4a3458, 0xc2b28a, 0x2a2a30, 0x8a4a2a], r = b.rnd; let u = -w / 2 + 0.02;
  while (u < w / 2 - 0.07) {
    if (r() < 0.06) { u += 0.1 + r() * 0.12; continue; }
    const t = 0.022 + r() * 0.04, h = hi * (0.66 + r() * 0.3), d = 0.17 + r() * 0.05, c = pal[Math.floor(r() * 8)], lean = r() < 0.06 ? 0.16 : 0;
    b.box('leather', t, h, d, x + u + t / 2, y, z, c, { r: 0, rz: lean }); if (r() < 0.45) for (const q of [0.16, 0.8]) b.box('steel', t + 0.003, 0.008, 0.02, x + u + t / 2, y + h * q, z + d / 2 - 0.008, BRASS, { r: 0, rz: lean });
    u += t + 0.002 + lean * 0.3;
  }
}

// ---------- the bar ----------
export function bar(b: Build, lvl: number): Room {
  const w = 18, d = 12, h = 3.8, move: Room['move'] = [], lights: Light[] = [], extra: THREE.Object3D[] = [], n2 = lvl >= 2;
  shell(b, w, d, h, { floor: 'plank', floorC: WOOD, wall: n2 ? 0x1f4a50 : 0xc4c2bd, low: 'wood', lowC: DARKWOOD, ceil: n2 ? 0x4a4440 : 0xb4b9c1, back: [-8.2, 8.2, 1.05, 3.2] });
  for (let x = -8.2; x <= 8.21; x += 16.4 / 6) b.box('paint', 0.1, 2.2, 0.26, x, 1.03, d + 0.02, INK); for (const y of [1.0, 3.14]) b.box('paint', 16.5, 0.1, 0.34, 0, y, d, INK);
  if (n2) { for (const q of [-1, 1]) wains(b, d, q * w / 2, d / 2, -q * Math.PI / 2, 'wood', DARKWOOD); wains(b, w, 0, d, Math.PI, 'wood', DARKWOOD, 1); for (const q of [-1, 1]) wains(b, w / 2 - 1.4, q * (w / 4 + 0.7), 0, 0, 'wood', DARKWOOD);
    // Beams, and light behind them.
    for (let z = 1.2; z < d; z += 2.4) b.box('wood', w, 0.22, 0.2, 0, h - 0.22, z, DARKWOOD); for (const q of [-1, 1]) { b.box('wood', 0.5, 0.12, d, q * (w / 2 - 0.25), h - 0.34, d / 2, DARKWOOD); b.box('glow', 0.05, 0.02, d - 0.4, q * (w / 2 - 0.1), h - 0.2, d / 2, 0xff9a4a, { k: 4 }); }
  } else for (const q of [-1, 1]) b.box('paint', 0.03, 1.05, d, q * (w / 2 - 0.01), 0, d / 2, 0x4a6a74);
  // The counter, round the corner.
  const top = n2 ? 0x2a211d : BRASS, X = -3.4;
  if (n2) {
    b.box('wood', 7.9, 0.98, 0.62, X, 0.08, 8.05, WOOD); b.box('paint', 7.8, 0.1, 0.5, X, 0, 8.08, INK); b.box('wood', 0.62, 0.98, 3.9, 1.08, 0.08, 9.65, WOOD);
    for (let i = 0; i < 52; i++) b.cyl('wood', 0.045, 0.045, 0.78, -7.3 + i * 0.153, 0.16, 7.73, WOOD, { n: 12 }); for (let i = 0; i < 25; i++) b.cyl('wood', 0.045, 0.045, 0.78, 1.4, 0.16, 7.9 + i * 0.153, WOOD, { n: 12 });
    b.box('stone', 8.5, 0.07, 0.92, X + 0.2, 1.06, 7.98, 0x35302e, { r: 0.03 }); b.box('stone', 0.92, 0.07, 3.6, 1.1, 1.06, 10.1, 0x35302e, { r: 0.03 });
    b.box('steel', 8.55, 0.035, 0.03, X + 0.2, 1.03, 7.53, BRASS); b.box('glow', 8.3, 0.015, 0.03, X + 0.2, 1.015, 7.62, 0xff8a3a, { k: 6 }); b.box('glow', 0.03, 0.015, 3.6, 1.5, 1.015, 10, 0xff8a3a, { k: 6 });
    b.tube('steel', [[-7.4, 0.22, 7.45], [1.62, 0.22, 7.45], [1.62, 0.22, 11.6]], 0.022, BRASS); for (let x = -7; x < 1.6; x += 1.4) b.box('steel', 0.03, 0.03, 0.26, x, 0.205, 7.58, BRASS);
  } else { b.box('wood', 8, 0.98, 0.8, X, 0.05, 8, WOOD); b.box('steel', 8.2, 0.08, 1, X, 1.03, 8, top); b.box('wood', 0.8, 1.05, 3.8, 1.08, 0, 9.5, WOOD); b.box('steel', 0.9, 0.07, 3.8, 1.08, 1.05, 9.5, top); }
  // Taps, glasses and a shaker on it.
  if (n2) { b.put(-0.3, 1.13, 8.05, 0, () => { b.tube('steel', [[-0.3, 0, 0], [-0.3, 0.42, 0], [0.3, 0.42, 0], [0.3, 0, 0]], 0.04, BRASS, 1, 0.14); for (const q of [-0.2, 0, 0.2]) { b.tube('steel', [[q, 0.42, 0], [q, 0.42, 0.14], [q, 0.32, 0.14]], 0.014, BRASS, 1, 0.05); b.cyl('wood', 0.02, 0.012, 0.16, q, 0.45, 0, [RED, 0x2f6f48, INK][Math.round(q * 5) + 1]); } }); for (let i = 0; i < 6; i++) glass(b, -2.2 + (i % 3) * 0.12, 1.13, 8.12 + Math.floor(i / 3) * 0.12, 0xffffff); glass(b, -4.1, 1.13, 7.8, 0xd07020); glass(b, -6.3, 1.13, 7.85, 0xc02a3a, true); lampSmall(b, -5.2, 1.13, 8.05); lampSmall(b, -1.4, 1.13, 8.0); }
  // Stools.
  for (const x of [-6.6, -5.2, -3.8, -2.4, -1]) if (n2) { b.turned('steel', [[0.23, 0], [0.23, 0.012], [0.14, 0.03], [0.035, 0.07], [0.028, 0.2], [0.028, 0.66]], x, 0, 7.02, BRASS); b.ring('steel', 0.17, 0.012, x, 0.3, 7.02, BRASS); b.box('steel', 0.34, 0.012, 0.014, x, 0.295, 7.02, BRASS, { r: 0 }); b.turned('leather', [[0, 0.66], [0.17, 0.66], [0.2, 0.69], [0.205, 0.73], [0.18, 0.775], [0, 0.79]], x, 0, 7.02, RED, 32); b.ring('steel', 0.2, 0.01, x, 0.69, 7.02, BRASS); } else { b.cyl('leather', 0.2, 0.18, 0.1, x, 0.69, 7.05, RED); b.cyl('steel', 0.035, 0.035, 0.7, x, 0, 7.05, STEEL); b.cyl('steel', 0.16, 0.19, 0.04, x, 0, 7.05, STEEL); }
  // The wall of bottles.
  const W0 = -3.8, WW = 7;
  if (n2) {
    b.box('wood', WW + 0.3, 3.3, 0.06, W0, 0.1, 11.72, DARKWOOD); for (const y of [0, 0.9, 1.42, 1.94, 2.46, 2.98]) { b.box(y < 1 ? 'wood' : 'wood', WW + 0.2, 0.045, y < 1 ? 0.55 : 0.34, W0, y + (y ? 0 : 0.05), y < 1 ? 11.42 : 11.53, y === 0.9 ? 0x35302e : WOOD); if (y > 0.5 && y < 2.9) b.box('glow', WW, 0.012, 0.05, W0, y + 0.046, 11.66, 0xffb060, { k: 5 }); }
    for (let i = 0; i <= 5; i++) b.box('wood', 0.06, 3.1, 0.38, W0 - WW / 2 + i * WW / 5, 0.05, 11.52, WOOD); b.box('wood', WW + 0.5, 0.16, 0.5, W0, 3.05, 11.5, DARKWOOD, { r: 0.03 });
    for (let i = 0; i < 10; i++) { b.box('wood', 0.6, 0.7, 0.03, W0 - WW / 2 + 0.38 + i * 0.69, 0.14, 11.14, WOOD); b.ball('steel', 0.018, W0 - WW / 2 + 0.38 + i * 0.69 + (i % 2 ? -0.23 : 0.23), 0.55, 11.115, BRASS); }
  } else { b.box('steel', WW, 2.2, 0.04, W0, 0, 11.73, 0x66707e); for (let i = 0; i <= 4; i++) b.box('steel', WW, 0.05, 0.48, W0, 0.08 + i * 0.52, 11.5, STEEL); }
  const r = b.rnd; for (let k = 0; k < 4; k++) for (let i = 0; i < 48; i++) { const x = W0 - WW / 2 + 0.16 + i * 0.143, y = n2 ? 0.945 + k * 0.52 : 0.14 + k * 0.52; if (r() < 0.12 || (n2 && Math.abs((((x - W0 + WW / 2) % 1.4) + 1.4) % 1.4 - 0.0) < 0.08)) continue; const c = LIQUOR[Math.floor(r() * 8)], sh = BOTTLES[Math.floor(r() * 4)]; if (n2) { b.turned('glass', sh, x, y, 11.5 + (r() - 0.5) * 0.08, c, 14); b.turned('glow', sh.filter((_, j) => j < sh.length - 4).map(([p, q]) => [p * 0.82, q * 0.9 + 0.004] as [number, number]).concat([[0, sh[sh.length - 5][1] * 0.9]]), x, y, 11.5, c, 10, 1.1); if (r() < 0.6) b.cyl('paint', sh[2][0] + 0.002, sh[2][0] + 0.002, 0.07, x, y + 0.06, 11.5, 0xe8dcc0, { n: 14 }); } else b.turned('paint', sh, x, y, 11.5, c, 8); }
  // Lamps over the counter.
  for (let i = 0; i < 4; i++) { const x = -6.4 + i * 2, z = 7.9; b.cyl('paint', 0.008, 0.008, 1.1, x, h - 1.1, z, INK); if (n2) { b.turned('steel', [[0.02, 0.24], [0.05, 0.22], [0.09, 0.17], [0.2, 0.05], [0.24, 0], [0.235, 0], [0.19, 0.05], [0.08, 0.16]], x, h - 1.36, z, BRASS, 36); b.ball('glow', 0.055, x, h - 1.3, z, 0xffc890, 14); } else b.cyl('glow', 0.07, 0.2, 0.2, x, h - 1.25, z, 0xffc070, { k: 3 }); lights.push({ x, y: h - 1.42, z, c: 0xffe2c4, p: 44, spot: { to: [x, 0, z - 0.25], angle: 1, shadow: i % 3 === 0 } }); }
  // Tables.
  for (const [x, z, c] of [[5.4, 2.9, RED], [5.4, 6.3, RED], [-5.6, 2.9, TEAL]] as const) { table(b, x, z, 0.62, 0.76, lvl); chair(b, x - 1.05, z, Math.PI / 2, c, lvl); chair(b, x + 1.05, z, -Math.PI / 2, c, lvl); b.cyl('paint', 0.008, 0.008, 1.5, x, h - 1.5, z, INK); if (n2) { b.turned('cloth', [[0.12, 0.3], [0.34, 0.02], [0.35, 0], [0.33, 0.02], [0.11, 0.29]], x, h - 1.7, z, 0xd8703a, 36); b.ball('glow', 0.06, x, h - 1.6, z, 0xffc890, 12); } else b.box('glow', 1.5, 0.05, 0.25, x, h - 0.06, z, 0xffcf96, { k: 3 }); lights.push({ x, y: h - 1.72, z, c: 0xffdcb8, p: 58, spot: { to: [x, 0, z], angle: 1.12, shadow: x > 0 && z < 4 } }); }
  // The sofa corner.
  if (n2) { b.put(5.4, 0, 11.1, Math.PI, () => { b.box('wood', 4.3, 0.12, 0.9, 0, 0.06, 0, DARKWOOD); for (let i = 0; i < 5; i++) { b.box('leather', 0.82, 0.24, 0.8, -1.66 + i * 0.83, 0.2, 0.06, TEAL, { r: 0.09 }); b.box('leather', 0.82, 0.55, 0.2, -1.66 + i * 0.83, 0.42, -0.32, TEAL, { r: 0.09, rx: -0.12 }); } for (const q of [-1, 1]) b.box('leather', 0.24, 0.56, 0.92, q * 2.16, 0.1, 0.02, TEAL, { r: 0.1 }); b.box('cloth', 0.42, 0.4, 0.14, -1.5, 0.45, 0, 0xe0a040, { r: 0.06, rx: -0.35 }); b.box('cloth', 0.42, 0.4, 0.14, 1.45, 0.45, 0, 0xb04a30, { r: 0.06, rx: -0.35, rz: 0.2 }); }); b.box('cloth', 4.6, 0.02, 2.8, 5.4, 0, 9.6, 0x6a2a30); b.box('cloth', 4.3, 0.022, 2.5, 5.4, 0, 9.6, 0x2a3a4a); }
  else { b.box('cloth', 4, 0.32, 0.9, 5.4, 0.12, 11.2, 0x6d5a80); b.box('cloth', 4, 0.5, 0.12, 5.4, 0.44, 11.6, 0x6d5a80); }
  table(b, 5.4, 9.6, 0.5, 0.45, lvl); lights.push({ x: 5.4, y: 2.6, z: 9.8, c: 0xffdcb8, p: 20 });
  plant(b, 8.3, 11.1, 1.3, lvl); plant(b, -8.3, 0.8, 1.3, lvl); plant(b, 8.3, 0.8, 1.1, lvl);
  lights.push({ x: W0 + 0, y: 2, z: 10.6, c: 0xffd8b0, p: n2 ? 12 : 3 }, { x: -3, y: 2.9, z: 3.4, c: 0xffe4cc, p: 14 });
  // The three living pictures in their frames, as places of light.
  [[2.2, 0x59c8e8], [4.6, 0x7ac85a], [7, 0x8ac0ff]].forEach(([z, c]) => { if (n2) { b.box('steel', 0.06, 1.42, 2.02, w / 2 - 0.04, 1.3, z, BRASS, { r: 0.02 }); } lights.push({ x: w / 2 - 0.7, y: 2, z, c, p: 1.3 }); });
  if (!n2) for (let i = 0; i < 3; i++) lights.push({ x: -5 + i * 5, y: 3.4, z: 5, c: 0xffd9a0, p: 14 });
  if (lvl >= 3) {
    // Over the room a planet and its rings of brass, that turn; a copper still that breathes.
    const g = new THREE.Group(); g.position.set(0.9, 2.72, 4.6); const br = new THREE.MeshStandardMaterial({ color: BRASS, metalness: 1, roughness: 0.22 }); const spin: THREE.Object3D[] = [];
    [1.5, 1.22, 0.95].forEach((R, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(R, 0.022, 10, 96), br), hold = new THREE.Group(); m.rotation.x = Math.PI / 2; hold.rotation.set(0.12 + i * 0.1, 0, 0.1 - i * 0.12); hold.add(m); for (let k = 0; k < 3 + i * 2; k++) { const a = k / (3 + i * 2) * 6.283, s = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color([0xffb060, 0xff8a50, 0x8fe0ff][i]).multiplyScalar(4) })); s.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); hold.add(s); } g.add(hold); spin.push(hold); });
    const pl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 48, 32), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, map: planetMap(0xd88a4a, 0x8a3a2a, 0xf0d0a0), emissive: 0x5a2410, emissiveIntensity: 0.6 })); g.add(pl); const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1), br); rod.position.y = 0.8; g.add(rod); extra.push(g); lights.push({ x: 0.9, y: 2.35, z: 4.6, c: 0xffd0a0, p: 14 });
    move.push((t) => { spin.forEach((s, i) => { s.rotation.y = t * (0.25 + i * 0.13) * (i % 2 ? -1 : 1); }); pl.rotation.y = t * 0.12; });
    b.put(2.9, 0, 11.1, 0, () => { b.turned('steel', [[0.4, 0], [0.42, 0.1], [0.5, 0.5], [0.46, 0.95], [0.3, 1.2], [0.13, 1.4], [0.1, 1.9], [0.12, 2.0]], 0, 0.1, 0, 0xd0713a, 48); b.tube('steel', [[0, 2.05, 0], [0, 2.4, 0], [-0.75, 2.4, 0], [-0.75, 1.3, 0]], 0.06, 0xd0713a, 1, 0.3); b.cyl('steel', 0.2, 0.2, 1.3, -0.75, 0, 0, 0xd0713a); for (const y of [0.35, 0.95]) b.ring('steel', 0.485, 0.022, 0, y + 0.1, 0, BRASS); b.cyl('steel', 0.09, 0.09, 0.03, 0, 0.75, -0.5, BRASS, { rx: Math.PI / 2 }); });
  }
  return { w, d, h, lights, fog: 0.012, move, extra, motes: 160, view: [6.9, 1.62, 0.9, 2.62, -0.03], tour: [0.5, 3.6, 3, 2, 2.9], people: [[-3.8, 7.02, Math.PI, 1], [4.35, 2.9, -1.57, 1], [-4.6, 9.6, 0, 0]] };
}
export function planetMap(a: number, c2: number, d: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = 512; c.height = 256; const A = new THREE.Color(a), B = new THREE.Color(c2), D = new THREE.Color(d), k = new THREE.Color(), img = g.createImageData(512, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) { const u = x / 512 * 6.283, w = Math.sin(u * 3 + y * 0.05) * 4 + Math.sin(u * 7 - y * 0.09) * 2 + Math.sin(u * 13 + y * 0.2), s = 0.5 + 0.5 * Math.sin((y + w) * 0.13), q = 0.5 + 0.5 * Math.sin((y + w * 1.5) * 0.41 + 1); k.copy(A).lerp(B, s).lerp(D, q * 0.45).convertLinearToSRGB(); img.data.set([k.r * 255, k.g * 255, k.b * 255, 255], (y * 512 + x) * 4); }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- the library ----------
export function library(b: Build, lvl: number): Room {
  const w = 14, d = 11, h = 4.4, move: Room['move'] = [], lights: Light[] = [], extra: THREE.Object3D[] = [];
  shell(b, w, d, h, { floor: 'plank', floorC: WOOD, wall: 0x3f6456, low: 'wood', lowC: DARKWOOD, ceil: 0x1c2436 });
  wains(b, d, w / 2, d / 2, -Math.PI / 2, 'wood', WOOD); for (const q of [-1, 1]) wains(b, w / 2 - 1.4, q * (w / 4 + 0.7), 0, 0, 'wood', WOOD);
  // Bookcases to the ceiling, with a cornice, columns and a ladder on a rail.
  const cases = (x: number, z: number, ry: number, len: number) => b.put(x, 0, z, ry, () => {
    const n = Math.round(len / 1.15), u = len / n; b.box('wood', len, 3.7, 0.04, 0, 0, -0.24, DARKWOOD); b.box('wood', len + 0.1, 0.5, 0.5, 0, 0, 0, WOOD, { r: 0.02 }); for (let i = 0; i < n; i++) b.box('wood', u - 0.16, 0.32, 0.03, -len / 2 + (i + 0.5) * u, 0.1, 0.26, WOOD, { r: 0.015 });
    for (let k = 0; k < 8; k++) { b.box('wood', len, 0.03, 0.36, 0, 0.5 + k * 0.4, -0.04, WOOD); if (k < 7) for (let i = 0; i < n; i++) books(b, u - 0.08, -len / 2 + (i + 0.5) * u, 0.53 + k * 0.4, -0.06, 0.35); }
    for (let i = 0; i <= n; i++) { b.box('wood', 0.07, 3.2, 0.4, -len / 2 + i * u, 0.5, -0.02, WOOD); b.box('steel', 0.03, 0.06, 0.02, -len / 2 + i * u, 2.42, 0.19, BRASS); }
    b.box('wood', len + 0.16, 0.14, 0.5, 0, 3.7, 0, WOOD, { r: 0.03 }); b.box('wood', len + 0.28, 0.08, 0.6, 0, 3.84, 0.02, WOOD, { r: 0.03 }); b.box('glow', len - 0.1, 0.012, 0.03, 0, 3.67, 0.2, 0xffc070, { k: 5 });
    b.tube('steel', [[-len / 2, 2.85, 0.3], [len / 2, 2.85, 0.3]], 0.016, BRASS);
  });
  cases(-4.6, d - 0.28, Math.PI, 4.4); cases(3.9, d - 0.28, Math.PI, 5.8); cases(-w / 2 + 0.28, 5.4, Math.PI / 2, 8);
  b.put(-w / 2 + 0.95, 0, 3.4, Math.PI / 2, () => { for (const q of [-1, 1]) b.box('wood', 0.05, 3.05, 0.07, q * 0.22, 0, 0.0, WOOD, { rx: -0.19 }); for (let i = 1; i < 10; i++) b.box('wood', 0.42, 0.03, 0.09, 0, i * 0.3, 0.29 - i * 0.0575, WOOD); });
  // A coffered ceiling, night blue between the beams, with stars.
  for (let i = 0; i <= 4; i++) b.box('wood', 0.2, 0.24, d, -w / 2 + i * w / 4, h - 0.24, d / 2, DARKWOOD, { r: 0.02 }); for (let i = 0; i <= 3; i++) b.box('wood', w, 0.24, 0.2, 0, h - 0.24, i * d / 3, DARKWOOD, { r: 0.02 });
  for (let i = 0; i < 170; i++) b.ball('glow', 0.006 + b.rnd() * 0.01, (b.rnd() - 0.5) * w, h - 0.015, b.rnd() * d, b.rnd() < 0.3 ? 0xffd9a0 : 0xbfd8ff, 3);
  // The rug, reading tables with green lamps, deep chairs.
  b.box('cloth', 6.4, 0.018, 4.8, 0, 0, 5.4, 0x6a2430, { r: 0.004 }); b.box('cloth', 6.0, 0.021, 4.4, 0, 0, 5.4, 0xc09a58, { r: 0.004 }); b.box('cloth', 5.8, 0.024, 4.2, 0, 0, 5.4, 0x24384a, { r: 0.004 }); for (let i = 0; i < 7; i++) for (let k = 0; k < 5; k++) b.box('cloth', 0.3, 0.026, 0.3, -2.4 + i * 0.8, 0, 3.7 + k * 0.85, (i + k) % 2 ? 0x8a3a3a : 0xc09a58, { ry: Math.PI / 4, r: 0.002 });
  for (const x of [-1.6, 1.9]) {
    b.box('wood', 1.5, 0.05, 0.95, x, 0.71, 5.4, WOOD, { r: 0.02 }); b.box('leather', 1.2, 0.006, 0.66, x, 0.758, 5.4, GREEN, { r: 0.002 }); b.box('wood', 1.3, 0.1, 0.78, x, 0.61, 5.4, WOOD); for (const p of [-1, 1]) for (const q of [-1, 1]) b.turned('wood', [[0.02, 0], [0.03, 0.04], [0.022, 0.12], [0.035, 0.4], [0.028, 0.46], [0.04, 0.5], [0.04, 0.64]], x + p * 0.62, 0, 5.4 + q * 0.36, WOOD, 16);
    b.cyl('steel', 0.09, 0.1, 0.02, x, 0.76, 5.4, BRASS); b.cyl('steel', 0.01, 0.01, 0.3, x, 0.77, 5.4, BRASS); b.put(x, 1.04, 5.4, 0, () => { b.geo('paint', new THREE.CylinderGeometry(0.09, 0.09, 0.32, 24, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2 * 0), 0x1f7a4a, false, 1.2); b.box('glow', 0.26, 0.02, 0.02, 0, 0.0, 0, 0xffe0a8, { k: 14 }); });
    lights.push({ x, y: 1.02, z: 5.4, c: 0xffe0b8, p: 5 }); lights.push({ x, y: 2.5, z: 5.4, c: 0xffe0c0, p: 46, spot: { to: [x, 0, 5.4], angle: 1.05, shadow: true } });
    b.box('paint', 0.3, 0.035, 0.22, x - 0.35, 0.765, 5.35, 0xe8dcc0, { ry: 0.3 }); b.box('leather', 0.22, 0.05, 0.3, x + 0.42, 0.765, 5.5, RED, { ry: -0.2 }); b.box('leather', 0.2, 0.04, 0.28, x + 0.42, 0.815, 5.5, 0x24476a, { ry: 0.25 });
    for (const q of [-1, 1]) b.put(x + q * 1.12, 0, 5.4, -q * Math.PI / 2, () => { b.box('leather', 0.6, 0.18, 0.6, 0, 0.3, 0.04, 0x6a3a22, { r: 0.07 }); b.box('leather', 0.62, 0.75, 0.15, 0, 0.36, -0.28, 0x6a3a22, { r: 0.07, rx: -0.16 }); for (const s of [-1, 1]) { b.box('leather', 0.13, 0.32, 0.6, s * 0.33, 0.28, 0, 0x6a3a22, { r: 0.06 }); for (const e of [-1, 1]) b.cyl('wood', 0.025, 0.018, 0.3, s * 0.27, 0, e * 0.22, DARKWOOD); } });
  }
  // Glass cases with stones, each lit from above.
  for (const z of [1.9, 3.9, 5.9, 7.9]) { b.box('wood', 1, 0.9, 1.3, 6.2, 0, z, WOOD, { r: 0.02 }); b.box('wood', 0.03, 0.55, 1, 5.7, 0.2, z, DARKWOOD, { r: 0.012 }); b.box('wood', 1.06, 0.05, 1.36, 6.2, 0.9, z, DARKWOOD); b.box('cloth', 0.86, 0.02, 1.16, 6.2, 0.95, z, 0x1a2430); b.box('glass', 0.9, 0.6, 1.2, 6.2, 0.96, z, 0xd8f0f4, { r: 0.004 }); for (const p of [-1, 1]) for (const q of [-1, 1]) b.box('steel', 0.022, 0.62, 0.022, 6.2 + p * 0.45, 0.95, z + q * 0.6, BRASS, { r: 0.004 }); for (const q of [-1, 1]) { b.box('steel', 0.92, 0.022, 0.022, 6.2, 1.56, z + q * 0.6, BRASS, { r: 0.004 }); b.box('steel', 0.022, 0.022, 1.2, 6.2 + q * 0.45, 1.56, z, BRASS, { r: 0.004 }); }
    for (let i = 0; i < 6; i++) { const g = new THREE.IcosahedronGeometry(0.1 + b.rnd() * 0.03, 1), p = g.attributes.position, k = b.rnd() * 9; for (let j = 0; j < p.count; j++) { const s = 0.8 + 0.35 * Math.abs(Math.sin(p.getX(j) * 50 + p.getY(j) * 31 + k)); p.setXYZ(j, p.getX(j) * s, p.getY(j) * s, p.getZ(j) * s); } g.computeVertexNormals(); b.geo(i % 2 ? 'steel' : 'stone', g.translate(6 + (i % 2) * 0.36, 1.06, z - 0.36 + Math.floor(i / 2) * 0.36), [0xc0704a, 0xffd24a, 0x6a8ac0, 0xe8eef2, 0x7a4a9a, 0x3f9a7a][i]); }
    b.box('glow', 0.6, 0.012, 0.02, 6.2, 1.545, z, 0xfff0d8, { k: 6 }); lights.push({ x: 6.15, y: 1.5, z, c: 0xfff0d8, p: 0.8 }); }
  for (const x of [-2.1, 0.7]) lights.push({ x, y: 3.1, z: 9.4, c: 0xffe0c0, p: 30 }); lights.push({ x: -5.6, y: 3.2, z: 5.4, c: 0xffe0c0, p: 34 }); lights.push({ x: 0, y: 3.4, z: 2, c: 0xffe6d0, p: 26 });
  plant(b, -6.3, 0.75, 1.2, 2);
  if (lvl >= 3) {
    // The planets of the game on their arms, that go round over the rug.
    const g = new THREE.Group(); g.position.set(0.15, 3, 5.4); const br = new THREE.MeshStandardMaterial({ color: BRASS, metalness: 1, roughness: 0.25 }), arms: [THREE.Group, number][] = [];
    const sun = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb050).multiplyScalar(7) })); g.add(sun); const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2), br); rod.position.y = 0.8; g.add(rod);
    ([[0.55, 0.06, 0xc0704a, 0x5a2a1a, 0xe0a080, 0.5], [0.9, 0.1, 0x3a7ac0, 0xe8eef2, 0x2a5a8a, 0.34], [1.3, 0.08, 0xc8c8c8, 0x7a7a7a, 0xffffff, 0.22], [1.8, 0.2, 0xe0b070, 0xa06a3a, 0xf0e0c0, 0.13], [2.25, 0.13, 0x7fc8c0, 0x3a6a8a, 0xd0f0f0, 0.08]] as const).forEach(([R, r, a, c, e, s], i) => { const k = new THREE.Group(), arm = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, R), br), p = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), new THREE.MeshStandardMaterial({ map: planetMap(a, c, e), roughness: 0.55 })); arm.rotation.z = Math.PI / 2; arm.position.set(R / 2, 0.24 - i * 0.02, 0); const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.24 - i * 0.02), br); stem.position.set(R, (0.24 - i * 0.02) / 2, 0); p.position.x = R; k.add(arm, stem, p); if (i === 3) { const q = new THREE.Mesh(new THREE.RingGeometry(0.27, 0.4, 64), new THREE.MeshStandardMaterial({ color: 0xe8c890, side: THREE.DoubleSide, roughness: 0.6, transparent: true, opacity: 0.8 })); q.rotation.x = 1.25; q.position.x = R; k.add(q); } const o = new THREE.Mesh(new THREE.TorusGeometry(R, 0.005, 6, 120), br); o.rotation.x = Math.PI / 2; g.add(o); g.add(k); arms.push([k, s]); });
    extra.push(g); lights.push({ x: 0.15, y: 3, z: 5.4, c: 0xffd8a8, p: 24 }); move.push((t) => arms.forEach(([k, s], i) => { k.rotation.y = i * 1.9 + t * s; }));
  }
  return { w, d, h, lights, fog: 0.012, move, extra, motes: 220, view: [2.6, 1.62, 0.8, 3.62, 0.03], tour: [0, 2.6, 2.4, 1.2, 3.1], wall: { x: w / 2 - 0.02, z0: 0.3, z1: d - 0.75, y0: 1.12, y1: 4.1 }, people: [[-2.72, 5.4, -1.57, 1], [2.9, 8.6, Math.PI * 0.9, 0]] };
}

// ---------- the machine deck ----------
export function machine(b: Build, lvl: number): Room {
  const w = 21, d = 16, h = 6, move: Room['move'] = [], lights: Light[] = [], extra: THREE.Object3D[] = [], Z = 10.4, OR = 0xd0682a, GR = 0x5a636e;
  shell(b, w, d, h, { floor: 'deck', floorC: STEEL, wall: 0x8a9099, low: 'panel', lowC: GR, ceil: 0x3a4048 });
  for (const q of [-1, 1]) { b.box('panel', 0.04, h, d, q * (w / 2 - 0.02), 0, d / 2, 0x7a838f, { r: 0 }); for (let z = 1; z < d; z += 2.8) { b.box('paint', 0.34, h, 0.3, q * (w / 2 - 0.17), 0, z, GR, { r: 0.02 }); b.box('paint', 1, 0.3, 0.16, q * (w / 2 - 0.6), h - 0.7, z, GR, { r: 0.02, rz: -q * 0.7 }); } } b.box('panel', w, h, 0.04, 0, 0, d - 0.02, 0x7a838f, { r: 0 });
  for (let z = 1; z < d; z += 2.8) { b.box('paint', w, 0.1, 0.34, 0, h - 0.12, z, GR); b.box('paint', w, 0.1, 0.34, 0, h - 0.55, z, GR); for (let x = -w / 2; x < w / 2; x += 0.9) b.box('paint', 0.06, 0.58, 0.05, x, h - 0.6, z, GR, { rz: Math.round(x * 2) % 2 ? 0.7 : -0.7 }); }
  // Yellow and black round the reactor.
  for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; b.box('paint', 0.42, 0.012, 0.3, Math.cos(a) * 3.05, 0, Z + Math.sin(a) * 3.05, i % 2 ? 0xe0a828 : INK, { ry: -a + Math.PI / 2 + 0.0, r: 0 }); }
  // The reactor: a foot, a cage of coils, light inside.
  b.turned('steel', [[0, 0], [2.6, 0], [2.6, 0.16], [2.45, 0.2], [2.45, 0.42], [2.2, 0.55], [1.9, 0.6], [0, 0.6]], 0, 0, Z, 0x6a737e, 64); b.turned('steel', [[0, 5.95], [2.1, 5.95], [2.1, 5.6], [1.9, 5.35], [1.65, 5.2], [0, 5.2]].map(([a, c]) => [a, c] as [number, number]).reverse(), 0, 0, Z, 0x6a737e, 64);
  for (let i = 0; i < 8; i++) { const y = 0.95 + i * 0.55; b.ring('steel', 1.52, 0.13, 0, y, Z, i % 2 ? 0xc87038 : STEEL); if (i % 2) for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; b.box('steel', 0.05, 0.3, 0.06, Math.cos(a) * 1.56, y - 0.15, Z + Math.sin(a) * 1.56, 0xc87038, { ry: -a, r: 0.005 }); } }
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; b.cyl('steel', 0.1, 0.1, 4.7, Math.cos(a) * 1.85, 0.55, Z + Math.sin(a) * 1.85, STEEL); for (const y of [1, 2.9, 4.8]) b.ring('steel', 0.13, 0.035, Math.cos(a) * 1.85, y, Z + Math.sin(a) * 1.85, BRASS); b.ring('glow', 0.12, 0.012, Math.cos(a) * 1.85, 2.2, Z + Math.sin(a) * 1.85, 0x59e0ff, { k: 6 }); }
  // Tanks, with bands, glass gauges and pipes that run together.
  for (const z of [4, 7.2, 10.4, 13.6]) { b.turned('paint', [[0, 0.15], [0.7, 0.18], [1, 0.4], [1, 2.6], [0.75, 2.95], [0.3, 3.08], [0, 3.1]], -8.9, 0, z, 0x3f6a84, 48); for (const y of [0.6, 1.5, 2.4]) b.ring('steel', 1.0, 0.03, -8.9, y, z, STEEL); for (let k = 0; k < 4; k++) b.cyl('paint', 0.06, 0.09, 0.3, -8.9 + Math.cos(k * 1.57 + 0.78) * 0.75, 0, z + Math.sin(k * 1.57 + 0.78) * 0.75, INK); b.cyl('glow', 0.035, 0.035, 1.2, -7.88, 0.95, z + 0.3, 0x59e0ff, { k: 2.2 }); b.cyl('glass', 0.06, 0.06, 1.5, -7.88, 0.85, z + 0.3, 0xffffff);
    b.tube('steel', [[-8.9, 3.05, z], [-8.9, 3.9, z], [-6.3, 3.9, z]], 0.13, BRASS, 1, 0.35); b.tube('paint', [[-8, 0.7, z - 0.3], [-6.5, 0.7, z - 0.3], [-6.5, 0.7, Z]], 0.1, OR, 1, 0.25); for (const x of [-7.3, -6.8]) b.ring('steel', 0.15, 0.035, x, 3.9, z, STEEL, { ry: Math.PI / 2, rx: 0 }); b.ring('paint', 0.17, 0.022, -7.3, 1.06, z - 0.3, 0xc02a2a); b.cyl('steel', 0.018, 0.018, 0.36, -7.3, 0.72, z - 0.3, STEEL); }
  b.tube('steel', [[-6.3, 3.9, 2.6], [-6.3, 3.9, 14.6]], 0.2, STEEL); for (let z = 3; z < 14.6; z += 1.6) b.ring('steel', 0.22, 0.035, -6.3, 3.9, z, STEEL, { rx: 0 }); b.tube('paint', [[-6.5, 0.7, Z], [-2.4, 0.7, Z]], 0.16, OR); b.tube('steel', [[-6.3, 3.9, Z], [-3, 3.9, Z], [-1.7, 3.9, Z]], 0.2, STEEL); for (const x of [-5.4, -4.2, -3]) { b.box('paint', 0.3, 0.55, 0.3, x, 0, Z, GR); b.ring('paint', 0.18, 0.035, x + 0.5, 0.7, Z, OR, { ry: Math.PI / 2, rx: 0 }); }
  // Three machines with a turning wheel behind glass, a screen and lights.
  [5, 8.8, 12.6].forEach((z, i) => {
    b.box('paint', 2.7, 2.1, 2.5, 8.9, 0.12, z, 0x3a4450, { r: 0.08 }); b.box('steel', 2.8, 0.14, 2.6, 8.9, 0, z, INK); b.box('steel', 2.76, 0.05, 2.56, 8.9, 1.5, z, STEEL, { r: 0.01 }); b.turned('steel', [[0.6, 0], [0.6, 0.5], [0.45, 0.7], [0.45, 1.2], [0.5, 1.25]], 8.9, 2.2, z, STEEL, 40); b.tube('steel', [[8.9, 3.3, z], [8.9, 4.7, z], [8.9, 4.7, z + 1.4]], 0.3, STEEL, 1, 0.5);
    b.cyl('steel', 0.56, 0.56, 0.08, 7.53, 0.72 - 0.04 + 0.3, z - 0.45, STEEL, { rz: Math.PI / 2, n: 40 }); b.cyl('paint', 0.47, 0.47, 0.09, 7.52, 0.97, z - 0.45, 0x101418, { rz: Math.PI / 2, n: 40 }); b.box('steel', 0.05, 0.62, 0.86, 7.52, 0.75, z + 0.62, INK, { r: 0.03 }); for (let k = 0; k < 6; k++) b.box('glow', 0.01, 0.03, 0.2 + b.rnd() * 0.45, 7.49, 0.84 + k * 0.08, z + 0.55, k === 2 ? 0xffb060 : 0x4fe08a, { r: 0, k: 1.8 }); for (let k = 0; k < 5; k++) b.ball('glow', 0.022, 7.5, 1.72, z + 0.3 + k * 0.16, [0x4fe08a, 0x4fe08a, 0xffb060, 0x4fe08a, 0x59e0ff][(k + i) % 5], 4);
    for (let k = 0; k < 7; k++) b.box('paint', 0.03, 0.03, 0.9, 7.53, 1.66 + k * 0.05, z - 0.55, INK, { r: 0 }); lights.push({ x: 7, y: 1.3, z: z + 0.6, c: i === 2 ? 0xffb060 : 0x4fe08a, p: 0.9 });
    const f = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: STEEL, metalness: 1, roughness: 0.3 }); for (let k = 0; k < 9; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.4, 0.13), m); p.position.y = 0.22; p.rotation.y = 0.6; const o = new THREE.Group(); o.rotation.x = k / 9 * 6.283; o.add(p); f.add(o); } const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), m); f.add(nose); f.position.set(7.46, 1.015, z - 0.45); extra.push(f); move.push((t) => { f.rotation.x = t * (5 + i * 2); });
  });
  // The desk they work at.
  b.box('paint', 4.6, 0.8, 0.8, 0, 0.06, 4.7, 0x3a4450, { r: 0.05 }); b.box('paint', 4.4, 0.08, 0.7, 0, 0, 4.7, INK); b.box('paint', 4.7, 0.06, 0.62, 0, 0.86, 4.42, 0x22272f, { r: 0.02, rx: -0.12 }); for (let i = 0; i < 90; i++) { const c = b.rnd(); b.box(c < 0.6 ? 'paint' : 'glow', 0.05, 0.02, 0.035, -2.2 + (i % 30) * 0.152, 0.94 + Math.floor(i / 30) * 0.018, 4.24 + Math.floor(i / 30) * 0.15, c < 0.6 ? 0x8a929e : [0x59e0ff, 0xffb060, 0x4fe08a, 0xff5a4a][Math.floor(b.rnd() * 4)], { r: 0.004, k: c < 0.6 ? 1 : 2.4 }); }
  [0x2fb0d8, 0x3ac878, 0xe0a030].forEach((c, i) => { const x = (i - 1) * 1.5; b.box('steel', 1.3, 0.78, 0.06, x, 1.02, 4.95, INK, { r: 0.02 }); b.box('glow', 1.2, 0.68, 0.01, x, 1.07, 4.905, c, { r: 0, k: 0.1 }); for (let k = 0; k < 18; k++) b.box('glow', 0.035, 0.08 + (0.5 + 0.5 * Math.sin(k * 0.7 + i * 2)) * 0.36, 0.01, x - 0.5 + k * 0.058, 1.12, 4.895, c, { r: 0, k: 1.6 }); lights.push({ x, y: 1.4, z: 4.3, c, p: 0.6 }); });
  for (const [x, z] of [[-4.5, 4], [4.5, 4], [4.6, 11.5], [-4.2, 13.6]]) { b.turned('steel', [[0.04, 0.3], [0.1, 0.25], [0.34, 0.05], [0.4, 0], [0.38, 0], [0.32, 0.05]], x, h - 1.35, z, OR, 36); b.cyl('glow', 0.12, 0.12, 0.04, x, h - 1.28, z, 0xffe0b0, { k: 12 }); b.cyl('paint', 0.012, 0.012, 1, x, h - 1.05, z, INK); lights.push({ x, y: h - 1.4, z, c: 0xffe8d0, p: 230, spot: { to: [x, 0, z], angle: 0.95, shadow: x > 0 } }); }
  // The light in the reactor.
  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 4.7, 64, 1, true), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: lvl >= 3 ? 1 : 0.55 } }, vertexShader: 'varying vec2 u; varying vec3 n,v; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: `uniform float t,k; varying vec2 u; varying vec3 n,v; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
   void main(){ vec2 p=vec2(u.x*20.,u.y*9.); p.x=mod(p.x+t*.8,20.); float a=ns(vec2(p.x,p.y-t*2.4)),b=ns(vec2(p.x*2.,p.y*2.+t*1.7)+7.),e=pow(1.-abs(2.*a-1.),5.)+.6*pow(1.-abs(2.*b-1.),8.); float f=abs(dot(normalize(n),normalize(v))); float pulse=.8+.2*sin(t*2.2+u.y*7.); gl_FragColor=vec4((vec3(.1,.55,1.)*(.25+.5*f)+vec3(.45,.9,1.)*e*1.8*k)*pulse*.62,1.); }` }));
  core.position.set(0, 2.9, Z); extra.push(core); const heart = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 4, 8, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9ae8ff).multiplyScalar(2.2) })); heart.position.set(0, 2.9, Z); extra.push(heart);
  move.push((t) => { (core.material as THREE.ShaderMaterial).uniforms.t.value = t; const s = 1 + 0.12 * Math.sin(t * 2.2); heart.scale.set(s, 1, s); });
  for (const [x, z] of [[-1.9, 8.6], [1.9, 8.6], [0, 12.6]]) for (const y of [1.6, 4]) lights.push({ x, y, z, c: 0x59c0ff, p: 13 });
  return { w, d, h, lights, fog: 0.02, move, extra, motes: 260, view: [-4.6, 1.62, 1.4, 3.42, 0.1], tour: [0, 3.4, 4, 1.6, 3.14], people: [[1, 3.7, 0, 0], [-4.4, 6.6, 2.4, 0]] };
}
