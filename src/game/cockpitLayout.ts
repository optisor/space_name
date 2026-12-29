import type { ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';

/**
 * The cockpit's pure geometry (cockpit design, 1 to 3; ship looks design): where the seven things stand in each ship's
 * cabin, which one a ray meets, the pose that looks at one, and the limits of the seated head. Cabin space has its origin
 * at the seated eye, +x to the right, +y up and −z straight ahead, as the camera at yaw 0; the cabin is turned by the
 * lander's yaw.
 */

export type ScreenId = 'hold' | 'stores' | 'life' | 'power' | 'equip' | 'planet' | 'forecast';
export const SCREEN_IDS: readonly ScreenId[] = ['hold', 'stores', 'life', 'power', 'equip', 'planet', 'forecast'];

const C = T.cockpit;
const DEG = Math.PI / 180;

/** Where a thing stands: rad round the seat, right of straight ahead positive, and m over the eye. */
export interface Spot { turn: number; y: number }
const at = (turn: number, y: number): Spot => ({ turn: turn * DEG, y });
/** m from the seated eye to every thing on the level, and round one that a look at it counts. */
export const THING_OUT = 1.05;
export const THING_R = 0.15;
/** m from a thing you look at closely to the eye, and how far its figures' middle is to the right of it. */
export const FOCUS_DIST = 0.62;
export const FIGURES_AT = 0.3;

/** Each shuttle has them in places of her own. */
export const PLACES: Readonly<Record<ShipId, Readonly<Record<ScreenId, Spot>>>> = {
  basic: { hold: at(-54, -0.42), stores: at(-73, -0.42), equip: at(-92, -0.42), life: at(54, -0.42), power: at(73, -0.42), planet: at(92, -0.42), forecast: at(73, 0.2) },
  scout: { planet: at(-55, -0.4), forecast: at(-74, -0.4), power: at(-93, -0.4), hold: at(55, -0.4), stores: at(74, -0.4), equip: at(93, -0.4), life: at(-74, 0.22) },
  needle: { power: at(-54, -0.34), life: at(-72, -0.4), equip: at(-90, -0.46), planet: at(54, -0.34), forecast: at(72, -0.4), hold: at(90, -0.46), stores: at(108, -0.46) },
  crew: { life: at(-56, -0.4), stores: at(-75, -0.4), hold: at(-94, -0.4), planet: at(56, -0.4), power: at(75, -0.4), equip: at(94, -0.4), forecast: at(-75, 0.24) },
  bulldog: { hold: at(-57, -0.46), power: at(-76, -0.46), life: at(-95, -0.46), stores: at(57, -0.46), equip: at(76, -0.46), forecast: at(95, -0.46), planet: at(76, 0.18) },
  hauler: { stores: at(-54, -0.44), hold: at(-73, -0.44), power: at(-92, -0.44), equip: at(54, -0.44), life: at(73, -0.44), planet: at(92, -0.44), forecast: at(-73, 0.2) },
};
/** Its middle in cabin space. */
export function thingAt(ship: ShipId, id: ScreenId): Vec3 {
  const s = PLACES[ship][id];
  return { x: Math.sin(s.turn) * THING_OUT, y: s.y, z: -Math.cos(s.turn) * THING_OUT };
}

/** The camera's view direction at a yaw and pitch (radians, YXZ order, yaw 0 looking down −z). */
export function lookDir(yaw: number, pitch: number): Vec3 {
  const cp = Math.cos(pitch);
  return { x: -Math.sin(yaw) * cp, y: Math.sin(pitch), z: -Math.cos(yaw) * cp };
}

/** A cabin-space point in the world, for a cabin placed with its eye at `at` and turned by `yaw`. */
export function fromCabin(p: Vec3, at: Vec3, yaw: number): Vec3 {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: at.x + p.x * c + p.z * s, y: at.y + p.y, z: at.z - p.x * s + p.z * c };
}

/** A world point in cabin space; with `at` at the origin it turns a direction. */
export function toCabin(p: Vec3, at: Vec3, yaw: number): Vec3 {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const x = p.x - at.x, z = p.z - at.z;
  return { x: x * c - z * s, y: p.y - at.y, z: x * s + z * c };
}

/** The nearest thing a ray (cabin space, `d` a unit vector) meets, or null. */
export function pickThing(ship: ShipId, o: Vec3, d: Vec3): ScreenId | null {
  let best: ScreenId | null = null, bestOff = THING_R;
  for (const id of SCREEN_IDS) {
    const c = thingAt(ship, id), x = c.x - o.x, y = c.y - o.y, z = c.z - o.z, t = x * d.x + y * d.y + z * d.z;
    if (!(t > 0)) continue;
    const off = Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t);
    if (off < bestOff) {
      best = id;
      bestOff = off;
    }
  }
  return best;
}

/** The world eye, yaw and pitch that look at a thing and its figures from close by, a little from above. */
export function focusPose(ship: ShipId, id: ScreenId, at: Vec3, yaw: number): { eye: Vec3; yaw: number; pitch: number } {
  const p = thingAt(ship, id), a = PLACES[ship][id].turn, s = Math.sin(a), c = Math.cos(a), side = FIGURES_AT * 0.55, up = 0.08;
  // In front of the middle between the two, on the seat's side.
  const eye = { x: p.x + c * side - s * FOCUS_DIST, y: p.y + up, z: p.z + s * side + c * FOCUS_DIST };
  return { eye: fromCabin(eye, at, yaw), yaw: yaw - a, pitch: -Math.atan2(up, FOCUS_DIST) };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A seated look (radians from straight ahead) held to the tuning's limits; a yaw that went round is wrapped first. */
export function clampLook(yaw: number, pitch: number): { yaw: number; pitch: number } {
  let y = Number.isFinite(yaw) ? yaw : 0;
  y = y - 2 * Math.PI * Math.round(y / (2 * Math.PI));
  const p = Number.isFinite(pitch) ? pitch : 0;
  return { yaw: clamp(y, -C.yaw * DEG, C.yaw * DEG), pitch: clamp(p, -C.pitchDown * DEG, C.pitchUp * DEG) };
}
