import { density } from '../data/densities';
import { MODULES, WATER_ORE, waterShare } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Drop } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { builderPost, distToRect, extractorPost, pieceRects, storagePost, turn, type Base, type Module, type Rect } from './base';
import type { BuilderUnit } from './builderUnit';
import { MachineArm, type ArmDrops, type ArmInput, type ArmSite, type Want } from './machineArm';

const A = T.base.arm;
const S = T.base.storage;
/** No ground known anywhere: no hand-off spot is found. */
const NO_GROUND = (): number => NaN;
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

/** A storage unit's arm: its post off its +x side, standing where its +x −z leg's foot does. */
export const storageSite = (m: Module): ArmSite =>
  site(m.x, m.y, m.z, m.yaw, storagePost(m), A.into.storage, m.y + MODULES.storage.height);

/**
 * Where a storage arm sets a block down for another arm to take (logistics design, 3), on its ground (y): of the points
 * on the line between the two posts and up to spotSide either side of it, every spotStep, the one nearest the midpoint
 * that lies within reach less spotMargin of both posts, whose ground is known and within `below` of both feet, and that
 * is not `blocked`. Null when there is none.
 */
export function handOffSpot(a: ArmSite, b: ArmSite, blocked: (x: number, z: number) => boolean, groundAt: (x: number, z: number) => number): Vec3 | null {
  const fa = a.foot, fb = b.foot, near = A.reach - S.spotMargin, near2 = near * near;
  const dx = fb.x - fa.x, dz = fb.z - fa.z, len = Math.hypot(dx, dz);
  if (len > 2 * near) return null;
  const mx = (fa.x + fb.x) / 2, mz = (fa.z + fb.z) / 2;
  // Along the line and across it (any way across for posts on one spot).
  const ux = len > 1e-9 ? dx / len : 1, uz = len > 1e-9 ? dz / len : 0;
  const along = Math.floor(len / 2 / S.spotStep + 1e-9), side = Math.floor(S.spotSide / S.spotStep + 1e-9);
  let best: Vec3 | null = null, bestD = Infinity;
  for (let i = -along; i <= along; i++)
    for (let j = -side; j <= side; j++) {
      const s = i * S.spotStep, t = j * S.spotStep, d = s * s + t * t;
      if (d >= bestD) continue;
      const x = mx + ux * s - uz * t, z = mz + uz * s + ux * t;
      if ((x - fa.x) ** 2 + (z - fa.z) ** 2 > near2 + 1e-9 || (x - fb.x) ** 2 + (z - fb.z) ** 2 > near2 + 1e-9) continue;
      if (blocked(x, z)) continue;
      const g = groundAt(x, z);
      if (!Number.isFinite(g) || Math.abs(g - fa.y) > A.below || Math.abs(g - fb.y) > A.below) continue;
      best = { x, y: g, z };
      bestD = d;
    }
  return best;
}

/** A drop's mass, kg, as the item it becomes; allocates nothing. */
const dropKg = (d: Drop): number => (d.kind === 'block' ? density(d.material) * 1000 : d.tonnes * 1000);

