import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { Cargo } from './cargo';
import type { Solidity } from './player';

const G = T.gear;
export type MuleMode = 'follow' | 'stay';

/** Half the footprint's length and width, m. */
const HALF_L = G.muleLength / 2;
const HALF_W = G.muleWidth / 2;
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
const RAD = Math.PI / 180;
const TURNS = G.muleTurns.map((d) => d * RAD);
const KEEP = G.muleKeep * RAD;
const MAX_SLOPE = Math.tan(G.muleSlope * RAD);
// Numeric method, not behaviour: slack on the step height (m), halvings of a scan cell, the unbury search increment (m).
const EPS = 0.01;
const HALVINGS = 10;
const LIFT = 0.05;
/** What drive() did. */
const IDLE = 0;
const MOVED = 1;
const EDGE = 2;
/** An angle wrapped into −π to π. */
const turn = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

const solid = (s: Solidity, x: number, y: number, z: number): boolean => !(s(x, y, z) <= 0);

/**
 * The surface height of the column at (x, z), searched from muleStep above y down to `down` below it: +∞ when the top
 * of the search is already rock (too high to climb), −∞ when there is no ground in reach. The result depends only on
 * the ground, not on y (the scan runs on a fixed grid and halves within one cell), so a resting mule does not jitter.
 */
