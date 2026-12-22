import { TUNING as T } from '../data/tuning';
import { BOX, COLUMN, CONE, KINDS } from './kinds';

/**
 * A piece of decor as floats (surface decor design, 1): x, its ground height y, z; its solid shape's radius and height;
 * how far its shape's foot is lifted over y (a pillar's cap); its yaw, tilt and shade; its kind, shape variant and
 * group (the index of its group's first piece in its pass); its drawn size; and the drawn middle's height.
 */
export const STRIDE = 14;
export const X = 0, Y = 1, Z = 2, R = 3, H = 4, LIFT = 5, YAW = 6, TILT = 7, SHADE = 8, KIND_AT = 9, SHAPE = 10, GROUP = 11, SIZE = 12, CY = 13;
/** Under a foot on the ground every shape is a straight column this deep, m (design, 4). */
export const ROOT = 1;
/** A box's half width against its half length: the probe's 1.4 by 2.4 m body. */
export const BOX_W = 1.4 / 2.4;
const PRIM = KINDS.map((k) => k.prim);
const RAY_STEP = 0.02;

/** Whether (x, y, z) is inside the piece at offset o. Allocates nothing. */
export function inPiece(a: ArrayLike<number>, o: number, x: number, y: number, z: number): boolean {
  const r = a[o + R], h = a[o + H], lift = a[o + LIFT], t = y - (a[o + Y] + lift);
  if (t > h || t < (lift > 0 ? 0 : -ROOT)) return false;
  const dx = x - a[o + X], dz = z - a[o + Z], prim = PRIM[a[o + KIND_AT]];
  if (prim === BOX) {
    const c = Math.cos(a[o + YAW]), s = Math.sin(a[o + YAW]);
    return Math.abs(dx * c - dz * s) <= r && Math.abs(dx * s + dz * c) <= r * BOX_W;
  }
  const d2 = dx * dx + dz * dz;
  if (d2 > r * r) return false;
  if (t <= 0 || prim === COLUMN) return true;
  if (prim === CONE) {
    const k = r * (1 - t / h);
    return d2 <= k * k;
  }
  return d2 / (r * r) + (t * t) / (h * h) <= 1;
}

/** The radius round its middle that holds the piece's footprint (a box's half diagonal). */
export const reachOf = (a: ArrayLike<number>, o: number): number => (PRIM[a[o + KIND_AT]] === BOX ? a[o + R] * Math.hypot(1, BOX_W) : a[o + R]);

/** The height of the piece's top. */
export const topOf = (a: ArrayLike<number>, o: number): number => a[o + Y] + a[o + LIFT] + a[o + H];

/**
 * How far along the unit ray (dx, dy, dz) from (ox, oy, oz) it enters the piece, within `reach`; Infinity for not. It
 * steps 2 cm through the span the ray spends in the piece's bounding sphere. Allocates nothing.
 */
export function rayPiece(a: ArrayLike<number>, o: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, reach: number): number {
  const h = a[o + H], cx = a[o + X], cz = a[o + Z], cy = a[o + Y] + a[o + LIFT] + h / 2;
  const rad = Math.hypot(reachOf(a, o), h / 2) + 0.01;
  const px = ox - cx, py = oy - cy, pz = oz - cz, b = px * dx + py * dy + pz * dz, c = px * px + py * py + pz * pz - rad * rad;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  const s = Math.sqrt(disc), t1 = Math.min(reach, -b + s);
  for (let t = Math.max(0, -b - s); t <= t1; t += RAY_STEP) if (inPiece(a, o, ox + dx * t, oy + dy * t, oz + dz * t)) return t;
  return Infinity;
}

/**
 * How tall a piece stands over the ground at its middle: its height, less the part sunk under that ground (a negative
 * lift, a piece on a slope standing from the lowest ground under it).
 */
export const standOf = (a: ArrayLike<number>, o: number): number => a[o + H] + Math.min(0, a[o + LIFT]);

/** A box's corners and the middles of its sides, as (x, z) shares of its half length and half width. */
const BOX_FOOT = [-1, -1, 1, -1, -1, 1, 1, 1, -1, 0, 1, 0, 0, -1, 0, 1];

/**
 * How far a piece of radius r standing on its middle's ground at (x, z) is sunk, so its flat base reaches the lowest
 * ground under its footprint (a ring of 16 points round it, or a box's corners and sides turned by its yaw), with 2% of
 * r to spare; at most 1.5 r over a cliff, and 0 on ground within a centimetre of flat (vent slope fix).
 */
export function sinkUnder(height: (x: number, z: number) => number, x: number, z: number, r: number, yaw: number, box: boolean): number {
  const mid = height(x, z);
  let lo = mid;
  if (box) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let j = 0; j < BOX_FOOT.length; j += 2) {
      // Point (lx, lz) of its box in the world (the inverse of inPiece's turn).
      const lx = BOX_FOOT[j] * r, lz = BOX_FOOT[j + 1] * r * BOX_W;
      lo = Math.min(lo, height(x + lx * c + lz * s, z - lx * s + lz * c));
    }
  } else {
    for (let j = 0; j < 16; j++) lo = Math.min(lo, height(x + Math.cos((j * Math.PI) / 8) * r, z + Math.sin((j * Math.PI) / 8) * r));
  }
  const drop = mid - lo;
  return drop > 0.01 ? Math.min(drop, 1.5 * r) + 0.02 * r : 0;
}

/** The piece's volume over its middle's ground (a sunk piece's buried part not counted), m³. */
export function volumeOf(a: ArrayLike<number>, o: number): number {
  const r = a[o + R], h = standOf(a, o), prim = PRIM[a[o + KIND_AT]];
  if (prim === BOX) return 4 * r * r * BOX_W * h;
  if (prim === COLUMN) return Math.PI * r * r * h;
  if (prim === CONE) return (Math.PI * r * r * h) / 3;
  return (2 / 3) * Math.PI * r * r * h;
}

/**
 * A rock-look piece of size d, a share f of it buried: its drawn middle over the ground (as the old scatter), and its
 * solid dome, shrink × its drawn half width (the mean of its x and z axes) and top.
 */
export function rockDome(d: number, f: number, ax: { y: number; z: number }): { cy: number; r: number; h: number } {
  const half = d / 2, cy = half * (0.5 - f), [kr, kh] = T.decor.shrink;
  return { cy, r: half * ((1 + ax.z) / 2) * kr, h: Math.max(0.02, (cy + half * ax.y) * kh) };
}

/** The piece's turn as the renderer draws it: Euler XYZ (tilt × 0.5, yaw, tilt × 0.4) for rock looks, else yaw alone. */
export function pieceQuat(a: ArrayLike<number>, o: number, out: [number, number, number, number]): [number, number, number, number] {
  const rock = KINDS[a[o + KIND_AT]].rockLook, t = a[o + TILT] - 0.5;
  const x = rock ? t * 0.5 : 0, y = a[o + YAW], z = rock ? t * 0.4 : 0;
  const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2), s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
  out[0] = s1 * c2 * c3 + c1 * s2 * s3;
  out[1] = c1 * s2 * c3 - s1 * c2 * s3;
  out[2] = c1 * c2 * s3 + s1 * s2 * c3;
  out[3] = c1 * c2 * c3 - s1 * s2 * s3;
  return out;
}
