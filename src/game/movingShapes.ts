import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { CAP, inCapsule } from './capsule';
import { solveAt, type ArmPose, type MachineArm } from './machineArm';
import type { Solidity } from './player';

const A = T.base.arm, AS = A.solid, G = T.gear, MS = G.muleShape;
/** Capsules per arm: the upper arm, the forearm and the claw. */
export const ARM_CAPS = 3;
/** MovingShapes.skipArm: leave every arm out (the mule stays). */
export const ALL_ARMS = -2;
const HX = G.muleWidth / 2, HZ = G.muleLength / 2;
/** The mule's footprint's half diagonal, squared: points farther from its middle are never in it. */
const MULE_R2 = HX * HX + HZ * HZ;
const O = T.onFoot;

/** A sideways push, m. */
export interface Push { x: number; z: number }
/** No touch; a push that takes the body clear; or no push will do (none sideways, or more than MAX_PUSH). */
export type PushResult = 'clear' | 'push' | 'stuck';
/** The most a push moves you in a frame, m. */
export const MAX_PUSH: number = AS.maxPush;
/** How far past touching a push takes a body, m, so the next check finds it clear. */
const SKIN: number = AS.skin;
/** The point found by nearAxis. */
const NEAR = { x: 0, y: 0, z: 0 };

/** The capsule's axis at t: into NEAR. */
function axisAt(c: Float64Array, i: number, t: number): void {
  NEAR.x = c[i] + (c[i + 3] - c[i]) * t;
  NEAR.y = c[i + 1] + (c[i + 4] - c[i + 1]) * t;
  NEAR.z = c[i + 2] + (c[i + 5] - c[i + 2]) * t;
}

/** The squared distance from the axis point at t to the vertical axis at (px, pz) from y0 to y1. */
function axisGap(c: Float64Array, i: number, t: number, px: number, y0: number, y1: number, pz: number): number {
  axisAt(c, i, t);
  const vy = NEAR.y < y0 ? y0 - NEAR.y : NEAR.y > y1 ? NEAR.y - y1 : 0;
  return (NEAR.x - px) * (NEAR.x - px) + vy * vy + (NEAR.z - pz) * (NEAR.z - pz);
}

/** The t in [lo, hi] nearest the vertical axis, where the capsule's axis stays on one side of y0..y1 (or within it). */
function bestOn(c: Float64Array, i: number, lo: number, hi: number, px: number, y0: number, y1: number, pz: number): number {
  const ax = c[i] - px, bx = c[i + 3] - c[i], az = c[i + 2] - pz, bz = c[i + 5] - c[i + 2], ay = c[i + 1], by = c[i + 4] - c[i + 1];
  const my = ay + by * (lo + hi) / 2, ref = my < y0 ? y0 : my > y1 ? y1 : NaN;
  let qa = bx * bx + bz * bz, qb = ax * bx + az * bz;
  if (!Number.isNaN(ref)) {
    qa += by * by;
    qb += (ay - ref) * by;
  }
  const t = qa > 1e-12 ? -qb / qa : lo;
  return t < lo ? lo : t > hi ? hi : t;
}

/**
 * The point of capsule i's axis nearest a vertical axis at (px, pz) from y0 to y1, into NEAR; the squared distance.
 * Exact: the distance squared is quadratic along each piece of the axis below, within and above y0..y1.
 */
