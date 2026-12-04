import { mulberry32 } from '../core/random';
import type { GeologyParams } from './params';

/** An old impact crater, since buried and smoothed over. Only its bowl of broken rock remains underground. */
export interface Crater {
  x: number;
  z: number;
  radius: number;
}

export function makeCraters(p: GeologyParams, seed: number, size: number): Crater[] {
  if (p.impacts <= 0.05) return [];
  const r = mulberry32((seed ^ 0x3c6ef372) >>> 0);
  const count = Math.max(1, Math.round(p.impacts * p.age * 1.5));
  const list: Crater[] = [];
  for (let i = 0; i < count; i++) list.push({ x: r() * size, z: r() * size, radius: Math.min(size * 0.2, 50 + r() * 150) });
  return list;
}

/** Depth of impact breccia below the surface at (x, z); 0 outside every crater. */
export function bowlDepth(craters: Crater[], x: number, z: number): number {
  let best = 0;
  for (const c of craters) {
    const d = Math.hypot(x - c.x, z - c.z) / c.radius;
    if (d < 1) best = Math.max(best, c.radius * 0.35 * (1 - d * d));
  }
  return best;
}
