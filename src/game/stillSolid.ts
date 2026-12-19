import type { Solidity } from './player';

/**
 * The still world as the session reads it: the base's shapes, then the decor (surface decor design, 4), then the
 * world's blocks (NaN where the world is not loaded). Each part is read through a getter, as the session swaps them.
 */
export function stillSolidOf(
  shape: () => { solid(x: number, y: number, z: number): boolean },
  decor: () => { solidAt(x: number, y: number, z: number): boolean } | null | undefined,
  world: () => { solidAt(x: number, y: number, z: number): number } | null | undefined,
): Solidity {
  return (x, y, z) => (shape().solid(x, y, z) || decor()?.solidAt(x, y, z) ? 1 : (world()?.solidAt(x, y, z) ?? NaN));
}
