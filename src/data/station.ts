/**
 * The station you walk in (station design): one round street with rooms left and right, all as data. Along the street is
 * x in m from the bay's door; `near` rooms lie on the bay's side, `far` ones across from it. Inside a room u runs along
 * the street from the middle of its door and v away from the street. What stands on the street has u from its own place
 * and v from the wall behind it.
 */
export type Side = 'near' | 'far';
export type RoomId = 'trade' | 'workshop' | 'bar' | 'clinic' | 'room' | 'homes1' | 'homes2';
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
  | { kind: 'rug'; w: number; d: number } | { kind: 'ores'; w: number } | { kind: 'lamp' } | { kind: 'stall'; w: number; goods: 'fruit' | 'noodles' });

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
  /** The way to people's homes: they go in, you don't. */
  gate?: number;
  things: Stand[];
}

export const RING = { r: 46, wide: 8, high: 4, wall: 0.4, door: 2.6, doorHigh: 2.9 } as const;
const WOOD = 0x6a4028, BRASS = 0xc8a040, RED = 0x94464a, BLUE = 0x35597a, STEEL = 0x474e5a, WHITE = 0xe6edf3, MINT = 0x7fc8c0;

export const ROOMS: readonly RoomData[] = [
  {
    id: 'trade', name: 'Trade', s: 16, side: 'far', w: 13, d: 8.5, h: 4, colour: 0xb8642c, light: 0xffd9a0,
    things: [
      { kind: 'counter', u: 0, v: 4.4, w: 7, d: 0.9, c: 0xb8642c, top: 0x3a414c },
      { kind: 'ores', u: 1.9, v: 4.4, w: 2.4 },
      { kind: 'box', u: -2.4, v: 4.4, y: 1.08, w: 0.6, d: 0.5, h: 0.12, c: BRASS, soft: true }, { kind: 'box', u: -2.4, v: 4.4, y: 1.2, w: 0.08, d: 0.08, h: 0.5, c: STEEL, soft: true },
      { kind: 'shelf', u: -3.4, v: 8, w: 4.6, face: 'out', goods: 'crates' }, { kind: 'shelf', u: 3.4, v: 8, w: 4.6, face: 'out', goods: 'crates' },
      { kind: 'crate', u: -5.7, v: 1.2, c: 0x5f7d95 }, { kind: 'crate', u: -5.7, v: 2.3, c: 0xb8642c }, { kind: 'crate', u: -5.7, v: 1.7, y: 0.92, c: 0x8a7a3c },
      { kind: 'crate', u: 5.8, v: 1.1, c: 0x8a7a3c }, { kind: 'crate', u: 5.8, v: 2.2, c: 0x5f7d95 }, { kind: 'plant', u: 5.9, v: 3.4 },
    ],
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
      { kind: 'bed', u: -2.9, v: 4.9, w: 1.3, d: 2.3, c: BLUE }, { kind: 'box', u: -1.8, v: 6.1, w: 0.5, d: 0.5, h: 0.55, c: WOOD }, { kind: 'lamp', u: -3.4, v: 3.2 },
      { kind: 'box', u: 1.9, v: 6, w: 2.4, d: 0.8, h: 0.76, c: WOOD }, { kind: 'chair', u: 1.9, v: 5.1, face: 'in', c: 0x5d6b45 },
      { kind: 'shelf', u: -2.6, v: 0.3, w: 2, face: 'in', goods: 'books' }, { kind: 'plant', u: 3.3, v: 4.6 },
    ],
  },
  { id: 'homes1', name: 'Homes 1–60', s: 100, side: 'far', w: 5, d: 9, h: 3.4, colour: 0x5d6b45, light: 0xffd9a0, gate: 2.6, things: [{ kind: 'box', u: -0.9, v: 6.2, w: 3.2, d: 0.3, h: 3.4, c: 0x8d95a0 }, { kind: 'plant', u: -2, v: 5.4, tall: true }] },
  { id: 'homes2', name: 'Homes 61–120', s: -112, side: 'far', w: 5, d: 9, h: 3.4, colour: 0x5d6b45, light: 0xffd9a0, gate: 2.6, things: [{ kind: 'box', u: 0.9, v: 6.2, w: 3.2, d: 0.3, h: 3.4, c: 0x8d95a0 }, { kind: 'plant', u: 2, v: 5.4, tall: true }] },
];

/** Doors that lead nowhere yet, and what they say. */
export const SHUT: readonly { name: string; s: number; side: Side; says: string }[] = [
  { name: 'Gardens', s: 38, side: 'far', says: 'Shut while the seedlings are small' },
  { name: 'Storehouse', s: -40, side: 'far', says: 'Station crew only' },
  { name: 'School', s: 80, side: 'far', says: 'Lessons are on: shut to visitors' },
  { name: 'Machine deck', s: -72, side: 'far', says: 'Station crew only' },
  { name: 'Council', s: 118, side: 'near', says: 'The council is not sitting' },
  { name: 'Library', s: -128, side: 'near', says: 'Shut: the shelves are being built' },
];

/** What stands along the street: v from the wall behind it. */
export const STREET: readonly (Stand & { side: Side })[] = [
  { kind: 'stall', side: 'near', u: 41, v: 1, w: 3, goods: 'fruit', c: 0x5d8a4a }, { kind: 'stall', side: 'far', u: -57, v: 1, w: 3.4, goods: 'noodles', c: 0x94464a },
  ...([[27, 'far'], [49, 'near'], [50, 'far'], [70, 'far'], [90, 'near'], [108, 'near'], [130, 'far'], [-33.5, 'near'], [-49, 'far'], [-66, 'near'], [-80, 'far'], [-94, 'near'], [-103, 'far'], [-122, 'far'], [-138, 'near']] as const)
    .map(([u, side]): Stand & { side: Side } => ({ kind: 'bench', side, u, v: 0.45, w: 2.4, face: 'in', c: 0x8a5a3a })),
  ...([[6, 'far'], [-6, 'far'], [4.4, 'near'], [-4.4, 'near'], [25, 'far'], [29.2, 'far'], [44, 'near'], [51.4, 'near'], [48, 'far'], [68, 'far'], [88, 'near'], [106, 'near'], [128, 'far'], [-31, 'near'], [-46.6, 'far'], [-64, 'near'], [-78, 'far'], [-92, 'near'], [-100.8, 'far'], [-120, 'far'], [-136, 'near'], [138, 'near'], [122, 'far'], [96, 'near']] as const)
    .map(([u, side], i): Stand & { side: Side } => ({ kind: 'plant', side, u, v: 0.5, tall: i % 3 === 0 })),
];

/** The maps on the street's walls: one across from the bay's door, one half round. */
export const MAPS: readonly { s: number; side: Side }[] = [{ s: 0, side: 'far' }, { s: 142, side: 'far' }];
/** Signs over the middle of the street, that point both ways. */
export const HANGING: readonly number[] = [9, -10, 46, 72, -46, -72, 108, -100];
