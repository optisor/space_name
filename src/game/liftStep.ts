// The lifts each frame (mines stage 4): pure, no Three.js. The session hands in the pieces it owns: the lifts and their
// cages, the walker, the drops and the ground items, and the collision shape's cage setter.
import { TUNING as T } from '../data/tuning';
import type { Lift, Piece } from './base';
import { liftSides, liftTop, type LiftCage } from './lift';

const L = T.lift, R = T.onFoot.radius, G = T.gear;
/** How far from the footprint's edge a mule stepping off is set down: half its length and lift.muleOff. */
const MULE_OFF = G.muleLength / 2 + L.muleOff;

/** The walker as the lift sees it: feet x, y, z, horizontal speed, and the platform move. */
export interface LiftRider { x: number; y: number; z: number; vx: number; vz: number; carry(dy: number): void }
/** A drop: x, y, z its middle; one held in a claw or flying to the camera does not ride. */
export interface LiftDrop { x: number; y: number; z: number; held?: boolean; flight: number }
/** A ground item: x, y, z its lowest point. */
export interface LiftItem { x: number; y: number; z: number }
/**
 * The mule as the lift sees it (edit and big lift, 4): x, y, z its footprint's middle at its ground, its heading, whether
 * it follows, and the big lift it is parked in (null when none). Mule.park, carry and unpark.
 */
export interface LiftMule {
  x: number; y: number; z: number; heading: number;
  readonly following: boolean;
  readonly parkedOn: number | null;
  park(lift: number, x: number, y: number, z: number, heading: number): void;
  carry(dy: number): void;
  unpark(x: number, y: number, z: number, heading: number): void;
}

/** Why a cage waits: someone (the walker) or the mule under it; false when none does. */
export type LiftWait = false | 'rider' | 'mule';

export interface LiftStepWorld {
  readonly lifts: readonly Lift[];
  /** Base.liftWants: set for every lift each step. */
  readonly wants: Map<number, boolean>;
  powered(id: number): boolean;
  cage(l: Lift): LiftCage;
  /** Moves a cage in the collision shape (BaseShape.setCage). */
  setCage(id: number, y: number): void;
  /** The walker, or null while aboard. */
  readonly rider: LiftRider | null;
  readonly drops: readonly LiftDrop[] | null;
  readonly items: readonly LiftItem[] | null;
  /** The mule, or null while it is not stepped (its ground not loaded); it rides only a big lift. */
  readonly mule?: LiftMule | null;
  /** Whether a cell is open (as the stops are found): where a mule stepping off is set down. */
  open?(x: number, y: number, z: number): boolean;
  /** A parked mule found no open side with a floor at the stop its cage came to: it stays parked. */
  muleTrapped?(): void;
  /** Someone a rising cage met, not riding it, is moved up out of it. */
  unstick(): void;
  /**
   * Where an idle cage goes back to (equipment screens): the top stop when the lift waits at the surface and its stops
   * are known, else null (it waits where it stopped). Left out, none does.
   */
  home?(l: Lift): number | null;
}

/** Whether a point's x, z lie in a lift's column: its whole size × size footprint. */
export const inColumn = (l: Lift, x: number, z: number): boolean => x >= l.x && x <= l.x + l.size && z >= l.z && z <= l.z + l.size;

/** Whether the rider's feet rest on a lift's cage floor: in its column, within lift.ride of the floor. */
export const ridesCage = (r: LiftRider, l: Lift): boolean => inColumn(l, r.x, r.z) && Math.abs(r.y - l.cage) <= L.ride;

/**
 * Keeps a rider in a moving cage: the feet held a body's radius inside the column on every side, and any speed out
 * through a side stopped. Stopped at a stop, nothing holds you.
 */
export function keepIn(r: LiftRider, l: Lift): void {
  const lo = l.x + R, hi = l.x + l.size - R, zlo = l.z + R, zhi = l.z + l.size - R;
  if (r.x <= lo) {
    r.x = lo;
    if (r.vx < 0) r.vx = 0;
  } else if (r.x >= hi) {
    r.x = hi;
    if (r.vx > 0) r.vx = 0;
  }
  if (r.z <= zlo) {
    r.z = zlo;
    if (r.vz < 0) r.vz = 0;
  } else if (r.z >= zhi) {
    r.z = zhi;
    if (r.vz > 0) r.vz = 0;
  }
}

/** Whether a thing whose bottom is at `bottom` with x, z lies on a cage floor: in its column, from just under it to a drop's size over it. */
const onFloor = (l: Lift, x: number, bottom: number, z: number): boolean => {
  const d = bottom - l.cage;
  return inColumn(l, x, z) && d >= -L.rest && d <= T.blockDig.dropSize;
};

