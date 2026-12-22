import type { Vec3 } from '../voxel/solidity';
import { SMALL_YARD, type YardSpec } from './yard';

/**
 * Where a storage yard's parts are in the world (storage yard design): its frame is turned in quarters about the mast's
 * cell, so every cell of it is a cell of the world. Numbers only.
 */
export interface YardAt { x: number; y: number; z: number; yaw: number }

/** The control post: how tall, how wide, and how far over its top the wire joins. */
export const POST = { height: 1.9, half: 0.3, wire: 0.12 } as const;
/** The tray's rim, low enough to step over. */
export const TRAY_HEIGHT = 0.2;
/** The mast's half width. */
export const MAST_HALF = 0.45;

const QUARTERS: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** cos and sin of a yard's quarter turn, exact. */
const quarter = (yaw: number): readonly [number, number] => QUARTERS[((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4];

/** A yard's cell in the world. */
export function toWorld(m: YardAt, x: number, y: number, z: number, out: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 {
  const [c, s] = quarter(m.yaw);
  out.x = Math.floor(m.x) + x * c + z * s;
  out.y = Math.round(m.y) + y;
  out.z = Math.floor(m.z) - x * s + z * c;
  return out;
}

/** A world cell in a yard's frame. */
export function toYard(m: YardAt, x: number, y: number, z: number, out: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 {
  const [c, s] = quarter(m.yaw), dx = x - Math.floor(m.x), dz = z - Math.floor(m.z);
  out.x = dx * c - dz * s;
  out.y = y - Math.round(m.y);
  out.z = dx * s + dz * c;
  return out;
}

export type PadPart = 'foot' | 'tray' | 'post' | 'bay' | 'lane';
/** What a pad cell is for; null off the pad. */
export function padPart(x: number, z: number, s: YardSpec = SMALL_YARD): PadPart | null {
  if (Math.abs(x) > s.half || Math.abs(z) > s.half) return null;
  if (Math.abs(x) <= 1 && Math.abs(z) <= 1) return 'foot';
  if (Math.abs(x - s.tray.x) <= 1 && Math.abs(z - s.tray.z) <= 1) return 'tray';
  if (x === s.post.x && z === s.post.z) return 'post';
  return s.bays.some((b) => Math.abs(x - b.x) <= 1 && Math.abs(z - b.z) <= 1) ? 'bay' : 'lane';
}

/** The middle of the control post's foot. */
export function postAt(m: YardAt, s: YardSpec = SMALL_YARD): Vec3 {
  const p = toWorld(m, s.post.x, 0, s.post.z);
  return { x: p.x + 0.5, y: p.y, z: p.z + 0.5 };
}

/** Where a yard's wires join: over its post's top. */
export function yardSocket(m: YardAt, s: YardSpec = SMALL_YARD): Vec3 {
  const p = postAt(m, s);
  return { x: p.x, y: p.y + POST.height + POST.wire, z: p.z };
}

/** The middle of the tray's floor. */
export function trayAt(m: YardAt, s: YardSpec = SMALL_YARD): Vec3 {
  const p = toWorld(m, s.tray.x, 0, s.tray.z);
  return { x: p.x + 0.5, y: p.y, z: p.z + 0.5 };
}

/**
 * The boxes no wire may pass, in the yard's frame (x0, x1, z0, z1 from the mast's cell's middle): all the pad to its
 * towers' height but the lane the post stands in, from the tray's line out, so a wire can come to it.
 */
export function wireRooms(s: YardSpec = SMALL_YARD): readonly (readonly [number, number, number, number])[] {
  const h = s.half + 0.5, z = s.tray.z - 1.5, x = s.post.x;
  return [[-h, h, -h, z], [-h, x - 0.5, z, h], [x + 0.5, h, z, h]];
}
