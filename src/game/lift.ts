// The lift (mines design, stage 4): pure, no world and no Three.js. Its stops are worked out from the world's cells,
// and its cage moves toward a stop at lift.speed while it has power.
import { TUNING as T } from '../data/tuning';

/** A lift's run: its column (x, z), from its bottom cell y0, where the cage rests on the floor below, up to its top cell y1. */
export interface LiftRun { x: number; z: number; y0: number; y1: number }

/** The four sides of the shaft, in x and z. */
export const LIFT_SIDES: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SIDES = LIFT_SIDES;

/** The top cell a lift's run takes: the cage at its top stop (y1) reaches up through lift.cageHeight. */
export const liftTop = (l: { y1: number }): number => l.y1 + Math.ceil(T.lift.cageHeight) - 1;

/**
 * The cage floor heights a lift stops at, bottom to top (mines design, 4): its bottom (y0) and top (y1), and every y
 * between where a side of the shaft opens onto a floor you can step onto: the side cell open, the cell above it open
 * and the cell below it closed. Call again when blocks change: a tunnel dug later is a stop, one filled stops being one.
 */
export function liftStops(lift: LiftRun, open: (ix: number, iy: number, iz: number) => boolean): number[] {
  const out = [lift.y0];
  for (let y = lift.y0 + 1; y < lift.y1; y++) {
    for (const [dx, dz] of SIDES) {
      const x = lift.x + dx, z = lift.z + dz;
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
  target: number | null = null;

  constructor(y: number) {
    this.y = y;
  }

  /**
   * Moves the cage dt seconds toward its target at lift.speed when powered, stopping exactly on it (the target is then
   * null). Unpowered, or with no target, it stays. Returns the move, m (up is positive).
   */
  step(dt: number, powered: boolean): number {
    if (this.target === null || !powered || !(dt > 0)) return 0;
    const left = this.target - this.y, most = T.lift.speed * dt;
    if (Math.abs(left) <= most) {
      this.y = this.target;
      this.target = null;
      return left;
    }
    const move = left > 0 ? most : -most;
    this.y += move;
    return move;
  }
}
