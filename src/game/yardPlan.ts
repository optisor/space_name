import { MODULES } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import {
  LIFT_HERE, ON_WIRE, TOO_MANY_WIRES, accessPoint, distToRect, moduleBoxes, overlap, padRect, pieceRects, wireHits, sectionRect, wiresFor, wrap, type Base, type Module, type Placement, type PlaceEnv, type RailPlacement, type Rect,
} from './base';
import { SECTION, specOf, type YardSpec } from './yard';
import { padPart, sectionCells, toWorld, type YardAt } from './yardPlace';

const SMALL_CRANE = specOf({ kind: 'railcrane' });

/** A cell as the pad reads it: not loaded, open, natural ground part way up it, all ground, or a placed block. */
export type PadCell = 'unknown' | 'open' | 'part' | 'full' | 'block';
/** A pad cell's colour in the ghost: right, too high (dig), too low (fill). */
export const PAD_OK = 0, PAD_DIG = 1, PAD_FILL = 2;
/** What planning a yard needs over a machine's: the cells. */
export interface YardEnv extends PlaceEnv { cell(x: number, y: number, z: number): PadCell }
/** A yard's placement: `pad`, its cells row by row (z from its least, then x), coloured. */
export interface YardPlacement extends Placement { pad: Uint8Array }

export const PAD_HIGH = 'Something hangs over it';

/** Where a yard aimed at a point stands: on that column's cell, its level the ground's there, turned in quarters. */
export function snapYard(aim: Vec3, yaw: number): Vec3 & { yaw: number } {
  // A hair under the aim's height, so ground whose top is on a cell's edge reads as that level.
  return { x: Math.floor(aim.x) + 0.5, y: Math.floor(aim.y + 0.05), z: Math.floor(aim.z) + 0.5, yaw: wrap(Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2)) };
}

/** "Not level: dig 14, fill 6". */
export const notLevel = (dig: number, fill: number): string =>
  `Not level: ${[dig ? `dig ${dig}` : '', fill ? `fill ${fill}` : ''].filter(Boolean).join(', ')}`;

export const NO_CRANE = 'Lay it against the far end of a rail crane';
export const LONGEST = `It is as long as it goes: ${SMALL_CRANE.z1 - SMALL_CRANE.z0 + 1 + SECTION * T.yard.crane.sections} m`;

/** What the cells of a pad say: how many to dig and fill, whether some are not loaded, something hangs over them, or a piece is in the way. */
interface PadRead { dig: number; fill: number; far: boolean; high: boolean; bad: boolean }
/** Reads the pad's cells from z0 to z1 of a yard's frame, and colours them in `pad`. */
function readPad(base: Base, at: YardAt, S: YardSpec, z0: number, z1: number, env: YardEnv, pad: Uint8Array): PadRead {
  const o: PadRead = { dig: 0, fill: 0, far: false, high: false, bad: false }, c = { x: 0, y: 0, z: 0 };
  for (let z = z0, i = 0; z <= z1; z++) for (let x = -S.half; x <= S.half; x++, i++) {
    const part = padPart(x, z, S)!;
    toWorld(at, x, 0, z, c);
    const on = env.cell(c.x, c.y, c.z), under = env.cell(c.x, c.y - 1, c.z);
    if (on === 'unknown' || under === 'unknown') o.far = true;
    if (on !== 'open' && !(part === 'bay' && on === 'block')) {
      pad[i] = PAD_DIG;
      o.dig++;
    } else if (under !== 'full' && under !== 'block') {
      pad[i] = PAD_FILL;
      o.fill++;
    }
    // A belt or a pole may stay in a lane; nothing may stand anywhere else.
    if (base.beltAt(c.x, c.y, c.z) || base.powerPieceAt(c.x, c.y, c.z) || base.tipsOutAt(c.x, c.y, c.z)) o.bad ||= part !== 'lane';
    if (base.liftAt(c.x, c.y, c.z)) o.bad = true;
    // The mast, the tray and the rails need the whole way up; a lane and the post, your height; a crane's bridge, all over its towers.
    const top = part === 'foot' || part === 'tray' || part === 'rail' ? S.over : part === 'bay' ? 1 : 3;
    for (let y = 1; y < top && !o.high; y++) if (env.cell(c.x, c.y + y, c.z) !== 'open') o.high = true;
    if (S.crane) for (let y = Math.max(top, S.high); y < S.over && !o.high; y++) if (env.cell(c.x, c.y + y, c.z) !== 'open') o.high = true;
  }
  return o;
}

/** Whether a piece, the lander or a lift stands on a footprint; belts were looked at cell by cell. */
function onRect(base: Base, rect: Rect, lander: Vec3): string | null {
  if (base.byLander(rect, lander)) return 'Blocked';
  const cells = new Set([...base.belts.map((b) => `${b.x + 0.5},${b.z + 0.5}`)]);
  if (pieceRects(base).some((r) => !(r.yaw === 0 && r.hx === 0.5 && r.hz === 0.5 && cells.has(`${r.x},${r.z}`)) && overlap(rect, r))) return 'Blocked';
  return base.lifts.some((l) => overlap(rect, { x: l.x + l.size / 2, z: l.z + l.size / 2, yaw: 0, hx: l.size / 2, hz: l.size / 2 })) ? LIFT_HERE : null;
}

