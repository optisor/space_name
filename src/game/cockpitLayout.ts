import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';

/**
 * The cockpit's pure geometry (cockpit design, 1 to 3): where the screens sit in the cabin, which screen a ray meets,
 * the pose that looks at a screen, and the limits of the seated head. Cabin space has its origin at the seated eye,
 * +x to the right, +y up and −z straight ahead, as the camera at yaw 0; the cabin is turned by the lander's yaw.
 */

export type ScreenId = 'hold' | 'stores' | 'life' | 'power' | 'equip' | 'planet' | 'forecast';
export const SCREEN_IDS: readonly ScreenId[] = ['hold', 'stores', 'life', 'power', 'equip', 'planet', 'forecast'];
/** The dashboard's screens, left to right (capsule ordering, 9); the others are on the side walls. */
export const DASH_IDS: readonly ScreenId[] = ['hold', 'stores', 'life', 'power'];

const C = T.cockpit;
const DEG = Math.PI / 180;

/** Half the cabin's width, m: the side walls stand this far either side of the eye. */
export const CABIN_HALF_WIDTH = 1.2;
/** m from a focused screen to the eye. */
export const FOCUS_DIST = 0.55;

/**
 * A screen's rectangle in cabin space: its centre, its right, up and facing (toward the viewer) unit axes, its size in
 * m, and the turn that gives those axes to a plane facing +z (rotation (rx, ry, 0) in YXZ order).
 */
export interface ScreenRect {
  id: ScreenId;
  c: Vec3;
  r: Vec3;
  u: Vec3;
  n: Vec3;
  w: number;
  h: number;
  rx: number;
  ry: number;
}

/** Height over width of a screen: the canvas's. */
const ASPECT = C.screenPx[1] / C.screenPx[0];
/** Dashboard screens: on an arc this far ahead of the eye, this far below it, leaning back by `tilt`, `spread` apart. */
const DASH = { radius: 0.85, y: -0.5, tilt: 0.55, width: 0.44, spread: 34 * DEG };
/** Wall screens: on each side wall, a little ahead of the eye and just under it; a second one `next` m behind the first. */
const WALL = { y: -0.05, z: -0.11, width: 0.5, off: 0.03, next: 0.53 };

function rect(id: ScreenId, c: Vec3, rx: number, ry: number, w: number): ScreenRect {
  const sx = Math.sin(rx), cx = Math.cos(rx), sy = Math.sin(ry), cy = Math.cos(ry);
  return {
    id, c, rx, ry, w, h: w * ASPECT,
    r: { x: cy, y: 0, z: -sy },
    u: { x: sx * sy, y: cx, z: sx * cy },
    n: { x: cx * sy, y: -sx, z: cx * cy },
  };
}

/**
 * The seven screens: hold, base stores, life support and power on the dashboard from left to right, evenly spread about
 * straight ahead; equipment on the left wall, planet and the forecast on the right.
 */
export function screenRects(): ScreenRect[] {
  const dash = (id: ScreenId, k: number) => {
    const a = (k - (DASH_IDS.length - 1) / 2) * DASH.spread;
    return rect(id, { x: DASH.radius * Math.sin(a), y: DASH.y, z: -DASH.radius * Math.cos(a) }, -DASH.tilt, -a, DASH.width);
  };
  const wx = CABIN_HALF_WIDTH - WALL.off;
  return [
    ...DASH_IDS.map(dash),
    rect('equip', { x: -wx, y: WALL.y, z: WALL.z }, 0, Math.PI / 2, WALL.width),
    rect('planet', { x: wx, y: WALL.y, z: WALL.z }, 0, -Math.PI / 2, WALL.width),
    rect('forecast', { x: wx, y: WALL.y, z: WALL.z + WALL.next }, 0, -Math.PI / 2, WALL.width),
  ];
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

/** The nearest screen a ray (cabin space) meets on its face, or null. */
export function pickScreen(rects: readonly ScreenRect[], o: Vec3, d: Vec3): ScreenId | null {
  let best: ScreenId | null = null, bestT = Infinity;
  for (const s of rects) {
    const dn = d.x * s.n.x + d.y * s.n.y + d.z * s.n.z;
    if (!(dn < -1e-9)) continue; // parallel, or the screen's back
    const t = ((s.c.x - o.x) * s.n.x + (s.c.y - o.y) * s.n.y + (s.c.z - o.z) * s.n.z) / dn;
    if (!(t > 0) || t >= bestT) continue;
    const px = o.x + d.x * t - s.c.x, py = o.y + d.y * t - s.c.y, pz = o.z + d.z * t - s.c.z;
    if (Math.abs(px * s.r.x + py * s.r.y + pz * s.r.z) > s.w / 2) continue;
    if (Math.abs(px * s.u.x + py * s.u.y + pz * s.u.z) > s.h / 2) continue;
    best = s.id;
    bestT = t;
  }
  return best;
}

/** The world eye, yaw and pitch that look square at a screen from `FOCUS_DIST` in front of it. */
export function focusPose(s: ScreenRect, at: Vec3, yaw: number): { eye: Vec3; yaw: number; pitch: number } {
  const eye = { x: s.c.x + s.n.x * FOCUS_DIST, y: s.c.y + s.n.y * FOCUS_DIST, z: s.c.z + s.n.z * FOCUS_DIST };
  return { eye: fromCabin(eye, at, yaw), yaw: yaw + s.ry, pitch: s.rx };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A seated look (radians from straight ahead) held to the tuning's limits; a yaw that went round is wrapped first. */
export function clampLook(yaw: number, pitch: number): { yaw: number; pitch: number } {
  let y = Number.isFinite(yaw) ? yaw : 0;
  y = y - 2 * Math.PI * Math.round(y / (2 * Math.PI));
  const p = Number.isFinite(pitch) ? pitch : 0;
  return { yaw: clamp(y, -C.yaw * DEG, C.yaw * DEG), pitch: clamp(p, -C.pitchDown * DEG, C.pitchUp * DEG) };
}