/** Whether the mule stands on a big lift's cage floor: in its column, its ground within lift.ride of the floor. */
export const muleRides = (m: LiftMule, l: Lift): boolean => l.size === 2 && inColumn(l, m.x, m.z) && Math.abs(m.y - l.cage) <= L.ride;

/**
 * Whether the mule boards a big lift whose cage starts moving (edit and big lift, 4): it stands on the floor; or the
 * walker rides it and the mule follows, its middle within muleFollow + lift.muleBoard of the footprint's middle and
 * within lift.muleBoardRise of the floor. Never a small lift, nor a mule already parked.
 */
export function muleBoards(m: LiftMule, l: Lift, riding: boolean): boolean {
  if (l.size !== 2 || m.parkedOn !== null) return false;
  if (muleRides(m, l)) return true;
  const h = l.size / 2;
  return riding && m.following && Math.abs(m.y - l.cage) <= L.muleBoardRise
    && Math.hypot(m.x - l.x - h, m.z - l.z - h) <= G.muleFollow + L.muleBoard;
}

/** The refusal for moving or taking back a lift the mule is parked in. */
export const MULE_IN_LIFT = 'The mule is in the lift';

/**
 * Why M or X may not take a piece because of the mule (edit and big lift, final review): a lift it is parked in (else it
 * stays parked for good). Null for any other piece, or with no mule.
 */
export function muleRefusal(p: Piece, m: Pick<LiftMule, 'parkedOn'> | null): string | null {
  return p.kind === 'lift' && m !== null && m.parkedOn !== null && p.lift.id === m.parkedOn ? MULE_IN_LIFT : null;
}

/**
 * Whether a big lift's cage, just snapped to its stop at a visit's start, should take the mule back as parked (edit and
 * big lift, final review): the save keeps no parked state, so a mule saved parked is found loose in the column. True
 * for a big lift, a mule not parked, its middle in the column, its ground from a metre under the shaft's bottom to a
 * metre over its top.
 */
export function muleSavedParked(l: Lift, m: Pick<LiftMule, 'x' | 'y' | 'z' | 'parkedOn'>): boolean {
  return l.size === 2 && m.parkedOn === null && inColumn(l, m.x, m.z) && m.y >= l.y0 - 1 && m.y <= liftTop(l) + 1;
}

/** A stop's opening at floor height y in a side cell: open there and over it, with a floor under it. */
const opening = (open: (x: number, y: number, z: number) => boolean, x: number, y: number, z: number): boolean =>
  open(x, y, z) && open(x, y + 1, z) && !open(x, y - 1, z);

/** The heading that faces (dx, dz): forward is (−sin, −cos) of it. */
const facing = (dx: number, dz: number): number => Math.atan2(-dx, -dz);

/** Parks the mule in a big cage's middle, facing the first opening of the stop it goes to (else as it faces). */
function park(m: LiftMule, l: Lift, target: number, open?: (x: number, y: number, z: number) => boolean): void {
  let heading = m.heading;
  if (open) {
    for (const s of liftSides(l)) {
      if (!opening(open, s.x, target, s.z)) continue;
      heading = facing(s.dx, s.dz);
      break;
    }
  }
  m.park(l.id, l.x + l.size / 2, l.cage, l.z + l.size / 2, heading);
}

/**
 * Sets a parked mule down off its cage at stop y: on the side whose opening is nearest the walker (the first, with no
 * walker), its middle MULE_OFF out from the footprint's edge, facing out, where that cell is open with a floor. False,
 * still parked, when no side will do.
 */
export function stepOff(m: LiftMule, l: Lift, y: number, open: (x: number, y: number, z: number) => boolean, r: { x: number; z: number } | null): boolean {
  let best = -1, bx = 0, bz = 0, bh = 0, bd = Infinity;
  const sides = liftSides(l);
  for (let i = 0; i < sides.length; i++) {
    const s = sides[i];
    if (!opening(open, s.x, y, s.z)) continue;
    // Out from the edge along the side's axis, level with the side cell across it.
    const x = s.dx !== 0 ? (s.dx > 0 ? l.x + l.size : l.x) + s.dx * MULE_OFF : s.x + 0.5;
    const z = s.dz !== 0 ? (s.dz > 0 ? l.z + l.size : l.z) + s.dz * MULE_OFF : s.z + 0.5;
    if (!opening(open, Math.floor(x), y, Math.floor(z))) continue;
    const d = r ? Math.hypot(s.x + 0.5 - r.x, s.z + 0.5 - r.z) : i;
    if (d >= bd) continue;
    best = i;
    bx = x;
    bz = z;
    bh = facing(s.dx, s.dz);
    bd = d;
  }
  if (best < 0) return false;
  m.unpark(bx, y, bz, bh);
  return true;
}

