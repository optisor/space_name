import { HALLWAY, homeAt, HOMES } from './homes';

/**
 * The station you walk in (station design): one round street with rooms left and right, all as data. Along the street is
 * x in m from the bay's door; `near` rooms lie on the bay's side, `far` ones across from it. Inside a room u runs along
 * the street from the middle of its door and v away from the street. What stands on the street has u from its own place
 * and v from the wall behind it.
 */
export type Side = 'near' | 'far';
export type RoomId = 'trade' | 'workshop' | 'bar' | 'clinic' | 'room' | 'homes1' | 'homes2' | 'gardens' | 'store' | 'school' | 'machine' | 'council' | 'library' | 'theatre' | 'baths' | 'simulator';
/** Which way a seat or a shelf faces: to the street, away from it, or along it. */
export type Face = 'out' | 'in' | 'left' | 'right';

/** One thing that stands there; `c`: its colour, `y`: how high above the floor. */
export type Stand = { u: number; v: number; c?: number; y?: number } & (
  | { kind: 'counter'; w: number; d?: number; h?: number; top?: number }
  | { kind: 'box'; w: number; d: number; h: number; soft?: boolean; glow?: boolean }
  | { kind: 'table'; r: number; h?: number }
  | { kind: 'stool' } | { kind: 'chair' | 'sofa' | 'bench'; face: Face; w?: number }
  | { kind: 'bed'; w: number; d: number }
  | { kind: 'plant'; tall?: boolean } | { kind: 'crate' } | { kind: 'shelf'; w: number; face: Face; goods: 'crates' | 'bottles' | 'tools' | 'medicine' | 'books' }
  | { kind: 'rug'; w: number; d: number } | { kind: 'ores'; w: number } | { kind: 'lamp' } | { kind: 'stall'; w: number; goods: 'fruit' | 'noodles' }
  | { kind: 'ball'; r: number; /** Flat, as a picture on a wall; or a rough stone. */ look?: 'flat' | 'rough' } | { kind: 'cyl'; r: number; h: number; glow?: boolean }
  | { kind: 'crop'; w: number; d: number; sort: 'cabbage' | 'tomato' | 'beans' | 'corn' | 'melon' }
  /** Edda's tree, in the gardens or (its story) at the school. */
  | { kind: 'tree'; at: 'gardens' | 'school' }
  /** The station itself, small and in light. */
  | { kind: 'ring'; r: number });

export interface RoomData {
  id: RoomId;
  name: string;
  /** Where its door is on the street, m from the bay's; and which side. */
  s: number;
  side: Side;
  w: number;
  d: number;
  h: number;
  /** The colour of its sign, its lower walls and the light that falls out of its door. */
  colour: number;
  light: number;
  /** A window in the back wall, from u to u. */
  window?: readonly [number, number];
  /** A hall of homes: no place the signs tell of. */
  homes?: true;
  things: Stand[];
}

export const RING = { r: 46, wide: 8, high: 4, wall: 0.4, door: 2.6, doorHigh: 2.9 } as const;
const WOOD = 0x6a4028, BRASS = 0xc8a040, RED = 0x94464a, BLUE = 0x35597a, STEEL = 0x474e5a, WHITE = 0xe6edf3, MINT = 0x7fc8c0;

const DARK = 0x2d333c, GREY = 0x8a929e, LEAF = 0x4c8a4a, WARM = 0xffd9a0;
const box = (u: number, v: number, w: number, d: number, h: number, c: number, y = 0, glow = false): Stand => ({ kind: 'box', u, v, w, d, h, c, ...(y ? { y, soft: true } : {}), ...(glow ? { glow } : {}) });
/** Where the pupils sit; where the glass cases of the library stand, and the seats of the theatre. */
export const DESKS: readonly (readonly [number, number])[] = Array.from({ length: 9 }, (_, i) => [-3.6 + (i % 3) * 2.6, 4.5 + Math.floor(i / 3) * 1.6] as const);
export const CASES = [1.9, 3.9, 5.9, 7.9] as const;
export const SEATS: readonly (readonly [number, number])[] = Array.from({ length: 18 }, (_, i) => [-4 + (i % 6) * 1.6 + (i % 6 > 2 ? 0.5 : -0.5), 3.4 + Math.floor(i / 6) * 1.7] as const);

