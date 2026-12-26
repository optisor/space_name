import { density } from '../data/densities';
import { ARM_SPEEDS, NO_ARMS, type ArmSteps } from '../data/prices';
import { MODULES, URANIUM_ORE, WATER_ORE, waterShare } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Drop } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { builderPost, distToRect, enricherPost, extractorPost, pieceRects, portPost, storagePost, turn, type Base, type Module, type Rect } from './base';
import type { ShapeModule } from './baseShape';
import { BUILDER_KEY, BeltNet, NO_ORDER, NO_TO, OPEN_END, type Router } from './belts';
import type { BuilderUnit } from './builderUnit';
import type { Cargo } from './cargo';
import { ArmInput, MachineArm, type ArmDrops, type ArmSite, type Want } from './machineArm';
import type { HoldSend } from './holdSend';
import { heldIn, kgIn, type OrderItem, type OrderLine, type Orders } from './orders';
import { RECIPES } from '../data/recipes';
import { RANK, givesOut, takesIn, takesItem } from './pieceSettings';
import type { Yard } from './yard';
import { launcherFed } from './launcher';
import { itemOf, yardBelts, yardFed } from './yardWork';

/** The machine that takes from the end at index i without an arm, a yard or a launcher; −1 for none. */
const fedBy = (base: Base, i: number): number => {
  const yard = yardFed(base, i);
  return yard >= 0 ? yard : launcherFed(base, i);
};

const A = T.base.arm;
const S = T.base.storage;
/** No ground known anywhere: no hand-off spot is found. */
const NO_GROUND = (): number => NaN;
/** The builder unit's arm's key (and claim owner); an extractor's arm is keyed by its machine's id, from 1. */
export const BUILDER_ARM = BUILDER_KEY;
/** The loading port's arm's key (conveyor belts, 9). */
export const PORT_ARM = -3;
/** No arm: an end nobody's arm reaches. */
const NOBODY = -1;

/** Solid things: whether arm `a` waits this frame rather than move dt seconds on (it would meet the mule, or crush you). */
export type ArmGuard = (a: MachineArm, dt: number) => boolean;
/** What a storage unit's arm is doing, for its screen (equipment screens). */
export type ArmDoing = 'idle' | 'resting' | 'collecting' | 'feeding' | 'sending';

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

/** An enricher's arm (reactors design): its post off its +x side, standing where its +x −z leg's foot does. */
export const enricherSite = (m: Module): ArmSite =>
  site(m.x, m.y, m.z, m.yaw, enricherPost(m), A.into.enricher, m.y + MODULES.enricher.height);

/** An extractor's arm: its post off its +x side beside the +x −z leg, standing where that leg's foot does. */
export const extractorSite = (m: Module): ArmSite =>
  site(m.x, m.y, m.z, m.yaw, extractorPost(m), A.into.extractor, m.y + MODULES.extractor.height);

/** A storage unit's arm: its post off its +x side, standing where its +x −z leg's foot does. */
export const storageSite = (m: Module): ArmSite =>
  site(m.x, m.y, m.z, m.yaw, storagePost(m), A.into.storage, m.y + MODULES.storage.height);

/**
 * The loading port's arm (conveyor belts, 9): its post off the port's middle (the port's frame), its foot on the port's
 * ground, letting go over the chute's top, its claw clearing the port's top.
 */
export function portSite(p: ShapeModule): ArmSite {
  return site(p.x, p.y, p.z, p.yaw, portPost(p), A.into.port, p.y + T.loadingPort.size[1]);
}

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

/** The first block a store holds, or −1. */
function firstBlock(store: ArmInput): number {
  const st = store.put.stacks;
  for (let i = 0; i < st.length; i++) {
    const it = st[i].item;
    if (it.kind === 'block' && st[i].count > 0) return it.material;
  }
  return -1;
}

/** A drop's mass, kg, as the item it becomes; allocates nothing. */
const dropKg = (d: Drop): number => (d.kind === 'block' ? density(d.material) * 1000 : d.tonnes * 1000);

/**
 * The base's arms (machine arms design, 2; logistics design, 3): one for the builder unit, one for each water extractor
 * and one for each storage unit (and, reactors design, one for each enricher, taking uranium lumps), made and dropped as the base changes. The builder's takes the blocks its queue lacks;
 * an extractor's, water-bearing drops while the shared hopper has room; a storage unit's, any drop its store has room
 * for that no machine's arm wants and reaches, and it hands the builder blocks its queue lacks from the store.
 *
 * With belts (conveyor belts, 7 to 12) it runs the belts' riders too. The loading port's arm puts what arrives at its
 * ends into the lander's hold; the arm owning an end takes off a rider its machine wants; a storage arm puts on a start
 * the blocks the builder lacks, when the run ends at the builder; the builder's arm puts its outbox's blocks on a start
 * whose run ends at a storage unit or the port.
 *
 * With orders to the hold (capsule ordering, 6 to 8), a storage arm with nothing to put on for the builder puts its
 * unit's ordered blocks and ore on a start whose run ends at the port's arm, tagged with their order line, while the
 * hold has room for them and all that is on its way to it. The belts tell the base's `Orders` of tagged riders: put on
 * (sent), taken off by the port's arm (aboard) or by any other, or let go off the belts (unsent again).
 *
 * With forks (material network) it chooses each rider's way on (`route`): toward the builder what its queue lacks, else
 * to a store with room, High priority first, then the least belt. It has the yards bring down what the builder lacks,
 * and of the stores that hold a block lets the one that comes first give it.
 */
