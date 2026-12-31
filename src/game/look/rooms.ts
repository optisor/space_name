import * as THREE from 'three';
import { HALLWAY, homeAt, HOMES } from '../../data/homes';
import { CASES, RING, ROOMS, type RoomData, type RoomId, type Stand } from '../../data/station';
import { PICTURES } from '../../data/walls';
import { HALL } from '../bayPlan';
import { FAR, HER_SPOTS, HOLO, PART_SPOTS } from '../stationPlan';
import { bottle as bottleAt, BRASS, COPPER, drink, furnish, INK, leafy, STEEL, tableLamp, tree, WARM, books } from './furniture';
import { ROOM_LOOKS, type RoomLook } from './roomLooks';
import { Pieces, type Part } from './pieces';

/** A lamp, placed flat: its colour and strength by day and by night; one that shines down in a cone has `cone`, rad to its edge. */
export interface Lamp { x: number; y: number; z: number; day: number; p: number; neon: number; np: number; range: number; cone?: number; shadow?: boolean; /** Goes with what moves there (`movers.ts`). */ moves?: boolean }
/** A place of the station as it comes from the worker. */
export interface Made { id: string; parts: Part[]; lamps: Lamp[] }
/** The most lamps one place has: every shader is made for so many. */
export const LAMPS = 14;

/** Where 0, 0 of a room is, and which way its v goes. */
export const roomFrom = (r: Pick<RoomData, 's' | 'side'>): { x: number; z: number; way: 1 | -1 } => ({ x: r.s, z: r.side === 'near' ? HALL.z1 : FAR + RING.wall, way: r.side === 'near' ? -1 : 1 });

type At = { u: number; v: number };
class RoomBuild {
  readonly b: Pieces;
  readonly lamps: Lamp[] = [];
  readonly L: RoomLook;
  private readonly from: ReturnType<typeof roomFrom>;
  constructor(readonly r: RoomData) {
    this.from = roomFrom(r);
    this.b = new Pieces(r.s, r.s + 900, this.from);
    this.L = ROOM_LOOKS[r.id];
  }
  lamp(u: number, y: number, v: number, day: number, p: number, o: Partial<Lamp> = {}): void {
    this.lamps.push({ x: this.from.x + u, y, z: this.from.z + this.from.way * v, day, p, neon: 0, np: 0, range: 12, ...o });
  }
}

/** Panels in frames along `len` m, standing at the wall that is at z 0; `flat` where boards hang before them. */
export function wains(b: Pieces, len: number, s: RoomLook['low'], c: number, trim: number, hi = 1.05, flat = false): void {
  if (s === 'tile') {
    b.box('tile', len, hi, 0.03, 0, 0, 0.015, c, { r: 0 });
    b.box('steel', len, 0.025, 0.04, 0, hi - 0.02, 0.02, trim);
    return;
  }
  const n = Math.max(1, Math.round(len / 0.95)), w = len / n;
  b.box(s, len, hi, 0.025, 0, 0, 0.0125, c, { r: 0, k: 0.7 });
  for (let i = 0; i < n; i++) b.box(s, w - 0.2, hi - 0.36, 0.03, -len / 2 + (i + 0.5) * w, 0.22, 0.03, c, { r: 0.012 });
  for (let i = 0; i <= n; i++) b.box(s, 0.09, hi - 0.16, 0.035, -len / 2 + i * w, 0.14, 0.03, c, { r: 0.008 });
  const out = flat ? 0.046 : 0.07;
  b.box(s, len, 0.15, 0.05, 0, 0, flat ? 0.02 : 0.03, c, { r: 0.012 });
  b.box(s, len, 0.06, out, 0, hi - 0.03, out / 2, c, { r: 0.018 });
  b.box('steel', len, 0.012, out + 0.002, 0, hi - 0.045, out / 2 + 0.001, trim, { r: 0.003 });
}

/** Floor, walls, ceiling and lamps. */
function shell(k: RoomBuild): void {
  const { b, r, L } = k, { w, d, h } = r, W = w / 2, D = RING.door / 2, boards = r.id === 'trade';
  b.sheet(L.floor, -W, W, -0.01, d, 0, 1, L.floorC, { floor: true });
  b.sheet(L.ceil, -W, W, 0, d, h, -1, L.ceilC);
  for (const q of [-1, 1]) {
    b.box(L.wall, 0.2, h, d, q * (W + 0.1), 0, d / 2, L.wallC, { r: 0 });
    b.box(L.wall, W - D, h, 0.2, q * (D + (W - D) / 2), 0, -0.1, L.wallC, { r: 0 });
    b.put(q * W, 0, d / 2, (-q * Math.PI) / 2, () => wains(b, d, L.low, L.lowC, L.trim, 1.05, boards));
    if (W - D > 0.4) b.put(q * (D + 0.16 + (W - D - 0.16) / 2), 0, 0, 0, () => wains(b, W - D - 0.16, L.low, L.lowC, L.trim, 1.05, boards));
  }
  b.box(L.wall, D * 2, h - RING.doorHigh, 0.2, 0, RING.doorHigh, -0.1, L.wallC, { r: 0 });
  // The door's frame inside.
  for (const q of [-1, 1]) b.box(L.low === 'tile' ? 'paint' : L.low, 0.16, RING.doorHigh + 0.06, 0.07, q * (D + 0.09), 0, 0.03, L.lowC, { r: 0.02 });
  b.box(L.low === 'tile' ? 'paint' : L.low, D * 2 + 0.44, 0.2, 0.09, 0, RING.doorHigh, 0.035, L.lowC, { r: 0.025 });
  // The back, with its window.
  const y0 = 1.05, y1 = h - 0.6, back = (x0: number, x1: number, a: number, c: number) => x1 - x0 > 0.01 && b.box(L.wall, x1 - x0, c - a, 0.2, (x0 + x1) / 2, a, d + 0.1, L.wallC, { r: 0 });
  b.put(0, 0, d, Math.PI, () => wains(b, w, L.low, L.lowC, L.trim, 1.03));
  if (r.window) {
    const [a, c] = r.window, wide = c - a, n = Math.max(1, Math.round(wide / 2.4));
    back(-W, a, 0, h);
    back(c, W, 0, h);
    back(a, c, 0, y0);
    back(a, c, y1, h);
    for (let i = 0; i <= n; i++) b.box('steel', 0.1, y1 - y0, 0.26, a + (i * wide) / n, y0, d + 0.06, INK, { r: 0.03 });
    for (const y of [y0 - 0.05, y1 - 0.05]) b.box('steel', wide + 0.16, 0.1, 0.34, (a + c) / 2, y, d + 0.03, INK, { r: 0.03 });
    b.box('steel', wide + 0.1, 0.02, 0.03, (a + c) / 2, y0 + 0.05, d - 0.13, L.trim);
  } else back(-W, W, 0, h);
  ceiling(k);
  lamps(k);
  // Its neon: a line under the ceiling all round, one along the panels.
  const line = (len: number, x: number, y: number, z: number, side: boolean, c: number) => b.box('neon', side ? 0.025 : len, 0.03, side ? len : 0.025, x, y, z, c, { k: 5 });
  for (const q of [-1, 1]) {
    line(d - 0.3, q * (W - 0.05), h - 0.2, d / 2, true, L.neon[0]);
    // Not across the boards of contracts.
    if (boards) continue;
    line(d - 0.3, q * (W - 0.09), 1.075, d / 2, true, L.neon[1]);
    line(W - D - 0.3, q * (D + 0.25 + (W - D - 0.3) / 2), 1.075, 0.08, false, L.neon[1]);
  }
  const dim = Math.min(1, 0.3 + L.power);
  line(w - 0.2, 0, h - 0.2, 0.06, false, L.neon[0]);
  line(w - 0.2, 0, h - 0.2, d - 0.06, false, L.neon[0]);
  for (const [x, z, i] of [[-W + 1, d * 0.25, 0], [W - 1, d * 0.3, 1], [-W * 0.55, d - 1.1, 1], [W * 0.6, d - 1.1, 0]] as const) k.lamp(x, h - 0.6, z, 0, 0, { neon: L.neon[i], np: (5 + w * d * 0.045) * dim, range: 14 });
}