/** A raised bed of something that grows, under its lamp. */
const plot = (u: number, v: number, w: number, sort: 'cabbage' | 'tomato' | 'corn' | 'beans' | 'melon'): Stand[] => [
  box(u, v, w, 1.5, 0.58, 0x8a5a3a), { kind: 'crop', u, v, y: 0.58, w: w - 0.4, d: 1.1, sort }, box(u, v, w - 0.3, 0.12, 0.06, 0xffc8f0, 2.75, true), box(u - w / 2 + 0.1, v, 0.05, 0.05, 2.3, STEEL, 0.51), box(u + w / 2 - 0.1, v, 0.05, 0.05, 2.3, STEEL, 0.51),
];
/** A high rack with crates on three of its floors. */
const rack = (u: number, v: number, w: number): Stand[] => {
  const n = Math.round(w / 1.9), k = Math.floor(w / 1.05);
  return [
    box(u, v, w, 1.1, 0.27, GREY), ...[1.2, 2.35, 3.5].map((y) => box(u, v, w, 1.1, 0.07, GREY, y)), ...Array.from({ length: n + 1 }, (_, i) => box(u - w / 2 + (i * w) / n, v, 0.09, 1.12, 3.5, 0xb8642c, 0.51)),
    ...[0.52, 1.27, 2.42].flatMap((y, l) => Array.from({ length: k }, (_, i) => i).filter((i) => (i * 7 + l * 5 + Math.round(u)) % 6).map((i) => box(u - w / 2 + 0.6 + i * 1.03, v, 0.8, 0.8, 0.5 + ((i * 3 + l) % 4) * 0.09, [0xb8642c, 0x5f7d95, 0x8a7a3c, 0x5d6b45, GREY][(i + l * 2) % 5], y))),
  ];
};
/** A bin of ore. */
const heap = (u: number, v: number, c: number): Stand[] => [box(u, v, 1.7, 1.5, 0.7, STEEL), ...Array.from({ length: 16 }, (_, i): Stand => ({ kind: 'ball', look: 'rough', u: u - 0.55 + (i % 4) * 0.36, v: v - 0.48 + Math.floor(i / 4) * 0.32, y: 0.72 + ((i * 5) % 3) * 0.09, r: 0.24, c }))];