/**
 * The base's arms (machine arms design, 2; logistics design, 3): one for the builder unit, one for each water extractor
 * and one for each storage unit, made and dropped as the base changes. The builder's takes the blocks its queue lacks;
 * an extractor's, water-bearing drops while the shared hopper has room; a storage unit's, any drop its store has room
 * for that no machine's arm wants and reaches, and it hands the builder blocks its queue lacks from the store.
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
  private readonly wantStore: Want = (d, arm) => {
    const store = this.stores.get(arm.key);
    return store && store.put.limitKg - store.inKg() >= dropKg(d) && !this.machineTakes(d) ? 0 : -1;
  };
  /** Each storage arm's store, by its key: kept so an arm whose unit is gone still lets go into it. */
  private readonly stores = new Map<number, ArmInput>();
  /** Seconds each arm (as `list`) has rested since its last hand-out look. */
  private readonly sinceLook: number[] = [];
  /** The base's footprints, as at `rev`, that a hand-off spot keeps clear of (and the lander's, `blocked` adds). */
  private rects: Rect[] = [];
  private readonly pt = { x: 0, z: 0 };
  private readonly blocked = (x: number, z: number): boolean => {
    this.pt.x = x;
    this.pt.z = z;
    for (let i = 0; i < this.rects.length; i++) if (distToRect(this.rects[i], this.pt) < S.spotMargin) return true;
    const l = this.base?.lander;
    return !!l && Math.hypot(x - l.x, z - l.z) < T.base.landerFoot + S.spotMargin;
  };
  /** Where a hand-off spot's block is let go, the claw's point. */
  private readonly spot = { x: 0, y: 0, z: 0 };

  constructor(private readonly commodities: readonly string[]) {}

  /**
   * Runs every arm dt seconds, but for an extractor's or a storage unit's whose machine `waits` (still unfolding): it
   * neither moves nor looks for drops. A resting storage arm looks every scanEvery for a block to hand the builder;
   * `groundAt` (NaN where unknown) finds a hand-off spot. How many drops landed in their own machines (a hand-out into
   * the builder's tray is not counted). Allocates nothing once in step with the base, but a hand-out's block.
   */
  step(dt: number, base: Base, drops: ArmDrops, waits: ((key: number) => boolean) | null = null, groundAt: (x: number, z: number) => number = NO_GROUND): number {
    this.sync(base, drops);
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const a = this.list[i];
      if (waits && a.kind !== 'builder' && waits(a.key)) continue;
      if (a.kind === 'storage') {
        const store = this.stores.get(a.key);
        if (!store) continue;
        if (a.step(dt, drops, this.wantStore, store)) n++;
        if (a.phase !== 'rest' || a.handing !== null) this.sinceLook[i] = 0;
        else if ((this.sinceLook[i] += dt) >= A.scanEvery) {
          this.sinceLook[i] = 0;
          this.handOut(a, store, drops, groundAt);
        }
        continue;
      }
      const input = a.kind === 'builder' ? (this.unit?.input ?? null) : base.iceIn;
      if (input && a.step(dt, drops, a.kind === 'builder' ? this.wantBlock : this.wantIce, input)) n++;
    }
    return n;
  }

  /**
   * An arm for the builder, each extractor and each storage unit; one whose machine is gone lets go of its drop. A
   * hand-out into the builder's tray is called off when the builder goes or is replaced. Given other drops (another
   * visit's), the arms start afresh: their claims went with the old drops, so none is given up in the new ones (whose
   * ids may be the same), a drop in a claw is in its machine's input, as a save would have it, and a block being handed
   * out is back in its store.
   */
  sync(base: Base, drops: ArmDrops): void {
    if (drops !== this.drops) {
      for (let i = 0; i < this.list.length; i++) {
        const a = this.list[i];
        if (a.kind === 'storage') {
          const store = this.stores.get(a.key);
          if (a.handing !== null) {
            store?.restore(a.key);
            if (this.drops) a.cancelHandOut(this.drops);
          } else store?.land(a.key);
        } else (a.kind === 'builder' ? this.unit?.input : this.base?.iceIn)?.land(a.key);
      }
      this.list.length = 0;
      this.sinceLook.length = 0;
      this.stores.clear();
      this.drops = drops;
      this.base = null;
    }
    if (base === this.base && base.revision === this.rev) return;
    const old = this.base;
    if (base.builder !== this.unit)
      for (let i = 0; i < this.list.length; i++) if (this.list[i].handing === 'tray') this.list[i].cancelHandOut(drops);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i];
      if (base === old && this.keeps(base, a)) continue;
      const input = a.kind === 'builder' ? (this.unit?.input ?? null) : a.kind === 'storage' ? (this.stores.get(a.key) ?? null) : (old?.iceIn ?? null);
      a.release(drops, input);
      if (a.kind === 'storage') this.stores.delete(a.key);
      this.list.splice(i, 1);
      this.sinceLook.splice(i, 1);
    }
    this.base = base;
    this.rev = base.revision;
    this.unit = base.builder;
    this.rects = pieceRects(base);
    if (base.builder && !this.list.some((a) => a.key === BUILDER_ARM)) this.add(new MachineArm(BUILDER_ARM, 'builder', builderSite(base.builder)));
    for (const m of base.modules) {
      if (this.list.some((a) => a.key === m.id)) continue;
      if (m.kind === 'extractor') this.add(new MachineArm(m.id, 'extractor', extractorSite(m)));
      else if (m.kind === 'storage') {
        const store = base.stores.get(m.id);
        if (!store) continue;
        this.stores.set(m.id, store);
        this.add(new MachineArm(m.id, 'storage', storageSite(m)));
      }
    }
  }

  /** The storage units' arms, for the session's debug. */
  storeArms(): MachineArm[] {
    return this.list.filter((a) => a.kind === 'storage');
  }

  private add(a: MachineArm): void {
    this.list.push(a);
    this.sinceLook.push(0);
  }

  /** Whether an arm's machine is still on the base as it was. */
  private keeps(base: Base, a: MachineArm): boolean {
    if (a.kind === 'builder') return base.builder === this.unit;
    const m = base.get(a.key);
    if (a.kind === 'extractor') return m?.kind === 'extractor';
    return m?.kind === 'storage' && base.stores.get(a.key) === this.stores.get(a.key);
  }

  /**
   * Whether a machine's arm (the builder's, an extractor's) wants a drop and reaches it (`MachineArm.reaches`: along the
   * ground, under its foot, at full stretch and with no ground in its claw's way): a storage arm leaves it. Asked only
   * as a storage arm looks for a drop (every scanEvery) or grips one.
   */
  private machineTakes(d: Drop): boolean {
    for (let i = 0; i < this.list.length; i++) {
      const o = this.list[i];
      if (o.kind === 'storage' || !o.reaches(d)) continue;
      if ((o.kind === 'builder' ? this.wantBlock(d, o) : this.wantIce(d, o)) >= 0 && o.reaches(d, this.drops)) return true;
    }
    return false;
  }

  /**
   * A resting storage arm's look for a block to hand the builder (logistics design, 3): a block its queue lacks, the
   * best-ranked the store holds, while no drop of a material the queue lacks is one the builder's arm reaches
   * (`MachineArm.reaches`, ground on the way included: a drop down a pit it can never take holds nothing back) or has in
   * its claw, and no other arm is handing out. Into the tray when the arm reaches it, else onto a spot
   * both arms reach; with neither, nothing.
   */
  private handOut(a: MachineArm, store: ArmInput, drops: ArmDrops, groundAt: (x: number, z: number) => number): void {
    const u = this.unit;
    let b: MachineArm | null = null;
    for (let i = 0; i < this.list.length; i++) {
      const o = this.list[i];
      if (o.key === BUILDER_ARM && o.kind === 'builder') b = o;
      else if (o !== a && o.handing !== null) return;
    }
    if (!u || !b) return;
    let material = -1, rank = Infinity;
    const st = store.put.stacks;
    for (let i = 0; i < st.length; i++) {
      const it = st[i].item;
      if (it.kind !== 'block' || st[i].count <= 0) continue;
      const r = u.wanted(it.material);
      if (r >= 0 && r < rank) {
        material = it.material;
        rank = r;
      }
    }
    if (material < 0) return;
    const items = drops.items;
    for (let i = 0; i < items.length; i++) {
      const d = items[i];
      if (d.kind !== 'block' || u.wanted(d.material) < 0) continue;
      // In the builder's claw, or (not in another arm's claw) where its arm can take it.
      if (d === b.target || (!d.held && b.reaches(d, drops))) return;
    }
    const into = b.site.into;
    if (a.reachesClaw(into.x, into.y, into.z)) {
      a.handOut(drops, store, material, into, u.input);
      return;
    }
    const p = handOffSpot(a.site, b.site, this.blocked, groundAt);
    if (!p) return;
    this.spot.x = p.x;
    this.spot.y = p.y + A.over + T.blockDig.dropSize / 2;
    this.spot.z = p.z;
    a.handOut(drops, store, material, this.spot, null);
  }

  /**
   * Whether a block is on its way to the builder: its arm reaching for, gripping or carrying one, or a storage unit's
   * arm handing one out (into its tray or onto a spot for its arm).
   */
  fetching(): boolean {
    for (let i = 0; i < this.list.length; i++) {
      const a = this.list[i];
      if (a.kind === 'storage' ? a.handing !== null : a.key === BUILDER_ARM && (a.phase === 'reach' || a.phase === 'grip' || a.phase === 'swing')) return true;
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
