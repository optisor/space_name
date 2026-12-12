import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import type { Solidity } from './player';

const S = T.onFoot.shoulder;
const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * How far behind the eye the shoulder camera can sit (on-foot design, 4.3): marches from the eye backwards along −dir,
 * swinging out by `side` in proportion (all of it at `want`), every shoulder.step metres. The first solid sample
 * (unknown counts as solid) gives that distance less shoulder.gap, held between `near` and `want`.
 */
export function shoulderDistance(eye: Vec3, dir: Vec3, solid: Solidity, want: number, near: number, side: Vec3 = ZERO): number {
  const n = Math.ceil(want / S.step - 1e-9);
  for (let k = 1; k <= n; k++) {
    const d = Math.min(want, k * S.step), f = d / want;
    const s = solid(eye.x - dir.x * d + side.x * f, eye.y - dir.y * d + side.y * f, eye.z - dir.z * d + side.z * f);
    if (!(s <= 0)) return Math.max(near, Math.min(want, d - S.gap));
  }
  return want;
}

/** The camera point `dist` behind the eye on the same line shoulderDistance marched (side offset in proportion). */
export function shoulderPoint(eye: Vec3, dir: Vec3, want: number, dist: number, side: Vec3, out: Vec3): Vec3 {
  const f = want > 0 ? dist / want : 0;
  out.x = eye.x - dir.x * dist + side.x * f;
  out.y = eye.y - dir.y * dist + side.y * f;
  out.z = eye.z - dir.z * dist + side.z * f;
  return out;
}