/** A hall of homes: its walls with a door to each, and what stands in them. */
function hall(id: 'homes1' | 'homes2'): Stand[] {
  const H = HALLWAY, out: Stand[] = [{ kind: 'rug', u: 0, v: 10.2, w: 1.8, d: 18, c: 0x7a4a3a }, box(0, 21.1, 2.4, 0.14, 2.5, GREY), box(0, 21.02, 0.05, 0.05, 2.4, DARK, 0.02), box(0, 21.02, 1.4, 0.05, 0.12, 0xffd9a0, 2.62, true)];
  const wall = 0xb8b6b1, mids = [0, 1, 2, 3].map((i) => H.start + H.each * (i + 0.5));
  for (const q of [-1, 1]) {
    let from = 0.02;
    for (const m of [...mids, Infinity]) {
      const to = Math.min(m - H.door / 2, H.d - 0.02);
      out.push(box(q * H.half, (from + to) / 2, 0.2, to - from, 3.4, wall));
      if (m < H.d) out.push(box(q * H.half, m, 0.2, H.door, 1.1, wall, 2.3), box(q * (H.half - 0.11), m, 0.03, H.door + 0.24, 0.12, GREY, 2.3), box(q * (H.half - 0.13), m + 1, 0.06, 0.16, 0.22, 0xffd9a0, 1.8, true));
      from = m + H.door / 2;
    }
    for (const i of [1, 2, 3]) out.push(box(q * (H.half + 0.1 + H.deep / 2), H.start + H.each * i, H.deep - 0.04, 0.2, 3.4, wall));
    for (const i of [0, 1, 2]) out.push({ kind: 'plant', u: q * 2.1, v: H.start + H.each * (i + 1) });
  }
  for (const home of HOMES.filter((k) => k.hall === id && k.who)) {
    const { q, v } = homeAt(home), u = (a: number) => q * (H.half + 0.1 + a), k = home.keep;
    out.push({ kind: 'rug', u: u(2), v, w: 2, d: 2.2, c: home.rug }, { kind: 'bed', u: u(4.25), v: v - 1.2, w: 1.3, d: 2.2, c: home.door }, { kind: 'table', u: u(4.1), v: v + 1.5, r: 0.5, c: WOOD }, { kind: 'chair', u: u(3.05), v: v + 1.5, face: q > 0 ? 'right' : 'left', c: home.rug });
    out.push({ kind: 'shelf', u: u(1.3), v: v + 2.22, w: 2, face: 'out', goods: 'books' }, { kind: 'lamp', u: u(0.5), v: v - 2.1 });
    out.push(k.shape === 'ball' ? { kind: 'ball', u: u(4.1), v: v + 1.5, y: 0.97, r: 0.16, c: k.c } : box(u(4.1), v + 1.5, k.shape === 'tall' ? 0.12 : 0.34, k.shape === 'tall' ? 0.12 : 0.26, k.shape === 'tall' ? 0.36 : 0.14, k.c, 0.82));
  }
  return out;
}

