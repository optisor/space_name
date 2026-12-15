import { MODULES, WATER_ORE, waterShare } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Drop } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { builderPost, extractorPost, turn, type Base, type Module } from './base';
import type { BuilderUnit } from './builderUnit';
import { MachineArm, type ArmDrops, type ArmSite, type Want } from './machineArm';

const A = T.base.arm;
/** The builder unit's arm's key (and claim owner); an extractor's arm is keyed by its machine's id, from 1. */
export const BUILDER_ARM = 0;

/**
 * An arm's site from its machine's middle, floor and turn, its post's foot (the base's collision post), its hopper point
 * (frame) and its machine's top: a drop in the claw (hanging `over` and half a drop under it) passes clearance over it.
 */
function site(x: number, y: number, z: number, yaw: number, foot: Vec3, into: readonly number[], top: number): ArmSite {
  const [ix, iz] = turn(into[0], into[2], yaw);
  const at = { x: x + ix, y: y + into[1], z: z + iz };
  const clear = top - foot.y + A.over + T.blockDig.dropSize / 2 + A.clearance;
  return { foot, into: at, restYaw: Math.atan2(at.x - foot.x, at.z - foot.z), clear };
}

/** The builder's arm: its post off the builder's +x side, behind its front, on the builder's ground. */
export const builderSite = (u: { x: number; y: number; z: number; yaw: number }): ArmSite =>
  site(u.x, u.y, u.z, u.yaw, builderPost(u), A.into.builder, u.y + T.base.builder.size[1]);

/** An extractor's arm: its post off its +x side beside the +x −z leg, standing where that leg's foot does. */
export const extractorSite = (m: Module): ArmSite =>
  site(m.x, m.y, m.z, m.yaw, extractorPost(m), A.into.extractor, m.y + MODULES.extractor.height);

/**
 * The base's arms (machine arms design, 2): one for the builder unit, one for each water extractor, made and dropped
 * as the base changes. The builder's takes the blocks its queue lacks; an extractor's, water-bearing drops while the
 * shared hopper has room.
 */
export class BaseArms {
  readonly list: MachineArm[] = [];
  private base: Base | null = null;
  private unit: BuilderUnit | null = null;
  /** The drops the arms' claims are in: another visit's are new drops. */
  private drops: ArmDrops | null = null;
  private rev = -1;
  private readonly wantBlock: Want = (d) => (d.kind === 'block' && this.unit ? this.unit.wanted(d.material) : -1);
  private readonly wantIce: Want = (d, arm) =>
    (this.base && this.icy(d) && this.base.iceIn.count() + this.reaching(arm) < A.iceHopper ? 0 : -1);

  constructor(private readonly commodities: readonly string[]) {}

  /**
   * Runs every arm dt seconds, but for an extractor's whose machine `waits` (still unfolding): it neither moves nor looks
   * for drops. How many drops landed in their machines. Allocates nothing once in step with the base.
   */
  step(dt: number, base: Base, drops: ArmDrops, waits: ((key: number) => boolean) | null = null): number {
    this.sync(base, drops);
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const a = this.list[i];
      if (waits && a.kind === 'extractor' && waits(a.key)) continue;
      const input = a.kind === 'builder' ? (this.unit?.input ?? null) : base.iceIn;
      if (input && a.step(dt, drops, a.kind === 'builder' ? this.wantBlock : this.wantIce, input)) n++;
    }
    return n;
  }

  /**
   * An arm for the builder and each extractor; one whose machine is gone lets go of its drop. Given other drops (another
   * visit's), the arms start afresh: their claims went with the old drops, so none is given up in the new ones (whose
   * ids may be the same), and a drop in a claw is in its machine's input, as a save would have it.
   */
  sync(base: Base, drops: ArmDrops): void {
    if (drops !== this.drops) {
      for (let i = 0; i < this.list.length; i++) {
        const a = this.list[i];
        (a.kind === 'builder' ? this.unit?.input : this.base?.iceIn)?.land(a.key);
      }
      this.list.length = 0;
      this.drops = drops;
      this.base = null;
    }
    if (base === this.base && base.revision === this.rev) return;
    const old = this.base;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i];
      const stays = base === old && (a.kind === 'builder' ? base.builder === this.unit : base.get(a.key)?.kind === 'extractor');
      if (stays) continue;
      a.release(drops, a.kind === 'builder' ? (this.unit?.input ?? null) : (old?.iceIn ?? null));
      this.list.splice(i, 1);
    }
    this.base = base;
    this.rev = base.revision;
    this.unit = base.builder;
    if (base.builder && !this.list.some((a) => a.key === BUILDER_ARM)) this.list.push(new MachineArm(BUILDER_ARM, 'builder', builderSite(base.builder)));
    for (const m of base.modules)
      if (m.kind === 'extractor' && !this.list.some((a) => a.key === m.id)) this.list.push(new MachineArm(m.id, 'extractor', extractorSite(m)));
  }

  /** Whether the builder's arm is bringing it a block: reaching for, gripping or carrying one. */
  fetching(): boolean {
    for (let i = 0; i < this.list.length; i++) {
      const a = this.list[i];
      if (a.key === BUILDER_ARM) return a.phase === 'reach' || a.phase === 'grip' || a.phase === 'swing';
    }
    return false;
  }

  /** Whether a drop holds water: what the hold feed takes (an ice-bearing block, a lump of water ore). */
  private icy(d: Drop): boolean {
    return d.kind === 'block' ? waterShare(d.material) > 0 : this.commodities[d.slot - 1] === WATER_ORE;
  }

  /** Extractor arms other than `arm` reaching for or gripping ice: hopper room they will fill. */
  private reaching(arm: MachineArm): number {
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const o = this.list[i];
      if (o !== arm && o.kind === 'extractor' && (o.phase === 'reach' || o.phase === 'grip')) n++;
    }
    return n;
  }
}