function surface(s: Solidity, x: number, z: number, y: number, down: number): number {
  const cell = G.muleCell;
  const top = Math.floor((y + G.muleStep + 0.1) / cell);
  if (solid(s, x, top * cell, z)) return Infinity;
  const bottom = Math.floor((y - down) / cell);
  for (let n = top - 1; n >= bottom; n--) {
    if (!solid(s, x, n * cell, z)) continue;
    let lo = n * cell, hi = (n + 1) * cell;
    for (let k = 0; k < HALVINGS; k++) {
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
  /** Has not closed on the target for muleStuck seconds while following, or is buried with no room above. */
  stuck = false;
  private vy = 0;
  private onGround = false;
  /** Inside rock with no free footprint within muleUnstickMax above. */
  private buried = false;
  /** The ground may differ from what it last rested on (set by groundChanged; cleared once settled again). */
  private dirty = true;
  /** Ground heights at the samples of the last footprint tested. */
  private readonly h = new Float64Array(PTS.length);
  /** The last rest() found the footprint's centre in rock or unknown ground (too high to climb). */
  private centreInRock = false;
  /** The climb, rise over run, of the last move passable() allowed. */
  private grade = 0;
  /** Seconds without progress, and progress since then, m. */
  private stall = 0;
  private gain = 0;
  /** Which side steering tries first (+1 turns the heading up), and when it next swaps. */
  private side = 1;
  private leg: number = G.muleFlip;
  private nextFlip: number = G.muleFlip;
  /** The heading it is steering round something on, NaN when it drives straight at the target. */
  private steer = NaN;
  /** Seconds before steering is tried again after every heading was blocked. */
  private retry = 0;
  /** Held at the rim of a drop because the target is below: waiting at the edge, which is not stuck. */
  waiting = false;
  /** Driving off undermined ground to (escapeX, escapeZ), holding its height until there; seconds left to get there. */
  private escaping = false;
  private escapeX = 0;
  private escapeZ = 0;
  private escapeLeft = 0;
  /**
   * Looking for a spot to escape to, muleEscapeBudget spots a frame, from where the search began (it holds still and
   * holds its height meanwhile): the ring (counted from 1) and the spot on it to try next, and spots tried so far.
   */
  private searching = false;
  private searchRing = 1;
  private searchSpot = 0;
  private searched = 0;
  /** The escape failed: the next settle lets it fall. */
  private giveUp = false;
  /** The ground under the centre where it last settled (y is the footprint's highest point); NaN before it has. */
  private base = NaN;
  /** The last rest() stopped at a centre lower than asked for. */
  private centreLow = false;
  /** A passable() since this was cleared failed for ground more than muleStep below. */
  private dropSeen = false;

  constructor(public x: number, public y: number, public z: number) {}

  /** m/s on the flat: muleSpeed empty down to muleSpeedLoaded at the cargo limit. */
  speed(): number {
    const share = Math.min(1, this.cargo.kg() / this.cargo.limitKg);
    return G.muleSpeed + (G.muleSpeedLoaded - G.muleSpeed) * share;
  }

  /** The session calls this when blocks change, so an idle mule looks at the ground again. */
  groundChanged(): void {
    this.dirty = true;
  }

  /**
   * The footprint at (x, z) facing `heading` comes to rest at this height (+∞ when a column is too high). With `need`,
   * it stops early (−∞, `centreLow` set) when the ground under the centre is lower than that.
   */
  private rest(s: Solidity, x: number, z: number, heading: number, y: number, down: number, need = -Infinity): number {
    const fx = -Math.sin(heading), fz = -Math.cos(heading), rx = Math.cos(heading), rz = -Math.sin(heading);
    // The centre first: when it is in rock, so is any footprint here, whichever way it faces.
    this.centreInRock = false;
    this.centreLow = false;
    let top = -Infinity;
    for (let j = 0; j < PTS.length; j++) {
      const i = j === 0 ? CENTRE : j === CENTRE ? 0 : j;
      const a = PTS[i][0], b = PTS[i][1];
      const v = surface(s, x + fx * a + rx * b, z + fz * a + rz * b, y, down);
      this.h[i] = v;
      if (v === Infinity) {
        this.centreInRock = i === CENTRE;
        return Infinity;
      }
      if (j === 0 && v < need) {
        this.centreLow = true;
        return -Infinity;
      }
      if (v > top) top = v;
    }
    return top;
  }

  /** Whether the body standing at `base` on the footprint at (x, z) facing `heading` is clear of rock. */
  private clear(s: Solidity, x: number, z: number, heading: number, base: number): boolean {
    const fx = -Math.sin(heading), fz = -Math.cos(heading), rx = Math.cos(heading), rz = -Math.sin(heading);
    for (let i = 0; i < PTS.length; i++) {
      const px = x + fx * PTS[i][0] + rx * PTS[i][1], pz = z + fz * PTS[i][0] + rz * PTS[i][1];
      for (const b of G.muleBody) if (solid(s, px, base + b, pz)) return false;
    }
    return true;
  }

  /**
   * Whether the footprint can move to (x, z) facing `heading`: a climb of at most muleStep, a slope of at most muleSlope,
   * room for the body, and ground under its centre at most muleStep below where it is now (a drop is a wall: it stops at the rim of a
   * pit), except while escaping undermined ground, when it holds on over the hole. Sets `grade`, the climb along `move`.
   */
  private passable(s: Solidity, x: number, z: number, heading: number, move: number): boolean {
    const need = this.escaping ? -Infinity : this.base - G.muleStep - EPS;
    let r = this.rest(s, x, z, heading, this.y, G.muleDown, need);
    if (this.centreLow) this.dropSeen = true;
    // Escaping, it holds on at its height even where there is no ground under the footprint in reach.
    if (this.escaping && r === -Infinity) r = this.y;
    if (r === Infinity || r === -Infinity || r - this.y > G.muleStep + EPS) return false;
    this.grade = 0;
    {
      // The ground's rise from the centre to the front row, and from the back row to the centre; the tilt across.
      // A sample in a hole (more than muleStep under where it stands) is no slope: it counts as level with the centre.
      const h = this.h, hole = this.base - G.muleStep - EPS;
      for (let i = 0; i < PTS.length; i++) if (h[i] < hole) h[i] = -Infinity;
      const c = level(h[CENTRE], r);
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
      // The plane's rise along the move: forward along the footprint, and to its right (the move's share of each).
      const gA = (front - back) / 3 / (2 * HALF_L), gR = (right - left) / ROWS / (2 * HALF_W);
      const d = move - heading;
      this.grade = gA * Math.cos(d) - gR * Math.sin(d);
    }
    return this.clear(s, x, z, heading, r);
  }

  /**
   * Tries moving up to `dist` along `heading`, turned to face it, or else still facing as it is (there may be no room to
   * turn the footprint against a wall, and edging away first makes some; not when the move's centre is in rock, which
   * any footprint there would meet). Uphill it covers less: speed × max(muleUphillMin, 1 − grade / tan muleSlope).
   */
  private tryMove(s: Solidity, heading: number, dist: number): boolean {
    let x = this.x - Math.sin(heading) * dist, z = this.z - Math.cos(heading) * dist;
    let face = heading;
    if (!this.passable(s, x, z, heading, heading)) {
      if (this.centreInRock || !this.passable(s, x, z, this.heading, heading)) return false;
      face = this.heading;
    }
    const f = Math.max(G.muleUphillMin, Math.min(1, 1 - this.grade / MAX_SLOPE));
    if (f < 1) {
      const sx = this.x - Math.sin(heading) * dist * f, sz = this.z - Math.cos(heading) * dist * f;
      if (this.passable(s, sx, sz, face, heading)) {
        x = sx;
        z = sz;
      }
    }
    this.x = x;
    this.z = z;
    this.heading = face;
    return true;
  }

  /**
   * Drives toward (tx, tz) until within `keep` of it, steering round what it cannot pass. With `edge`, a direct move
   * refused for a drop stops it there instead (EDGE). Every heading blocked: it waits muleRetry before trying again.
   */
  private drive(s: Solidity, dt: number, tx: number, tz: number, keep: number, edge: boolean): number {
    const d = Math.hypot(tx - this.x, tz - this.z);
    if (d <= keep) return IDLE;
    if (this.retry > 0) {
      this.retry -= dt;
      return this.waiting && edge ? EDGE : IDLE;
    }
    const dist = Math.min(this.speed() * dt, d - keep);
    const direct = Math.atan2(-(tx - this.x), -(tz - this.z));
    this.dropSeen = false;
    if (this.tryMove(s, direct, dist)) {
      this.steer = NaN;
      return MOVED;
    }
    if (edge && this.dropSeen) {
      this.retry = G.muleRetry;
      return EDGE;
    }
    if (Math.abs(turn(this.steer - direct)) <= KEEP && this.tryMove(s, this.steer, dist)) return MOVED;
    // Blocked: the nearest heading either side that is passable, kept while it stays so (choosing afresh each frame
    // dithers between the two sides along a wall).
    for (const t of TURNS) {
      for (let k = 0; k < 2; k++) {
        const h = direct + (k === 0 ? this.side : -this.side) * t;
        if (this.tryMove(s, h, dist)) {
          this.steer = h;
          return MOVED;
        }
      }
    }
    // Every heading blocked: wait before sweeping again.
    this.retry = G.muleRetry;
    return IDLE;
  }

  /**
   * Follow: drives toward the target until within muleFollow of it, and waits at the rim of a drop when the target is
   * below. Escaping undermined ground comes first, in either mode. Then settles onto the ground, digs out, or falls.
   */
  step(dt: number, target: Vec3, s: Solidity, gravity: number = G.muleFall): void {
    const before = Math.hypot(target.x - this.x, target.z - this.z);
    const following = this.mode === 'follow';
    let moved = false;
    if (this.searching) {
      this.waiting = false;
      this.searchSome(s);
    }
    if (this.searching) {
      // Still looking: holds still.
    } else if (this.escaping) {
      this.waiting = false;
      moved = this.drive(s, dt, this.escapeX, this.escapeZ, 0, false) === MOVED;
      this.escapeLeft -= dt;
      const there = Math.hypot(this.escapeX - this.x, this.escapeZ - this.z) < 1e-6;
      if (there || this.firm(s) || this.escapeLeft <= 0) {
        this.escaping = false;
        this.giveUp = !there && this.escapeLeft <= 0;
        this.dirty = true;
      }
    } else if (following && !this.buried) {
      const r = this.drive(s, dt, target.x, target.z, G.muleFollow, target.y < this.y - G.muleStep);
      moved = r === MOVED;
      this.waiting = r === EDGE;
    } else this.waiting = false;
    const after = Math.hypot(target.x - this.x, target.z - this.z);

    if (moved || this.dirty || !this.onGround) this.settle(s, dt, gravity);

    // Stuck: no progress toward the target (its own movement aside) for muleStuck seconds while following and far, and
    // neither waiting at an edge nor escaping.
    if (following && after > G.muleFollow + 1 && !this.waiting && !this.escaping && !this.searching) {
      this.gain = Math.max(0, this.gain + before - after);
      if (this.gain >= G.muleGain) this.progress();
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
    if (this.buried) this.stuck = true;
  }

  /** Whether the ground under the centre is at most muleStep below where it settled last (one column). */
  private firm(s: Solidity): boolean {
    return surface(s, this.x, this.z, this.y, G.muleDown) >= this.base - G.muleStep - EPS;
  }

  /**
   * Goes on looking for the nearest spot within muleEscape, in rings outward, where the footprint (facing as it is) is
   * passable from here and rests within muleStep of its height: up to muleEscapeBudget spots this frame, at most
   * muleEscapeSamples in all. Found, it starts escaping there; none, it gives up so the next settle lets it fall.
   */
  private searchSome(s: Solidity): void {
    let budget = G.muleEscapeBudget;
    for (; this.searchRing * G.muleEscapeRing <= G.muleEscape + 1e-9; this.searchRing++, this.searchSpot = 0) {
      const r = this.searchRing * G.muleEscapeRing;
      const count = Math.max(8, Math.ceil((2 * Math.PI * r) / G.muleEscapeArc));
      for (; this.searchSpot < count; this.searchSpot++) {
        if (budget-- <= 0) return;
        if (this.searched++ >= G.muleEscapeSamples) break;
        // Starting ahead, then alternately either side.
        const k = this.searchSpot;
        const a = this.heading + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * ((2 * Math.PI) / count);
        const x = this.x - Math.sin(a) * r, z = this.z - Math.cos(a) * r;
        if (this.passable(s, x, z, this.heading, this.heading)) {
          this.searching = false;
          this.escaping = true;
          this.escapeX = x;
          this.escapeZ = z;
          this.escapeLeft = G.muleStuck;
          this.steer = NaN;
          this.retry = 0;
          return;
        }
      }
      if (this.searched > G.muleEscapeSamples) break;
    }
    this.searching = false;
    this.giveUp = true;
    this.dirty = true;
  }

  /** Ground-bound: rest on the surface, follow it down a step, move up out of rock, or fall. */
  private settle(s: Solidity, dt: number, gravity: number): void {
    const down = Math.max(G.muleDown, (this.vy + gravity * dt) * dt + 0.1);
    let g = this.rest(s, this.x, this.z, this.heading, this.y, down);
    if (g !== Infinity && g !== -Infinity && g >= this.y && !this.clear(s, this.x, this.z, this.heading, g)) g = Infinity;
    if (g === Infinity) {
      // Inside rock: the first footprint above with ground to rest on and room for the body, as the player unsticks.
      g = NaN;
      for (let k = 1; k * LIFT <= G.muleUnstickMax + 1e-9; k++) {
        const y = this.y + k * LIFT, r = this.rest(s, this.x, this.z, this.heading, y, G.muleDown);
        if (r !== Infinity && r !== -Infinity && this.clear(s, this.x, this.z, this.heading, r)) {
          g = r;
          break;
        }
      }
      this.vy = 0;
      this.buried = Number.isNaN(g);
      if (this.buried) {
        this.onGround = true;
        this.dirty = false;
        return;
      }
      this.y = g;
      this.base = level(this.h[CENTRE], g);
      this.onGround = true;
      this.dirty = false;
      return;
    }
    this.buried = false;
    if (this.escaping || this.searching) {
      // Holding on over the hole: it may climb, never sink.
      if (g !== -Infinity && g > this.y) this.y = g;
      this.dirty = false;
      return;
    }
    // The ground under its middle was dug away: drive off to firm ground nearby rather than drop in.
    const c = this.h[CENTRE];
    if (this.dirty && this.onGround && !this.giveUp && !(c >= this.base - G.muleStep - EPS)) {
      this.searching = true;
      this.searchRing = 1;
      this.searchSpot = 0;
      this.searched = 0;
      this.dirty = false;
      return;
    }
    this.giveUp = false;
    this.dirty = false;
    if (g !== -Infinity && (g >= this.y || (this.onGround && this.y - g <= G.muleStep + EPS))) {
      this.y = g;
      this.base = level(this.h[CENTRE], g);
      this.vy = 0;
      this.onGround = true;
      return;
    }
    this.onGround = false;
    this.vy += gravity * dt;
    const y = this.y - this.vy * dt;
    if (g !== -Infinity && y <= g) {
      this.y = g;
      this.base = level(this.h[CENTRE], g);
      this.vy = 0;
      this.onGround = true;
    } else this.y = y;
  }

  private progress(): void {
    this.gain = 0;
    this.stall = 0;
    this.stuck = false;
    this.leg = G.muleFlip;
    this.nextFlip = G.muleFlip;
  }

  /**
   * For drawing it tilted: the ground's rise, m, from the middle of the footprint's back edge to the middle of its front
   * edge, searched from muleStep above the body down to what its steepest slope and a step span; an edge with no ground
   * there (or in rock) counts as level with the body.
   */
  rise(s: Solidity): number {
    const fx = -Math.sin(this.heading), fz = -Math.cos(this.heading), down = G.muleLength * MAX_SLOPE + G.muleStep;
    const f = surface(s, this.x + fx * HALF_L, this.z + fz * HALF_L, this.y, down);
    const b = surface(s, this.x - fx * HALF_L, this.z - fz * HALF_L, this.y, down);
    const at = (h: number) => (Number.isFinite(h) ? Math.min(h, this.y) : this.y);
    return at(f) - at(b);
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
    if (cargo.limitKg !== G.muleKg) throw new Error('Mule is corrupt');
    const m = new Mule(o.x, o.y, o.z);
    m.heading = o.heading;
    m.mode = o.mode;
    for (const st of cargo.stacks) m.cargo.stacks.push(st);
    return m;
  }
}