function nearAxis(c: Float64Array, i: number, px: number, y0: number, y1: number, pz: number): number {
  const ay = c[i + 1], by = c[i + 4] - ay;
  let ta = 0, tb = 1;
  if (Math.abs(by) > 1e-12) {
    ta = Math.min(1, Math.max(0, (y0 - ay) / by));
    tb = Math.min(1, Math.max(0, (y1 - ay) / by));
    if (ta > tb) {
      const s = ta;
      ta = tb;
      tb = s;
    }
  }
  let best = 0, bestD = Infinity;
  for (let k = 0; k < 3; k++) {
    const lo = k === 0 ? 0 : k === 1 ? ta : tb, hi = k === 0 ? ta : k === 1 ? tb : 1;
    if (hi < lo || (hi === lo && k !== 1)) continue;
    const t = bestOn(c, i, lo, hi, px, y0, y1, pz), d = axisGap(c, i, t, px, y0, y1, pz);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return axisGap(c, i, best, px, y0, y1, pz);
}

/**
 * The sideways push that takes a body (feet at x, y, z) clear of capsules [at, at + n) of `c` (solid things): from each
 * capsule it touches, straight away from that capsule's nearest point, just past touching. 'stuck' when a capsule is
 * straight over or under the body's axis, or the push is more than MAX_PUSH. Allocates nothing.
 */
export function capsPush(c: Float64Array, at: number, n: number, x: number, y: number, z: number, out: Push): PushResult {
  out.x = out.z = 0;
  let any = false;
  for (let i = at; i < at + n * CAP; i += CAP) {
    // The body is an upright cylinder: past its head or feet a capsule touches only within its own radius (final review).
    const r = c[i + 6], d2 = nearAxis(c, i, x, y, y + O.height, z);
    const hx = x - NEAR.x, hz = z - NEAR.z, hl = Math.hypot(hx, hz), v2 = Math.max(0, d2 - hl * hl);
    if (v2 >= r * r) continue;
    const reach = O.radius + Math.sqrt(r * r - v2);
    if (hl >= reach) continue;
    any = true;
    if (hl < 0.01) return 'stuck';
    const need = reach - hl + SKIN;
    out.x += (hx / hl) * need;
    out.z += (hz / hl) * need;
  }
  if (!any) return 'clear';
  return Math.hypot(out.x, out.z) > MAX_PUSH ? 'stuck' : 'push';
}

/**
 * The push that takes a body (feet at x, y, z) clear of a mule at (mx, my, mz) facing heading (solid things): out of its
 * side the short way; at its nose or tail out ahead or behind, and with dt, sliding off sideways at muleNudge so it does
 * not shove you along in front of it. 'clear' for a body standing on it, or wholly over or under or beside it; 'stuck'
 * past MAX_PUSH. Allocates nothing.
 */
export function mulePush(mx: number, my: number, mz: number, heading: number, x: number, y: number, z: number, dt: number, out: Push): PushResult {
  out.x = out.z = 0;
  // Standing on it (feet at or over its bed floor) or wholly over or under it: no push.
  if (y >= my + MS.body - MS.ride || y + O.height <= my) return 'clear';
  const c = Math.cos(heading), s = Math.sin(heading), dx = x - mx, dz = z - mz;
  const lx = dx * c - dz * s, lz = dx * s + dz * c, r = O.radius;
  const px = HX + r - Math.abs(lx), pz = HZ + r - Math.abs(lz);
  if (px <= 0 || pz <= 0) return 'clear';
  const sx = lx < 0 ? -1 : 1, sz = lz < 0 ? -1 : 1;
  let ox = 0, oz = 0;
  if (px <= pz) ox = sx * (px + SKIN);
  else {
    // At its nose or tail: out ahead, and sliding off sideways so it does not push you along in front of it.
    oz = sz * (pz + SKIN);
    ox = sx * G.muleNudge * dt;
  }
  out.x = c * ox + s * oz;
  out.z = -s * ox + c * oz;
  return Math.hypot(ox, oz) > MAX_PUSH ? 'stuck' : 'push';
}

function setCap(c: Float64Array, i: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number): void {
  c[i] = ax; c[i + 1] = ay; c[i + 2] = az; c[i + 3] = bx; c[i + 4] = by; c[i + 5] = bz; c[i + 6] = r;
}

/** Writes an arm's capsules (upper arm, forearm, claw) for its foot, turn and claw point into `out` from float `at`. */
export function armCapsules(foot: Vec3, yaw: number, cx: number, cy: number, cz: number, pose: ArmPose, out: Float64Array, at: number): void {
  solveAt(foot, cx, cy, cz, yaw, 0, pose);
  const sy = foot.y + A.shoulder, cu = Math.cos(pose.upper);
  const ex = foot.x + A.link * cu * Math.sin(yaw), ey = sy + A.link * Math.sin(pose.upper), ez = foot.z + A.link * cu * Math.cos(yaw);
  setCap(out, at, foot.x, sy, foot.z, ex, ey, ez, AS.upper);
  setCap(out, at + CAP, ex, ey, ez, cx, cy, cz, AS.fore);
  setCap(out, at + 2 * CAP, cx, cy, cz, cx, cy - AS.clawDrop, cz, AS.claw);
}

/** Whether a point in the mule's frame (h over its height, forward −z) is in its tracks, chassis or bed walls. */
export function muleIn(lx: number, h: number, lz: number): boolean {
  const ax = Math.abs(lx);
  if (h < 0 || h > MS.rim || ax > HX || Math.abs(lz) > HZ) return false;
  if (h <= MS.body) return true;
  const bx = MS.bedW / 2, bz = MS.bedL / 2, rz = Math.abs(lz - MS.bedZ);
  if (ax > bx || rz > bz) return false;
  return ax > bx - MS.wall || rz > bz - MS.wall;
}

/**
 * The moving pieces' shapes (solid things): each arm as three capsules where it is now, and the mule as its box with an
 * open bed. The session writes them in place each frame; the point test allocates nothing and returns at once outside
 * each arm's box and the mule's reach.
 */
export class MovingShapes {
  /** The arms' capsules now (CAP floats each), and how many. */
  caps = new Float64Array(0);
  capCount = 0;
  /** An arm (its index in the list setArms had) that `solid` leaves out, the arm whose push is being checked; −1 none, ALL_ARMS every arm. */
  skipArm = -1;
  /** Each arm's capsules' box, 6 floats: low x, y, z, high x, y, z. */
  private box = new Float64Array(0);
  private readonly pose: ArmPose = { yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 };
  /** The mule while it is out: where, and its heading's cosine and sine. */
  readonly mule = { on: false, x: 0, y: 0, z: 0, c: 1, s: 0 };

  /** Writes each arm's capsules where it is now; the arrays grow only when there are more arms than ever before. */
  setArms(list: readonly MachineArm[]): void {
    const n = list.length * ARM_CAPS;
    if (n * CAP > this.caps.length) {
      this.caps = new Float64Array(n * CAP);
      this.box = new Float64Array(list.length * 6);
    }
    this.capCount = n;
    for (let k = 0; k < list.length; k++) {
      const a = list[k], at = k * ARM_CAPS * CAP;
      armCapsules(a.site.foot, a.yaw, a.claw.x, a.claw.y, a.claw.z, this.pose, this.caps, at);
      const b = k * 6;
      this.box[b] = this.box[b + 1] = this.box[b + 2] = Infinity;
      this.box[b + 3] = this.box[b + 4] = this.box[b + 5] = -Infinity;
      for (let i = at; i < at + ARM_CAPS * CAP; i += CAP) {
        const r = this.caps[i + 6];
        for (let e = 0; e < 6; e += 3) {
          for (let d = 0; d < 3; d++) {
            const v = this.caps[i + e + d];
            if (v - r < this.box[b + d]) this.box[b + d] = v - r;
            if (v + r > this.box[b + 3 + d]) this.box[b + 3 + d] = v + r;
          }
        }
      }
    }
  }

  /** The mule stands at (x, y, z) facing `heading` (forward (−sin, −cos)). */
  setMule(x: number, y: number, z: number, heading: number): void {
    const m = this.mule;
    m.on = true;
    m.x = x; m.y = y; m.z = z;
    m.c = Math.cos(heading);
    m.s = Math.sin(heading);
  }

  /** No mule out. */
  clearMule(): void {
    this.mule.on = false;
  }

  /**
   * The mule's shape from where it stands (solid things): none while it is not out (`m` null) or is parked in a big
   * lift's cage, where it rides as a passenger (its body may overlap the cage's sides, and a rider beside it).
   */
  syncMule(m: { x: number; y: number; z: number; heading: number; readonly parkedOn: number | null } | null): void {
    if (m && m.parkedOn === null) this.setMule(m.x, m.y, m.z, m.heading);
    else this.clearMule();
  }

  /** As mulePush, for the mule where it is now ('clear' with none). */
  mulePushNow(x: number, y: number, z: number, dt: number, out: Push): PushResult {
    const m = this.mule;
    if (!m.on) return 'clear';
    return mulePush(m.x, m.y, m.z, Math.atan2(m.s, m.c), x, y, z, dt, out);
  }

  /** Whether feet at (x, y, z) stand on the mule: within its footprint, on its bed floor or the top of its walls. */
  onMule(x: number, y: number, z: number): boolean {
    const m = this.mule;
    if (!m.on) return false;
    const dx = x - m.x, dz = z - m.z, lx = dx * m.c - dz * m.s, lz = dx * m.s + dz * m.c;
    if (Math.abs(lx) > HX || Math.abs(lz) > HZ) return false;
    const h = y - m.y;
    return Math.abs(h - MS.body) <= MS.ride || Math.abs(h - MS.rim) <= MS.ride;
  }

  /** Whether a mule at (x, y, z) facing heading would touch an arm where it is now; the mule set stays as it was. */
  muleHitsArms(x: number, y: number, z: number, heading: number): boolean {
    const m = this.mule, was = m.on, ox = m.x, oy = m.y, oz = m.z, oc = m.c, os = m.s;
    this.setMule(x, y, z, heading);
    const hit = this.capsHitMule(this.caps, 0, this.capCount);
    m.on = was; m.x = ox; m.y = oy; m.z = oz; m.c = oc; m.s = os;
    return hit;
  }

  /**
   * Whether the arms hold a mule moving from (fx, fy, fz, fh) to (x, y, z, h): it would touch one there, and (when it
   * touches one where it is, after a climb, a step off a lift or an arm's move) the move takes it no less deep in, so a
   * mule caught in an arm can drive out of it and never further in (solid things, final review). Allocates nothing.
   */
  muleArmBlocks(fx: number, fy: number, fz: number, fh: number, x: number, y: number, z: number, h: number): boolean {
    const to = this.muleArmDepth(x, y, z, h);
    return to > 0 && to >= this.muleArmDepth(fx, fy, fz, fh);
  }

  /**
   * How deep the arms reach into a mule at (x, y, z) facing heading, sideways: the sum over the capsule points capsHitMule
   * finds in it of how far each is in from its nearer side or end; 0 when none touches. The mule set stays as it was.
   */
  muleArmDepth(x: number, y: number, z: number, heading: number): number {
    const c = Math.cos(heading), s = Math.sin(heading), k = this.caps;
    let sum = 0;
    for (let i = 0; i < this.capCount * CAP; i += CAP) {
      const r = k[i + 6];
      for (let j = 0; j <= 4; j++) {
        const t = j / 4, dx = k[i] + (k[i + 3] - k[i]) * t - x, dz = k[i + 2] + (k[i + 5] - k[i + 2]) * t - z;
        const hh = k[i + 1] + (k[i + 4] - k[i + 1]) * t - y, gx = HX + r - Math.abs(dx * c - dz * s), gz = HZ + r - Math.abs(dx * s + dz * c);
        if (hh >= -r && hh <= MS.rim + r && gx >= 0 && gz >= 0) sum += (gx < gz ? gx : gz) + 1e-9;
      }
    }
    return sum;
  }

  /** Whether capsules [at, at + n) of `c` touch the mule where it is now (5 points along each). Allocates nothing. */
  capsHitMule(c: Float64Array, at: number, n: number): boolean {
    const m = this.mule;
    if (!m.on) return false;
    for (let i = at; i < at + n * CAP; i += CAP) {
      const r = c[i + 6];
      for (let k = 0; k <= 4; k++) {
        const t = k / 4, dx = c[i] + (c[i + 3] - c[i]) * t - m.x, dz = c[i + 2] + (c[i + 5] - c[i + 2]) * t - m.z;
        const h = c[i + 1] + (c[i + 4] - c[i + 1]) * t - m.y, lx = dx * m.c - dz * m.s, lz = dx * m.s + dz * m.c;
        if (h >= -r && h <= MS.rim + r && Math.abs(lx) <= HX + r && Math.abs(lz) <= HZ + r) return true;
      }
    }
    return false;
  }

  /** Whether (x, y, z) is in an arm or the mule. Allocates nothing. */
  solid(x: number, y: number, z: number): boolean {
    for (let k = 0, at = 0; at < this.capCount * CAP; k++, at += ARM_CAPS * CAP) {
      const b = k * 6;
      if (k === this.skipArm || this.skipArm === ALL_ARMS) continue;
      if (x < this.box[b] || y < this.box[b + 1] || z < this.box[b + 2] || x > this.box[b + 3] || y > this.box[b + 4] || z > this.box[b + 5]) continue;
      for (let i = at; i < at + ARM_CAPS * CAP; i += CAP) if (inCapsule(this.caps, i, x, y, z)) return true;
    }
    const m = this.mule;
    if (!m.on) return false;
    const dx = x - m.x, dz = z - m.z;
    if (dx * dx + dz * dz > MULE_R2) return false;
    return muleIn(dx * m.c - dz * m.s, y - m.y, dx * m.s + dz * m.c);
  }
}

/**
 * Whether the mule's move nudges you this frame (solid things): not while it is parked in a cage, nor on the frame it
 * steps off one (it jumps out to the stop's floor, beside the cage; the frame after, it nudges as ever).
 */
export const muleNudges = (parked: boolean, wasParked: boolean): boolean => !parked && !wasParked;

/** A solidity with the moving shapes added: 1 where one is solid, else `s`'s value. */
export const withMoving = (s: Solidity, m: MovingShapes): Solidity => (x, y, z) => (m.solid(x, y, z) ? 1 : s(x, y, z));