const readWhy = (r: PadRead): string | null => (r.far ? 'Blocked' : r.dig || r.fill ? notLevel(r.dig, r.fill) : r.high ? PAD_HIGH : r.bad ? 'Blocked' : null);

/** Whether someone at p stands where the parts of a pad's cells from z0 to z1 go. */
function standsOn(at: YardAt, S: YardSpec, z0: number, z1: number, height: number, p: Vec3): boolean {
  if (p.y > at.y + height || p.y + T.onFoot.height < at.y) return false;
  const r = T.onFoot.radius, near = { x: 0, y: 0, z: 0 };
  for (let z = z0; z <= z1; z++) for (let x = -S.half; x <= S.half; x++) {
    const part = padPart(x, z, S);
    if (part === 'lane' || part === 'bay') continue;
    toWorld(at, x, 0, z, near);
    if (distToRect({ x: near.x + 0.5, z: near.z + 0.5, yaw: 0, hx: 0.5, hz: 0.5 }, p) < r) return true;
  }
  return false;
}

/**
 * Works out a storage yard (storage yard design, "The pad"): every cell under the pad all solid with nothing on it, but
 * placed blocks in the towers' places; the tray, the mast or the rails, and the post open to the sky; clear of the
 * lander, every other piece but belts and poles in its lanes, and who stands where its parts go; its wires from the post;
 * then the kit. `rails`: the sections a rail crane on the move has.
 */
export function planYard(base: Base, aim: Vec3, yaw: number, env: YardEnv, kind: 'yardarm' | 'railcrane' = 'yardarm', rails?: boolean[]): YardPlacement {
  const what: { kind: typeof kind; rails?: boolean[] } = { kind, ...(rails?.length ? { rails } : {}) }, S = specOf(what), at = { ...snapYard(aim, yaw), ...what };
  const out: YardPlacement = { ...at, legs: [0, 0, 0, 0], why: null, wires: [], pad: new Uint8Array((2 * S.half + 1) * (S.z1 - S.z0 + 1)) };
  const read = readPad(base, at, S, S.z0, S.z1, env, out.pad);
  const fail = (why: string): YardPlacement => {
    out.why = why;
    return out;
  };
  if (!base.inRange(at.x, at.z, env.lander)) return fail('Too far from the lander');
  const bad = onRect(base, padRect(at), env.lander) ?? readWhy(read);
  if (bad) return fail(bad);
  if (env.bodies.some((p) => standsOn(at, S, S.z0, S.z1, MODULES.yardarm.height, p))) return fail('Blocked');
  const boxes = moduleBoxes(out);
  if (boxes.some((b) => wireHits(base, b))) return fail(ON_WIRE);
  const world = env.world, open = env.open ?? ((ix: number, iy: number, iz: number) => world(ix + 0.5, iy + 0.5, iz + 0.5) <= 0);
  out.wires = wiresFor(base, accessPoint(out), { open, short: env.short }, boxes);
  if (base.wires.length + out.wires.length > T.power.maxWires) return fail(TOO_MANY_WIRES);
  const why = env.short(kind);
  return why ? fail(why) : out;
}

/**
 * Works out a rail section (storage yard design, "The rail crane"): aimed within `snap` m of a crane's far end it lies
 * there, its pad held to the crane's own rules; anywhere else it is refused. Its frame's cell is the middle of its row
 * nearest the crane.
 */
export function planRail(base: Base, aim: Vec3, yaw: number, env: YardEnv): RailPlacement {
  let m: Module | null = null, near: number = T.yard.crane.snap;
  for (const c of base.modules) {
    if (c.kind !== 'railcrane' || Math.abs(aim.y - c.y) > T.yard.crane.snap) continue;
    const d = distToRect(sectionRect(c, c.rails?.length ?? 0), aim);
    if (d < near) [m, near] = [c, d];
  }
  const n = m?.rails?.length ?? 0, cells = sectionCells(n), pad = new Uint8Array((2 * SMALL_CRANE.half + 1) * SECTION);
  const c = m && toWorld(m, 0, 0, cells.z1);
  const out: RailPlacement = { kind: 'rail', crane: m?.id ?? -1, ...(m && c ? { x: c.x + 0.5, y: m.y, z: c.z + 0.5, yaw: m.yaw } : snapYard(aim, yaw)), why: null, pad };
  const fail = (why: string): RailPlacement => {
    out.why = why;
    return out;
  };
  if (!m) return fail(NO_CRANE);
  if (n >= T.yard.crane.sections) return fail(LONGEST);
  const S = specOf({ kind: 'railcrane', rails: [...(m.rails ?? []), true] }), read = readPad(base, m, S, cells.z0, cells.z1, env, pad), rect = sectionRect(m, n);
  const bad = onRect(base, rect, env.lander) ?? readWhy(read);
  if (bad) return fail(bad);
  if (env.bodies.some((p) => standsOn(m, S, cells.z0, cells.z1, 1, p))) return fail('Blocked');
  if (wireHits(base, { x: rect.x, z: rect.z, yaw: rect.yaw, hx: rect.hx, hz: rect.hz, y0: m.y, y1: m.y + S.wall })) return fail(ON_WIRE);
  const why = env.short('rail');
  return why ? fail(why) : out;
}
