import type { Vec3 } from '../voxel/solidity';
import { SECTION, SMALL_YARD, specOf, type YardMachine, type YardSpec } from './yard';

/**
 * Where a storage yard's parts are in the world (storage yard design): its frame is turned in quarters about the mast's
 * cell, so every cell of it is a cell of the world. A rail crane's is turned about its tray's middle. Numbers only.
 */
export interface YardAt extends YardMachine { x: number; y: number; z: number; yaw: number }

/** The control post: how tall, how wide, and how far over its top the wire joins. */
export const POST = { height: 1.9, half: 0.3, wire: 0.12 } as const;
/** The tray's rim, low enough to step over. */
export const TRAY_HEIGHT = 0.2;
/** The rails' height, a step too, and half their width. */
export const RAIL = { height: 0.18, half: 0.25 } as const;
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

export type PadPart = 'foot' | 'tray' | 'post' | 'bay' | 'lane' | 'rail';
/** What a pad cell is for; null off the pad. */
export function padPart(x: number, z: number, s: YardSpec = SMALL_YARD): PadPart | null {
  if (Math.abs(x) > s.half || z < s.z0 || z > s.z1) return null;
  if (s.crane) {
    if (Math.abs(x) === s.half) return 'rail';
  } else if (Math.abs(x) <= 1 && Math.abs(z) <= 1) return 'foot';
  if (Math.abs(x - s.tray.x) <= 1 && Math.abs(z - s.tray.z) <= 1) return 'tray';
  if (x === s.post.x && z === s.post.z) return 'post';
  return s.bays.some((b) => Math.abs(x - b.x) <= 1 && Math.abs(z - b.z) <= 1) ? 'bay' : 'lane';
}

/** The middle of the control post's foot. */
export function postAt(m: YardAt, s: YardSpec = specOf(m)): Vec3 {
  const p = toWorld(m, s.post.x, 0, s.post.z);
  return { x: p.x + 0.5, y: p.y, z: p.z + 0.5 };
}

/** Where a yard's wires join: over its post's top. */
export function yardSocket(m: YardAt, s: YardSpec = specOf(m)): Vec3 {
  const p = postAt(m, s);
  return { x: p.x, y: p.y + POST.height + POST.wire, z: p.z };
}

/** The middle of the tray's floor. */
export function trayAt(m: YardAt, s: YardSpec = specOf(m)): Vec3 {
  const p = toWorld(m, s.tray.x, 0, s.tray.z);
  return { x: p.x + 0.5, y: p.y, z: p.z + 0.5 };
}

/**
 * The boxes no wire may pass, in the yard's frame (x0, x1, z0, z1 from the mast's cell's middle): all the pad to its
 * towers' height but the lane the post stands in, from the tray's line out, so a wire can come to it.
 */
export function wireRooms(s: YardSpec = SMALL_YARD): readonly (readonly [number, number, number, number])[] {
  const h = s.half + 0.5, z = s.wireLine, x = s.post.x, z1 = s.z1 + 0.5;
  return [[-h, h, s.z0 - 0.5, z], [-h, x - 0.5, z, z1], [x + 0.5, h, z, z1]];
}

/** The world's box round the pad's cells from z0 to z1 of a yard's frame (all of it by default). */
export function padBounds(m: YardAt, s: YardSpec = specOf(m), z0 = s.z0, z1 = s.z1): { x0: number; z0: number; x1: number; z1: number } {
  const a = toWorld(m, -s.half, 0, z0), b = toWorld(m, s.half, 0, z1);
  return { x0: Math.min(a.x, b.x), z0: Math.min(a.z, b.z), x1: Math.max(a.x, b.x) + 1, z1: Math.max(a.z, b.z) + 1 };
}

const CRANE = specOf({ kind: 'railcrane' });
/** The cells along a crane that its k-th rail section (0 the first) lies on. */
export function sectionCells(k: number): { z0: number; z1: number } {
  const z1 = CRANE.z0 - 1 - SECTION * k;
  return { z0: z1 - SECTION + 1, z1 };
}