function ceiling(k: RoomBuild): void {
  const { b, r, L } = k, { w, d, h } = r, c = L.overC;
  if (L.over === 'beams') {
    const n = Math.max(2, Math.round(d / 2.6));
    for (let i = 0; i < n; i++) b.box('wood', w, 0.2, 0.2, 0, h - 0.2, ((i + 0.5) * d) / n, c, { r: 0.02 });
    for (const q of [-1, 1]) b.box('wood', 0.3, 0.1, d, q * (w / 2 - 0.15), h - 0.11, d / 2, c, { r: 0.02 });
  } else if (L.over === 'coffers') {
    const nx = Math.round(w / 3.5), nz = Math.round(d / 3.5);
    for (let i = 0; i <= nx; i++) b.box('wood', 0.2, 0.2, d, -w / 2 + (i * w) / nx, h - 0.2, d / 2, c, { r: 0.02 });
    for (let i = 0; i <= nz; i++) b.box('wood', w, 0.2, 0.2, 0, h - 0.2, (i * d) / nz, c, { r: 0.02 });
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = -w / 2 + ((i + 0.5) * w) / nx, z = ((j + 0.5) * d) / nz, a = w / nx - 0.24, e = d / nz - 0.24;
      for (const q of [-1, 1]) {
        b.box('steel', a, 0.03, 0.03, x, h - 0.17, z + (q * e) / 2, L.trim);
        b.box('steel', 0.03, 0.03, e, x + (q * a) / 2, h - 0.17, z, L.trim);
      }
    }
  } else if (L.over === 'truss') {
    const n = Math.max(2, Math.round(d / 3));
    for (let i = 0; i < n; i++) {
      const z = ((i + 0.5) * d) / n;
      for (const y of [h - 0.08, h - 0.6]) b.box('paint', w, 0.08, 0.26, 0, y, z, c);
      for (let x = -w / 2 + 0.45; x < w / 2; x += 0.9) b.box('paint', 0.05, 0.62, 0.05, x, h - 0.63, z, c, { rz: Math.round((x + w) / 0.9) % 2 ? 0.75 : -0.75 });
    }
    for (const q of [-1, 1]) b.tube('steel', [[q * w * 0.3, h - 0.25, 0], [q * w * 0.3, h - 0.25, d]], 0.09, q < 0 ? STEEL : COPPER);
  } else if (L.over === 'slats') {
    const n = Math.round(w / 0.32);
    for (let i = 0; i < n; i++) b.box('wood', 0.09, 0.1, d - 0.2, -w / 2 + ((i + 0.5) * w) / n, h - 0.12, d / 2, c);
  } else if (L.over === 'bands') {
    const n = Math.max(2, Math.round(w / 2.6));
    for (let i = 0; i <= n; i++) b.box('paint', 0.16, 0.09, d, -w / 2 + (i * w) / n, h - 0.09, d / 2, c, { r: 0.03 });
  } else {
    // A glasshouse: ribs over panes that shine.
    const nx = Math.round(w / 2.5), nz = Math.round(d / 3.4);
    for (let i = 0; i <= nx; i++) b.box('paint', 0.1, 0.24, d, -w / 2 + (i * w) / nx, h - 0.24, d / 2, c, { r: 0.02 });
    for (let i = 0; i <= nz; i++) b.box('paint', w, 0.14, 0.1, 0, h - 0.14, (i * d) / nz, c, { r: 0.02 });
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.box('glow', w / nx - 0.12, 0.01, d / nz - 0.12, -w / 2 + ((i + 0.5) * w) / nx, h - 0.02, ((j + 0.5) * d) / nz, 0xbfe0f0, { k: 0.85 });
  }
}