export const ROOMS: readonly RoomData[] = [
  {
    id: 'trade', name: 'Trade', s: 16, side: 'far', w: 13, d: 11.5, h: 4.7, colour: 0xb8642c, light: 0xffd9a0,
    things: [
      { kind: 'counter', u: 0, v: 7.4, w: 7, d: 0.9, c: 0xb8642c, top: 0x3a414c },
      { kind: 'ores', u: 1.9, v: 7.4, w: 2.4 },
      { kind: 'box', u: -2.4, v: 7.4, y: 1.08, w: 0.6, d: 0.5, h: 0.12, c: BRASS, soft: true }, { kind: 'box', u: -2.4, v: 7.4, y: 1.2, w: 0.08, d: 0.08, h: 0.5, c: STEEL, soft: true },
      { kind: 'shelf', u: -3.4, v: 11, w: 4.6, face: 'out', goods: 'crates' }, { kind: 'shelf', u: 3.4, v: 11, w: 4.6, face: 'out', goods: 'crates' },
      { kind: 'crate', u: -5.8, v: 9.6, c: 0x5f7d95 }, { kind: 'crate', u: -5.8, v: 9.6, y: 0.92, c: 0x8a7a3c }, { kind: 'crate', u: 5.8, v: 9.6, c: 0xb8642c }, { kind: 'plant', u: 5.9, v: 0.7 }, { kind: 'plant', u: 5.9, v: 6.6 },
    ],
  },
  {
    // Straight across from the bay's door (simulator design); its seats and screens are models of their own.
    id: 'simulator', name: 'Simulator', s: -1, side: 'far', w: 13, d: 10, h: 4.2, colour: 0x4fb0c8, light: 0xcfe6ff,
    things: [box(0, 9.94, 4.4, 0.06, 0.1, 0x59d8ff, 3.1, true), { kind: 'bench', u: -5.9, v: 1.5, w: 2, face: 'right', c: BLUE }, { kind: 'plant', u: 5.9, v: 0.7, tall: true }],
  },
  {
    id: 'workshop', name: 'Workshop', s: -20, side: 'far', w: 17, d: 12, h: 4.6, colour: 0x8a7a3c, light: 0xffe2b0,
    things: [
      { kind: 'counter', u: 0, v: 9.2, w: 5.4, d: 1, h: 0.95, c: STEEL, top: BRASS },
      { kind: 'box', u: -1.6, v: 9.2, y: 0.95, w: 0.5, d: 0.4, h: 0.35, c: 0xb8642c, soft: true }, { kind: 'box', u: 1.4, v: 9.2, y: 0.95, w: 0.9, d: 0.3, h: 0.1, c: 0x8a929e, soft: true },
      { kind: 'shelf', u: 0, v: 11.6, w: 7, face: 'out', goods: 'tools' },
      { kind: 'crate', u: -7.7, v: 10.8, c: 0x5f7d95 }, { kind: 'crate', u: -6.7, v: 11.1, c: 0xb8642c }, { kind: 'crate', u: 7.6, v: 11.4, c: 0x8a7a3c },
    ],
  },
  {
    id: 'bar', name: 'Bar', s: 62, side: 'near', w: 18, d: 12, h: 3.8, colour: 0x2a6a7a, light: 0xffcf96, window: [-8.2, 8.2],
    things: [
      { kind: 'counter', u: -3.4, v: 8, w: 8, d: 0.8, h: 1.05, c: WOOD, top: BRASS },
      { kind: 'box', u: 1.08, v: 9.5, w: 0.8, d: 3.8, h: 1.05, c: WOOD }, { kind: 'box', u: 1.08, v: 9.5, y: 1.05, w: 0.9, d: 3.8, h: 0.07, c: BRASS, soft: true },
      { kind: 'shelf', u: -3.8, v: 11.5, w: 7, face: 'out', goods: 'bottles' },
      ...[-6.6, -5.2, -3.8, -2.4, -1].map((u): Stand => ({ kind: 'stool', u, v: 7.05, c: RED })),
      { kind: 'table', u: 5.4, v: 2.9, r: 0.65, c: WOOD }, { kind: 'chair', u: 4.2, v: 2.9, face: 'right', c: RED }, { kind: 'chair', u: 6.6, v: 2.9, face: 'left', c: RED },
      { kind: 'table', u: 5.4, v: 6.3, r: 0.65, c: WOOD }, { kind: 'chair', u: 4.2, v: 6.3, face: 'right', c: RED }, { kind: 'chair', u: 6.6, v: 6.3, face: 'left', c: RED },
      { kind: 'table', u: -5.6, v: 2.9, r: 0.65, c: WOOD }, { kind: 'chair', u: -6.8, v: 2.9, face: 'right', c: BLUE }, { kind: 'chair', u: -4.4, v: 2.9, face: 'left', c: BLUE },
      { kind: 'sofa', u: 5.4, v: 11.2, w: 4, face: 'out', c: 0x6d5a80 }, { kind: 'table', u: 5.4, v: 9.6, r: 0.5, h: 0.45, c: WOOD },
      { kind: 'plant', u: 8.3, v: 11.2, tall: true }, { kind: 'plant', u: -8.3, v: 0.7, tall: true }, { kind: 'lamp', u: 8.3, v: 0.7 },
    ],
  },
  {
    id: 'clinic', name: 'Clinic', s: -54, side: 'near', w: 13, d: 8, h: 3.6, colour: 0x7fc8c0, light: 0xf2fbff, window: [0.4, 5.9],
    things: [
      { kind: 'bed', u: 3.2, v: 5.9, w: 1.1, d: 2.3, c: MINT }, { kind: 'bed', u: 5.4, v: 5.9, w: 1.1, d: 2.3, c: MINT },
      { kind: 'box', u: 4.3, v: 6.8, w: 0.5, d: 0.5, h: 0.7, c: WHITE }, { kind: 'box', u: 4.3, v: 6.8, y: 0.7, w: 0.34, d: 0.06, h: 0.3, c: 0x7ff3ff, glow: true, soft: true },
      { kind: 'counter', u: -2.6, v: 5, w: 2.8, d: 0.8, h: 0.95, c: WHITE, top: MINT }, { kind: 'box', u: -3.3, v: 5.05, y: 0.95, w: 0.7, d: 0.07, h: 0.42, c: 0x1f6f86, glow: true, soft: true },
      { kind: 'shelf', u: -2.6, v: 7.5, w: 3.6, face: 'out', goods: 'medicine' },
      { kind: 'bench', u: -5.9, v: 2.2, w: 2.4, face: 'right', c: MINT }, { kind: 'plant', u: -6, v: 0.6 }, { kind: 'plant', u: 6, v: 0.7, tall: true },
    ],
  },
  {
    id: 'room', name: 'Your room', s: -84, side: 'near', w: 7.6, d: 6.6, h: 3.2, colour: 0x6d5a80, light: 0xffd9a0, window: [-3, 3],
    things: [
      { kind: 'rug', u: 0.4, v: 3.2, w: 3.2, d: 2.6, c: 0x7a4a3a },
      { kind: 'bed', u: -2.9, v: 4.9, w: 1.3, d: 2.3, c: BLUE }, { kind: 'box', u: -1.8, v: 6.1, w: 0.5, d: 0.5, h: 0.55, c: WOOD }, { kind: 'lamp', u: -0.6, v: 6.1 },
      { kind: 'box', u: 1.9, v: 6, w: 2.4, d: 0.8, h: 0.76, c: WOOD }, { kind: 'chair', u: 1.9, v: 5.1, face: 'in', c: 0x5d6b45 },
      { kind: 'shelf', u: -2.6, v: 0.3, w: 2, face: 'in', goods: 'books' }, { kind: 'plant', u: 3.3, v: 4.6 },
    ],
  },
  { id: 'homes1', name: 'Homes 1–60', s: 100, side: 'far', w: HALLWAY.w, d: HALLWAY.d, h: 3.4, colour: 0x5d6b45, light: WARM, homes: true, things: hall('homes1') },
  { id: 'homes2', name: 'Homes 61–120', s: -112, side: 'far', w: HALLWAY.w, d: HALLWAY.d, h: 3.4, colour: 0x5d6b45, light: WARM, homes: true, things: hall('homes2') },
  {
    id: 'gardens', name: 'Gardens', s: 38, side: 'far', w: 25, d: 17, h: 5.4, colour: LEAF, light: 0xfff0d8, window: [2, 12],
    things: [
      ...([[-8.2, 3.2, 'cabbage'], [-8.2, 6.6, 'tomato'], [-8.2, 10, 'corn'], [-8.2, 13.4, 'cabbage'], [8.2, 3.2, 'melon'], [8.2, 6.6, 'tomato'], [8.2, 10.4, 'beans']] as const).flatMap(([u, v, k]) => plot(u, v, 6.4, k)),
      ...plot(-1.2, 13.4, 4.5, 'corn'), { kind: 'tree', at: 'gardens', u: 7.5, v: 14.4 }, { kind: 'bench', u: 3.6, v: 14.6, w: 2, face: 'right', c: 0x8a5a3a },
      { kind: 'cyl', u: -11.5, v: 15.9, r: 0.75, h: 2.4, c: 0x35597a }, { kind: 'cyl', u: -9.8, v: 15.9, r: 0.75, h: 2.4, c: 0x35597a }, { kind: 'plant', u: 3.4, v: 1, tall: true },
      // The table with the baskets.
      box(0, 9.3, 2.2, 0.9, 0.8, 0x8a5a3a), { kind: 'crop', u: -0.4, v: 9.3, y: 0.8, w: 1.2, d: 0.6, sort: 'melon' }, box(0.7, 9.3, 0.6, 0.5, 0.26, 0xc79a4a, 0.8),
    ],
  },
  {
    id: 'store', name: 'Storehouse', s: -41, side: 'far', w: 18, d: 15, h: 5.2, colour: 0xb8642c, light: 0xffe2b0,
    things: [
      ...rack(-5.3, 14.2, 6.4), ...rack(1.6, 14.2, 6), ...rack(-6, 10.4, 5), ...([[13.6, 0xc0704a], [11.3, 0xe08a4a], [9, 0xe8eef2], [6.7, 0xffd24a]] as const).flatMap(([v, c]) => heap(7.6, v, c)),
      { kind: 'counter', u: -4.6, v: 4, w: 3.6, d: 0.9, c: 0xb8642c, top: DARK }, box(-5.4, 4, 0.7, 0.07, 0.45, 0x1f6f86, 1.08, true),
      box(1.6, 8.6, 2.4, 2.4, 0.12, BRASS), box(1.6, 8.6, 2.1, 2.1, 0.05, DARK, 0.52 - 0.4), box(1.6, 9.98, 0.12, 0.12, 1.5, STEEL), box(1.6, 9.95, 0.9, 0.08, 0.45, 0x1f6f86, 1.5, true),
      { kind: 'crate', u: -8.2, v: 2.6, c: 0x8a7a3c }, { kind: 'crate', u: -8.2, v: 3.7, c: 0x5f7d95 },
    ],
  },
  {
    id: 'school', name: 'School', s: 80, side: 'far', w: 16, d: 11, h: 4.6, colour: 0xb0803a, light: 0xfff0d0, window: [-7.4, -3],
    things: [
      { kind: 'rug', u: 4.6, v: 3, w: 4.4, d: 3.2, c: BLUE }, box(1.8, 10.94, 7.6, 0.08, 1.7, 0x24443a, 1.1), box(1.8, 10.86, 7.9, 0.12, 0.08, WOOD, 1.02), box(1.8, 10.9, 7.9, 0.06, 0.08, WOOD, 2.8),
      ...([[-1, 0xc0704a, 0.34], [0.4, 0x8fc4ff, 0.46], [2, 0xe8d8a8, 0.28], [3.6, 0xd9a27e, 0.52], [4.9, 0x9aa4b0, 0.2]] as const).map(([u, c, r]): Stand => ({ kind: 'ball', look: 'flat', u, v: 10.87, y: 1.95, r, c })),
      ...DESKS.flatMap(([u, v], i): Stand[] => [box(u, v + 0.6, 1.2, 0.5, 0.61, 0xc79a4a), { kind: 'chair', u, v, face: 'in', c: [RED, BLUE, 0x5d6b45][i % 3] }, box(u + 0.1, v + 0.6, 0.3, 0.22, 0.02, 0xf0ead8, 0.61)]),
      ...([[-5, 3, 0.5, 0xc0704a], [-2.4, 4.2, 0.34, 0x8fc4ff], [0.4, 3.2, 0.62, 0xe8c890], [3.4, 4.4, 0.28, 0x9aa4b0], [5.6, 3.2, 0.42, 0x7fc8c0]] as const).flatMap(([u, v, r, c]): Stand[] => [{ kind: 'ball', u, v, y: 3.4, r, c }, box(u, v, 0.015, 0.015, 1.2, STEEL, 3.4)]),
      { kind: 'shelf', u: 7.7, v: 6, w: 4, face: 'left', goods: 'books' }, { kind: 'plant', u: -7.2, v: 0.9, tall: true }, { kind: 'tree', at: 'school', u: -6.4, v: 9.4 },
    ],
  },
  {
    id: 'machine', name: 'Machine deck', s: -72, side: 'far', w: 21, d: 16, h: 6, colour: BRASS, light: WARM,
    things: [
      { kind: 'cyl', u: 0, v: 10.4, r: 2.6, h: 0.5, c: DARK }, { kind: 'cyl', u: 0, v: 10.4, y: 0.51, r: 1.5, h: 4.6, c: 0x2f6f8f, glow: true }, ...[0.6, 2.6, 4.6].map((y): Stand => ({ kind: 'cyl', u: 0, v: 10.4, y, r: 1.9, h: 0.5, c: GREY })),
      ...Array.from({ length: 6 }, (_, i): Stand => ({ kind: 'cyl', u: Math.cos(i * 1.047) * 1.8, v: 10.4 + Math.sin(i * 1.047) * 1.8, y: 0.51, r: 0.12, h: 4.6, c: BRASS })),
      ...[4, 7.2, 10.4, 13.6].flatMap((v): Stand[] => [{ kind: 'cyl', u: -8.8, v, r: 1, h: 2.6, c: 0x5f7d95 }, { kind: 'cyl', u: -8.8, v, y: 2.6, r: 0.5, h: 0.5, c: BRASS }, box(-7.2, v, 1.4, 0.25, 0.25, 0xb8642c, 1)]),
      box(-6.5, 8.8, 0.3, 10.2, 1.3, 0xb8642c), box(-4.2, 10.4, 4.2, 0.35, 0.35, 0xb8642c, 0.95),
      ...[5, 8.8, 12.6].flatMap((v, i): Stand[] => [box(8.8, v, 2.8, 2.6, 2.2, STEEL), box(7.37, v, 0.05, 1.6, 0.9, [0x35d07a, 0x35d07a, 0xffb060][i], 0.9, true), { kind: 'cyl', u: 8.8, v, y: 2.2, r: 0.55, h: 1.2, c: GREY }]),
      { kind: 'counter', u: 0, v: 4.6, w: 4.6, d: 0.9, h: 0.95, c: STEEL, top: DARK }, ...[0x1f6f86, 0x2a7a4a, 0x86601f].map((c, i) => box((i - 1) * 1.5, 4.75, 1.2, 0.07, 0.6, c, 1.02, true)),
    ],
  },
  {
    id: 'council', name: 'Council', s: 118, side: 'near', w: 15, d: 11, h: 4.8, colour: RED, light: 0xffe8c8, window: [-7, 1.4],
    things: [
      { kind: 'rug', u: -1, v: 5.6, w: 9, d: 5, c: 0x7a3a40 }, box(-1, 5.6, 5.6, 1.9, 0.84, WOOD), { kind: 'ring', u: -1, v: 5.6, y: 1.8, r: 1, c: 0x7ff3ff },
      ...[-3, -1.6, -0.4, 1].flatMap((u): Stand[] => [{ kind: 'chair', u, v: 4.2, face: 'in', c: RED }, { kind: 'chair', u, v: 7, face: 'out', c: RED }]),
      box(4.6, 10.94, 4.6, 0.08, 2.4, DARK, 0.9), ...[0, 1, 2, 3].flatMap((i) => [box(3.2, 10.87, 1.2, 0.05, 0.4, [LEAF, BLUE, BRASS, RED][i], 2.75 - i * 0.54, true), box(5.2, 10.87, 2.4, 0.05, 0.12, 0x9aa7bd, 2.89 - i * 0.54, true)]),
      { kind: 'plant', u: 6.8, v: 0.8, tall: true }, { kind: 'plant', u: -6.8, v: 0.8, tall: true },
    ],
  },
  {
    id: 'library', name: 'Library', s: -128, side: 'near', w: 14, d: 11, h: 4.4, colour: BLUE, light: 0xffdca8,
    things: [
      { kind: 'rug', u: 0, v: 5.4, w: 6, d: 4.6, c: 0x7a4a3a }, ...[-4.6, 4.6].map((u): Stand => ({ kind: 'shelf', u, v: 10.7, w: 4.3, face: 'out', goods: 'books' })), ...[2.4, 5.4, 8.4].map((v): Stand => ({ kind: 'shelf', u: -6.7, v, w: 2.6, face: 'right', goods: 'books' })),
      ...[-1.6, 1.9].flatMap((u): Stand[] => [{ kind: 'table', u, v: 5.4, r: 0.8, c: WOOD }, { kind: 'chair', u: u - 1.2, v: 5.4, face: 'right', c: 0x5d6b45 }, { kind: 'chair', u: u + 1.2, v: 5.4, face: 'left', c: 0x5d6b45 }]),
      { kind: 'lamp', u: -3.8, v: 9 }, { kind: 'lamp', u: 3.4, v: 9 },
      ...CASES.flatMap((v) => [box(6.3, v, 1, 1.3, 0.95, WOOD), box(6.3, v, 0.8, 1.1, 0.03, 0xfff1d8, 0.95, true), box(6.3, v, 0.9, 1.2, 0.03, 0xa9dcd6, 1.6), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box(6.3 + a * 0.43, v + b * 0.58, 0.03, 0.03, 0.62, BRASS, 0.98)))]),
    ],
  },
  {
    id: 'theatre', name: 'Theatre', s: -105, side: 'near', w: 18, d: 14, h: 5.4, colour: RED, light: 0xffcf96,
    things: [
      box(0, 12.1, 13.6, 3.4, 0.7, WOOD), box(0, 13.9, 12, 0.1, 4.2, 0x7a2a34, 0.7), ...Array.from({ length: 12 }, (_, i) => box(-5.5 + i, 13.75, 0.42, 0.2, 4.2, RED, 0.7)), box(-6.3, 12.4, 1.1, 2.6, 4.2, RED, 0.7), box(6.3, 12.4, 1.1, 2.6, 4.2, RED, 0.7), box(0, 10.38, 11, 0.06, 0.1, WARM, 0.6, true),
      ...SEATS.map(([u, v]): Stand => ({ kind: 'chair', u, v, face: 'in', c: 0x7a2a34 })),
    ],
  },
  {
    id: 'baths', name: 'Baths', s: 136, side: 'near', w: 13, d: 13, h: 4.6, colour: MINT, light: 0xf2fbff, window: [-6, 6],
    things: [
      box(0, 7.6, 8.4, 7.4, 0.45, WHITE), box(0, 7.6, 7.6, 6.6, 0.05, 0x3fb8d8, 0.51, true), ...Array.from({ length: 5 }, (_, i) => box(-3 + i * 1.5, 7.6, 0.06, 6.4, 0.02, 0xbfeeff, 0.55, true)),
      { kind: 'bench', u: -6.1, v: 5, w: 3, face: 'right', c: MINT }, { kind: 'bench', u: -6.1, v: 9, w: 3, face: 'right', c: MINT }, { kind: 'plant', u: 5.9, v: 1, tall: true }, { kind: 'plant', u: 5.9, v: 12.3, tall: true }, { kind: 'plant', u: -5.9, v: 12.3, tall: true },
    ],
  },
];