export class BaseArms {
  readonly list: MachineArm[] = [];
  /** What was bought for each type's arms (arm upgrades design): the journey's. */
  bought: Readonly<ArmSteps> = NO_ARMS();
  /** The belts and what rides them: rebuilt as the base changes, loaded afresh with another visit's drops. */
  readonly net = new BeltNet();
  private base: Base | null = null;
  private unit: BuilderUnit | null = null;
  /** The drops the arms' claims are in: another visit's are new drops. */
  private drops: ArmDrops | null = null;
  private rev = -1;
  /** A block its queue lacks; any block riding a belt to an end its arm owns (only those are offered held), so no spare blocks the run. */
  private readonly wantBlock: Want = (d) => (d.kind === 'block' && this.unit ? (d.held ? 0 : this.unit.wanted(d.material)) : -1);
  private readonly wantIce: Want = (d, arm) =>
    (this.base && this.icy(d) && this.base.iceIn.count() + this.reaching(arm) < A.iceHopper ? 0 : -1);
  /** An enricher's arm (reactors design): a uranium lump while the shared hopper has room for it. */
  private readonly wantUranium: Want = (d, arm) =>
    (this.base && d.kind === 'ore' && this.commodities[d.slot - 1] === URANIUM_ORE
      && this.base.uraniumIn.count() + this.reaching(arm) < T.enricher.oreHopper ? 0 : -1);
  private readonly wantStore: Want = (d, arm) => {
    const store = this.stores.get(arm.key);
    // Its unit's settings (equipment screens): one that is Off or Only gives takes nothing; it takes only what the unit takes in. This
    // governs gathering and taking riders off belt ends alike; hands put anything in.
    const set = this.base?.setting(arm.key, 'storage');
    if (set && (!takesIn(set.mode) || !takesItem(set.takesIn, d.kind))) return -1;
    // What rides a forked belt to it has its room kept.
    let way = 0;
    if (!d.held && this.net.forked) {
      this.tally(arm.key, -1);
      way = this.wayKg;
    }
    // A rider (held by its belt) is offered only by an end this arm owns: no machine's arm is asked.
    return store && store.put.limitKg - store.inKg() - way >= dropKg(d) && (d.held || !this.machineTakes(d)) ? 0 : -1;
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
  /** The lander's hold, and the port arm's input over it. */
  private hold: Cargo | null = null;
  private holdIn: ArmInput | null = null;
  /** The loading port the port's arm stands at. */
  private port: ShapeModule | null = null;
  private readonly wantHold: Want = (d) => (d.held && this.holdRoom(dropKg(d)) ? 0 : -1);
  /** Each metre's run's end (−1 round a loop), and each end's owner's key (NOBODY for no end, or no arm), as at `rev`. */
  private endOf = new Int32Array(0);
  private owners = new Int32Array(0);
  /** Who takes from each end, a yard's id included (`BeltNet.setSinks`), and the stores among them. */
  private sinks = new Int32Array(0);
  private takers: number[] = [];
  /** The stores that can give to the builder: each one's m of belt to it, 0 for a unit handing arm to arm. */
  private readonly giveFar = new Map<number, number>();
  /** Whether the builder's arm reaches a belt that leads to a store. */
  private home = false;
  /** S run; and since when each store has left the builder's blocks to one before it, with nothing on its way. */
  private clock = 0;
  private readonly waited = new Map<number, number>();
  private sinceFeed = 0;
  /** Scratch: what is on its way to a store by belt (`tally`). */
  private wayKg = 0;
  private wayBlocks = 0;
  private wayOreKg = 0;
  /** Scratch: blocks on their way to the builder (riding to it, in claws), for `BuilderUnit.wanted`. */
  private readonly extra: number[] = [];
  private extraN = 0;
  private readonly at = { x: 0, y: 0, z: 0 };
  /** The base's order to the hold, as at the last `sync`. */
  private orders: Orders | null = null;
  /** What the hold sends out, as at the last `sync`; the one the port's arm is putting on a belt, and its count before it. */
  private sending: HoldSend | null = null;
  private outItem: OrderItem | null = null;
  private outBefore = 0;
  /** The storage units (by module id) whose arm reaches a start whose run ends at the port's arm, as at `rev`. */
  private readonly sendable = new Set<number>();
  /** The store an arm sending an order looks in, for `inStore`. */
  private sendFrom: ArmInput | null = null;
  /** The port's arm last took something off a belt: sending something out comes first now. */
  private portTook = false;
  /** The builder's arm last took something off a belt: putting a made block on one comes first now. */
  private tookOff = false;
  /** Whether that store still holds a line's item. */
  private readonly inStore = (l: OrderLine): boolean => !!this.sendFrom && heldIn(this.sendFrom.put, l.item) > 0;

  constructor(private readonly commodities: readonly string[]) {
    this.net.router = this.route;
    // A tagged rider put on is sent; taken off by the port's arm it is aboard (the hold keeps its room from the grip, and
    // a save then has it in the hold); taken off by any other arm, or let go off the belts, it is unsent again.
    this.net.tags = {
      on: (o) => this.orders?.onSent(o),
      off: (o, toKey) => (toKey === PORT_ARM ? this.orders?.onArrived(o) : this.orders?.onLost(o)),
      lost: (o) => this.orders?.onLost(o),
    };
  }

  /**
   * Moves the belts' riders on, then runs every arm dt seconds, but for an extractor's or a storage unit's whose machine
   * `waits` (still unfolding): it neither moves nor looks for drops. A resting storage, builder or port arm looks every
   * scanEvery for a rider to take off an end it owns, then (storage) a block to hand the builder, then for a block to put
   * on a belt's start; `groundAt` (NaN where unknown) finds a hand-off spot. `hold` is the lander's hold, the port arm's
   * input (no port arm without one). How many drops landed in their own machines (a hand-out into the builder's tray is
   * not counted). An arm whose `guard` says true (solid things: it would meet the mule, or crush you) waits this frame:
   * it neither moves nor looks. Allocates nothing once in step with the base, but a hand-out's block.
   */
  step(
    dt: number, base: Base, drops: ArmDrops, waits: ((key: number) => boolean) | null = null,
    groundAt: (x: number, z: number) => number = NO_GROUND, hold: Cargo | null = null, guard: ArmGuard | null = null,
  ): number {
    if (hold !== this.hold) {
      this.hold = hold;
      // The port's arm is made again over the new hold.
      this.rev = -1;
    }
    this.sync(base, drops);
    if (this.unit) this.unit.returns = this.home;
    this.net.step(dt, drops);
    this.net.boardResting(drops);
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const a = this.list[i];
      if (waits && a.kind !== 'builder' && a.kind !== 'port' && waits(a.key)) continue;
      const input = this.inputOf(a, base);
      if (!input) continue;
      const had = this.bought[a.kind];
      a.speed = ARM_SPEEDS[had.speed];
      a.next = had.next > 0;
      if (guard?.(a, dt)) continue;
      if (a.step(dt, drops, this.wantOf(a), input)) n++;
      if (a.kind === 'port') this.countOut(a);
      if (a.kind === 'extractor' || a.kind === 'enricher') continue;
      // One that goes straight to the next thing looks the moment it is free, and as it folds.
      if (a.handing !== null || (a.phase !== 'rest' && !(a.next && a.phase === 'fold'))) this.sinceLook[i] = a.next ? Infinity : 0;
      else if ((this.sinceLook[i] += dt * a.speed) >= A.scanEvery) {
        this.sinceLook[i] = 0;
        this.look(a, input, drops, groundAt);
      }
    }
    this.clock += dt;
    if (base.yards.size && (this.sinceFeed += dt) >= A.scanEvery) {
      this.sinceFeed = 0;
      this.feedFromYards(base);
    }
    return n;
  }

