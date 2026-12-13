import { TUNING as T } from '../data/tuning';
import { Cargo } from './cargo';
import type { ItemKind } from './mass';
import type { Vec3 } from '../voxel/solidity';

const isEquipment = (i: ItemKind): boolean => i.kind === 'item';
const isLoad = (i: ItemKind): boolean => i.kind !== 'item';

/** The landed lander (on-foot design, 4.5): its hold, the board zone and where crew step out. */
export class Lander {
  hold = new Cargo(T.gear.holdKg);
  /** The locker: equipment kept aboard (equipment design, 5). */
  locker = new Cargo(Infinity);
  constructor(readonly at: Vec3) {}

  canBoard(p: Vec3): boolean {
    return Math.hypot(p.x - this.at.x, p.y - this.at.y, p.z - this.at.z) <= T.onFoot.boardDistance;
  }

  /**
   * Unloads every stack not marked keep: equipment items (lasers, packs, charges) into the locker, where packs charge
   * and the equipment screen takes from; blocks and ore into the hold. What does not fit stays where it was.
   */
  unload(from: Cargo): { moved: number; left: number } {
    const a = from.moveInto(this.locker, false, isEquipment);
    const b = from.moveInto(this.hold, false, isLoad);
    return { moved: a.moved + b.moved, left: a.left + b.left };
  }

  /** Where a crew member steps out: spawnDistance from the lander, to its south. */
  spawnPoint(): Vec3 {
    return { x: this.at.x, y: this.at.y, z: this.at.z + T.onFoot.spawnDistance };
  }
}