/** Where a room's lamps are, by its size: rows along it. */
function grid(r: RoomData): At[] {
  const nx = Math.min(4, Math.max(1, Math.round(r.w / 5.4))), nz = Math.min(nx > 3 ? 2 : 3, Math.max(1, Math.round(r.d / 5)));
  return Array.from({ length: nx * nz }, (_, i) => ({ u: -r.w / 2 + (((i % nx) + 0.5) * r.w) / nx, v: ((Math.floor(i / nx) + 0.5) * r.d) / nz }));
}
/** Rooms whose lamps hang elsewhere: over what they are for. */
const HANG: Partial<Record<RoomId, readonly At[]>> = {
  bar: [{ u: -6.4, v: 7.8 }, { u: -3.4, v: 7.8 }, { u: -0.4, v: 7.8 }, { u: 5.4, v: 2.9 }, { u: 5.4, v: 6.3 }, { u: -5.6, v: 2.9 }, { u: 5.4, v: 9.8 }],
  library: [{ u: -1.6, v: 5.4 }, { u: 1.9, v: 5.4 }, { u: -4.6, v: 9.2 }, { u: 4.6, v: 9.2 }, { u: 6, v: 4.9 }, { u: -5, v: 3 }],
  council: [{ u: -3, v: 5.6 }, { u: 1, v: 5.6 }, { u: 4.8, v: 8.6 }, { u: 5, v: 2.4 }, { u: -5.6, v: 9 }],
  theatre: [{ u: -5, v: 5 }, { u: 5, v: 5 }, { u: -3.4, v: 11.4 }, { u: 0, v: 11.4 }, { u: 3.4, v: 11.4 }],
  baths: [{ u: -4.9, v: 2.2 }, { u: 4.9, v: 2.2 }, { u: -5.2, v: 7.5 }, { u: 5.2, v: 7.5 }, { u: 0, v: 7.6 }],
};
/** The light of a lamp is whiter than the lamp looks: wood colours it enough. */
const whiter = (c: number): number => new THREE.Color(c).lerp(new THREE.Color(0xf2f6ff), 0.6).getHex();
function lamps(k: RoomBuild): void {
  const { b, r, L } = k, all = HANG[r.id] ?? grid(r), tall = r.h > 4.4;
  // The two nearest to the middle throw shadows.
  const mid = [...all].sort((p, q) => Math.hypot(p.u, p.v - r.d * 0.45) - Math.hypot(q.u, q.v - r.d * 0.45)).slice(0, 2);
  for (const at of all) {
    const { u, v } = at, low = { pendant: tall ? 1.7 : 1.35, panel: 0.12, work: 1.05, globe: tall ? 1.3 : 0.75, ring: 0.7, lantern: 0.8 }[L.lamp], y = r.h - low, wire = (to: number) => b.cyl('paint', 0.008, 0.008, r.h - to, u, to, v, INK, { n: 6 });
    if (L.lamp === 'pendant') {
      wire(y + 0.3);
      b.turned('steel', [[0.02, 0.32], [0.05, 0.3], [0.1, 0.24], [0.27, 0.06], [0.31, 0], [0.3, 0], [0.26, 0.05], [0.09, 0.22]], u, y, v, L.trim, { n: 32 });
      b.ball('glow', 0.06, u, y + 0.08, v, WARM, { k: 9 });
    } else if (L.lamp === 'panel') {
      b.box('glow', 1.9, 0.03, 0.5, u, r.h - 0.1, v, L.lampC, { k: 2.6 });
      b.box('steel', 2.04, 0.08, 0.64, u, r.h - 0.085, v, STEEL, { r: 0.02 });
    } else if (L.lamp === 'work') {
      wire(y + 0.3);
      b.turned('paint', [[0.04, 0.34], [0.12, 0.3], [0.4, 0.06], [0.46, 0], [0.44, 0], [0.38, 0.05], [0.1, 0.28]], u, y, v, L.overC, { n: 32 });
      b.cyl('glow', 0.14, 0.14, 0.04, u, y + 0.08, v, L.lampC, { k: 8, n: 20 });
    } else if (L.lamp === 'globe') {
      wire(y + 0.16);
      b.ball('glow', 0.17, u, y, v, L.lampC, { k: 2.8 });
      b.ring('steel', 0.18, 0.014, u, y, v, L.trim);
      b.cyl('steel', 0.05, 0.05, 0.07, u, y + 0.15, v, L.trim);
    } else if (L.lamp === 'ring') {
      for (const q of [-0.5, 0.5]) b.cyl('paint', 0.006, 0.006, low, u + q, y, v, INK, { n: 5 });
      b.ring('paint', 0.72, 0.045, u, y, v, L.overC);
      b.ring('glow', 0.72, 0.022, u, y - 0.035, v, L.lampC, { k: 5 });
    } else {
      wire(y + 0.24);
      b.cyl('glow', 0.1, 0.1, 0.22, u, y - 0.02, v, WARM, { k: 2.2 });
      for (const q of [-0.05, 0.22]) b.cyl('steel', 0.15, 0.15, 0.03, u, y + q, v, L.trim);
      for (let i = 0; i < 6; i++) b.cyl('steel', 0.008, 0.008, 0.26, u + Math.cos(i * 1.047) * 0.13, y - 0.04, v + Math.sin(i * 1.047) * 0.13, L.trim, { n: 5 });
    }
    const down = y - 0.08, few = all.length < 3 ? 1.35 : 1, white = whiter(L.lampC);
    k.lamp(u, down, v, white, 9.5 * down * down * L.power * few, { cone: L.lamp === 'panel' ? 1.3 : 1.18, shadow: mid.includes(at), range: 15, neon: L.lampC, np: (r.homes ? 6.5 : 2.4) * down * down * Math.min(1, 0.2 + L.power) });
  }
  // One that shines all round, or the walls would be dark over the lamps.
  if (k.lamps.length < LAMPS) k.lamp(0, r.h * 0.6, r.d * 0.5, whiter(L.lampC), 8 + r.w * r.d * 0.2 * L.power, { range: Math.max(r.w, r.d), ...(r.homes ? { neon: L.lampC, np: 14 } : {}) });
}

// ---------- what each room has of its own ----------

/** Where the gardens' sun goes, m. */
export const SUN = { u: 9.5, y: 4.55, v: 8.3 } as const;
type Own = { /** Things of the plan that are drawn here instead. */ not?: (t: Stand) => boolean; add?: (k: RoomBuild) => void };
const frame = (b: Pieces, w: number, h: number, x: number, y: number, z: number, ry: number, c: number, inside?: () => void): void => b.put(x, y, z, ry, () => {
  for (const q of [-1, 1]) {
    b.box('wood', w + 0.12, 0.06, 0.05, 0, (q * h) / 2 - 0.03 + q * 0.03, 0.025, c, { r: 0.014 });
    b.box('wood', 0.06, h, 0.05, q * (w / 2 + 0.03), -h / 2, 0.025, c, { r: 0.014 });
  }
  inside?.();
});
const hazard = (b: Pieces, x0: number, x1: number, z0: number, z1: number, wide = 0.14): void => {
  const run = (a: number, c: number, put: (at: number, len: number, col: number) => void) => {
    const n = Math.max(2, Math.round((c - a) / 0.35)), l = (c - a) / n;
    for (let i = 0; i < n; i++) put(a + (i + 0.5) * l, l, i % 2 ? 0xe0a828 : INK);
  };
  for (const z of [z0, z1]) run(x0, x1, (at, l, c) => b.box('paint', l, 0.008, wide, at, 0, z, c, { r: 0 }));
  for (const x of [x0, x1]) run(z0, z1, (at, l, c) => b.box('paint', wide, 0.008, l, x, 0, at, c, { r: 0 }));
};