  /** What an arm puts things into: its machine's input, a storage unit's store, the hold; null when there is none. */
  private inputOf(a: MachineArm, base: Base | null): ArmInput | null {
    switch (a.kind) {
      case 'builder': return this.unit?.input ?? null;
      case 'storage': return this.stores.get(a.key) ?? null;
      case 'port': return this.holdIn;
      case 'enricher': return base?.uraniumIn ?? null;
      default: return base?.iceIn ?? null;
    }
  }

  private wantOf(a: MachineArm): Want {
    switch (a.kind) {
      case 'builder': return this.wantBlock;
      case 'storage': return this.wantStore;
      case 'port': return this.wantHold;
      case 'enricher': return this.wantUranium;
      default: return this.wantIce;
    }
  }

  /** Whether the hold has room for `kg` more: what the port's arm carries to it is kept free in it (`ArmInput` reserve). */
  private holdRoom(kg: number): boolean {
    return !!this.hold && !!this.holdIn && this.hold.fits(kg);
  }

  /**
   * A resting arm's look (every scanEvery): a rider to take off an end it owns (conveyor belts, 12); else, for a storage
   * arm, a block to hand the builder arm to arm (logistics design, 3), tried before the belts; else a block to put on a
   * start (conveyor belts, 11); else, for a storage arm, an ordered item to send to the port (capsule ordering, 8). One
   * move at a time.
   */
  private look(a: MachineArm, input: ArmInput, drops: ArmDrops, groundAt: (x: number, z: number) => number): void {
    // The builder's arm takes turns, so what it makes doesn't pile up while a long queue is fetched for.
    const mine = a.kind === 'builder';
    if (mine && this.tookOff && this.unit && this.putOn(a, this.unit.outbox, drops)) {
      this.tookOff = false;
      return;
    }
    if (a.kind === 'port' && this.portTook && this.sendOut(a, input, drops)) {
      this.portTook = false;
      return;
    }
    if (this.takeOff(a, input, drops)) {
      if (mine) this.tookOff = true;
      if (a.kind === 'port') this.portTook = true;
      return;
    }
    if (a.kind === 'port') this.sendOut(a, input, drops);
    if (a.kind === 'storage') {
      // A unit that gives nothing by itself (Off, Only take) still sends what was ordered to the port.
      if (!this.gives(a.key)) this.send(a, input, drops);
      else if (!this.handOut(a, input, drops, groundAt) && !this.putOn(a, input, drops)) this.send(a, input, drops);
    } else if (a.kind === 'builder' && this.unit) this.putOn(a, this.unit.outbox, drops);
  }

  /**
   * Takes a rider waiting on an end the arm owns, when its machine wants it: the builder any block (one its queue does
   * not need waits in its input, and Take all hands it back), a storage unit one its room fits, the hold one it has room
   * for. False when it starts nothing.
   */
  private takeOff(a: MachineArm, input: ArmInput, drops: ArmDrops): boolean {
    const net = this.net, want = this.wantOf(a);
    for (let i = 0; i < this.owners.length; i++) {
      if (this.owners[i] !== a.key) continue;
      const d = net.endRider(i);
      if (d && want(d, a) >= 0 && a.takeFromBelt(drops, net, i, input)) return true;
    }
    return false;
  }

  /**
   * Puts a block on a free start within the arm's reach that no other arm is putting on: for a storage arm, the best
   * ranked block the builder lacks (counting what is on its way to it), on a belt that leads to the builder's arm; for
   * the builder's, a block from its outbox, on a belt that leads to a store or the port's arm. Onto a belt with a fork
   * it puts that only while one of them has room.
   */
  private putOn(a: MachineArm, store: ArmInput, drops: ArmDrops): boolean {
    const net = this.net, u = this.unit, half = T.blockDig.dropSize / 2;
    if (!u || !store.put.stacks.length) return false;
    let material = -1;
    for (let i = 0; i < net.length; i++) {
      if (!net.isStart(i) || this.full(a, i) || this.putting(i)) continue;
      if (a.kind === 'storage' ? net.far(i, BUILDER_ARM) < 0 : !this.leadsAway(i)) continue;
      const p = net.top(i, this.at);
      if (!a.reachesClaw(p.x, p.y + half + A.over, p.z)) continue;
      if (material < 0) {
        material = a.kind === 'storage' ? this.lacked(a.key, store) : firstBlock(store);
        if (material < 0) return false;
      }
      if (a.kind === 'builder' && this.endOf[i] < 0 && !this.placeFor(i, material)) continue;
      return a.handOutToBelt(drops, store, material, i, net, NO_ORDER, a.kind === 'storage' ? this.via(i, BUILDER_ARM) : NO_TO);
    }
    return false;
  }

  /**
   * Puts one of its unit's ordered items on a free start within the arm's reach whose run ends at the port's arm, tagged
   * with its line: the line with the most unsent that the store still holds, while the hold has room for it and all on
   * its way there (`sendRoom`). The line counts it sent once the belt takes it.
   */
  private send(a: MachineArm, store: ArmInput, drops: ArmDrops): boolean {
    const o = this.orders, net = this.net, half = T.blockDig.dropSize / 2;
    if (!o || !this.sendable.has(a.key) || !store.put.stacks.length) return false;
    this.sendFrom = store;
    const line = o.next(a.key, this.inStore);
    this.sendFrom = null;
    if (!line || !this.sendRoom(kgIn(store.put, line.item))) return false;
    for (let i = 0; i < net.length; i++) {
      if (!net.isStart(i) || this.full(a, i) || this.putting(i) || net.far(i, PORT_ARM) < 0) continue;
      const p = net.top(i, this.at);
      if (!a.reachesClaw(p.x, p.y + half + A.over, p.z)) continue;
      return a.handOutToBelt(drops, store, line.item, i, net, line.id, this.via(i, PORT_ARM));
    }
    return false;
  }

  /** The belt took what the port's arm was sending out, or it went back into the hold: a line counts only the first. */
  private countOut(a: MachineArm): void {
    if (!this.outItem || a.handing !== null) return;
    if (a.putOut !== this.outBefore) this.sending?.less(this.outItem);
    this.outItem = null;
  }

  /**
   * The port's arm puts the next thing the hold is to send (outside cargo screen) on a free start within its reach
   * whose belt leads somewhere else that takes it. A thing with nowhere to go now leaves the others their turn.
   */
  private sendOut(a: MachineArm, store: ArmInput, drops: ArmDrops): boolean {
    const s = this.sending, net = this.net;
    if (!s || !s.lines.length) return false;
    s.trim(store.put);
    for (const l of s.lines) {
      const d = this.probeOf(store.put, l.item);
      for (let i = 0; i < net.length; i++) {
        if (this.full(a, i) || this.putting(i) || !this.outStart(a, i)) continue;
        const to = this.outTo(i, d);
        if (to === NO_TO || !a.handOutToBelt(drops, store, l.item, i, net, NO_ORDER, this.via(i, to))) continue;
        this.outItem = l.item;
        this.outBefore = a.putOut;
        return true;
      }
    }
    return false;
  }

