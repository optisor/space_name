import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { CAP, inCapsule } from './capsule';
import { solveAt, type ArmPose, type MachineArm } from './machineArm';
import type { Solidity } from './player';

const A = T.base.arm, AS = A.solid, G = T.gear, MS = G.muleShape;
/** Capsules per arm: the upper arm, the forearm and the claw. */
export const ARM_CAPS = 3;
const HX = G.muleWidth / 2, HZ = G.muleLength / 2;
/** The mule's footprint's half diagonal, squared: points farther from its middle are never in it. */
const MULE_R2 = HX * HX + HZ * HZ;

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

  /** Whether (x, y, z) is in an arm or the mule. Allocates nothing. */
  solid(x: number, y: number, z: number): boolean {
    for (let k = 0, at = 0; at < this.capCount * CAP; k++, at += ARM_CAPS * CAP) {
      const b = k * 6;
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

/** A solidity with the moving shapes added: 1 where one is solid, else `s`'s value. */
export const withMoving = (s: Solidity, m: MovingShapes): Solidity => (x, y, z) => (m.solid(x, y, z) ? 1 : s(x, y, z));