const OWN: Partial<Record<RoomId, Own>> = {
  trade: {
    add: ({ b, L }) => {
      // Sacks, a rope of lamps over the counter, and the scales' hook in the ceiling.
      for (const [u, v] of [[-5.9, 7.9], [-5.3, 8.4], [5.2, 10.8]]) b.ball('cloth', 0.34, u, 0.27, v, 0xb89a68, { flat: 0.85 });
      b.box('steel', 0.5, 0.1, 0.5, 0, 4.6, 4.1, L.trim, { r: 0.03 });
      b.box('cloth', 5.4, 0.014, 2.6, 0, 0, 4.2, 0x7a3a2a, { r: 0.003 });
      b.box('cloth', 5.1, 0.017, 2.3, 0, 0, 4.2, 0xc09a58, { r: 0.003 });
      b.box('cloth', 4.95, 0.02, 2.15, 0, 0, 4.2, 0x7a3a2a, { r: 0.003 });
    },
  },
  simulator: {
    add: ({ b, r }) => {
      // Lines of light on the floor that lead to the seats.
      for (const q of [-1, 1]) for (const [u0, v0, u1, v1] of [[0.4, 0.3, 0.4, 2.2], [0.4, 2.2, 3.2, 2.2], [3.2, 2.2, 3.2, 2.9]]) b.box('glow', Math.abs(u1 - u0) + 0.04, 0.008, Math.abs(v1 - v0) + 0.04, (q * (u0 + u1)) / 2, 0, (v0 + v1) / 2, q < 0 ? 0xff9a3c : 0x4fd0e8, { k: 1.6 });
      for (let i = 0; i < 5; i++) for (const q of [-1, 1]) b.box('paint', 0.5, r.h - 1.5, 0.08, q * (2.9 + i * 0.8), 1.15, r.d - 0.05, i % 2 ? 0x3a4a60 : 0x2c3848, { r: 0.02 });
    },
  },
  workshop: {
    add: ({ b, L, r }) => {
      b.turned('steel', [[HOLO.r + 0.05, 0], [HOLO.r + 0.05, 0.12], [HOLO.r - 0.05, 0.2], [HOLO.r - 0.08, 0.46], [HOLO.r - 0.2, 0.5], [0, 0.5]], HOLO.u, 0, HOLO.v, 0x6a737e, { n: 48 });
      b.ring('glow', HOLO.r - 0.22, 0.02, HOLO.u, 0.51, HOLO.v, 0x7ff3ff, { k: 4 });
      for (const k of PART_SPOTS) {
        b.box('wood', 1.5, 0.08, 1.45, k.u, 0.72, k.v, L.wood, { r: 0.02 });
        for (const p of [-1, 1]) for (const q of [-1, 1]) b.box('steel', 0.08, 0.72, 0.08, k.u + p * 0.64, 0, k.v + q * 0.62, STEEL);
        b.box('paint', 1.24, 0.34, 1.2, k.u, 0.3, k.v, 0x9a3a2a, { r: 0.02 });
        for (const y of [0.42, 0.56]) b.box('steel', 0.02, 0.02, 0.8, k.u + 0.63, y, k.v, STEEL);
        b.box('glow', 0.02, 0.03, 1.2, k.u + 0.755, 0.745, k.v, 0x7ff3ff, { k: 2 });
      }
      for (const k of HER_SPOTS) {
        b.box('steel', 1.8, 0.1, 1.8, k.u, 0.35, k.v, STEEL, { r: 0.02 });
        b.box('paint', 1.6, 0.35, 1.6, k.u, 0, k.v, 0x3a424d, { r: 0.03 });
        b.box('glow', 0.02, 0.03, 1.6, k.u - 0.905, 0.385, k.v, 0xffb060, { k: 2 });
      }
      hazard(b, -5.3, 5.3, 1.6, 8.2);
      // The rail the crane runs on.
      for (const v of [4.6, 5.0]) b.box('paint', r.w, 0.16, 0.1, 0, r.h - 0.78, v, 0xe0a828);
    },
  },
  bar: {
    // The bottles stand higher here, before a wall of light.
    not: (t) => t.kind === 'shelf',
    add: ({ b, L, r }) => {
      const x = -3.8, w = 7.2, z = r.d - 0.5;
      b.box('wood', w + 0.3, 3.2, 0.06, x, 0.08, z + 0.22, 0x3e2c24);
      b.box('wood', w + 0.2, 0.85, 0.5, x, 0.05, z - 0.02, L.wood);
      b.box('stone', w + 0.3, 0.05, 0.56, x, 0.9, z - 0.03, L.tops, { r: 0.02 });
      for (let i = 0; i < 10; i++) {
        b.box('wood', 0.62, 0.68, 0.03, x - w / 2 + 0.38 + i * 0.716, 0.14, z - 0.28, L.wood, { r: 0.012 });
        b.ball('steel', 0.018, x - w / 2 + 0.38 + i * 0.716 + (i % 2 ? -0.23 : 0.23), 0.55, z - 0.305, L.trim);
      }
      for (const y of [0.95, 1.45, 1.95, 2.45]) {
        if (y > 1) b.box('wood', w, 0.035, 0.3, x, y - 0.035, z + 0.04, L.wood);
        b.box('glow', w - 0.05, 0.012, 0.03, x, y + 0.002, z + 0.17, 0xffb060, { k: 4 });
        for (let u = -w / 2 + 0.16; u < w / 2 - 0.1; u += 0.145) if (b.rnd() > 0.12 && Math.abs(((u + w / 2) % 1.44) - 0.0) > 0.09) bottleAt(b, x + u, y, z + 0.03);
      }
      for (let i = 0; i <= 5; i++) b.box('wood', 0.06, 2.1, 0.34, x - w / 2 + (i * w) / 5, 0.92, z + 0.04, L.wood);
      b.box('wood', w + 0.4, 0.14, 0.46, x, 3, z, 0x3e2c24, { r: 0.03 });
      // On the counter: taps, glasses, lamps; the rail for the feet.
      b.put(-0.3, 1.13, 8.05, 0, () => {
        b.tube('steel', [[-0.3, 0, 0], [-0.3, 0.42, 0], [0.3, 0.42, 0], [0.3, 0, 0]], 0.04, L.trim, { bend: 0.14 });
        [-0.2, 0, 0.2].forEach((q, i) => {
          b.tube('steel', [[q, 0.42, 0], [q, 0.42, 0.14], [q, 0.32, 0.14]], 0.014, L.trim, { bend: 0.05 });
          b.cyl('wood', 0.02, 0.012, 0.16, q, 0.45, 0, [0x9a3038, 0x2f6f48, INK][i]);
        });
      });
      for (let i = 0; i < 6; i++) drink(b, -2.2 + (i % 3) * 0.12, 1.13, 8.12 + Math.floor(i / 3) * 0.12, 0xdfe8ea);
      drink(b, -4.1, 1.13, 7.8, 0xd07020);
      drink(b, -6.3, 1.13, 7.85, 0xc02a3a, true);
      for (const u of [-5.2, -1.4]) tableLamp(b, u, 1.13, 8);
      b.tube('steel', [[-7.4, 0.22, 7.42], [1.62, 0.22, 7.42], [1.62, 0.22, 11.4]], 0.022, L.trim);
      for (let u = -7; u < 1.6; u += 1.4) b.box('steel', 0.03, 0.03, 0.22, u, 0.205, 7.52, L.trim);
      // The still, over the end of the counter.
      b.put(1.08, 1.12, 11, 0, () => {
        b.turned('steel', [[0.22, 0], [0.27, 0.1], [0.3, 0.3], [0.26, 0.55], [0.15, 0.75], [0.07, 0.9], [0.05, 1.3], [0.07, 1.36]], 0, 0, 0, COPPER, { n: 36 });
        b.tube('steel', [[0, 1.36, 0], [0, 1.65, 0], [0, 1.65, -0.6], [0, 0.3, -0.6]], 0.035, COPPER, { bend: 0.2 });
        b.cyl('steel', 0.13, 0.13, 0.7, 0, 0, -0.6, COPPER);
        b.ring('steel', 0.29, 0.014, 0, 0.36, 0, L.trim);
      });
      b.box('cloth', 4.6, 0.012, 2.6, 5.4, 0, 9.7, 0x6a2a30, { r: 0.003 });
      b.box('cloth', 4.3, 0.016, 2.3, 5.4, 0, 9.7, 0x2a3a4a, { r: 0.003 });
      // Lamps over the pictures.
      for (const v of PICTURES.v) {
        b.tube('steel', [[r.w / 2, 3.42, v], [r.w / 2 - 0.3, 3.42, v], [r.w / 2 - 0.3, 3.34, v]], 0.012, L.trim, { bend: 0.05 });
        b.cyl('steel', 0.03, 0.03, 0.7, r.w / 2 - 0.3, 2.97, v, L.trim, { rx: Math.PI / 2 });
      }
    },
  },
  clinic: {
    add: ({ b, r }) => {
      // The sign of help, and curtains on rails about the beds.
      for (const [w, h] of [[0.86, 0.26], [0.26, 0.86]]) b.box('glow', w, h, 0.03, -2.6, 2.85 - h / 2, r.d - 0.03, 0xff5a4a, { k: 1.8 });
      for (const u of [2.1, 6.3]) {
        b.tube('steel', [[u, 2.42, 4.6], [u, 2.42, 7.3]], 0.014, STEEL);
        for (let i = 0; i < 12; i++) b.box('cloth', 0.05, 2.2, 0.13, u + (i % 2 ? 0.02 : -0.02), 0.2, 6.05 + i * 0.105, 0xa9dcd6, { r: 0.02 });
      }
      // The rail the ring over the beds glides on.
      for (const v of [4.95, 6.95]) b.box('steel', 4.6, 0.06, 0.08, 4.2, 2.72, v, STEEL);
      for (const u of [2, 6.4]) for (const v of [4.95, 6.95]) b.box('steel', 0.05, r.h - 2.75, 0.05, u, 2.75, v, STEEL);
      b.box('paint', 0.5, 0.36, 0.05, -4.9, 1.7, r.d - 0.04, 0xf4f6f8);
    },
  },
  room: {
    add: ({ b, L }) => {
      // The desk: a screen, a lamp, a cup, papers.
      b.box('glow', 0.62, 0.36, 0.02, 1.9, 0.92, 6.2, 0x2f8fb0, { k: 0.7 });
      b.box('steel', 0.68, 0.42, 0.03, 1.9, 0.89, 6.225, INK, { r: 0.012 });
      b.cyl('steel', 0.02, 0.12, 0.13, 1.9, 0.76, 6.24, INK);
      tableLamp(b, 2.8, 0.76, 6.1);
      b.box('leather', 0.2, 0.03, 0.28, 1.2, 0.76, 5.95, 0x7a2a2e, { ry: 0.3 });
      b.box('paint', 0.22, 0.01, 0.3, 2.35, 0.76, 5.9, 0xe8dcc0, { ry: -0.2, r: 0 });
      b.turned('paint', [[0, 0], [0.035, 0], [0.04, 0.09], [0.034, 0.09], [0.03, 0.01]], 1.5, 0.76, 5.85, L.lowC);
      b.box('cloth', 1.25, 0.05, 0.5, -2.9, 0.63, 4, 0xc87a4a, { r: 0.024 });
    },
  },
  gardens: {
    add: (k) => {
      const { b, r, L } = k;
      // The rail their sun goes along, and its light.
      b.tube('steel', [[-SUN.u, SUN.y + 0.36, SUN.v], [SUN.u, SUN.y + 0.36, SUN.v]], 0.05, 0xc87038);
      k.lamp(0, SUN.y - 0.4, SUN.v, 0xffe2a8, 110, { neon: 0x8a9aff, np: 26, range: 16, moves: true });
      // Paths of planks, water in copper pipes, and pots that hang.
      b.sheet('plank', -4.6, 4.6, 0.2, r.d - 0.6, 0.012, 1, 0xa8825c);
      for (const u of [-10.9, -5.4, 5.4, 10.9]) b.tube('steel', [[u, 0.7, 2], [u, 0.7, 14]], 0.03, COPPER);
      b.tube('steel', [[-11.5, 2.4, 15.9], [-11.5, 3.6, 15.9], [-4.8, 3.6, 15.9], [-4.8, 0.2, 15.9]], 0.05, COPPER, { bend: 0.25 });
      for (const [u, v] of [[-3, 3.4], [3, 3.4], [-3, 8.4], [3, 8], [-3.6, 12], [3.4, 12]]) {
        for (const q of [-1, 1]) b.box('paint', 0.008, 1.35, 0.008, u + q * 0.1, r.h - 1.6, v, INK, { rz: q * 0.12 });
        b.turned('paint', [[0, 0], [0.13, 0.02], [0.2, 0.16], [0.21, 0.22], [0.18, 0.22], [0, 0.2]], u, r.h - 1.85, v, 0xc87a50);
        leafy(b, u, r.h - 1.65, v, 16, 0.75);
        for (let i = 0; i < 9; i++) b.blade(u + Math.cos(i * 0.7) * 0.16, r.h - 1.66, v + Math.sin(i * 0.7) * 0.16, i * 0.7, 0.75, 0.05, -0.5, 1.4, [0x5aa04c, 0x7ab85a][i % 2]);
      }
      b.box('wood', 0.5, 0.3, 0.36, 0.7, 0.8, 9.3, L.wood);
    },
  },
  store: {
    add: ({ b, r }) => {
      hazard(b, 0.1, 3.1, 7.1, 10.1);
      // Rails for the picker, before the racks.
      for (const y of [0, 4.05]) b.box('steel', 13.6, 0.05, 0.16, -1.8, y, 12.6, STEEL);
      for (const u of [-8.4, 4.9]) b.box('steel', 0.06, r.h - 4, 0.06, u, 4.05, 12.6, STEEL);
      for (let i = 0; i < 4; i++) b.box('glow', 0.02, 0.18, 0.7, r.w / 2 - 0.02, 1.35, 6.7 + i * 2.3, [0xffd24a, 0xe8eef2, 0xe08a4a, 0xc0704a][i], { k: 1.1 });
    },
  },
  school: {
    // The planets that hang go round now.
    not: (t) => (t.kind === 'ball' && t.look === undefined) || (t.kind === 'box' && t.w === 0.015),
    add: ({ b, r }) => {
      frame(b, 7.6, 1.7, 1.8, 1.95, r.d - 0.12, Math.PI, 0xb08a5c);
      b.box('wood', 7.4, 0.05, 0.12, 1.8, 1.02, r.d - 0.2, 0xb08a5c);
      for (let i = 0; i < 6; i++) b.cyl('paint', 0.012, 0.012, 0.1, -1.2 + i * 0.2, 1.07, r.d - 0.2, [0xffffff, 0xffd24a, 0x7fc8ff, 0xff8a7a, 0xffffff, 0x8fe08a][i], { rz: Math.PI / 2, n: 8 });
      // Letters and drawings on the wall by the door.
      for (let i = 0; i < 5; i++) b.box('paint', 0.42, 0.5, 0.012, 2.6 + i * 0.95, 1.5 + (i % 2) * 0.2, 0.012, [0xffe0a0, 0xa8d8ea, 0xffc0b0, 0xc8e6a8, 0xe0c8f0][i], { rz: (i % 3) * 0.05 - 0.05, r: 0 });
      for (let i = 0; i < 14; i++) b.box('wood', 0.16, 0.16, 0.16, 3.4 + (i % 5) * 0.2 + b.rnd() * 0.05, Math.floor(i / 5) * 0.165, 2.4 + (i % 2) * 0.03, [0xd0503a, 0x3a80c0, 0xe0b030, 0x4a9a5a][i % 4], { r: 0.015, ry: b.rnd() });
    },
  },
  machine: {
    not: () => true,
    add: ({ b }) => machineDeck(b),
  },
  council: {
    add: ({ b, r, L }) => {
      // The table's edge and its light; what each has before them; banners on the back wall.
      b.box('steel', 5.7, 0.03, 2, -1, 0.8, 5.6, L.trim);
      b.box('leather', 4.9, 0.01, 1.3, -1, 0.845, 5.6, 0x3a2a30, { r: 0.003 });
      b.ring('glow', 0.55, 0.015, -1, 0.86, 5.6, 0x7ff3ff, { k: 3 });
      for (const u of [-3, -1.6, -0.4, 1]) for (const q of [-1, 1]) b.box('paint', 0.22, 0.012, 0.3, u, 0.855, 5.6 + q * 0.5, 0xe8dcc0, { r: 0 });
      for (const u of [2.05, 7.1]) {
        b.box('cloth', 0.6, 2.6, 0.03, u - 0.02, 1.5, r.d - 0.05, 0x8a2a32, { r: 0.004 });
        b.ring('steel', 0.17, 0.02, u - 0.02, 3.3, r.d - 0.08, BRASS, { rx: 0 });
        b.cyl('steel', 0.015, 0.015, 0.8, u - 0.02, 3.7, r.d - 0.08, BRASS, { rz: Math.PI / 2 });
      }
    },
  },
  library: {
    not: (t) => t.kind === 'shelf' && Math.abs(t.u) < 5,
    add: ({ b, r, L }) => {
      // Cases to the ceiling on the back wall, a ladder on their rail; the stones' glass cases are of the plan.
      for (const u of [-4.6, 4.6]) b.put(u, 0, r.d - 0.28, Math.PI, () => {
        const len = 4.3, n = 4, p = len / n;
        b.box('wood', len, 3.7, 0.04, 0, 0, -0.24, 0x3e2c24);
        b.box('wood', len + 0.1, 0.5, 0.5, 0, 0, 0, L.wood, { r: 0.02 });
        for (let i = 0; i < n; i++) b.box('wood', p - 0.16, 0.32, 0.03, -len / 2 + (i + 0.5) * p, 0.1, 0.26, L.wood, { r: 0.012 });
        for (let j = 0; j < 8; j++) {
          b.box('wood', len, 0.03, 0.36, 0, 0.5 + j * 0.4, -0.04, L.wood);
          if (j < 7) for (let i = 0; i < n; i++) books(b, p - 0.08, -len / 2 + (i + 0.5) * p, 0.53 + j * 0.4, -0.06, 0.35);
        }
        for (let i = 0; i <= n; i++) b.box('wood', 0.07, 3.2, 0.4, -len / 2 + i * p, 0.5, -0.02, L.wood);
        b.box('wood', len + 0.16, 0.14, 0.5, 0, 3.7, 0, L.wood, { r: 0.03 });
        b.box('glow', len - 0.1, 0.012, 0.03, 0, 3.67, 0.2, WARM, { k: 4 });
        b.tube('steel', [[-len / 2, 2.85, 0.3], [len / 2, 2.85, 0.3]], 0.016, L.trim);
        if (u > 0) b.put(-1.2, 0, 0.62, Math.PI, () => {
          for (const q of [-1, 1]) b.box('wood', 0.05, 2.95, 0.07, q * 0.22, 0, 0.14, L.wood, { rx: 0.1 });
          for (let i = 1; i < 10; i++) b.box('wood', 0.42, 0.03, 0.09, 0, i * 0.29, -0.0 + i * 0.03, L.wood);
        });
      });
      for (const v of CASES) for (const [i, q] of [-1, 1].entries()) b.box('steel', 1.02, 0.02, 0.02, 6.3, 1.6, v + q * 0.62 + i * 0, L.trim);
      for (let i = 0; i < 150; i++) b.ball('glow', 0.008 + b.rnd() * 0.01, (b.rnd() - 0.5) * r.w, r.h - 0.012, b.rnd() * r.d, b.rnd() < 0.3 ? 0xffd9a0 : 0xbfd8ff, { k: 3, n: 5 });
    },
  },
  theatre: {
    not: (t) => t.kind === 'box' && ((t.h === 4.2 && t.v > 12) || t.w === 13.6),
    add: ({ b, r, L }) => {
      // The stage and its footlights, a gilded arch, and curtains in folds.
      b.box('wood', 13.6, 0.66, 3.4, 0, 0, 12.1, 0x5e4032);
      b.box('plank', 13.6, 0.05, 3.4, 0, 0.65, 12.1, 0xa87848, { r: 0 });
      for (let i = 0; i < 15; i++) b.ball('glow', 0.05, -5.6 + i * 0.8, 0.74, 10.55, WARM, { k: 6 });
      for (let i = 0; i < 17; i++) b.box('wood', 0.62, 0.42, 0.03, -6.4 + i * 0.8, 0.12, 10.39, 0x8a2f38, { r: 0.014 });
      const fold = (x: number, y: number, z: number, h: number, c: number) => b.cyl('cloth', 0.16, 0.19, h, x, y, z, c, { n: 12 });
      for (let i = 0; i < 40; i++) fold(-5.9 + i * 0.302, 0.7, 13.72, 4, i % 2 ? 0x94262f : 0x7e1f28);
      for (const q of [-1, 1]) for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) fold(q * (5.75 + j * 0.3 + i * 0.05), 0.7, 11 + i * 0.32, 4.1, (i + j) % 2 ? 0xa82c36 : 0x8a222b);
      for (let i = 0; i < 9; i++) b.turned('cloth', [[0.75, 0.6], [0.72, 0.2], [0.55, 0], [0, -0.08]], -5.6 + i * 1.4, 4.35, 11.1, i % 2 ? 0xa82c36 : 0x8a222b, { n: 20 });
      b.box('steel', 12.8, 0.05, 0.05, 0, 4.98, 10.95, BRASS);
      for (const q of [-1, 1]) {
        b.box('wood', 0.7, 5, 0.5, q * 7.15, 0, 10.7, 0xc8a050, { r: 0.05 });
        for (let i = 0; i < 4; i++) b.box('steel', 0.03, 4.4, 0.03, q * 7.15 - 0.24 + i * 0.16, 0.3, 10.44, BRASS);
      }
      b.box('wood', 15, 0.5, 0.5, 0, 4.85, 10.7, 0xc8a050, { r: 0.05 });
      b.ball('steel', 0.34, 0, 4.98, 10.45, BRASS, { flat: 0.8 });
      b.box('cloth', 1.6, 0.012, 9.6, 0.02, 0, 5.2, 0x8a2a32, { r: 0.003 });
      for (const q of [-1, 1]) for (const v of [2.5, 5.5, 8.5]) {
        b.tube('steel', [[q * (r.w / 2), 1.5, v], [q * (r.w / 2 - 0.16), 1.5, v], [q * (r.w / 2 - 0.16), 1.62, v]], 0.014, L.trim, { bend: 0.05 });
        b.cyl('glow', 0.05, 0.035, 0.12, q * (r.w / 2 - 0.16), 1.62, v, WARM, { k: 4 });
      }
    },
  },
  baths: {
    // The water moves: it is drawn with what does.
    not: (t) => t.kind === 'box' && t.v === 7.6,
    add: ({ b, r }) => {
      for (const q of [-1, 1]) {
        b.box('tile', 0.4, 0.45, 7.4, q * 4, 0, 7.6, 0xd8ece8, { r: 0.03 });
        b.box('tile', 8.4, 0.45, 0.4, 0, 0, 7.6 + q * 3.5, 0xd8ece8, { r: 0.03 });
        b.box('glow', 0.02, 0.03, 6.4, q * 3.78, 0.2, 7.6, 0x9af0ff, { k: 2.5 });
      }
      b.sheet('tile', -3.8, 3.8, 4.3, 10.9, 0.03, 1, 0x1f7a90);
      for (const [u, v] of [[-3.95, 4.15], [3.95, 4.15], [-3.95, 11.05], [3.95, 11.05]]) {
        b.cyl('tile', 0.3, 0.34, 0.6, u, 0, v, 0x2f8a94);
        b.ball('glow', 0.2, u, 0.76, v, 0xfff0d8, { k: 1.6 });
      }
      for (let i = 0; i < 3; i++) {
        b.box('wood', 0.5, 0.04, 0.4, 4.9 - 0.02 * i, 0.9 + i * 0.35, 0.2, 0xa8825c);
        for (let j = 0; j < 3; j++) b.cyl('cloth', 0.07, 0.07, 0.34, 4.75 + j * 0.16, 0.945 + i * 0.35, 0.2, [0xf4f6f4, 0x8fd0c8, 0xf0d8b8][(i + j) % 3], { rx: Math.PI / 2, n: 12 });
      }
    },
  },
};