  /** The thing in the port's claw on its way out, already out of the hold's stacks; null with none. */
  outClaw(): OrderItem | null {
    const a = this.outItem && this.list.find((o) => o.kind === 'port');
    return a && a.handing !== null && a.phase !== 'reach' ? this.outItem : null;
  }

  /** What an item of the hold would be as a drop, for asking where it can go. */
  private probeOf(hold: Cargo, item: OrderItem): Drop {
    const p = this.probe;
    p.kind = item.kind;
    p.material = item.kind === 'block' ? item.material : 0;
    p.slot = item.kind === 'ore' ? item.slot : 0;
    p.tonnes = item.kind === 'ore' ? kgIn(hold, item) / 1000 : 0;
    return p;
  }

  /** Whether metre i is a start the port's arm reaches whose belt does not just bring things back to the hold. */
  private outStart(a: MachineArm, i: number): boolean {
    const net = this.net;
    if (!net.isStart(i)) return false;
    const e = this.endOf[i];
    if (e >= 0 ? this.sinks[e] === PORT_ARM : !this.takers.some((k) => net.far(i, k) >= 0) && net.far(i, BUILDER_ARM) < 0 && net.far(i, OPEN_END) < 0) return false;
    const p = net.top(i, this.at);
    return a.reachesClaw(p.x, p.y + T.blockDig.dropSize / 2 + A.over, p.z);
  }

  /** Who takes `d` put on metre i, other than the hold: a store with room, the builder a block, or an open end; NO_TO for no one now. */
  private outTo(i: number, d: Drop): number {
    const e = this.endOf[i], key = e >= 0 ? this.sinks[e] : NO_TO;
    if (key === OPEN_END) return key;
    if (key === BUILDER_ARM) return d.kind === 'block' ? key : NO_TO;
    const store = this.storeFrom(i, d);
    if (store >= 0 || e >= 0) return store;
    if (d.kind === 'block' && this.unit && this.net.far(i, BUILDER_ARM) >= 0) {
      this.onTheWay();
      if (this.unit.wanted(d.material, this.extra, this.extraN) >= 0) return BUILDER_ARM;
    }
    return !this.leadsAway(i) && this.net.far(i, OPEN_END) >= 0 ? OPEN_END : NO_TO;
  }

  /** Where belts lead that the port's arm can put things on: stores and yards by id, BUILDER_ARM, OPEN_END. Empty with no such belt. */
  outWays(): number[] {
    const a = this.list.find((o) => o.kind === 'port'), out = new Set<number>(), net = this.net;
    if (!a) return [];
    for (let i = 0; i < net.length; i++) {
      if (!this.outStart(a, i)) continue;
      for (const k of [...this.takers, BUILDER_ARM, OPEN_END]) if (net.far(i, k) >= 0) out.add(k);
    }
    return [...out];
  }

  /** Whether an item of the hold has somewhere to go by belt now. */
  canGoOut(item: OrderItem): boolean {
    const a = this.list.find((o) => o.kind === 'port');
    if (!a || !this.hold) return false;
    const d = this.probeOf(this.hold, item);
    for (let i = 0; i < this.net.length; i++) if (this.outStart(a, i) && this.outTo(i, d) !== NO_TO) return true;
    return false;
  }

  /**
   * Whether the hold has room for `kg` more and all on its way to it: riding a run the port's arm owns the end of, being
   * put on such a run's start (from the start of the reach), and in the port arm's claw (kept free in the hold). False
   * with no port arm. For sending, and the stores panel's "waiting: hold full". Allocates nothing.
   */
  sendRoom(kg: number): boolean {
    if (!this.hold || !this.holdIn) return false;
    const net = this.net;
    let way = 0;
    for (let i = 0; i < net.length; i++) {
      const d = net.riderAt(i);
      if (d && this.headed(i) === PORT_ARM) way += dropKg(d);
    }
    for (let k = 0; k < this.list.length; k++) {
      const o = this.list[k];
      if (o.handing === 'belt' && this.handedTo(o) === PORT_ARM) way += o.handingKg;
    }
    return this.hold.fits(way + kg);
  }

  /**
   * Whether a storage unit's arm reaches a start whose run ends at the port's arm (capsule ordering, 8), as at the last
   * base revision, and there is a port arm over a hold now.
   */
  canSend(unit: number): boolean {
    return !!this.holdIn && this.sendable.has(unit);
  }

