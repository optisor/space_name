import { TUNING as T } from '../data/tuning';
import { Cargo } from './cargo';
import { isLoad } from './equipment';
import type { ShapeModule } from './baseShape';
import type { ItemKind } from './mass';
import type { Vec3 } from '../voxel/solidity';

const LP = T.loadingPort;
const isEquipment = (i: ItemKind): boolean => i.kind === 'item';

/** The lander where it stands (on-foot design, 4.5): its hold, the board zone and where crew step out. */
export class Lander {
  hold = new Cargo(T.gear.holdKg);
  /** The locker: equipment kept aboard (equipment design, 5). */
  locker = new Cargo(Infinity);
  /** The height of the loading port's foot: the pad's until the ground under it is known (setPortFoot). */
  private portFoot: number;
  /** Its middle on the ground, and the way it faces (flight design): straight ahead is (−sin yaw, −cos yaw). */
  readonly at: Vec3;
  yaw = 0;
  /** Standing there; not while it flies or the next one is still on its way down (flight design). */
  here = true;
  constructor(at: Vec3) {
    this.at = { x: at.x, y: at.y, z: at.z };
    this.portFoot = at.y;
  }

  /** Stands it somewhere else (flight design): its port's foot is at its own height until the ground there is known. */
  moveTo(x: number, y: number, z: number, yaw: number): void {
    this.at.x = x;
    this.at.y = y;
    this.at.z = z;
    this.yaw = yaw;
    this.portFoot = y;
  }

  /** A place in its own frame (x to its right, z behind it) in the world, at its own height. */
  private out(lx: number, lz: number): Vec3 {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return { x: this.at.x + lx * c + lz * s, y: this.at.y, z: this.at.z - lx * s + lz * c };
  }

  canBoard(p: Vec3): boolean {
    return this.here && Math.hypot(p.x - this.at.x, p.y - this.at.y, p.z - this.at.z) <= T.onFoot.boardDistance;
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

  /** The loading port's middle at its foot (logistics design, 1): offset from the lander's middle along +x. */
  port(): Vec3 {
    return { ...this.out(LP.offset, 0), y: this.portFoot };
  }

  /** Stands the port on the ground found under it (portGround's top). */
  setPortFoot(y: number): void {
    this.portFoot = y;
  }

  /** The port as a collision piece (logistics design, 1): a box from its foot, solid to the walker and the mule. */
  portShape(): ShapeModule {
    return { kind: 'port', ...this.port(), yaw: this.yaw };
  }

  /** Whether (x, z) lies on the port's footprint grown by `pad` on every side. */
  portCovers(x: number, z: number, pad: number): boolean {
    const [w, , d] = LP.size, c = Math.cos(this.yaw), s = Math.sin(this.yaw), dx = x - this.at.x, dz = z - this.at.z;
    return Math.abs(dx * c - dz * s - LP.offset) <= w / 2 + pad && Math.abs(dx * s + dz * c) <= d / 2 + pad;
  }

  /** Whether you are within the port's close distance of its middle, along the ground: its screen stays open. */
  nearPort(p: Vec3): boolean {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return Math.hypot(p.x - this.at.x - LP.offset * c, p.z - this.at.z + LP.offset * s) <= LP.close;
  }

  /**
   * Whether E opens the Hold at the port (logistics design, 1): the view's ray from the eye meets the port's box within
   * its reach, measured along the ground to where the ray enters it, as the builder's is. No allocation.
   */
  portLooked(eye: Vec3, dir: Vec3): boolean {
    const [w, h, d] = LP.size;
    const len = Math.hypot(dir.x, dir.y, dir.z);
    if (len < 1e-9 || !this.here) return false;
    // In the lander's own frame, where the box lies square.
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), ex = eye.x - this.at.x, ez = eye.z - this.at.z;
    const ox = ex * c - ez * s, oz = ex * s + ez * c, kx = dir.x * c - dir.z * s, kz = dir.x * s + dir.z * c, cx = LP.offset, cz = 0;
    let t0 = 0, t1 = Infinity;
    // The slabs along x, y and z in turn: the ray's span inside each, narrowed to the span inside all three.
    for (let i = 0; i < 3; i++) {
      const o = i === 0 ? ox : i === 1 ? eye.y : oz;
      const k = (i === 0 ? kx : i === 1 ? dir.y : kz) / len;
      const lo = i === 0 ? cx - w / 2 : i === 1 ? this.portFoot : cz - d / 2;
      const hi = i === 0 ? cx + w / 2 : i === 1 ? this.portFoot + h : cz + d / 2;
      if (Math.abs(k) < 1e-12) {
        if (o < lo || o > hi) return false;
        continue;
      }
      let a = (lo - o) / k, b = (hi - o) / k;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
      if (t0 > t1) return false;
    }
    return (t0 * Math.hypot(dir.x, dir.z)) / len <= LP.reach;
  }

  /** Where a crew member steps out: spawnDistance from the lander, behind it, where the hatch is. */
  spawnPoint(): Vec3 {
    return this.out(0, T.onFoot.spawnDistance);
  }
}