/** What stands along the street: v from the wall behind it. */
export const STREET: readonly (Stand & { side: Side })[] = [
  { kind: 'stall', side: 'near', u: 41, v: 1, w: 3, goods: 'fruit', c: 0x5d8a4a }, { kind: 'stall', side: 'far', u: -57, v: 1, w: 3.4, goods: 'noodles', c: 0x94464a },
  ...([[27, 'far'], [49, 'near'], [50, 'far'], [70, 'far'], [90, 'near'], [108, 'near'], [130, 'far'], [-33.5, 'near'], [-49, 'far'], [-66, 'near'], [-80, 'far'], [-94, 'near'], [-103, 'far'], [-122, 'far'], [-138, 'near']] as const)
    .map(([u, side]): Stand & { side: Side } => ({ kind: 'bench', side, u, v: 0.45, w: 2.4, face: 'in', c: 0x8a5a3a })),
  ...([[6, 'far'], [-6, 'far'], [4.4, 'near'], [-4.4, 'near'], [25, 'far'], [29.2, 'far'], [44, 'near'], [51.4, 'near'], [48, 'far'], [68, 'far'], [88, 'near'], [106, 'near'], [128, 'far'], [-31, 'near'], [-46.6, 'far'], [-64, 'near'], [-78, 'far'], [-92, 'near'], [-100.8, 'far'], [-120, 'far'], [-136, 'near'], [138, 'near'], [122, 'far'], [96, 'near']] as const)
    .map(([u, side], i): Stand & { side: Side } => ({ kind: 'plant', side, u, v: 0.5, tall: i % 3 === 0 })),
];

/** The maps on the street's walls: one across from the bay's door, right of the simulator's, one half round. */
export const MAPS: readonly { s: number; side: Side }[] = [{ s: 3.7, side: 'far' }, { s: 142, side: 'far' }];
/** Signs over the middle of the street, that point both ways. */
export const HANGING: readonly number[] = [9, -10, 46, 72, -46, -72, 108, -100];
