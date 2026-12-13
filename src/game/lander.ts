import { TUNING as T } from '../data/tuning';
import { Cargo } from './cargo';
import type { Vec3 } from '../voxel/solidity';

/** The landed lander (on-foot design, 4.5): its hold, the board zone and where crew step out. */
export class Lander {
  hold = new Cargo(T.gear.holdKg);
  /** The locker: equipment kept aboard (equipment design, 5). */
  locker = new Cargo(Infinity);
  constructor(readonly at: Vec3) {}

  canBoard(p: Vec3): boolean {
    return Math.hypot(p.x - this.at.x, p.y - this.at.y, p.z - this.at.z) <= T.onFoot.boardDistance;
  }

  /** Unloads every backpack slot not marked keep; what does not fit stays in the backpack. */
  unload(pack: Cargo): { moved: number; left: number } {
    return pack.moveInto(this.hold);
  }

  /** Where a crew member steps out: spawnDistance from the lander, to its south. */
  spawnPoint(): Vec3 {
    return { x: this.at.x, y: this.at.y, z: this.at.z + T.onFoot.spawnDistance };
  }
}
