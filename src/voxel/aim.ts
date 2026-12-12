import { TUNING as T } from '../data/tuning';
import { raycastSolid, type Vec3 } from './solidity';
import type { BlockPos } from './tools';

/** Where the hand tool points (block-digging design, section 4). */
export interface AimHit {
  /** The block the ray hits first: the one holding the surface it reached (smooth ground, a cut face or a placed block). */
  block: BlockPos;
  /** The face the ray entered that block through, as a unit step on one axis. */
  normal: BlockPos;
  /** The cube in front of that face, where a placed block goes. */
  place: BlockPos;
  /** The surface point hit, and its distance from the eye. */
  point: Vec3;
  dist: number;
}

/**
 * The first block a ray from `o` along unit direction `d` hits within `reach`, and the face it entered through. The
 * ray marches the collision query, so it hits what is drawn. Null when it hits nothing or reaches unloaded ground.
 */
export function aimBlock(
  field: { solidity(x: number, y: number, z: number): number }, o: Vec3, d: Vec3, reach: number = T.blockDig.reach,
): AimHit | null {
  // The march steps 0.25 m, so a ray grazing the corner of a cut face or placed block with a chord shorter than that
  // can pass through it unseen and hit what lies behind.
  const hit = raycastSolid(field, o, d, reach);
  if (!hit) return null;
  // The block holding the point just past the surface along the ray.
  const e = 1e-4;
  const b = [Math.floor(hit.x + d.x * e), Math.floor(hit.y + d.y * e), Math.floor(hit.z + d.z * e)];
  const oa = [o.x, o.y, o.z], da = [d.x, d.y, d.z];
  // The face the ray came in by: the slab it entered last.
  let axis = -1, last = -Infinity;
  for (let a = 0; a < 3; a++) {
    if (da[a] === 0) continue;
    const t = ((da[a] > 0 ? b[a] : b[a] + 1) - oa[a]) / da[a];
    if (t > last) [last, axis] = [t, a];
  }
  if (axis < 0 || last < 0) {
    // The eye is inside the block: the face against the view.
    axis = 0;
    for (let a = 1; a < 3; a++) if (Math.abs(da[a]) > Math.abs(da[axis])) axis = a;
  }
  const n = [0, 0, 0];
  n[axis] = da[axis] > 0 ? -1 : 1;
  return {
    block: { x: b[0], y: b[1], z: b[2] },
    normal: { x: n[0], y: n[1], z: n[2] },
    place: { x: b[0] + n[0], y: b[1] + n[1], z: b[2] + n[2] },
    point: { x: hit.x, y: hit.y, z: hit.z },
    dist: hit.dist,
  };
}