/** The reactor, its tanks and machines (all of it instead of the plan's plain ones, at their places). */
function machineDeck(b: Pieces): void {
  const Z = 10.4, OR = 0xd0682a, GR = 0x5a636e;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    b.box('paint', 0.42, 0.01, 0.3, Math.cos(a) * 3.05, 0, Z + Math.sin(a) * 3.05, i % 2 ? 0xe0a828 : INK, { ry: -a + Math.PI / 2, r: 0 });
  }
  b.turned('steel', [[2.6, 0], [2.6, 0.16], [2.45, 0.2], [2.45, 0.42], [2.2, 0.52], [1.9, 0.56], [0, 0.56]], 0, 0, Z, 0x6a737e, { n: 56 });
  b.turned('steel', [[0, 5.2], [1.65, 5.2], [1.9, 5.35], [2.1, 5.6], [2.1, 6]], 0, 0, Z, 0x6a737e, { n: 56 });
  for (let i = 0; i < 8; i++) {
    const y = 0.95 + i * 0.55;
    b.ring('steel', 1.52, 0.12, 0, y, Z, i % 2 ? 0xc87038 : STEEL);
    if (i % 2) for (let k = 0; k < 24; k++) b.box('steel', 0.05, 0.28, 0.06, Math.cos(k * 0.2618) * 1.56, y - 0.14, Z + Math.sin(k * 0.2618) * 1.56, 0xc87038, { ry: -k * 0.2618, r: 0.005 });
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.3, x = Math.cos(a) * 1.85, z = Z + Math.sin(a) * 1.85;
    b.cyl('steel', 0.1, 0.1, 4.7, x, 0.52, z, STEEL);
    for (const y of [1, 2.9, 4.8]) b.ring('steel', 0.13, 0.035, x, y, z, BRASS);
    b.ring('glow', 0.12, 0.012, x, 2.2, z, 0x59e0ff, { k: 5 });
  }
  for (const v of [4, 7.2, 10.4, 13.6]) {
    b.turned('paint', [[0, 0.15], [0.7, 0.18], [1, 0.4], [1, 2.6], [0.75, 2.95], [0.3, 3.08], [0, 3.1]], -8.8, 0, v, 0x3f6a84, { n: 40 });
    for (const y of [0.6, 1.5, 2.4]) b.ring('steel', 1, 0.03, -8.8, y, v, STEEL);
    for (let k = 0; k < 4; k++) b.cyl('paint', 0.06, 0.09, 0.3, -8.8 + Math.cos(k * 1.57 + 0.78) * 0.75, 0, v + Math.sin(k * 1.57 + 0.78) * 0.75, INK);
    b.cyl('glow', 0.035, 0.035, 1.2, -7.78, 0.95, v + 0.3, 0x59e0ff, { k: 1.8 });
    b.cyl('glass', 0.06, 0.06, 1.5, -7.78, 0.8, v + 0.3, 0xffffff);
    b.tube('steel', [[-8.8, 3.05, v], [-8.8, 3.9, v], [-6.5, 3.9, v]], 0.13, BRASS, { bend: 0.35 });
    b.tube('paint', [[-7.9, 1.12, v - 0.3], [-6.5, 1.12, v - 0.3]], 0.1, OR);
    b.ring('paint', 0.17, 0.022, -7.3, 1.42, v - 0.3, 0xc02a2a);
    b.cyl('steel', 0.018, 0.018, 0.3, -7.3, 1.12, v - 0.3, STEEL);
  }
  // The pipe they run into, on its feet, and the way to the reactor.
  b.tube('paint', [[-6.5, 1.12, 3.7], [-6.5, 1.12, 13.9]], 0.17, OR);
  for (let v = 4.4; v < 13.9; v += 1.55) {
    b.box('paint', 0.3, 0.98, 0.3, -6.5, 0, v, GR);
    b.ring('steel', 0.19, 0.03, -6.5, 1.12, v + 0.6, STEEL, { rx: 0 });
  }
  b.tube('paint', [[-6.5, 1.12, Z], [-2.1, 1.12, Z]], 0.17, OR);
  for (const u of [-5.4, -4.2, -3]) b.box('paint', 0.28, 0.98, 0.3, u, 0, Z, GR);
  b.tube('steel', [[-6.5, 3.9, 2.6], [-6.5, 3.9, 14.6]], 0.2, STEEL);
  for (let v = 3; v < 14.6; v += 1.6) b.ring('steel', 0.22, 0.035, -6.5, 3.9, v, STEEL, { rx: 0 });
  b.tube('steel', [[-6.5, 3.9, Z], [-1.7, 3.9, Z]], 0.2, STEEL);
  [5, 8.8, 12.6].forEach((v, i) => {
    b.box('paint', 2.7, 2.08, 2.5, 8.85, 0.12, v, 0x3a4450, { r: 0.08 });
    b.box('steel', 2.8, 0.14, 2.6, 8.8, 0, v, INK);
    b.box('steel', 2.76, 0.05, 2.56, 8.84, 1.5, v, STEEL, { r: 0.01 });
    b.turned('steel', [[0.6, 0], [0.6, 0.5], [0.45, 0.7], [0.45, 1.2], [0.5, 1.25]], 8.85, 2.2, v, STEEL, { n: 32 });
    b.tube('steel', [[8.85, 3.3, v], [8.85, 4.7, v], [8.85, 4.7, v + 1.4]], 0.3, STEEL, { bend: 0.5 });
    b.cyl('steel', 0.56, 0.56, 0.08, 7.49, 0.97, v - 0.45, STEEL, { rz: Math.PI / 2 });
    b.cyl('paint', 0.47, 0.47, 0.09, 7.48, 0.965, v - 0.45, 0x101418, { rz: Math.PI / 2 });
    b.box('steel', 0.05, 0.62, 0.86, 7.48, 0.75, v + 0.62, INK, { r: 0.022 });
    for (let k = 0; k < 6; k++) b.box('glow', 0.01, 0.03, 0.2 + b.rnd() * 0.45, 7.45, 0.84 + k * 0.08, v + 0.55, k === 2 ? 0xffb060 : 0x4fe08a, { k: 1.8 });
    for (let k = 0; k < 5; k++) b.ball('glow', 0.022, 7.47, 1.72, v + 0.3 + k * 0.16, [0x4fe08a, 0x4fe08a, 0xffb060, 0x4fe08a, 0x59e0ff][(k + i) % 5], { k: 4 });
    for (let k = 0; k < 7; k++) b.box('paint', 0.03, 0.03, 0.9, 7.49, 1.66 + k * 0.05, v - 0.55, INK, { r: 0 });
  });
  // The desk they work at.
  b.box('paint', 4.6, 0.84, 0.86, 0, 0.06, 4.62, 0x3a4450, { r: 0.05 });
  b.box('paint', 4.4, 0.08, 0.7, 0, 0, 4.62, INK);
  b.box('paint', 4.7, 0.05, 0.9, 0, 0.9, 4.6, 0x22272f, { r: 0.02 });
  for (let i = 0; i < 90; i++) {
    const on = b.rnd() > 0.6;
    b.box(on ? 'glow' : 'paint', 0.05, 0.02, 0.035, -2.2 + (i % 30) * 0.152, 0.945, 4.25 + Math.floor(i / 30) * 0.13, on ? [0x59e0ff, 0xffb060, 0x4fe08a, 0xff5a4a][Math.floor(b.rnd() * 4)] : 0x8a929e, { r: 0.004, k: on ? 2 : 1 });
  }
  [0x2fb0d8, 0x3ac878, 0xe0a030].forEach((c, i) => {
    const u = (i - 1) * 1.5;
    b.box('steel', 1.3, 0.78, 0.05, u, 0.98, 4.8, INK, { r: 0.02 });
    b.box('glow', 1.2, 0.68, 0.01, u, 1.03, 4.77, c, { k: 0.1 });
    for (let k = 0; k < 18; k++) b.box('glow', 0.035, 0.08 + (0.5 + 0.5 * Math.sin(k * 0.7 + i * 2)) * 0.36, 0.01, u - 0.5 + k * 0.058, 1.1, 4.76, c, { k: 1.4 });
  });
}

