/** Floats per capsule in a flat array: its ends a (x, y, z) and b (x, y, z), then its radius. */
export const CAP = 7;

/** Squared distance from (x, y, z) to the axis of capsule `i` (its first float) in `c`. Allocates nothing. */
export function segDist2(c: Float64Array, i: number, x: number, y: number, z: number): number {
  const ax = c[i], ay = c[i + 1], az = c[i + 2], dx = c[i + 3] - ax, dy = c[i + 4] - ay, dz = c[i + 5] - az;
  const l2 = dx * dx + dy * dy + dz * dz;
  let t = l2 > 0 ? ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const px = ax + dx * t - x, py = ay + dy * t - y, pz = az + dz * t - z;
  return px * px + py * py + pz * pz;
}

/** Whether (x, y, z) is inside capsule `i` of `c`. */
export function inCapsule(c: Float64Array, i: number, x: number, y: number, z: number): boolean {
  const r = c[i + 6];
  return segDist2(c, i, x, y, z) <= r * r;
}
