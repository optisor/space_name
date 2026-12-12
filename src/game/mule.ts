import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { Cargo } from './cargo';
import type { Solidity } from './player';

const G = T.gear;
export type MuleMode = 'follow' | 'stay';

/** Half the footprint's length and width, m. */
const HALF_L = 1;
const HALF_W = 0.7;
/**
 * Ground samples as (along, across) offsets from the centre: five rows from the front back, each left, middle, right.
 * Besides the corners and centre they take the edges, so a block's corner pokes in at most half their spacing.
 */
const ROWS = 5;
const PTS: readonly (readonly [number, number])[] = Array.from({ length: ROWS * 3 }, (_, i) => [
  HALF_L - Math.floor(i / 3) * ((2 * HALF_L) / (ROWS - 1)),
  (i % 3 - 1) * HALF_W,
] as const);
const CENTRE = (ROWS - 1) / 2 * 3 + 1;
const BACK = (ROWS - 1) * 3;
/** Heights above the ground checked for the body's clearance, m. */
const BODY = [0.65, 1.2];
/** Steering offsets either side of the direct heading. */
const TURNS = [20, 40, 60, 90].map((d) => (d * Math.PI) / 180);
/** Spacing of the column scan, m; the surface is then found by halving within one cell. */
const CELL = 0.05;
/** How far below the body the ground is searched while driving, m: deeper than the footprint spans on its steepest slope. */
const DOWN = 3;
/** Fall acceleration when no gravity is given, m/s². */
const FALL = 3;
const MAX_SLOPE = Math.tan((G.muleSlope * Math.PI) / 180);
/** Slack on the step height, m. */
const EPS = 0.01;
/** A steering heading is kept while within this of the direct one. */
const KEEP = (135 * Math.PI) / 180;
/** An angle wrapped into −π to π. */
const turn = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** Closing this much on the target counts as progress, m. */
const GAIN = 0.25;
/** Seconds without progress before steering tries the other side first; each sweep after that is twice as long. */
const FLIP = 4;

const solid = (s: Solidity, x: number, y: number, z: number): boolean => !(s(x, y, z) <= 0);

/**
 * The surface height of the column at (x, z), searched from muleStep above y down to `down` below it: +∞ when the top
 * of the search is already rock (too high to climb), −∞ when there is no ground in reach. The result depends only on
 * the ground, not on y (the scan runs on a fixed grid and halves within one cell), so a resting mule does not jitter.
 */
function surface(s: Solidity, x: number, z: number, y: number, down: number): number {
  const top = Math.floor((y + G.muleStep + 0.1) / CELL);
  if (solid(s, x, top * CELL, z)) return Infinity;
  const bottom = Math.floor((y - down) / CELL);
  for (let n = top - 1; n >= bottom; n--) {
    if (!solid(s, x, n * CELL, z)) continue;
    let lo = n * CELL, hi = (n + 1) * CELL;
    for (let k = 0; k < 10; k++) {
      const mid = (lo + hi) / 2;
      if (solid(s, x, mid, z)) lo = mid;
      else hi = mid;
    }
    return hi;
  }
  return -Infinity;
}

/** A ground sample with no ground in reach counts as level with `c`. */
const level = (h: number, c: number): number => (h === -Infinity ? c : h);

/**
 * The tracked carrier (gear design, 5): a 2 m × 1.4 m footprint that rests on the ground and follows a target point,
 * steering round what it cannot climb. x, y, z is the footprint's centre on the ground; forward is
 * (−sin heading, −cos heading), as the player's yaw. Solid is > 0; unknown (NaN) counts as solid.
 */
export class Mule {
  heading = 0;
  mode: MuleMode = 'follow';
  readonly cargo = new Cargo(G.muleKg);
  /** Has not closed on the target for muleStuck seconds while following. */
  stuck = false;
  private vy = 0;
  private onGround = false;
  /** Ground heights at the samples of the last footprint tested. */
  private readonly h = new Float64Array(PTS.length);
  /** Seconds without progress, and progress since then, m. */
  private stall = 0;
  private gain = 0;
  /** Which side steering tries first (+1 turns the heading up), and when it next swaps. */
  private side = 1;
  private leg = FLIP;
  private nextFlip = FLIP;
  /** The heading it is steering round something on, NaN when it drives straight at the target. */
  private steer = NaN;

  constructor(public x: number, public y: number, public z: number) {}

  /** m/s: muleSpeed empty down to muleSpeedLoaded at the cargo limit. */
  speed(): number {
    const share = Math.min(1, this.cargo.kg() / this.cargo.limitKg);
    return G.muleSpeed + (G.muleSpeedLoaded - G.muleSpeed) * share;
  }

  /** The footprint at (x, z) facing `heading` comes to rest at this height (+∞ when a column is too high). */
  private rest(s: Solidity, x: number, z: number, heading: number, y: number, down: number): number {
    const fx = -Math.sin(heading), fz = -Math.cos(heading), rx = Math.cos(heading), rz = -Math.sin(heading);
    let top = -Infinity;
    for (let i = 0; i < PTS.length; i++) {
      const a = PTS[i][0], b = PTS[i][1];
      const v = surface(s, x + fx * a + rx * b, z + fz * a + rz * b, y, down);
      this.h[i] = v;
      if (v === Infinity) return Infinity;
      if (v > top) top = v;
    }
    return top;
  }

