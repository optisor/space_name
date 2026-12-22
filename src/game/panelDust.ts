import { MODULES } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { turn, type Base } from './base';

const W = T.weather, S = MODULES.solar;

/**
 * The dusty row whose panel is looked at within weather.wipeReach m (day and night design, 7): its head's id; null for
 * none, or while the row is cleaner than weather.dustWipe. `clear` is how far the look goes before the ground.
 */
export function dustyLooked(base: Base, eye: Vec3, dir: Vec3, clear: number): number | null {
  let best = Math.min(W.wipeReach, clear), id: number | null = null;
  for (const m of base.modules) {
    if (m.kind !== 'solar' || base.dustOf(m.id) <= 0) continue;
    // The look in the panel's own frame, against its box from the ground up to the panel's high edge.
    const [ox, oz] = turn(eye.x - m.x, eye.z - m.z, -m.yaw), [dx, dz] = turn(dir.x, dir.z, -m.yaw);
    const t = boxHit(ox, eye.y - m.y, oz, dx, dir.y, dz);
    if (t >= best) continue;
    const head = base.rowHead(m.id);
    if (base.rowDust(head) < W.dustWipe) continue;
    best = t;
    id = head;
  }
  return id;
}

/** How far along a look the panel's box is met; Infinity for never. */
function boxHit(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number {
  let near = 0, far = Infinity;
  const slab = (o: number, d: number, lo: number, hi: number): void => {
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) far = -1;
      return;
    }
    const a = (lo - o) / d, b = (hi - o) / d;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  };
  slab(ox, dx, -S.half.x, S.half.x);
  slab(oy, dy, 0, S.height);
  slab(oz, dz, -S.half.z, S.half.z);
  return near <= far ? near : Infinity;
}
