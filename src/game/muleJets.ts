import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { turn } from './muleDrive';

const J = T.gear.muleJets;

/** A jet tier's reach (mule jets design, 3): m across at most, m the landing may be higher, m it may be lower. */
export interface JetTier {
  across: number;
  up: number;
  down: number;
}

/** The best jets. */
export const MAX_MULE_JETS = 3;
/** For now, until the commerce module sells them, every mule you have is fitted with these (mule jets design, 4). */
export const MULE_JETS_FITTED = 3;

/** Tier n's reach (1 to 3); null for 0, a basic mule, or anything else. */
export function jetTier(n: number): JetTier | null {
  return Number.isInteger(n) && n >= 1 && n <= MAX_MULE_JETS ? J.tiers[n - 1] : null;
}

/**
 * A jump (mule jets design, 3): from (x0, y0, z0) facing h0 to (x1, y1, z1) facing h1, the way it jumps; the height it
 * crosses at; the path's length, m; how long it takes and has taken, s.
 */
export interface JetFlight {
  x0: number;
  y0: number;
  z0: number;
  h0: number;
  x1: number;
  y1: number;
  z1: number;
  h1: number;
  top: number;
  len: number;
  dur: number;
  t: number;
}

/** A point of a jump's path: where the footprint's centre is, on the ground's level, and the way it faces. */
export interface JetPoint {
  x: number;
  y: number;
  z: number;
  heading: number;
}

/** The jump from a footprint at (x0, y0, z0) facing h0 to one at (x1, y1, z1), not yet begun. */
export function jetFlight(x0: number, y0: number, z0: number, h0: number, x1: number, y1: number, z1: number): JetFlight {
  const top = Math.max(y0, y1) + J.over, len = top - y0 + Math.hypot(x1 - x0, z1 - z0) + (top - y1);
  return { x0, y0, z0, h0, x1, y1, z1, h1: Math.atan2(x0 - x1, z0 - z1), top, len, dur: J.time + len * J.perM, t: 0 };
}

/**
 * The point a share `s` (0 to 1) of the way along a jump's path, by length: straight up to its top keeping its
 * heading, across at the top turning to face the landing, straight down facing it.
 */
export function jetPath(f: JetFlight, s: number, out: JetPoint): JetPoint {
  const up = f.top - f.y0, down = f.top - f.y1, across = f.len - up - down;
  let d = Math.max(0, Math.min(1, s)) * f.len;
  if (d <= up) {
    out.x = f.x0;
    out.y = f.y0 + d;
    out.z = f.z0;
    out.heading = f.h0;
    return out;
  }
  d -= up;
  if (d <= across) {
    const u = across > 0 ? d / across : 1;
    out.x = f.x0 + (f.x1 - f.x0) * u;
    out.y = f.top;
    out.z = f.z0 + (f.z1 - f.z0) * u;
    out.heading = f.h0 + turn(f.h1 - f.h0) * u;
    return out;
  }
  out.x = f.x1;
  out.y = f.top - (d - across);
  out.z = f.z1;
  out.heading = f.h1;
  return out;
}

/**
 * The landing spots a jump from a footprint at (x, y, z) toward (tx, ty, tz) may try (mule jets design, 2), as x, z
 * pairs, best first. They are the points of a `grid` lattice round it from `min` out to the tier's reach across whose
 * height on the route planner's map is within the tier's reach up or down (with `slack`), not within `keep` of the
 * target, and not ruled out by `skip` (say, where the mule can already drive). They are sorted shortest jump first, any
 * direction, ties toward the target (by the distance to it, across then up or down to the map's height), `spots` at
 * most (so the cap keeps the shortest hops).
 */
export function jetSpots(tier: JetTier, x: number, y: number, z: number, tx: number, ty: number, tz: number,
  ground: { height(x: number, z: number): number }, skip?: (x: number, z: number) => boolean): number[] {
  const n = Math.floor(tier.across / J.grid);
  const found: { x: number; z: number; d: number; r: number }[] = [];
  for (let i = -n; i <= n; i++) {
    for (let k = -n; k <= n; k++) {
      const dx = i * J.grid, dz = k * J.grid, r = Math.hypot(dx, dz);
      if (r < J.min || r > tier.across + 1e-9) continue;
      const px = x + dx, pz = z + dz, flat = Math.hypot(tx - px, tz - pz);
      if (flat < J.keep) continue;
      const g = ground.height(px, pz);
      if (!Number.isFinite(g) || g - y > tier.up + J.slack || y - g > tier.down + J.slack) continue;
      if (skip && skip(px, pz)) continue;
      found.push({ x: px, z: pz, r, d: Math.hypot(flat, ty - g) });
    }
  }
  found.sort((a, b) => a.r - b.r || a.d - b.d);
  const out: number[] = [];
  for (let i = 0; i < found.length && i < J.spots; i++) out.push(found[i].x, found[i].z);
  return out;
}

/** Smooth start and stop along the path. */
const ease = (u: number): number => u * u * (3 - 2 * u);

/** What the jets did, for the session to say once. */
export type JetNews = 'jumped' | 'landed' | 'nowhere' | null;

/**
 * A mule's jets (mule jets design): their tier, the cooldown, a look for a landing spot under way (the Mule runs it),
 * the jump in flight, and what happened for the session.
 */