  /** Whether the footprint can move to (x, z) facing `heading`: a climb of at most muleStep, a slope of at most muleSlope, room for the body. */
  private passable(s: Solidity, x: number, z: number, heading: number): boolean {
    const r = this.rest(s, x, z, heading, this.y, DOWN);
    if (r === Infinity || r - this.y > G.muleStep + EPS) return false;
    if (r !== -Infinity) {
      // The ground's rise from the centre to the front row, and from the back row to the centre; the tilt across.
      const h = this.h, c = level(h[CENTRE], r);
      let front = 0, back = 0, left = 0, right = 0;
      for (let k = 0; k < 3; k++) {
        front += level(h[k], c);
        back += level(h[BACK + k], c);
      }
      for (let i = 0; i < ROWS; i++) {
        left += level(h[i * 3], c);
        right += level(h[i * 3 + 2], c);
      }
      const along = Math.max(front / 3 - c, c - back / 3) / HALF_L;
      const across = Math.abs(left - right) / ROWS / (2 * HALF_W);
      if (Math.hypot(along, across) > MAX_SLOPE) return false;
    }
    const base = r === -Infinity ? this.y : r;
    const fx = -Math.sin(heading), fz = -Math.cos(heading), rx = Math.cos(heading), rz = -Math.sin(heading);
    for (let i = 0; i < PTS.length; i++) {
      const px = x + fx * PTS[i][0] + rx * PTS[i][1], pz = z + fz * PTS[i][0] + rz * PTS[i][1];
      for (const b of BODY) if (solid(s, px, base + b, pz)) return false;
    }
    return true;
  }

  /**
   * Tries moving `dist` along `heading`, turned to face it, or else still facing as it is (there may be no room to turn
   * the footprint against a wall, and edging away first makes some); true when it moved.
   */
  private tryMove(s: Solidity, heading: number, dist: number): boolean {
    const x = this.x - Math.sin(heading) * dist, z = this.z - Math.cos(heading) * dist;
    if (this.passable(s, x, z, heading)) this.heading = heading;
    else if (!this.passable(s, x, z, this.heading)) return false;
    this.x = x;
    this.z = z;
    return true;
  }

  /** Follow: drives toward the target until within muleFollow of it. Then settles onto the ground or falls. */
  step(dt: number, target: Vec3, s: Solidity, gravity = FALL): void {
    const before = Math.hypot(target.x - this.x, target.z - this.z);
    const following = this.mode === 'follow';
    if (following && before > G.muleFollow) {
      const dist = Math.min(this.speed() * dt, before - G.muleFollow);
      const direct = Math.atan2(-(target.x - this.x), -(target.z - this.z));
      if (this.tryMove(s, direct, dist)) this.steer = NaN;
      else if (!(Math.abs(turn(this.steer - direct)) <= KEEP && this.tryMove(s, this.steer, dist))) {
        // Blocked: the nearest heading either side that is passable, kept while it stays so (choosing afresh each frame
        // dithers between the two sides along a wall).
        turns: for (const t of TURNS) {
          for (let k = 0; k < 2; k++) {
            const h = direct + (k === 0 ? this.side : -this.side) * t;
            if (this.tryMove(s, h, dist)) {
              this.steer = h;
              break turns;
            }
          }
        }
      }
    }
    const after = Math.hypot(target.x - this.x, target.z - this.z);

    // Stuck: no progress toward the target (its own movement aside) for muleStuck seconds while following and far.
    if (following && after > G.muleFollow + 1) {
      this.gain = Math.max(0, this.gain + before - after);
      if (this.gain >= GAIN) this.progress();
      else {
        this.stall += dt;
        if (this.stall >= this.nextFlip) {
          this.side = -this.side;
          this.steer = NaN;
          this.leg *= 2;
          this.nextFlip += this.leg;
        }
        if (this.stall >= G.muleStuck) this.stuck = true;
      }
    } else this.progress();

    // Ground-bound: rest on the surface, follow it down a step, or fall.
    const down = Math.max(DOWN, (this.vy + gravity * dt) * dt + 0.1);
    const g = this.rest(s, this.x, this.z, this.heading, this.y, down);
    if (g === Infinity) {
      this.vy = 0;
      return;
    }
    if (g !== -Infinity && (g >= this.y || (this.onGround && this.y - g <= G.muleStep + EPS))) {
      this.y = g;
      this.vy = 0;
      this.onGround = true;
      return;
    }
    this.onGround = false;
    this.vy += gravity * dt;
    const y = this.y - this.vy * dt;
    if (g !== -Infinity && y <= g) {
      this.y = g;
      this.vy = 0;
      this.onGround = true;
    } else this.y = y;
  }

  private progress(): void {
    this.gain = 0;
    this.stall = 0;
    this.stuck = false;
    this.leg = FLIP;
    this.nextFlip = FLIP;
  }

  toggle(): MuleMode {
    this.mode = this.mode === 'follow' ? 'stay' : 'follow';
    return this.mode;
  }

  near(p: Vec3, reach: number): boolean {
    return Math.hypot(p.x - this.x, p.y - this.y, p.z - this.z) <= reach;
  }

  toJSON(): { v: 1; x: number; y: number; z: number; heading: number; mode: MuleMode; cargo: unknown } {
    return { v: 1, x: this.x, y: this.y, z: this.z, heading: this.heading, mode: this.mode, cargo: this.cargo.toJSON() };
  }

  static fromJSON(j: unknown): Mule {
    const o = j as Record<string, unknown> | null;
    const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
    if (!o || typeof o !== 'object' || o.v !== 1 || !num(o.x) || !num(o.y) || !num(o.z) || !num(o.heading)
      || (o.mode !== 'follow' && o.mode !== 'stay')) throw new Error('Mule is corrupt');
    const cargo = Cargo.fromJSON(o.cargo);
    if (cargo.limitKg !== G.muleKg && cargo.kg() > G.muleKg) throw new Error('Mule is corrupt');
    const m = new Mule(o.x, o.y, o.z);
    m.heading = o.heading;
    m.mode = o.mode;
    for (const st of cargo.stacks) m.cargo.stacks.push(st);
    return m;
  }
}
