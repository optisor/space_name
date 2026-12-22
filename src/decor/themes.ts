import { hash3 } from '../core/random';
import { TUNING as T } from '../data/tuning';
import { CY, H, LIFT, R, SHAPE, SIZE, Y } from './shape';

/**
 * How a kind's pieces look in one area (procedural decor design, 2). Lumps and cuts shape the outline; cracks, bands,
 * pits and frost the surface; parts the make-up (blades, crystals, balls). `slender` under 1 skews the scatter's height
 * draw tall and its width draw thin; over 1, short and broad. `ay` and `az` are a rock look's height and depth axes
 * against its width.
 */
export interface Theme {
  lump: number;
  freq: number;
  cuts: number;
  ay: readonly [number, number];
  az: readonly [number, number];
  slender: number;
  cracks: number;
  bands: number;
  pits: number;
  frost: number;
  parts: readonly [number, number];
}

const BASE: Theme = {
  lump: 0.1, freq: 1.6, cuts: 0, ay: [0.6, 0.8], az: [0.62, 0.87], slender: 1, cracks: 0, bands: 0, pits: 0, frost: 0, parts: [1, 1],
};
const th = (o: Partial<Theme>): Theme => ({ ...BASE, ...o });
type Four = readonly [Theme, Theme, Theme, Theme];

// Angular blocks, rounded, flat slabs, knobbly.
const ROCK: Four = [
  th({ cuts: 4, lump: 0.06, ay: [0.62, 0.82], az: [0.7, 0.9], cracks: 1 }),
  th({ lump: 0.08, ay: [0.65, 0.82], az: [0.75, 0.9] }),
  th({ cuts: 2, lump: 0.06, ay: [0.45, 0.62], az: [0.8, 0.95], cracks: 2 }),
  th({ cuts: 1, lump: 0.18, freq: 2.6, ay: [0.6, 0.8] }),
];
// Pitted, deeply pitted and lumpy, faceted, smooth and tall.
const METEORITE: Four = [
  th({ cuts: 1, lump: 0.08, pits: 6 }), th({ lump: 0.14, freq: 2.2, pits: 10 }), th({ cuts: 3, lump: 0.05, pits: 4 }),
  th({ lump: 0.05, pits: 8, ay: [0.65, 0.8] }),
];
// Faceted under heavy frost, rounded, sharp, lumpy.
const ICE: Four = [
  th({ cuts: 2, lump: 0.08, frost: 0.8 }), th({ lump: 0.1, frost: 0.4 }), th({ cuts: 3, lump: 0.05, frost: 0.9 }),
  th({ cuts: 1, lump: 0.16, freq: 2.4, frost: 0.6 }),
];
// Tall slender pairs, fans, squat few, frosted crowds.
const SPIKE: Four = [
  th({ parts: [1, 2], slender: 0.7, frost: 0.5 }), th({ parts: [3, 5], frost: 0.7 }), th({ parts: [2, 3], slender: 1.4, frost: 0.3 }),
  th({ parts: [4, 6], slender: 0.85, frost: 0.9 }),
];
const GEODE: Four = [th({ lump: 0.06, parts: [3, 5] }), th({ lump: 0.08, parts: [5, 8] }), th({ lump: 0.05, parts: [2, 4], cracks: 2 }), th({ lump: 0.1, parts: [6, 9] })];
const PILLAR: Four = [th({ bands: 4, slender: 0.7, lump: 0.05 }), th({ bands: 6, lump: 0.08 }), th({ bands: 3, slender: 1.4, lump: 0.1 }), th({ bands: 8, slender: 0.85, lump: 0.04 })];
// Tall and slender, as today, short and broad, tall with tilted tops.
const BASALT: Four = [th({ slender: 0.6, cuts: 1 }), th({ cuts: 2, cracks: 1 }), th({ slender: 1.6, cracks: 2 }), th({ slender: 0.8, cuts: 3, cracks: 1 })];
const VENT: Four = [th({ lump: 0.06 }), th({ lump: 0.1 }), th({ lump: 0.04 }), th({ lump: 0.12 })];
const CONCRETION: Four = [th({ parts: [1, 2] }), th({ parts: [2, 3] }), th({ parts: [3, 4] }), th({ parts: [2, 2], lump: 0.06 })];
const WRECK: Four = [th({}), th({}), th({}), th({})];
// Fins (tall, few layers narrowing fast), ribs (long and low), ledges (many flat layers), blocks (squat, cracked).
const CRAG: Four = [
  th({ bands: 3, cuts: 3, slender: 0.6 }), th({ bands: 3, cuts: 1, slender: 1.3 }),
  th({ bands: 5, slender: 1.6, cracks: 1 }), th({ bands: 2, slender: 1.1, cracks: 2 }),
];
// Bread-crust (cracked), spindle (drawn out), cow-pat (flattened), cinder (lumpy and pitted).
const BOMB: Four = [
  th({ lump: 0.06, cracks: 3, ay: [0.7, 0.85], az: [0.75, 0.9] }), th({ lump: 0.05, ay: [0.45, 0.6], az: [0.45, 0.6] }),
  th({ lump: 0.08, cracks: 1, ay: [0.3, 0.42], az: [0.8, 0.95] }), th({ lump: 0.16, freq: 3, pits: 8, ay: [0.6, 0.8] }),
];

