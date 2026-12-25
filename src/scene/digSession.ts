import { TUNING as T } from '../data/tuning';
import type { HeightField } from '../planetgen/heightField';
import { aimBlock, type AimHit } from '../voxel/aim';
import { blockInfo, type BlockInfo } from '../voxel/blockInfo';
import type { BlockGrids } from '../voxel/blocks';
import type { BlockDamage } from '../voxel/damage';
import { Drops, type Drop, type Pickup } from '../voxel/drops';
import type { PlaceSource } from '../voxel/inventory';
import { SolidityField, type Vec3 } from '../voxel/solidity';
import { clearOfCamera, damageBlocks, placeBlock, placeBlocks, replacesGround, takeBlocks, type BlockPos, type BrokenBlock, type DigReport, type PlaceResult, type ToolId } from '../voxel/tools';

/** Where the ground comes from: what the solidity field reads cells through. */
export type DigVolume = ConstructorParameters<typeof SolidityField>[1];

export interface DigWorld {
  heights: HeightField;
  volume: DigVolume;
  seed: number;
  /** Number of commodities in the planet's geology, for the dig report's ore slots. */
  commodities: number;
  gravity: number;
}

/** What one break or placement changed: block grids, the chunks to re-mesh, and the blocks it touched. */
export interface DigChange {
  changed: string[];
  remesh: string[];
  at: BlockPos[];
}

/**
 * The digging logic with no renderer in it: the ground as a solidity field over the block grids, damage, breaking,
 * placing and the drops left behind. Whoever draws the ground listens to `onChange` to re-mesh.
 */
export class DigSession {
  readonly field: SolidityField;
  readonly drops: Drops;
  /** Called with every block change (break or place), after the grids changed. */
  onChange: (c: DigChange) => void = () => {};
  /** Called with the blocks a tool broke. */
  onBroken: (blocks: readonly BrokenBlock[]) => void = () => {};

  constructor(private readonly world: DigWorld, readonly blocks: BlockGrids, readonly damage: BlockDamage) {
    const field = (this.field = new SolidityField(world.heights, world.volume, world.seed, blocks));
    this.drops = new Drops((x, y, z) => field.solidity(x, y, z), world.gravity);
  }

  solidAt(x: number, y: number, z: number): number {
    return this.field.solidity(x, y, z);
  }

  aim(origin: Vec3, dir: Vec3, reach: number = T.blockDig.reach): AimHit | null {
    return aimBlock(this.field, origin, dir, reach);
  }

  /** The drop the ray points at within reach, unless ground hides it. */
  aimDrop(origin: Vec3, dir: Vec3, reach: number = T.blockDig.reach): Drop | null {
    return this.drops.aimed(origin, dir, reach);
  }

  /** Takes the drop out of the world and returns what it held. */
  takeDrop(id: number): Pickup | null {
    return this.drops.take(id);
  }

  info(b: BlockPos): BlockInfo | null {
    return blockInfo(this.field, this.blocks, b.x, b.y, b.z);
  }

  /** Deals `amount` damage points to each block, breaking those worn through, and leaves a drop for each one broken. */
  hit(tool: ToolId, at: BlockPos[], amount: number, tier: number): DigReport {
    const { report, broken } = damageBlocks(tool, tier, at, amount, this.field, this.blocks, this.damage, this.world.commodities);
    this.changed(report.changed, report.remesh, broken);
    for (const b of broken) this.drops.spawn(b);
    if (broken.length) this.onBroken(broken);
    return report;
  }

  /**
   * Where a block placed at this aim goes: the aimed block itself when it is partial ground (`replace`), unless `keep`
   * guards it; else the cube in front of the aimed face.
   */
  placeTarget(a: AimHit, keep?: (b: BlockPos) => boolean): { at: BlockPos; replace: boolean } {
    const replace = replacesGround(this.info(a.block)) && !keep?.(a.block);
    return { at: replace ? a.block : a.place, replace };
  }

  /**
   * Places one block of `material` at `at`. `blocked` says whether the player stands where the block would go; that is
   * asked first, so a refused placement changes nothing. With `replace`, the partial ground at `at` is broken first, with no
   * drop, once nothing else refuses the block. The source gives one up only when the block went in.
   */
  place(
    at: BlockPos, material: number, eye: Vec3, source: PlaceSource, blocked: (b: BlockPos) => boolean = () => false, replace = false,
  ): PlaceResult {
    if (blocked(at)) return { ok: false, reason: 'player' };
    if (replace) {
      if (source.count(material) <= 0) return { ok: false, reason: 'empty' };
      if (!clearOfCamera(at, eye)) return { ok: false, reason: 'camera' };
      const b = this.info(at);
      if (!b) return { ok: false, reason: 'loading' };
      if (replacesGround(b)) {
        // The tool and tier only name the report, which no one reads here.
        const { report } = damageBlocks('laser', 1, [at], Infinity, this.field, this.blocks, this.damage, this.world.commodities);
        this.changed(report.changed, report.remesh, [at]);
      }
    }
    const r = placeBlock(this.field, this.blocks, at, material, eye, source.count(material) > 0, this.damage);
    if (r.ok) {
      source.take(material);
      this.changed(r.changed, r.remesh, [at]);
    }
    return r;
  }

  /** Sets a storage yard's layer, all or none, meshed again once. */
  setLayer(at: readonly BlockPos[], materials: readonly number[]): boolean {
    const r = placeBlocks(this.field, this.blocks, at, materials, this.damage);
    if (r) this.changed(r.changed, r.remesh, [...at]);
    return r !== null;
  }

  /** Takes a storage yard's layer of placed blocks, all or none, leaving no drops. */
  takeLayer(at: readonly BlockPos[]): boolean {
    const r = takeBlocks(this.field, this.blocks, at, this.damage);
    if (r) this.changed(r.changed, r.remesh, [...at]);
    return r !== null;
  }

  stepDrops(dt: number, eye: Vec3, take?: (p: Pickup) => boolean, radius?: number): Pickup[] {
    return this.drops.step(dt, eye, take, radius);
  }

  private changed(changed: string[], remesh: string[], at: BlockPos[]): void {
    if (!changed.length) return;
    // Drops resting on ground that is gone must fall, and ones buried must come up.
    this.drops.groundChanged();
    this.onChange({ changed, remesh, at });
  }
}