/** The doors of the homes and Edda's trees come and go: each is a part of its own (`door0`, `tree`). */
function homesAndTrees(k: RoomBuild): void {
  const { b, r, L } = k;
  if (r.homes) HOMES.filter((h) => h.hall === r.id).forEach((h) => {
    const { q, v } = homeAt(h), u = q * HALLWAY.half;
    // The frame stays when the door is open.
    for (const e of [-1, 1]) b.box('wood', 0.24, 2.36, 0.1, u + q * 0.05, 0, v + e * (HALLWAY.door / 2 + 0.05), L.overC, { r: 0.02 });
    b.box('wood', 0.26, 0.12, HALLWAY.door + 0.3, u + q * 0.05, 2.34, v, L.overC, { r: 0.02 });
    b.tube('steel', [[u, 1.85, v + 0.95], [u - q * 0.16, 1.85, v + 0.95], [u - q * 0.16, 1.95, v + 0.95]], 0.012, L.trim, { bend: 0.05 });
    b.cyl('glow', 0.05, 0.035, 0.12, u - q * 0.16, 1.95, v + 0.95, WARM, { k: 4 });
    b.sub = `door${HOMES.indexOf(h)}`;
    b.box('wood', 0.09, 2.3, HALLWAY.door, u, 0.01, v, h.door, { r: 0.012 });
    for (const [y, t] of [[0.25, 0.75], [1.2, 0.9]]) for (const e of [-1, 1]) b.box('wood', 0.13, t, HALLWAY.door / 2 - 0.2, u, y, v + e * (HALLWAY.door / 4 - 0.02), new THREE.Color(h.door).multiplyScalar(0.72).getHex(), { r: 0.02 });
    b.ball('steel', 0.045, u - q * 0.1, 1.05, v + 0.52, L.trim);
    b.box('steel', 0.012, 0.16, 0.26, u - q * 0.075, 1.72, v, L.trim);
    b.sub = '';
  });
  for (const t of r.things) if (t.kind === 'tree') {
    b.sub = 'tree';
    tree(b, t.u, t.v);
    b.sub = '';
  }
}

export function buildRoom(id: RoomId): Made {
  const r = ROOMS.find((x) => x.id === id)!, k = new RoomBuild(r), own = OWN[id], L = k.L, S = { wood: L.wood, trim: L.trim, seat: L.seat, tops: L.tops };
  shell(k);
  for (const t of r.things) if (!own?.not?.(t)) furnish(k.b, t, S);
  own?.add?.(k);
  homesAndTrees(k);
  if (id === 'machine') for (const v of [10.4]) k.lamp(0, 2.9, v, 0x59c0ff, 16, { neon: 0x59c0ff, np: 16, range: 9 });
  // Those that throw shadows first: the picture of a shadow goes by a lamp's number.
  k.lamps.sort((p, q) => Number(!!q.shadow) - Number(!!p.shadow));
  return { id, parts: k.b.done(), lamps: k.lamps.slice(0, LAMPS) };
}
