import { MODULES } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import {
  LIFT_HERE, ON_WIRE, TOO_MANY_WIRES, accessPoint, distToRect, moduleBoxes, overlap, padRect, pieceRects, wireHits, wiresFor, wrap, type Base, type Placement, type PlaceEnv,
} from './base';
import { SMALL_YARD } from './yard';
import { padPart, toWorld, type YardAt } from './yardPlace';

/** A cell as the pad reads it: not loaded, open, natural ground part way up it, all ground, or a placed block. */
export type PadCell = 'unknown' | 'open' | 'part' | 'full' | 'block';
/** A pad cell's colour in the ghost: right, too high (dig), too low (fill). */
export const PAD_OK = 0, PAD_DIG = 1, PAD_FILL = 2;
/** What planning a yard needs over a machine's: the cells. */
export interface YardEnv extends PlaceEnv { cell(x: number, y: number, z: number): PadCell }
/** A yard's placement: `pad`, its cells row by row (z from −half, then x), coloured. */
export interface YardPlacement extends Placement { pad: Uint8Array }

export const PAD_HIGH = 'Something hangs over it';

/** Where a yard aimed at a point stands: on that column's cell, its level the ground's there, turned in quarters. */
export function snapYard(aim: Vec3, yaw: number): YardAt {
  // A hair under the aim's height, so ground whose top is on a cell's edge reads as that level.
  return { x: Math.floor(aim.x) + 0.5, y: Math.floor(aim.y + 0.05), z: Math.floor(aim.z) + 0.5, yaw: wrap(Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2)) };
}

/** "Not level: dig 14, fill 6". */
export const notLevel = (dig: number, fill: number): string =>
  `Not level: ${[dig ? `dig ${dig}` : '', fill ? `fill ${fill}` : ''].filter(Boolean).join(', ')}`;

/**
 * Works out a storage yard (storage yard design, "The pad"): every cell under the pad all solid with nothing on it, but
 * placed blocks in the towers' places; the tray, the mast and the post open to the sky; clear of the lander, every other
 * piece but belts and poles in its lanes, and who stands where its parts go; its wires from the post; then the kit.
 */
export function planYard(base: Base, aim: Vec3, yaw: number, env: YardEnv): YardPlacement {
  const at = snapYard(aim, yaw), S = SMALL_YARD, n = 2 * S.half + 1;
  const out: YardPlacement = { kind: 'yardarm', ...at, legs: [0, 0, 0, 0], why: null, wires: [], pad: new Uint8Array(n * n) };
  let dig = 0, fill = 0, far = false, high = false, bad = false;
  const c = { x: 0, y: 0, z: 0 };
  for (let z = -S.half, i = 0; z <= S.half; z++) for (let x = -S.half; x <= S.half; x++, i++) {
    const part = padPart(x, z)!;
    toWorld(at, x, 0, z, c);
    const on = env.cell(c.x, c.y, c.z), under = env.cell(c.x, c.y - 1, c.z);
    if (on === 'unknown' || under === 'unknown') far = true;
    if (on !== 'open' && !(part === 'bay' && on === 'block')) {
      out.pad[i] = PAD_DIG;
      dig++;
    } else if (under !== 'full' && under !== 'block') {
      out.pad[i] = PAD_FILL;
      fill++;
    }
    // A belt or a pole may stay in a lane; nothing may stand anywhere else.
    if (base.beltAt(c.x, c.y, c.z) || base.powerPieceAt(c.x, c.y, c.z) || base.tipsOutAt(c.x, c.y, c.z)) bad ||= part !== 'lane';
    if (base.liftAt(c.x, c.y, c.z)) bad = true;
    if (part === 'bay') continue;
    // The mast and the tray need the whole way up; a lane and the post, your height.
    const top = part === 'foot' || part === 'tray' ? S.high + 4 : 3;
    for (let y = 1; y < top && !high; y++) if (env.cell(c.x, c.y + y, c.z) !== 'open') high = true;
  }
  const fail = (why: string): YardPlacement => {
    out.why = why;
    return out;
  };
  const rect = padRect(at);
  if (Math.hypot(at.x - env.lander.x, at.z - env.lander.z) > T.base.range) return fail('Too far from the lander');
  if (distToRect(rect, env.lander) < T.base.landerClear) return fail('Blocked');
  const cells = new Set([...base.belts.map((b) => `${b.x + 0.5},${b.z + 0.5}`)]);
  // Every other footprint; belts were looked at cell by cell above.
  if (pieceRects(base).some((r) => !(r.yaw === 0 && r.hx === 0.5 && r.hz === 0.5 && cells.has(`${r.x},${r.z}`)) && overlap(rect, r))) return fail('Blocked');
  if (base.lifts.some((l) => overlap(rect, { x: l.x + l.size / 2, z: l.z + l.size / 2, yaw: 0, hx: l.size / 2, hz: l.size / 2 }))) return fail(LIFT_HERE);
  if (far) return fail('Blocked');
  if (dig || fill) return fail(notLevel(dig, fill));
  if (high) return fail(PAD_HIGH);
  if (bad) return fail('Blocked');
  const stands = (p: Vec3): boolean => {
    if (p.y > at.y + MODULES.yardarm.height || p.y + T.onFoot.height < at.y) return false;
    const r = T.onFoot.radius, near = { x: 0, y: 0, z: 0 };
    for (let z = -S.half; z <= S.half; z++) for (let x = -S.half; x <= S.half; x++) {
      const part = padPart(x, z);
      if (part !== 'foot' && part !== 'tray' && part !== 'post') continue;
      toWorld(at, x, 0, z, near);
      if (distToRect({ x: near.x + 0.5, z: near.z + 0.5, yaw: 0, hx: 0.5, hz: 0.5 }, p) < r) return true;
    }
    return false;
  };
  if (env.bodies.some(stands)) return fail('Blocked');
  const boxes = moduleBoxes(out);
  if (boxes.some((b) => wireHits(base, b))) return fail(ON_WIRE);
  const world = env.world, open = env.open ?? ((ix: number, iy: number, iz: number) => world(ix + 0.5, iy + 0.5, iz + 0.5) <= 0);
  out.wires = wiresFor(base, accessPoint(out), { open, short: env.short }, boxes);
  if (base.wires.length + out.wires.length > T.power.maxWires) return fail(TOO_MANY_WIRES);
  const why = env.short('yardarm');
  return why ? fail(why) : out;
}