/** Rock themes by name (mountain decor design, 3): scree and talus are angular, perched boulders rounded, layers slabs. */
export const ANGULAR = 0, ROUNDED = 1, SLABS = 2, KNOBBLY = 3;
/** Crag themes by name. */
export const FIN = 0, RIB = 1, LEDGE = 2, BLOCK = 3;
/** The lava bomb theme the small pass takes on volcanoes. */
export const CINDER = 3;

/** Each kind's four themes, in KIND order. */
export const THEMES: readonly Four[] = [ROCK, METEORITE, ICE, SPIKE, GEODE, PILLAR, ROCK, BASALT, VENT, WRECK, ROCK, CONCRETION, ROCK, ICE, CRAG, BOMB];

/** The theme (0 to 3) of the area holding (x, z): areas of look.area metres whose borders wander by look.wobble. */
export function themeAt(seed: number, x: number, z: number): number {
  const A = T.decor.look.area, W = T.decor.look.wobble;
  const u = x + W * Math.sin(z / 23 + (seed % 97)), v = z + W * Math.sin(x / 29 + (seed % 89));
  return Math.floor(hash3(Math.floor(u / A), Math.floor(v / A), seed ^ 0x5bd1e995) * 4);
}

/** A piece's shape number: its side (a geode's half) and its theme. */
export const shapeCode = (side: number, theme: number): number => side + 2 * theme;
export const themeOf = (a: ArrayLike<number>, o: number): number => Math.floor(a[o + SHAPE] / 2) & 3;
export const sideOf = (a: ArrayLike<number>, o: number): number => a[o + SHAPE] % 2;

/** A rock look's height and depth axes from one draw u (0 to 1), inside its theme's ranges. */
export function rockAxesFor(kind: number, theme: number, u: number): { y: number; z: number } {
  const t = THEMES[kind][theme], v = (u * 7.31) % 1;
  return { y: t.ay[0] + (t.ay[1] - t.ay[0]) * u, z: t.az[0] + (t.az[1] - t.az[0]) * v };
}

/** A draw u (0 to 1) reshaped by a theme: under 1 toward 1, over 1 toward 0; the ends stay. */
export const skew = (u: number, slender: number): number => Math.pow(u, slender);

/** The axes a rock look was made with, read back from its floats (the inverse of rockDome). */
export function axesOf(a: ArrayLike<number>, o: number): { y: number; z: number } {
  const half = a[o + SIZE] / 2, [kr, kh] = T.decor.shrink, cy = a[o + CY] - a[o + Y] - a[o + LIFT];
  const z = (2 * a[o + R]) / (half * kr) - 1, y = (a[o + H] / kh - cy) / half;
  return { y: Math.min(1, Math.max(0.25, y)), z: Math.min(1, Math.max(0.4, z)) };
}

/** A piece's own seed, from the planet's seed and its id (ids reach past 2³¹: wrecks). */
export const pieceSeed = (seed: number, id: number): number =>
  (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((id >>> 0) ^ 0x27d4eb2d, 0xc2b2ae35) ^ Math.floor(id / 4294967296)) >>> 0;