/**
 * A still cage's idle time (equipment screens): after lift.homeAfter s still, empty and powered, one whose lift waits
 * at the surface goes back to its top stop. The count starts again while it has no power or someone is in it (the
 * walker in its cage's room, the mule parked on it or standing on its floor), so it runs from when it was last empty
 * and powered.
 */
function goHome(dt: number, w: LiftStepWorld, l: Lift, c: LiftCage, r: LiftRider | null): void {
  const m = w.mule ?? null;
  if (!w.powered(l.id) || (r && inColumn(l, r.x, r.z) && r.y >= l.cage - 0.1 && r.y <= l.cage + L.cageHeight)
    || (m && (m.parkedOn === l.id || muleRides(m, l)))) {
    c.idle = 0;
    return;
  }
  c.idle += dt;
  if (c.idle < L.homeAfter) return;
  const home = w.home?.(l) ?? null;
  if (home === null || Math.abs(c.y - home) <= 1e-6) return;
  c.target = home;
}

/**
 * One frame of every lift: each wants power while its cage has a target and steps with the power it has. A cage
 * coming down onto someone (or, a big one, the mule) in the shaft under it waits (the return says who). A moving
 * (powered) cage first keeps its rider in, then (a big one starting off) parks the mule that boards, then carries the
 * rider, the parked mule, the drops and the ground items lying on its floor (only those on it, never ones under it),
 * then moves in the collision shape; at its stop the parked mule steps off. Going up the rider moves first and then the floor, going down the
 * floor first; nothing runs in between. Allocates nothing but when the mule boards or steps off.
 */
export function stepLifts(dt: number, w: LiftStepWorld): LiftWait {
  let waiting: LiftWait = false;
  const r = w.rider;
  for (const l of w.lifts) {
    const c = w.cage(l);
    if (c.target === null) goHome(dt, w, l, c, r);
    w.wants.set(l.id, c.target !== null);
    if (c.target === null) continue;
    const riding = !!r && ridesCage(r, l);
    const near = !!r && r.x > l.x - R && r.x < l.x + l.size + R && r.z > l.z - R && r.z < l.z + l.size + R;
    const reach = c.y - L.speed * dt - L.floor - 0.05;
    if (r && !riding && near && c.target < c.y && r.y < c.y && r.y + T.onFoot.height > reach) {
      waiting = 'rider';
      continue;
    }
    // The mule rides a big lift only (edit and big lift, 4); one in the shaft under a cage coming down is waited for.
    const m = l.size === 2 ? w.mule ?? null : null;
    if (m && m.parkedOn === null && inColumn(l, m.x, m.z) && c.target < c.y && m.y < c.y && m.y + G.muleBody[1] > reach) {
      waiting = 'mule';
      continue;
    }
    // A cage without power stands still: nothing holds its rider in.
    const powered = w.powered(l.id);
    if (riding && powered) keepIn(r!, l);
    const target = c.target, departing = c.departing;
    const move = c.step(dt, powered);
    if (move === 0) continue;
    // A cage starting off with you takes the following mule near it (or one on its floor), parked in its middle: only
    // on a trip's first moving frame (l.cage is still the stop it left), never one met on the way.
    if (m && departing && muleBoards(m, l, riding)) park(m, l, target, w.open);
    const mule = !!m && m.parkedOn === l.id;
    if (riding) r!.carry(move);
    if (mule) m!.carry(move);
    const half = T.blockDig.dropSize / 2;
    if (w.drops) {
      for (const d of w.drops) if (!d.held && d.flight < 0 && onFloor(l, d.x, d.y - half, d.z)) d.y += move;
    }
    if (w.items) for (const g of w.items) if (onFloor(l, g.x, g.y, g.z)) g.y += move;
    l.cage = c.y;
    w.setCage(l.id, c.y);
    // At its stop, the parked mule steps off onto the stop's floor (or, with no way out, stays parked).
    if (mule && c.target === null && w.open && !stepOff(m!, l, c.y, w.open, r)) w.muleTrapped?.();
    if (!riding && near) w.unstick();
  }
  return waiting;
}

/**
 * Whether E works a lift looked at `lift` m away: it is in reach and nothing else looked at (ground, the loading port,
 * the builder unit: each its distance along the view, Infinity when not met) is nearer.
 */
export function liftNearest(lift: number, ...others: number[]): boolean {
  if (!(lift <= L.callReach)) return false;
  for (const t of others) if (t < lift) return false;
  return true;
}
