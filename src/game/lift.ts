// The lift (mines design, stage 4): pure, no world and no Three.js. Its stops are worked out from the world's cells,
// and its cage moves toward a stop at lift.speed while it has power.
import { TUNING as T } from '../data/tuning';

/**
 * A lift's run: its column, from its bottom cell y0, where the cage rests on the floor below, up to its top cell y1. Its
 * footprint is size × size cells from (x, z) up x and z: 1 for the lift, 2 for the big lift (edit and big lift, 4);
 * left out, 1.
 */
export interface LiftRun { x: number; z: number; y0: number; y1: number; size?: number }

/** The four sides of the shaft, in x and z. */
export const LIFT_SIDES: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** A cell beside a lift's footprint: its column (x, z), and the side (dx, dz) of the shaft it lies off (LIFT_SIDES). */
export interface LiftSide { x: number; z: number; dx: number; dz: number }

/**
 * The cells beside a lift's size × size footprint, side by side (4 for the lift, 8 for the big lift): for each of
 * LIFT_SIDES in order, the cells along that side from low x or z up.
 */
export function liftSides(l: { x: number; z: number; size?: number }): LiftSide[] {
  const s = l.size ?? 1, out: LiftSide[] = [];
  for (const [dx, dz] of LIFT_SIDES) {
    for (let i = 0; i < s; i++) {
      // Off +x or -x the cells run along z; off +z or -z along x.
      const x = dx > 0 ? l.x + s : dx < 0 ? l.x - 1 : l.x + i;
      const z = dz > 0 ? l.z + s : dz < 0 ? l.z - 1 : l.z + i;
      out.push({ x, z, dx, dz });
    }
  }
  return out;
}

/** The top cell a lift's run takes: the cage at its top stop (y1) reaches up through lift.cageHeight. */
export const liftTop = (l: { y1: number }): number => l.y1 + Math.ceil(T.lift.cageHeight) - 1;

/** The highest cell the lift's power tower takes (lift power tower): lift.tower.height over its top stop's floor. */
export const towerTop = (l: { y1: number }): number => l.y1 + Math.ceil(T.lift.tower.height) - 1;

/** The highest cell a lift owns: the cage's room or the tower's, whichever is higher. */
export const liftRoomTop = (l: { y1: number }): number => Math.max(liftTop(l), towerTop(l));

/**
 * The cage floor heights a lift stops at, bottom to top (mines design, 4): its bottom (y0) and top (y1), and every y
 * between where a cell beside its footprint (`liftSides`) opens onto a floor you can step onto: the side cell open, the
 * cell above it open and the cell below it closed. Call again when blocks change: a tunnel dug later is a stop, one
 * filled stops being one.
 */
export function liftStops(lift: LiftRun, open: (ix: number, iy: number, iz: number) => boolean): number[] {
  const out = [lift.y0], sides = liftSides(lift);
  for (let y = lift.y0 + 1; y < lift.y1; y++) {
    for (const { x, z } of sides) {
      if (open(x, y, z) && open(x, y + 1, z) && !open(x, y - 1, z)) {
        out.push(y);
        break;
      }
    }
  }
  if (lift.y1 > lift.y0) out.push(lift.y1);
  return out;
}

/** The stop nearest a height (the lower on a tie); the height itself when there are none. */
export function nearestStop(stops: readonly number[], y: number): number {
  let best = y, bestD = Infinity;
  for (const s of stops) {
    const d = Math.abs(s - y);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

/** A lift's cage: its floor's height, m, and the stop it is going to, or null when it is still. */
export class LiftCage {
  y: number;
  private to: number | null = null;
  /**
   * The cage was given a target while still and has not moved yet (edit and big lift, final review): its next nonzero
   * step is a trip's first, the only one the mule boards on. Cleared by that step, or when the target is cleared.
   */
  departing = false;
  /** Seconds still since its last trip (or since made); 0 whenever a target is set (equipment screens). */
  idle = 0;

  constructor(y: number) {
    this.y = y;
  }

  /** The stop it is going to, or null when it is still. Set while still, the cage is departing. */
  get target(): number | null {
    return this.to;
  }

  set target(t: number | null) {
    if (t === null) this.departing = false;
    else if (this.to === null) this.departing = true;
    if (t !== null) this.idle = 0;
    this.to = t;
  }

  /**
   * Moves the cage dt seconds toward its target at lift.speed when powered, stopping exactly on it (the target is then
   * null). Unpowered, or with no target, it stays. Returns the move, m (up is positive).
   */
  step(dt: number, powered: boolean): number {
    if (this.to === null || !powered || !(dt > 0)) return 0;
    const left = this.to - this.y, most = T.lift.speed * dt;
    this.idle = 0;
    if (Math.abs(left) <= most) {
      this.y = this.to;
      this.to = null;
      this.departing = false;
      return left;
    }
    const move = left > 0 ? most : -most;
    this.y += move;
    this.departing = false;
    return move;
  }
}

/** A stop's opening (mines stage 4): the open cell (x, z) beside the footprint at floor y, and the way out to it (dx, dz). */
export interface StopOpening { y: number; x: number; z: number; dx: number; dz: number }
