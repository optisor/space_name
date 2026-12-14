import { Base, type Dir, type Hatch } from '../../src/game/base';
import { BASALT, BRICK } from '../../src/geology/materials';
import { EMPTY, HATCH_CELL, UNKNOWN, cellKey, type RoomWorld } from '../../src/game/rooms';

/** `ground` below y = 0, air above, and set cells on top of that. */
export class Fake implements RoomWorld {
  readonly put = new Map<number, number>();
  ground = BASALT;
  unknownBeyond = Infinity;
  /** Cells a hatch holds (HATCH_CELL), when the world is the base's. */
  hatch: (x: number, y: number, z: number) => boolean = () => false;
  set(x: number, y: number, z: number, code: number): void {
    this.put.set(cellKey(x, y, z), code);
  }
  cell = (x: number, y: number, z: number): number => {
    if (Math.abs(x) > this.unknownBeyond) return UNKNOWN;
    if (this.hatch(x, y, z)) return HATCH_CELL;
    const p = this.put.get(cellKey(x, y, z));
    if (p !== undefined) return p;
    return y < 0 ? this.ground : EMPTY;
  };
  placed = (x: number, y: number, z: number): boolean => (this.put.get(cellKey(x, y, z)) ?? EMPTY) > 0;
}

/** A 3 × 3 × 2 room inside x 0..2, y 0..1, z 0..2: brick walls and roof, the hatch in the z = −1 wall at x = 1. */
export function room(): Fake {
  const w = new Fake();
  for (let x = -1; x <= 3; x++)
    for (let z = -1; z <= 3; z++) {
      w.set(x, 2, z, BRICK);
      for (let y = 0; y <= 1; y++) if (x === -1 || x === 3 || z === -1 || z === 3) w.set(x, y, z, BRICK);
    }
  w.set(1, 0, -1, HATCH_CELL);
  w.set(1, 1, -1, HATCH_CELL);
  return w;
}

/**
 * The same room with the base's own hatch in it: facing in (`dir` 0, its front +z into the room) or facing out (`dir` 2,
 * as when placed from outside, so side 0 is the outside).
 */
export function hatched(dir: Dir = 0): { base: Base; w: Fake; h: Hatch } {
  const base = new Base(), w = room();
  w.hatch = (x, y, z) => base.hatchAt(x, y, z);
  const h = base.addHatch({ x: 1, y: 0, z: -1, dir, fromKit: true });
  return { base, w, h };
}