  /**
   * How many of an order line's items a storage unit's arm has in its claw on the way to a belt: lent out of its store
   * and not yet sent (`MachineArm.sendingOrder`); 0 or 1. Allocates nothing.
   */
  inClaw(unit: number, line: number): number {
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const a = this.list[i];
      if (a.kind === 'storage' && a.key === unit && a.sendingOrder === line) n++;
    }
    return n;
  }

  /** Whether start i is taken, for arm `a`: one that goes straight to the next thing sets out while what lies there rolls away. */
  private full(a: MachineArm, i: number): boolean {
    return this.net.taken(i) && !(a.next && this.net.next(i) >= 0 && this.net.stillAt(i) === 0);
  }

  /** Whether an arm is putting a block on metre i. */
  private putting(i: number): boolean {
    for (let k = 0; k < this.list.length; k++) if (this.list[k].handing === 'belt' && this.list[k].beltIndex === i) return true;
    return false;
  }

  /**
   * The block store `key` holds that the builder's queue lacks, best ranked, counting what is on its way to it, and that
   * no store before it is to give (`leaves`); −1 for none.
   */
  private lacked(key: number, store: ArmInput): number {
    const u = this.unit;
    if (!u) return -1;
    this.onTheWay();
    let material = -1, rank = Infinity, any = false;
    const st = store.put.stacks;
    for (let i = 0; i < st.length; i++) {
      const it = st[i].item;
      if (it.kind !== 'block' || st[i].count <= 0) continue;
      const r = u.wanted(it.material, this.extra, this.extraN);
      if (r < 0) continue;
      any = true;
      if (r < rank && !this.leaves(key, it.material)) {
        material = it.material;
        rank = r;
      }
    }
    if (!any) this.waited.delete(key);
    return material;
  }

  /** Whether a store's mode has it feed the builder. */
  private gives(key: number): boolean {
    const b = this.base;
    return !!b && givesOut(b.yards.has(key) ? b.setting(key, 'yard').mode : b.setting(key, 'storage').mode);
  }

  private rankOf(key: number): number {
    const b = this.base!;
    if (b.launchers.has(key)) return RANK[b.setting(key, 'launcher').priority];
    return RANK[b.yards.has(key) ? b.setting(key, 'yard').priority : b.setting(key, 'storage').priority];
  }

  /** Whether a yard's arm can work now: it has power and no storm folds it. */
  private works(id: number, y: Yard): boolean {
    return !!this.base && this.base.yardPowered(id) && y.doing !== 'storm' && this.base.setting(id, 'yard').mode !== 'off';
  }

  /** Whether a store has a block of `material` it could give now. */
  private hasReady(key: number, material: number): boolean {
    const y = this.base!.yards.get(key);
    if (!y) return (this.stores.get(key)?.put.count(material) ?? 0) > 0;
    if (!this.works(key, y)) return false;
    for (let i = 0; i < y.looks.length; i++) if (y.looks[i].loose.has(material)) return true;
    return false;
  }

  /**
   * Whether store `key` leaves a block the builder lacks to another that comes before it (material network): one that
   * holds it, of higher priority, or of the same with less belt to the builder. Not for ever: once T.yard.defer has gone
   * by with nothing on its way to the builder, it gives the block itself. Asked after `onTheWay`.
   */
  private leaves(key: number, material: number): boolean {
    const far = this.giveFar.get(key) ?? 0;
    if (this.giveFar.size < 2) return false;
    const rank = this.rankOf(key);
    for (const [k, f] of this.giveFar) {
      if (k === key || !this.gives(k)) continue;
      const r = this.rankOf(k);
      if (r > rank || (r === rank && f >= far) || !this.hasReady(k, material)) continue;
      const since = this.waited.get(key);
      if (since === undefined || this.extraN > 0) this.waited.set(key, this.clock);
      return since === undefined || this.extraN > 0 || this.clock - since < T.yard.defer;
    }
    return false;
  }

  /**
   * Has each yard joined to the builder bring down what its queue lacks (material network), a load at a time: for the
   * first job that is short, of what it takes the material the yard has most of. A load not fetched yet is cut to what
   * is still lacking.
   */
  private feedFromYards(base: Base): void {
    const u = this.unit;
    for (const [id, y] of base.yards) {
      const on = !!u && this.giveFar.has(id) && this.gives(id) && this.works(id, y), q = y.request;
      if (q?.builder) {
        if (!on || q.item.kind !== 'block') y.trim(0);
        else {
          this.onTheWay(y);
          y.trim(u!.short(q.item.material, this.extra, this.extraN));
        }
        continue;
      }
      if (!on || !y.free) continue;
      this.onTheWay();
      let material = -1, rank = Infinity, n = 0, any = false;
      if (u!.queue.length) for (const h of y.holds()) {
        if (h.item.kind !== 'block' || !h.ready) continue;
        const r = u!.wanted(h.item.material, this.extra, this.extraN);
        if (r < 0) continue;
        any = true;
        if (r >= rank || this.leaves(id, h.item.material)) continue;
        material = h.item.material;
        rank = r;
        n = Math.min(h.ready, u!.short(material, this.extra, this.extraN));
      }
      if (!any) this.waited.delete(id);
      if (n > 0) y.supply(material, n);
    }
  }

  /**
   * What the builder waits for that no store joined to it holds: the materials its first short job takes. Null while it
   * works, something is on its way to it, a store has what one of its jobs lacks, or none is joined.
   */
  missing(): readonly number[] | null {
    const u = this.unit;
    if (!u || u.job || !u.queue.length || !this.base) return null;
    this.onTheWay();
    if (this.extraN > 0) return null;
    let joined = false, first: readonly number[] | null = null;
    for (const key of this.giveFar.keys()) joined ||= this.gives(key);
    if (!joined) return null;
    for (const r of new Set(u.queue)) {
      const takes = RECIPES[r].takes;
      if (!takes.some((m) => u.wanted(m) >= 0)) continue;
      first ??= takes;
      for (const key of this.giveFar.keys()) if (this.gives(key) && takes.some((m) => u.wanted(m) >= 0 && this.hasReady(key, m))) return null;
    }
    return first;
  }

  /** Whether a belt leads from the builder's arm to a store: what it makes then goes back by itself. */
  get returns(): boolean {
    return this.home;
  }

  /** Whether metre i leads to a store or the port. */
  private leadsAway(i: number): boolean {
    if (this.net.far(i, PORT_ARM) >= 0) return true;
    for (let k = 0; k < this.takers.length; k++) if (this.net.far(i, this.takers[k]) >= 0) return true;
    return false;
  }

  /** What a rider put on metre i for `key` is sent to: said only when the way there forks. */
  private via(i: number, key: number): number {
    return this.endOf[i] < 0 ? key : NO_TO;
  }

  /** Where metre i's rider will get to: its run's end's taker, else (a fork on the way) where it is sent. */
  private headed(i: number): number {
    const e = i >= 0 && i < this.endOf.length ? this.endOf[i] : -1;
    return e >= 0 ? this.sinks[e] : this.net.toAt(i);
  }

  /** The same for what an arm is putting on a belt. */
  private handedTo(o: MachineArm): number {
    const e = this.endOf[o.beltIndex] ?? -1;
    return e >= 0 ? this.sinks[e] : o.handingTo;
  }

  /** Adds up what rides to store `key`, metre `skip`'s rider left out. Allocates nothing. */
  private tally(key: number, skip: number): void {
    const net = this.net;
    this.wayKg = this.wayBlocks = this.wayOreKg = 0;
    for (let i = 0; i < net.length; i++) {
      const d = net.riderAt(i);
      if (!d || i === skip || this.headed(i) !== key) continue;
      this.wayKg += dropKg(d);
      if (d.kind === 'block') this.wayBlocks++;
      else this.wayOreKg += d.tonnes * 1000;
    }
  }

  /** Whether store `key` takes `d` in by itself and has room for it over what is on its way there. */
  private takes(key: number, d: Drop, skip: number): boolean {
    const b = this.base!, y = b.yards.get(key);
    if (y) {
      if (!this.works(key, y) || !takesIn(b.setting(key, 'yard').mode)) return false;
      this.tally(key, skip);
      return y.room(itemOf(d), this.wayBlocks, this.wayOreKg);
    }
    const l = b.launchers.get(key);
    if (l) {
      if (!b.setting(key, 'launcher').on) return false;
      this.tally(key, skip);
      return l.room(this.wayKg);
    }
    const store = this.stores.get(key), set = b.setting(key, 'storage');
    if (!store || !takesIn(set.mode) || !takesItem(set.takesIn, d.kind)) return false;
    this.tally(key, skip);
    return store.put.limitKg - store.inKg() - this.wayKg >= dropKg(d);
  }

  /** The exit of fork i with the least belt to `key`; −1 when none leads there. */
  private exitTo(i: number, key: number): number {
    const out = this.net.exitsOf(i);
    let best = -1, bd = Infinity;
    for (let k = 0; k < out.length; k++) {
      const d = this.net.far(out[k], key);
      if (d >= 0 && d < bd) (best = out[k], bd = d);
    }
    return best;
  }

  /**
   * The store a rider at metre i goes to: with room and taking its kind, High priority first, then the least belt; none
   * by an exit whose belt has stood still for T.belts.forkStuck. −1 for none.
   */
  private storeFrom(i: number, d: Drop): number {
    const net = this.net, fork = net.isFork(i);
    let best = -1, br = Infinity, bd = Infinity;
    for (let k = 0; k < this.takers.length; k++) {
      const key = this.takers[k], far = net.far(i, key);
      if (far < 0) continue;
      const r = this.rankOf(key);
      if (r > br || (r === br && far >= bd)) continue;
      if (fork && net.stillAt(this.exitTo(i, key)) > T.belts.forkStuck) continue;
      if (this.takes(key, d, i)) (best = key, br = r, bd = far);
    }
    return best;
  }

  /** Whether a finished block of `material` put on metre i would have somewhere to go: a store with room, the hold, or the builder's own queue. */
  private placeFor(i: number, material: number): boolean {
    this.probe.kind = 'block';
    this.probe.material = material;
    if (this.storeFrom(i, this.probe) >= 0) return true;
    if (this.net.far(i, PORT_ARM) >= 0 && this.sendRoom(dropKg(this.probe))) return true;
    this.onTheWay();
    return this.net.far(i, BUILDER_ARM) >= 0 && !!this.unit && this.unit.wanted(material, this.extra, this.extraN) >= 0;
  }
  private readonly probe = { kind: 'block', material: 0, slot: 0, tonnes: 0 } as Drop;

  /**
   * A fork's choice (material network). What is sent for the builder or by an order goes only toward that; else a block
   * the builder's queue lacks goes to it; else to a store (`storeFrom`); else to the hold. With no store and no port that
   * way it goes to an end nothing takes from, if there is one. Otherwise it waits.
   */
  private readonly route: Router = (i, d, out) => {
    const net = this.net, u = this.unit, sent = net.orderAt(i) !== NO_ORDER ? PORT_ARM : out.to;
    let key = NO_TO;
    if ((sent === BUILDER_ARM || sent === OPEN_END || net.orderAt(i) !== NO_ORDER) && net.far(i, sent) >= 0) key = sent;
    else {
      if (d.kind === 'block' && u && net.far(i, BUILDER_ARM) >= 0) {
        this.onTheWay();
        if (u.wanted(d.material, this.extra, this.extraN) >= 0) key = BUILDER_ARM;
      }
      if (key === NO_TO) key = this.storeFrom(i, d);
      // A rider already on its way to the hold has its room.
      if (key === NO_TO && net.far(i, PORT_ARM) >= 0 && (sent === PORT_ARM || this.sendRoom(dropKg(d)))) key = PORT_ARM;
      if (key === NO_TO && !this.leadsAway(i) && net.far(i, OPEN_END) >= 0) key = OPEN_END;
    }
    out.to = key;
    out.exit = key === NO_TO ? -1 : this.exitTo(i, key);
  };

  /**
   * Fills `extra` with the blocks on their way to the builder: riding a belt to it, being put on one, handed or riding
   * into its input in a claw, lying where its arm takes it, or coming down for it in a yard (but for what `yard` has yet to fetch). Allocates nothing once
   * `extra` has grown, with no yard.
   */
  private onTheWay(yard: Yard | null = null): void {
    const ex = this.extra, net = this.net, u = this.unit;
    let n = 0, b: MachineArm | null = null;
    for (let i = 0; i < net.length; i++) {
      if (!net.taken(i) || this.headed(i) !== BUILDER_ARM) continue;
      const d = net.riderAt(i);
      if (d && d.kind === 'block') ex[n++] = d.material;
    }
    for (let k = 0; k < this.list.length; k++) {
      // Counted from the start of its reach: the block's drop is made only at the reach's end.
      const o = this.list[k];
      if (o.handing === 'belt' && o.kind === 'storage' && this.handedTo(o) === BUILDER_ARM) ex[n++] = o.handingMaterial;
      // Hand to hand: into the tray it rides in the input from the grip on.
      else if (o.handing === 'spot' || (o.handing === 'tray' && o.phase === 'reach')) ex[n++] = o.handingMaterial;
      else if (o.key === BUILDER_ARM && o.kind === 'builder') b = o;
    }
    if (u) n = u.input.ridingBlocks(ex, n);
    // What lies where the builder's arm will take it.
    const items = this.drops?.items;
    if (u && b && items) for (let i = 0; i < items.length; i++) {
      const d = items[i];
      if (d.kind === 'block' && !d.held && (d === b.target || (b.reaches(d) && u.wanted(d.material) >= 0 && b.reaches(d, this.drops)))) ex[n++] = d.material;
    }
    if (this.base?.yards.size) for (const [id, y] of this.base.yards) if (this.works(id, y)) n = y.coming(ex, n, y !== yard);
    this.extraN = n;
  }

  /**
   * The arm that takes riders off belt metre i (conveyor belts, 7): the builder's, else the port's, else the nearest
   * storage unit's, whose claw reaches over a rider on its top; NOBODY (−1) when none does or i is no end.
   */
  endOwner(i: number): number {
    return i >= 0 && i < this.owners.length ? this.owners[i] : NOBODY;
  }

  /** The end a start's run leads to, following it at most as many steps as there are metres; −1 round a loop, or when it comes to a fork. */
  runEnd(i: number): number {
    const net = this.net, n = net.length;
    if (i < 0 || i >= n) return -1;
    let j = i;
    for (let k = 0; k < n && !net.isEnd(j); k++) {
      if (net.isFork(j)) return -1;
      j = net.next(j);
    }
    return net.isEnd(j) ? j : -1;
  }

  /** Works out each metre's run's end and each end's owner, after the arms are in step with the base. */
  private findOwners(): void {
    const net = this.net, n = net.length, half = T.blockDig.dropSize / 2;
    this.endOf = new Int32Array(n);
    this.owners = new Int32Array(n).fill(NOBODY);
    for (let i = 0; i < n; i++) this.endOf[i] = this.runEnd(i);
    const kinds = ['builder', 'port'] as const;
    for (let i = 0; i < n; i++) {
      // An end that feeds a storage yard's tray or a launcher's foot is that machine's: no arm takes from it.
      if (!net.isEnd(i) || (this.base && fedBy(this.base, i) >= 0)) continue;
      const p = net.top(i, this.at), y = p.y + half + A.over;
      let owner = NOBODY;
      for (const kind of kinds) {
        const a = this.list.find((o) => o.kind === kind);
        if (owner === NOBODY && a && a.reachesClaw(p.x, y, p.z)) owner = a.key;
      }
      if (owner === NOBODY) {
        let best = Infinity;
        for (const a of this.list) {
          if (a.kind !== 'storage' || !a.reachesClaw(p.x, y, p.z)) continue;
          const d = Math.hypot(p.x - a.site.foot.x, p.z - a.site.foot.z);
          if (d < best) [best, owner] = [d, a.key];
        }
      }
      this.owners[i] = owner;
    }
    this.sinks = new Int32Array(n).fill(NO_TO);
    for (let i = 0; i < n; i++) {
      if (!net.isEnd(i)) continue;
      const own = this.base ? fedBy(this.base, i) : -1;
      this.sinks[i] = own >= 0 ? own : this.owners[i] !== NOBODY ? this.owners[i] : OPEN_END;
    }
    net.setSinks(this.sinks);
    this.takers = [...new Set(this.sinks)].filter((k) => k > BUILDER_ARM);
    this.findGivers();
    // The units that can send to the hold: their arm reaches a start of a belt to the port.
    this.sendable.clear();
    for (const a of this.list) {
      if (a.kind !== 'storage') continue;
      for (let i = 0; i < n; i++) {
        if (!net.isStart(i) || net.far(i, PORT_ARM) < 0) continue;
        const p = net.top(i, this.at);
        if (a.reachesClaw(p.x, p.y + half + A.over, p.z)) {
          this.sendable.add(a.key);
          break;
        }
      }
    }
  }

  /** Which stores can give to the builder and how far each is, and whether what it makes can go back to one. */
  private findGivers(): void {
    const net = this.net, n = net.length, half = T.blockDig.dropSize / 2, b = this.list.find((a) => a.kind === 'builder');
    this.giveFar.clear();
    this.home = false;
    if (!b) return;
    const give = (key: number, far: number): void => {
      if (far >= 0 && far < (this.giveFar.get(key) ?? Infinity)) this.giveFar.set(key, far);
    };
    for (const a of this.list) {
      if (a.kind !== 'storage' && a !== b) continue;
      if (a !== b && Math.hypot(a.site.foot.x - b.site.foot.x, a.site.foot.z - b.site.foot.z) <= 2 * (A.reach - S.spotMargin)) give(a.key, 0);
      for (let i = 0; i < n; i++) {
        if (!net.isStart(i)) continue;
        const p = net.top(i, this.at);
        if (!a.reachesClaw(p.x, p.y + half + A.over, p.z)) continue;
        if (a !== b) give(a.key, net.far(i, BUILDER_ARM));
        else if (this.takers.some((k) => net.far(i, k) >= 0)) this.home = true;
      }
    }
    if (this.base) for (const o of yardBelts(this.base).outs) if (net.isStart(o.i)) give(o.id, net.far(o.i, BUILDER_ARM));
  }

  /**
   * The hold as a save keeps it: what the port's arm carries to it counted in, so a save mid-swing finishes the move on
   * load (as a machine's input saves its claw's drop). Null with no port arm.
   */
  holdJSON(): ReturnType<Cargo['toJSON']> | null {
    return this.holdIn?.toJSON() ?? null;
  }

  /**
   * Writes what rides the belts into the base's belt metres, as a save keeps it (`Belt.rider`, with its order tag).
   * Before the belts are loaded with this visit's drops (its first step), the metres keep the riders they were loaded with.
   */
  keepRiders(base: Base): void {
    if (!this.drops) return;
    const byId = new Map(this.net.riders().map((r) => [r.id, r]));
    for (const b of base.belts) {
      const r = byId.get(b.id);
      if (r) b.rider = { item: r.item, progress: r.progress, ...(r.order !== undefined ? { order: r.order } : {}), ...(r.to !== undefined ? { to: r.to } : {}) };
      else delete b.rider;
    }
  }

  /**
   * An arm for the builder, each extractor and each storage unit; one whose machine is gone lets go of its drop. A
   * hand-out into the builder's tray is called off when the builder goes or is replaced. Given other drops (another
   * visit's), the arms start afresh: their claims went with the old drops, so none is given up in the new ones (whose
   * ids may be the same), a drop in a claw is in its machine's input, as a save would have it, and a block being handed
   * out is back in its store.
   */
  sync(base: Base, drops: ArmDrops): void {
    // Riders spilled as the belts are laid again are this base's orders' to count.
    this.orders = base.orders;
    this.sending = base.sending;
    if (drops !== this.drops) {
      for (let i = 0; i < this.list.length; i++) {
        const a = this.list[i];
        if (a.handing !== null) {
          // A storage unit's block, or the builder's from its outbox.
          (a.kind === 'storage' ? this.stores.get(a.key) : this.unit?.outbox)?.restore(a.key);
          if (this.drops) a.cancelHandOut(this.drops);
        } else this.inputOf(a, this.base)?.land(a.key);
      }
      // What rides the belts rides on in the new drops, as a save would have it.
      if (this.drops && base === this.base) this.keepRiders(base);
      this.list.length = 0;
      this.sinceLook.length = 0;
      this.stores.clear();
      this.port = null;
      this.holdIn?.detach();
      this.holdIn = null;
      this.drops = drops;
      this.base = null;
      this.net.load(base.belts, drops);
    }
    if (base === this.base && base.revision === this.rev) return;
    const old = this.base;
    if (base.builder !== this.unit)
      for (let i = 0; i < this.list.length; i++) if (this.list[i].handing === 'tray') this.list[i].cancelHandOut(drops);
    // The belts laid again: each arm's metre by its id; a rider whose metre is gone spills.
    const ids = this.list.map((a) => (a.beltIndex >= 0 ? this.net.idAt(a.beltIndex) : -1));
    this.net.rebuild(base.belts);
    this.list.forEach((a, i) => {
      if (ids[i] >= 0) a.rebelt(drops, this.net.indexOf(ids[i]));
    });
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i];
      if (base === old && this.keeps(base, a)) continue;
      // A hand-out from the builder's outbox is called off with its arm: the block falls.
      a.release(drops, this.inputOf(a, old));
      if (a.kind === 'storage') this.stores.delete(a.key);
      this.list.splice(i, 1);
      this.sinceLook.splice(i, 1);
    }
    if (!this.list.some((a) => a.kind === 'port')) {
      this.port = null;
      this.holdIn?.detach();
      this.holdIn = null;
    }
    this.base = base;
    this.rev = base.revision;
    this.unit = base.builder;
    this.rects = pieceRects(base);
    if (base.builder && !this.list.some((a) => a.key === BUILDER_ARM)) this.add(new MachineArm(BUILDER_ARM, 'builder', builderSite(base.builder)));
    if (base.port && this.hold && !this.holdIn) {
      this.port = base.port;
      this.holdIn = new ArmInput(this.hold, true);
      this.add(new MachineArm(PORT_ARM, 'port', portSite(base.port)));
    }
    for (const m of base.modules) {
      if (this.list.some((a) => a.key === m.id)) continue;
      if (m.kind === 'extractor') this.add(new MachineArm(m.id, 'extractor', extractorSite(m)));
      else if (m.kind === 'enricher') this.add(new MachineArm(m.id, 'enricher', enricherSite(m)));
      else if (m.kind === 'storage') {
        const store = base.stores.get(m.id);
        if (!store) continue;
        this.stores.set(m.id, store);
        this.add(new MachineArm(m.id, 'storage', storageSite(m)));
      }
    }
    this.findOwners();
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
    if (a.kind === 'port') return base.port === this.port && this.holdIn?.put === this.hold;
    const m = base.get(a.key);
    if (a.kind === 'extractor') return m?.kind === 'extractor';
    if (a.kind === 'enricher') return m?.kind === 'enricher';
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
      if ((o.kind !== 'builder' && o.kind !== 'extractor' && o.kind !== 'enricher') || !o.reaches(d)) continue;
      if ((o.kind === 'builder' ? this.wantBlock(d, o) : o.kind === 'enricher' ? this.wantUranium(d, o) : this.wantIce(d, o)) >= 0 && o.reaches(d, this.drops)) return true;
    }
    return false;
  }

  /**
   * A resting storage arm's look for a block to hand the builder (logistics design, 3): a block its queue lacks, the
   * best-ranked the store holds, while no drop of a material the queue lacks is one the builder's arm reaches
   * (`MachineArm.reaches`, ground on the way included: a drop down a pit it can never take holds nothing back) or has in
   * its claw, and no other arm is handing out into the tray or onto a spot (what is on its way by belt counts as the
   * builder's). Into the tray when the arm reaches it, else onto a spot both arms reach; with neither, nothing. Whether
   * it started one.
   */
  private handOut(a: MachineArm, store: ArmInput, drops: ArmDrops, groundAt: (x: number, z: number) => number): boolean {
    const u = this.unit;
    let b: MachineArm | null = null;
    for (let i = 0; i < this.list.length; i++) {
      const o = this.list[i];
      if (o.key === BUILDER_ARM && o.kind === 'builder') b = o;
      else if (o !== a && (o.handing === 'tray' || o.handing === 'spot')) return false;
    }
    if (!u || !b) return false;
    const material = this.lacked(a.key, store);
    if (material < 0) return false;
    const items = drops.items;
    for (let i = 0; i < items.length; i++) {
      const d = items[i];
      if (d.kind !== 'block' || u.wanted(d.material) < 0) continue;
      // In the builder's claw, or (not in another arm's claw, nor riding) where its arm can take it.
      if (d === b.target || (!d.held && b.reaches(d, drops))) return false;
    }
    const into = b.site.into;
    if (a.reachesClaw(into.x, into.y, into.z)) return a.handOut(drops, store, material, into, u.input);
    const p = handOffSpot(a.site, b.site, this.blocked, groundAt);
    if (!p) return false;
    this.spot.x = p.x;
    this.spot.y = p.y + A.over + T.blockDig.dropSize / 2;
    this.spot.z = p.z;
    return a.handOut(drops, store, material, this.spot, null);
  }

  /**
   * Whether a block is on its way to the builder: its arm reaching for, gripping or carrying one (off the ground or a
   * belt's end), a storage unit's arm handing one out (into its tray, onto a spot for its arm, or onto a belt to it), or
   * a yard's bringing some down.
   */
  fetching(): boolean {
    for (let i = 0; i < this.list.length; i++) {
      const a = this.list[i];
      if (a.kind === 'storage' ? a.handing !== null : a.kind === 'builder' && a.handing === null && (a.phase === 'reach' || a.phase === 'grip' || a.phase === 'swing')) return true;
    }
    if (this.base) for (const [id, y] of this.base.yards) if (this.works(id, y) && y.coming(this.extra, 0) > 0) return true;
    return false;
  }

  /**
   * Whether a storage unit's arm is at work (edit and big lift, 3: such a unit is not picked up, so nothing it holds or
   * hands out is let go): reaching, gripping, carrying or folding, or handing a block out. Allocates nothing.
   */
  storeBusy(unit: number): boolean {
    for (let i = 0; i < this.list.length; i++) {
      const a = this.list[i];
      if (a.kind === 'storage' && a.key === unit && (a.phase !== 'rest' || a.handing !== null)) return true;
    }
    return false;
  }

  /** Whether a storage unit is set to do nothing by itself (its mode Off). */
  private resting(unit: number): boolean {
    return !!this.base && this.base.setting(unit, 'storage').mode === 'off';
  }

  /**
   * What a storage unit's arm is doing (equipment screens): resting when set to and at rest with nothing handed, sending
   * an ordered item to the port, feeding the builder (a hand-out), collecting (any other move), else idle. Idle with no
   * arm. Allocates nothing.
   */
  storageDoing(unit: number): ArmDoing {
    for (let i = 0; i < this.list.length; i++) {
      const a = this.list[i];
      if (a.kind !== 'storage' || a.key !== unit) continue;
      if (a.phase === 'rest' && a.handing === null && this.resting(unit)) return 'resting';
      if (a.sendingOrder >= 0) return 'sending';
      if (a.handing !== null) return 'feeding';
      if (a.phase !== 'rest') return 'collecting';
      return 'idle';
    }
    return this.resting(unit) ? 'resting' : 'idle';
  }

  /** Whether a drop holds water: what the hold feed takes (an ice-bearing block, a lump of water ore). */
  private icy(d: Drop): boolean {
    return d.kind === 'block' ? waterShare(d.material) > 0 : this.commodities[d.slot - 1] === WATER_ORE;
  }

  /** Arms of `arm`'s kind (extractors and enrichers each count their own) other than it, reaching for or gripping: hopper room they will fill. */
  private reaching(arm: MachineArm): number {
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const o = this.list[i];
      if (o !== arm && o.kind === arm.kind && (o.phase === 'reach' || o.phase === 'grip')) n++;
    }
    return n;
  }
}
