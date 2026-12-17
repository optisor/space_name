// The lifts each frame (mines stage 4): pure, no Three.js. The session hands in the pieces it owns: the lifts and their
// cages, the walker, the drops and the ground items, and the collision shape's cage setter.
import { TUNING as T } from '../data/tuning';
import type { Lift } from './base';
import type { LiftCage } from './lift';

const L = T.lift, R = T.onFoot.radius;

/** The walker as the lift sees it: feet x, y, z, horizontal speed, and the platform move. */
export interface LiftRider { x: number; y: number; z: number; vx: number; vz: number; carry(dy: number): void }
/** A drop: x, y, z its middle; one held in a claw or flying to the camera does not ride. */
export interface LiftDrop { x: number; y: number; z: number; held?: boolean; flight: number }
/** A ground item: x, y, z its lowest point. */
export interface LiftItem { x: number; y: number; z: number }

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
  /** Someone a rising cage met, not riding it, is moved up out of it. */
  unstick(): void;
}

/** Whether a point's x, z lie in a lift's column. */
const inColumn = (l: Lift, x: number, z: number): boolean => x >= l.x && x <= l.x + 1 && z >= l.z && z <= l.z + 1;

/** Whether the rider's feet rest on a lift's cage floor: in its column, within lift.ride of the floor. */
export const ridesCage = (r: LiftRider, l: Lift): boolean => inColumn(l, r.x, r.z) && Math.abs(r.y - l.cage) <= L.ride;

/**
 * Keeps a rider in a moving cage: the feet held a body's radius inside the column on every side, and any speed out
 * through a side stopped. Stopped at a stop, nothing holds you.
 */
export function keepIn(r: LiftRider, l: Lift): void {
  const lo = l.x + R, hi = l.x + 1 - R, zlo = l.z + R, zhi = l.z + 1 - R;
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

/**
 * One frame of every lift: each wants power while its cage has a target and steps with the power it has. A cage
 * coming down onto someone in the shaft under it waits (the return is true then). A moving (powered) cage first keeps its
 * rider in, then carries the rider, the drops and the ground items lying on its floor (only those on it, never ones
 * under it), then moves in the collision shape. Going up the rider moves first and then the floor, going down the
 * floor first; nothing runs in between. Allocates nothing.
 */
export function stepLifts(dt: number, w: LiftStepWorld): boolean {
  let waiting = false;
  const r = w.rider;
  for (const l of w.lifts) {
    const c = w.cage(l);
    w.wants.set(l.id, c.target !== null);
    if (c.target === null) continue;
    const riding = !!r && ridesCage(r, l);
    const near = !!r && r.x > l.x - R && r.x < l.x + 1 + R && r.z > l.z - R && r.z < l.z + 1 + R;
    if (r && !riding && near && c.target < c.y && r.y < c.y && r.y + T.onFoot.height > c.y - L.speed * dt - L.floor - 0.05) {
      waiting = true;
      continue;
    }
    // A cage without power stands still: nothing holds its rider in.
    const powered = w.powered(l.id);
    if (riding && powered) keepIn(r!, l);
    const move = c.step(dt, powered);
    if (move === 0) continue;
    if (riding) r!.carry(move);
    const half = T.blockDig.dropSize / 2;
    if (w.drops) {
      for (const d of w.drops) if (!d.held && d.flight < 0 && onFloor(l, d.x, d.y - half, d.z)) d.y += move;
    }
    if (w.items) for (const g of w.items) if (onFloor(l, g.x, g.y, g.z)) g.y += move;
    l.cage = c.y;
    w.setCage(l.id, c.y);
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