export class MuleJets {
  /** 0 a basic mule (no jumps), else 1 to 3. A plain field: the commerce module sets it later. */
  tier = 0;
  /** s before it may jump again. */
  wait = 0;
  /** s before it looks again by itself after finding nowhere to land. */
  retry = 0;
  /** The jump in the air, or null. */
  flight: JetFlight | null = null;
  /** Looking for a landing spot; `auto` when it started by itself (kept after, for the session's words). */
  looking = false;
  auto = false;
  /** The target the look aims at. */
  tx = 0;
  ty = 0;
  tz = 0;
  /** The spots to try (x, z pairs, best first; null until the look's first step) and the next one's index. */
  spots: number[] | null = null;
  next = 0;
  /** The jump to the spot whose landing passed, its path being checked, and the next path check. */
  plan: JetFlight | null = null;
  arc = 0;
  /** It said "nowhere to land" by itself since it last stopped wanting to jump by itself. */
  told = false;
  /**
   * After a jump by itself, no new look by itself starts until the mule makes progress toward its target or the target
   * is latchMove m from (lx, lz), where it was at that jump; or it is latchClose m nearer the target than where that jump came down (ld). Not saved: a reload forgets it (at worst one more hop).
   */
  latched = false;
  lx = 0;
  lz = 0;
  /** The flat distance to the target where that jump came down (-Infinity while it flies). */
  ld = 0;
  /** What happened since the session last took it. */
  news: JetNews = null;

  /** The flames' size, 0 to 1: growing over flameIn at take-off, 0 on the ground. */
  get flame(): number {
    return this.flight ? Math.min(1, this.flight.t / J.flameIn) : 0;
  }

  /** Time passes: the cooldown and the wait to look again run down. */
  cool(dt: number): void {
    this.wait = Math.max(0, this.wait - dt);
    this.retry = Math.max(0, this.retry - dt);
  }

  /** Starts a look for a landing spot toward `target`. */
  look(target: Vec3, auto: boolean): void {
    this.stop();
    this.looking = true;
    this.auto = auto;
    this.tx = target.x;
    this.ty = target.y;
    this.tz = target.z;
  }

  /** The ground changed: the look starts again from its first spot. */
  restart(): void {
    this.spots = null;
    this.next = 0;
    this.plan = null;
    this.arc = 0;
  }

  /** The look stops (a jump under way flies on). */
  stop(): void {
    this.looking = false;
    this.restart();
  }

  /** The look found nowhere to land: no jump, nothing spent. By itself, it says so once and waits `retry`. */
  nowhere(): void {
    this.stop();
    if (!this.auto) {
      this.news = 'nowhere';
      return;
    }
    this.retry = J.retry;
    if (!this.told) this.news = 'nowhere';
    this.told = true;
  }

  /** Takes off on the planned jump: the cooldown starts. */
  fly(): void {
    const f = this.plan;
    if (!f) return;
    f.t = 0;
    this.flight = f;
    this.stop();
    this.wait = J.cooldown;
    this.news = 'jumped';
    if (this.auto) {
      this.latched = true;
      this.lx = this.tx;
      this.lz = this.tz;
      this.ld = -Infinity;
    }
  }

  /** The jump goes on dt seconds: `out` is where it is. True once it is down (the flight is over). */
  flyOn(dt: number, out: JetPoint): boolean {
    const f = this.flight;
    if (!f) return true;
    f.t = Math.min(f.dur, f.t + dt);
    jetPath(f, ease(f.t / f.dur), out);
    if (f.t < f.dur) return false;
    this.flight = null;
    // After a jump by itself, the distance to measure from is where it came down (the jump itself closes on the target).
    if (this.latched && this.ld === -Infinity) this.ld = Math.hypot(this.lz - f.z1, this.lx - f.x1);
    this.news = 'landed';
    return true;
  }

  /** What happened since last asked, once. */
  take(): JetNews {
    const n = this.news;
    this.news = null;
    return n;
  }
}

/** Why J or Jump does nothing (mule jets design, 6), and the session's words (7). */
export const NO_JETS = 'The mule has no jets';
export const JUMPING = 'The mule is already jumping';
export const IN_LIFT = 'The mule is in the lift';
export const CLIMBING = 'The mule is climbing';
export const BURIED = 'The mule is buried';
export const TIPPED = 'The mule is on its side: E beside it rights it';
export const ON_MULE = 'Step off the mule first';
export const JET_FAR = 'The mule is too far away';
export const JET_LOOK = 'Mule jets: looking for a place to land';
export const JUMPED = 'Mule jumps';
export const WAIT_JUMP = 'The mule jumps to get closer';
export const AUTO_JUMP = 'Mule stuck: it jumps free';
export const NOWHERE = 'Mule jets: nowhere better to land within reach';
export const NOWHERE_WAIT = 'The mule cannot reach you, and its jets find nowhere to land: dig a way, build a ramp, or go back to it';
export const NOWHERE_AUTO = 'Mule stuck, and its jets find nowhere to land: dig a way, build a ramp, or go back to it';

/** "Mule jets cooling: 42 s". */
export function coolingText(wait: number): string {
  return `Mule jets cooling: ${Math.ceil(wait)} s`;
}
