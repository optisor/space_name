import { TUNING as T } from '../data/tuning';
import { NO_OWNER, type Drop, type Drops } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { NO_TO, type BeltNet } from './belts';
import { BlockCargo, Cargo, NONE } from './cargo';
import { itemKg, type ItemKind } from './mass';
import { heldIn, kgIn, type OrderItem } from './orders';

const A = T.base.arm;
/** Numeric method, not behaviour: m short of full stretch a drop's grip point must lie, so the joints never lock straight. */
const SLACK = 0.05;
/** The square of the farthest a drop's grip point may lie from the shoulder: full stretch less SLACK. */
const FAR2 = (2 * A.link - SLACK) ** 2;

/** What an arm uses of the drops. */
export type ArmDrops = Pick<Drops, 'items' | 'claim' | 'owner' | 'release' | 'hold' | 'letGo' | 'take' | 'groundBetween' | 'putHeld' | 'transfer'>;
export type ArmPhase = 'rest' | 'reach' | 'grip' | 'swing' | 'fold';
export type ArmKind = 'builder' | 'extractor' | 'storage' | 'port' | 'enricher';
/**
 * Where an arm works: its post's foot, the point over the hopper where it lets go, where its folded claw points, and the
 * height over the foot the claw swings across at so a drop in it clears its machine's top.
 */
export interface ArmSite { foot: Vec3; into: Vec3; restYaw: number; clear: number }
/** How much the machine wants a drop now: a rank (lower first, e.g. the builder's job index), or below 0 for not at all. */
export type Want = (d: Drop, arm: MachineArm) => number;
/** The joints: the turn about the post, the upper arm's lift, the elbow's and the wrist's bends (radians), the claw. */
export interface ArmPose { yaw: number; upper: number; fore: number; wrist: number; grip: number }

/** A claw point and the move's turn, radius, height over the foot and grip at some time. */
export interface ArmPoint { x: number; y: number; z: number; yaw: number; r: number; h: number; grip: number }
/** Scratch for `place`. */
const NOW: ArmPoint = { x: 0, y: 0, z: 0, yaw: 0, r: 0, h: 0, grip: 0 };

const smooth = (s: number): number => s * s * (3 - 2 * s);
function wrapAngle(a: number): number {
  const t = Math.PI * 2;
  let r = a % t;
  if (r <= -Math.PI) r += t;
  else if (r > Math.PI) r -= t;
  return r;
}

/** A drop as the item it becomes. */
export const dropItem = (d: Drop): ItemKind => (d.kind === 'block' ? { kind: 'block', material: d.material } : { kind: 'ore', slot: d.slot });

/**
 * A machine's arm-fed input (machine arms design, 2): what its arms put in, and what rides in their claws on the way.
 * What rides counts toward its room and is saved as put in, so a save mid-swing finishes the move on load.
 */
export class ArmInput {
  private readonly riding: { key: number; item: ItemKind; kg: number; saved: boolean }[] = [];

  /** Items a storage unit's arm took out to hand on: still the store's until they arrive (`unlend`) or fail (`restore`). */
  private readonly lent: { key: number; item: ItemKind; kg: number }[] = [];

  /**
   * `reserve`: `put`'s room counts what rides in and what is lent out, for moves made straight into it (a screen, the
   * cockpit): a store's always, the lander's hold under the port's arm (conveyor belts, 9), so what a claw carries to it
   * always fits when it lands and when it is saved.
   */
  constructor(readonly put: Cargo = new Cargo(Infinity), reserve = put instanceof BlockCargo) {
    if (reserve) put.outsideKg = () => this.inKg() - put.kg();
  }

  /** It no longer feeds `put` (the port's arm is gone): `put` keeps no room for it. */
  detach(): void {
    this.riding.length = 0;
    this.put.outsideKg = NONE;
  }

  /** Mass put in, riding in and lent out, kg: what a store's room is checked against. */
  inKg(): number {
    let kg = this.put.kg();
    for (const r of this.riding) kg += r.kg;
    for (const l of this.lent) kg += l.kg;
    return kg;
  }

  /** An arm took an item (already out of `put`) to hand on; it still counts here and is saved here. */
  lend(key: number, item: ItemKind, kg: number): void {
    this.unlend(key);
    this.lent.push({ key, item, kg });
  }

  /** The lent item arrived elsewhere: it is gone from here for good. */
  unlend(key: number): void {
    const i = this.lent.findIndex((l) => l.key === key);
    if (i >= 0) this.lent.splice(i, 1);
  }

  /** The hand-out failed: the lent item goes back into `put`. */
  restore(key: number): void {
    const i = this.lent.findIndex((l) => l.key === key);
    if (i < 0) return;
    const [l] = this.lent.splice(i, 1);
    this.put.add(l.item, l.kg);
  }

  /** Whether anything is put in, riding in or lent out. */
  holds(): boolean {
    return this.riding.length > 0 || this.lent.length > 0 || this.put.stacks.length > 0;
  }

  /** Items put in and riding in. Allocates nothing. */
  count(): number {
    let n = this.riding.length;
    const st = this.put.stacks;
    for (let i = 0; i < st.length; i++) n += st[i].count;
    return n;
  }

  /**
   * An arm gripped an item for this input. `saved` false (a storage unit's hand-out, whose store saves the item as
   * lent) still counts it here but leaves it out of `toJSON`, so a save keeps it once.
   */
  ride(key: number, item: ItemKind, kg: number, saved = true): void {
    this.unride(key);
    this.riding.push({ key, item, kg, saved });
  }

  /**
   * Whether the item the arm `key` carries in would go into `put` now (false when it carries none). It always does while
   * `put` keeps room for it (`reserve`); this is for a `put` filled past it some other way. Allocates nothing.
   */
  canLand(key: number): boolean {
    for (let i = 0; i < this.riding.length; i++) {
      const r = this.riding[i];
      if (r.key !== key) continue;
      // Not counted twice: while it rides it is already in `put`'s outside mass.
      const kg = r.kg;
      r.kg = 0;
      const ok = this.put.canAdd(r.item, kg);
      r.kg = kg;
      return ok;
    }
    return false;
  }

  /** The arm let its item go into the hopper; false when it carried none. */
  land(key: number): boolean {
    const i = this.riding.findIndex((r) => r.key === key);
    if (i < 0) return false;
    const [r] = this.riding.splice(i, 1);
    this.put.add(r.item, r.kg);
    return true;
  }

  /**
   * Writes the material of each block riding in from `n` on in `out`; returns the count after them. Allocates nothing
   * once `out` has grown.
   */
  ridingBlocks(out: number[], n: number): number {
    for (let i = 0; i < this.riding.length; i++) {
      const it = this.riding[i].item;
      if (it.kind === 'block') out[n++] = it.material;
    }
    return n;
  }

  /** The arm's item will not arrive (its machine is gone, the drop fell). */
  unride(key: number): void {
    const i = this.riding.findIndex((r) => r.key === key);
    if (i >= 0) this.riding.splice(i, 1);
  }

  toJSON(): ReturnType<Cargo['toJSON']> {
    const c = Cargo.fromJSON(structuredClone(this.put.toJSON()));
    for (const r of this.riding) if (r.saved) c.add(r.item, r.kg);
    for (const l of this.lent) c.add(l.item, l.kg);
    return c.toJSON();
  }

  static fromJSON(j: unknown): ArmInput {
    return new ArmInput(Cargo.fromJSON(j));
  }
}

/**
 * A machine's arm (machine arms design, 2): on a post beside its machine, it takes drops lying within reach that the
 * machine wants, one at a time: reaching (reachSeconds), gripping (gripSeconds), then lifting, swinging round and
 * lowering it into the hopper (swingSeconds), where it joins the input. With nothing to take it folds over its post.
 * Its claw point moves round the post (a turn, a distance out, a height over the foot), eased. Reaching, swinging and
 * folding, it lifts straight up first (`lift` over the higher end, and at least to the site's `clear`), swings across at
 * that height and lowers straight down at the end, so neither the claw nor a drop in it passes through its machine.
 */
export class MachineArm {
  phase: ArmPhase = 'rest';
  /** Seconds into the phase. */
  t = 0;
  /** The drop it reaches for, grips or carries. */
  target: Drop | null = null;
  /** The wrist (the claw's grip point) now, and the arm's turn about its post (Three's yaw: 0 along +z). */
  readonly claw = { x: 0, y: 0, z: 0 };
  yaw = 0;
  /** The claw: 0 open, 1 shut. */
  grip = 0;
  /**
   * The hand-out under way (a storage unit's arm, logistics design 3): a block out of its store into another machine's
   * tray, onto a ground spot, or onto a belt's start (conveyor belts, 8); null while it gathers or rests.
   */
  handing: 'tray' | 'spot' | 'belt' | null = null;
  /**
   * The belt metre it works: the start of a hand-out onto a belt, or the end whose rider it reaches for and grips
   * (until the grip takes it off the belt); −1 otherwise.
   */
  beltIndex = -1;
  /** Things its hand-outs have put on belts. */
  putOut = 0;
  /** How many times as fast it works, and whether it goes straight to the next thing (arm upgrades design); set by `BaseArms`. */
  speed = 1;
  next = false;
  /** Resting open where it last let go, before it folds. */
  private lingers = false;
  /** The belts `beltIndex` is in, while it is set. */
  private net: BeltNet | null = null;
  // The hand-out's store, its material (a block's) or slot (an ore lump's, from 1; 0 for a block), its kg, the order
  // line it is sent for (−1 for none), where the claw takes it, and the input it goes into (null: a spot).
  private store: ArmInput | null = null;
  private material = 0;
  private slot = 0;
  private kg = 0;
  private order = -1;
  private to = NO_TO;
  private readonly dest = { x: 0, y: 0, z: 0 };
  /** Where a handed-out block is made. */
  private readonly at = { x: 0, y: 0, z: 0 };
  private destInput: ArmInput | null = null;
  private sinceScan = Infinity;
  // The move under way, round the post: where it began (0) and where it ends (1), its time and arc.
  private a0 = 0;
  private r0 = 0;
  private h0 = 0;
  private a1 = 0;
  private r1 = 0;
  private h1 = 0;
  private dur = 1;
  /** The drop's turn less the claw's while it grips and carries it: the drop turns with the claw, not on its own. */
  private spinOff = 0;
  /** The height a reach, swing or fold swings across at. */
  private top = 0;
  // The claw's opening at the move's start and end.
  private g0 = 0;
  private g1 = 0;
  private r = 0;
  private h = 0;

  constructor(readonly key: number, readonly kind: ArmKind, readonly site: ArmSite) {
    this.a0 = this.a1 = this.yaw = site.restYaw;
    this.r0 = this.r1 = this.r = A.rest[0];
    this.h0 = this.h1 = this.h = this.top = A.shoulder + A.rest[1];
    this.place();
  }

  /**
   * Runs dt seconds. Resting or folding, it looks for a drop every scanEvery. A drop taken from it (F) or moved by
   * its ground while it reaches or grips sends it back empty, as does one its machine no longer wants when it would
   * grip. A drop gripped or carried turns with the claw, and a carried one moves with it. True when a drop landed in the input. Allocates nothing but the item
   * a gripped drop becomes. A hand-out under way (`handOut`) runs instead of all this, and its landing in another machine's
   * tray does not count as landed here.
   */
  step(dt: number, drops: ArmDrops, want: Want, input: ArmInput): boolean {
    let landed = false;
    dt *= this.speed;
    this.t += dt;
    const d = this.target, net = this.net;
    if (this.handing !== null) this.stepHandOut(dt, drops, want);
    else if (this.phase === 'reach' || this.phase === 'grip') {
      // A belt's rider is still the one waiting on its end; a gathered drop is still claimed by this arm.
      if (!d || (net ? net.endRider(this.beltIndex) !== d : drops.owner(d.id) !== this.key)) this.fold(null);
      else if (this.t >= this.dur && this.phase === 'reach') {
        this.t -= this.dur;
        this.phase = 'grip';
        this.spinOff = d.spin - this.a1;
        this.moveRound(this.a1, this.r1, this.h1, A.gripSeconds, 0, true);
      } else if (this.t >= this.dur) {
        this.t -= this.dur;
        // A rider comes off its belt into the claw; a gathered drop is gripped. One no longer wanted stays where it is.
        if (want(d, this) < 0 || !(net ? net.release(d, this.key) : drops.hold(d, this.key))) {
          if (!net) drops.release(d.id, this.key);
          this.fold(this.t);
        } else {
          this.unbelt();
          const item = dropItem(d);
          input.ride(this.key, item, itemKg(item, d.tonnes));
          this.phase = 'swing';
          const i = this.site.into;
          this.moveTo(i.x, i.y, i.z, A.swingSeconds, A.lift, true);
        }
      }
    } else if (this.phase === 'swing') {
      if (d && this.t >= this.dur) {
        // A drop gone from the claw (taken from the drops some other way) brings nothing. One its input has no room
        // for after all (filled past it some other way) is let go over the hopper, unclaimed: it is never lost.
        if (d.held && !input.canLand(this.key)) {
          drops.letGo(d, this.key);
          input.unride(this.key);
        } else if (drops.take(d.id)) landed = input.land(this.key);
        else input.unride(this.key);
        this.target = null;
        this.phase = 'rest';
        this.sinceScan = 0;
        // The next drop straight from the hopper, else fold, either with the time left over from this frame.
        const left = this.t - this.dur;
        if (!this.choose(drops, want, left)) this.done(left);
      }
    } else {
      if (this.phase === 'fold' && this.t >= this.dur) this.phase = 'rest';
      if (this.lingers && this.t >= A.linger * this.speed) this.fold(null);
      this.sinceScan += dt;
      if (this.sinceScan >= A.scanEvery) {
        this.sinceScan = 0;
        this.choose(drops, want);
      }
    }
    this.place();
    const c = this.target;
    if (c && (this.phase === 'grip' || this.phase === 'swing')) {
      c.spin = this.yaw + this.spinOff;
      if (c.held) {
        c.x = this.claw.x;
        c.y = this.claw.y - A.over;
        c.z = this.claw.z;
      }
    }
    return landed;
  }

  /**
   * Starts a hand-out from rest or a fold: it reaches to its own `into` point, grips one block of `material` out of
   * `store` and swings it to `dest` (the claw point), landing it on `destInput` there, or (null) letting it go onto the
   * ground under it. False when it is busy or the store holds no block of `material`. Only blocks are handed out this
   * way (ore goes only onto a belt, for an order). `drops` is unused here (the block's drop is made at the end of the
   * reach, in `step`) but kept for the signature.
   */
  handOut(_drops: ArmDrops, store: ArmInput, material: number, dest: Vec3, destInput: ArmInput | null): boolean {
    return this.startHandOut(store, { kind: 'block', material }, dest, destInput);
  }

  /** Starts a hand-out of one `item` (a block, or an ore lump at its stack's average mass) as `handOut` describes. */
  private startHandOut(store: ArmInput, item: OrderItem, dest: Vec3, destInput: ArmInput | null): boolean {
    if ((this.phase !== 'rest' && this.phase !== 'fold') || this.handing !== null || heldIn(store.put, item) <= 0) return false;
    this.handing = destInput ? 'tray' : 'spot';
    this.store = store;
    this.material = item.kind === 'block' ? item.material : 0;
    this.slot = item.kind === 'ore' ? item.slot : 0;
    this.kg = kgIn(store.put, item);
    this.dest.x = dest.x;
    this.dest.y = dest.y;
    this.dest.z = dest.z;
    this.destInput = destInput;
    this.target = null;
    this.phase = 'reach';
    this.t = 0;
    const i = this.site.into;
    this.moveTo(i.x, i.y, i.z, this.reachTime(i.x, i.z), A.lift);
    return true;
  }

  /**
   * Starts a hand-out onto a belt's start (conveyor belts, 8), as `handOut` does: the block (a material) or the order's
   * block or ore lump (capsule ordering, 8) is swung to over the start's top, where the belt takes it (`BeltNet.accept`,
   * tagged with `order` and where it is sent, `to`). A start taken meanwhile keeps it waiting there, holding it, until it is free; after putWait it
   * puts it back in its store and folds. False as `handOut`.
   */
  handOutToBelt(_drops: ArmDrops, store: ArmInput, item: number | OrderItem, beltIndex: number, net: BeltNet, order = -1, to = NO_TO): boolean {
    // The claw over a rider's middle on the start's top.
    const p = net.top(beltIndex, this.at);
    p.y += T.blockDig.dropSize / 2 + A.over;
    if (!this.startHandOut(store, typeof item === 'number' ? { kind: 'block', material: item } : item, p, null)) return false;
    this.handing = 'belt';
    this.net = net;
    this.beltIndex = beltIndex;
    this.order = order;
    this.to = to;
    return true;
  }

  /**
   * Starts taking the rider waiting on a belt's end (conveyor belts, 8), from rest or a fold: it reaches to it, and at
   * the grip (if `step`'s want still wants it) takes it off the belt (`BeltNet.release`) and swings it into the input
   * as a gathered drop. A rider gone from the end before the grip sends it back empty. False when it is busy or nothing
   * waits there. `drops` and `input` are unused here (the rider lands in the input `step` is given, as a gathered drop
   * does) but kept for the signature.
   */
  takeFromBelt(_drops: ArmDrops, net: BeltNet, beltIndex: number, _input: ArmInput): boolean {
    if ((this.phase !== 'rest' && this.phase !== 'fold') || this.handing !== null) return false;
    const d = net.endRider(beltIndex);
    if (!d) return false;
    this.net = net;
    this.beltIndex = beltIndex;
    this.target = d;
    this.phase = 'reach';
    this.t = 0;
    this.moveTo(d.x, d.y + A.over, d.z, this.reachTime(d.x, d.z), A.lift);
    return true;
  }

  /**
   * The belts were laid again (`BeltNet.rebuild`): the metre it works is now `i`, or (−1) gone. With its metre gone, a
   * hand-out onto it is called off (the block falls), and a reach for a rider (spilled with its metre) folds back.
   */
  rebelt(drops: ArmDrops, i: number): void {
    if (!this.net) return;
    if (i >= 0) this.beltIndex = i;
    else if (this.handing !== null) this.cancelHandOut(drops);
    else this.fold(null);
  }

  /** The material of the block being handed out, from the start of the reach (before its drop is made); −1 with none or an ore lump. */
  get handingMaterial(): number {
    return this.handing !== null && this.slot === 0 ? this.material : -1;
  }

  /**
   * The order line whose item it has in its claw on the way to a belt: lent out of its store at the end of the reach,
   * until the belt takes it (it is then sent) or it goes back; −1 otherwise.
   */
  get sendingOrder(): number {
    return this.handing === 'belt' && this.phase !== 'reach' ? this.order : -1;
  }

  /** Where what is being put on a belt is sent (`BeltNet`'s `to`); NO_TO otherwise. */
  get handingTo(): number {
    return this.to;
  }

  /** The mass of what is being handed out, kg, from the start of the reach; 0 with none. */
  get handingKg(): number {
    return this.handing !== null ? this.kg : 0;
  }

  private unbelt(): void {
    this.net = null;
    this.beltIndex = -1;
  }

  /**
   * A hand-out's step: at the end of the reach the block comes out of the store (lent) as a drop held in the claw (and
   * rides on the tray's input); after the grip it swings to `dest`; there it lands on the tray's input, is let go, or
   * is put on a belt's start (waiting there while the start is taken, giving up after putWait). Then the next gathered
   * drop straight away, else fold. A store with no block left at the grip sends it back empty. It never scans while it
   * hands out. Allocates nothing but the block's item and its drop.
   */
  private stepHandOut(dt: number, drops: ArmDrops, want: Want): void {
    const store = this.store!, key = this.key;
    if (this.t < this.dur) return;
    if (this.handing === 'belt' && this.phase === 'swing') {
      const d = this.target!;
      if (this.net!.accept(d, this.beltIndex, key, this.order, this.to)) {
        store.unlend(key);
        this.putOut++;
      }
      else if (this.t - this.dur < T.belts.putWait * this.speed) return;
      else {
        // Given up: the block goes back in its store, and the claw folds from where it is.
        drops.take(d.id);
        store.restore(key);
        this.endHandOut();
        this.fold(null);
        return;
      }
      this.endHandOut();
      this.target = null;
      this.phase = 'rest';
      this.sinceScan = 0;
      // Time carried on is at most this frame's: a wait over the start is not.
      const left = Math.min(this.t - this.dur, dt);
      if (!this.choose(drops, want, left)) this.done(left);
      return;
    }
    this.t -= this.dur;
    if (this.phase === 'reach') {
      const slot = this.slot, ore = slot > 0 ? store.put.stacks.findIndex((s) => s.item.kind === 'ore' && s.item.slot === slot) : -1;
      if (slot > 0 ? ore < 0 : !store.put.take(this.material)) {
        this.endHandOut();
        this.fold(this.t);
        return;
      }
      // An ore lump comes out at its stack's average mass.
      const item: ItemKind = slot > 0 ? { kind: 'ore', slot } : { kind: 'block', material: this.material };
      const kg = slot > 0 ? store.put.takeAt(ore) : itemKg(item), i = this.site.into;
      this.kg = kg;
      store.lend(key, item, kg);
      // Under the claw at the end of its reach, where step keeps it from now on.
      this.at.x = i.x;
      this.at.y = i.y - A.over;
      this.at.z = i.z;
      const d = slot > 0 ? drops.putHeld('ore', 0, slot, kg / 1000, this.at, key) : drops.putHeld('block', this.material, 0, 0, this.at, key);
      this.destInput?.ride(key, item, kg, false);
      this.target = d;
      this.phase = 'grip';
      this.spinOff = d.spin - this.a1;
      this.moveRound(this.a1, this.r1, this.h1, A.gripSeconds, 0, true);
    } else if (this.phase === 'grip') {
      this.phase = 'swing';
      this.moveTo(this.dest.x, this.dest.y, this.dest.z, A.swingSeconds, A.lift, true);
    } else if (this.phase === 'swing') {
      const d = this.target!, inp = this.destInput;
      if (inp) {
        if (drops.take(d.id)) inp.land(key);
        else inp.unride(key);
      } else drops.letGo(d, key);
      store.unlend(key);
      this.endHandOut();
      this.target = null;
      this.phase = 'rest';
      this.sinceScan = 0;
      const left = this.t;
      if (!this.choose(drops, want, left)) this.done(left);
    }
  }

  /**
   * The hand-out's destination machine is gone. Reaching, it folds back empty. Gripping or swinging, the block falls
   * from the claw and lies on the ground, unclaimed: it rides on the destination no more, and is lent from the store no
   * more. Nothing happens with no hand-out under way.
   */
  cancelHandOut(drops: ArmDrops): void {
    if (this.handing === null) return;
    const d = this.target;
    if (d && d.held) drops.letGo(d, this.key);
    this.destInput?.unride(this.key);
    this.store?.unlend(this.key);
    this.endHandOut();
    this.fold(null);
  }

  private endHandOut(): void {
    this.handing = null;
    this.slot = 0;
    this.kg = 0;
    this.order = -1;
    this.to = NO_TO;
    this.store = null;
    this.destInput = null;
    this.unbelt();
  }

  /** Its machine is gone: a carried drop falls from the claw (and leaves the input), one reached for is let go. */
  release(drops: ArmDrops, input: ArmInput | null): void {
    const d = this.target;
    if (this.net && this.handing === null) {
      // Reaching for a belt's rider: it stays on the belt.
      this.unbelt();
    } else if (this.handing !== null) {
      // A hand-out: the block falls where it is and is the store's no more (the unit is gone); the tray expects nothing.
      if (d && d.held) drops.letGo(d, this.key);
      this.destInput?.unride(this.key);
      this.store?.unlend(this.key);
      this.endHandOut();
    } else if (d && d.held) {
      drops.letGo(d, this.key);
      input?.unride(this.key);
    } else if (d) drops.release(d.id, this.key);
    this.target = null;
    this.phase = 'rest';
  }

  /**
   * Claims the drop to take: lying, settled and unclaimed, within reach of the post along the ground, no more than
   * `below` under its foot and within the arm's stretch of the shoulder, wanted, with no ground on the way the claw would
   * take to it (up, across, down: a wall, the side of a shaft); the best rank, then the nearest. False when there is none. The ground is looked at
   * only for a wanted drop that would be the best so far.
   */
  private choose(drops: ArmDrops, want: Want, carry: number | null = null): boolean {
    const f = this.site.foot, items = drops.items;
    let best: Drop | null = null, bestRank = Infinity, bestD = Infinity;
    for (let i = 0; i < items.length; i++) {
      const d = items[i];
      if (d.flight >= 0 || d.held || !d.resting || d.unsettled) continue;
      if (!this.reaches(d) || drops.owner(d.id) !== NO_OWNER) continue;
      const dx = d.x - f.x, dz = d.z - f.z, h2 = dx * dx + dz * dz;
      const rank = want(d, this);
      if (rank < 0 || rank > bestRank || (rank === bestRank && h2 >= bestD)) continue;
      if (this.reachBlocked(drops, d, carry !== null)) continue;
      best = d;
      bestRank = rank;
      bestD = h2;
    }
    if (!best || !drops.claim(best, this.key)) return false;
    this.target = best;
    this.phase = 'reach';
    this.t = carry ?? 0;
    this.moveTo(best.x, best.y + A.over, best.z, this.reachTime(best.x, best.z), A.lift, carry !== null);
    return true;
  }

  /**
   * Whether the arm could take `d` where it lies: within reach of the post along the ground, no more than `below` under
   * its foot and within the arm's stretch of the shoulder, as `choose` asks. Given `drops`, also with no ground on the
   * way a reach to it would take the claw from where its move now ends (as `choose` looks once a move is done): that
   * walks the ground, so it is for looks made every scanEvery, not every frame. Allocates nothing.
   */
  reaches(d: Drop, drops: ArmDrops | null = null): boolean {
    return this.within(d.x, d.y, d.z) && !(drops && this.reachBlocked(drops, d, true));
  }

  /** Whether the claw can be put at (x, y, z), as it is over a drop there: `reaches` for a point. Allocates nothing. */
  reachesClaw(x: number, y: number, z: number): boolean {
    return this.within(x, y - A.over, z);
  }

  /** `reaches` for a drop's middle at (x, y, z). */
  private within(x: number, y: number, z: number): boolean {
    const f = this.site.foot, dx = x - f.x, dz = z - f.z, h2 = dx * dx + dz * dz;
    if (h2 > A.reach * A.reach || y < f.y - A.below) return false;
    const dy = y + A.over - (f.y + A.shoulder);
    return h2 + dy * dy <= FAR2;
  }

  /**
   * Whether ground lies on the way a reach to `d` would take the claw: straight up from where it starts (the end of the
   * move just ended when `fromEnd`, else where the claw is) to the swing height, across at that height, and straight down
   * to the drop. Allocates nothing.
   */
  private reachBlocked(drops: ArmDrops, d: Drop, fromEnd: boolean): boolean {
    const f = this.site.foot;
    const a0 = fromEnd ? this.a1 : this.yaw, r0 = fromEnd ? this.r1 : this.r, h0 = fromEnd ? this.h1 : this.h;
    const sx = f.x + Math.sin(a0) * r0, sz = f.z + Math.cos(a0) * r0;
    const gy = d.y + A.over;
    const top = f.y + this.swingTop(r0, h0, Math.hypot(d.x - f.x, d.z - f.z), gy - f.y, A.lift);
    return drops.groundBetween(sx, f.y + h0, sz, sx, top, sz)
      || drops.groundBetween(sx, top, sz, d.x, top, d.z)
      || drops.groundBetween(d.x, top, d.z, d.x, gy, d.z);
  }

  /** S a reach to over (x, z) takes: always the same, but by how far it is for an arm that goes straight to the next thing. */
  private reachTime(x: number, z: number): number {
    if (!this.next) return A.reachSeconds;
    return A.reachSeconds * Math.max(A.nearReach, Math.min(1, Math.hypot(x - this.claw.x, z - this.claw.z) / A.reach));
  }

  /** It let go and found nothing lying to take: it folds, or waits there a little, open, for `BaseArms` to look on. */
  private done(carry: number): void {
    if (!this.next) return this.fold(carry);
    this.moveRound(this.a1, this.r1, this.h1, A.gripSeconds, 0, true);
    this.top = this.h1;
    this.t = carry;
    this.lingers = true;
  }

  /**
   * Back over its post, empty: straight on from the move just ended with `carry` seconds of it gone, or (null) from
   * where the claw is now, cut short.
   */
  private fold(carry: number | null): void {
    this.target = null;
    this.unbelt();
    this.phase = 'fold';
    this.t = carry ?? 0;
    this.moveRound(this.site.restYaw, A.rest[0], A.shoulder + A.rest[1], A.foldSeconds, 0, carry !== null);
  }

  private moveTo(x: number, y: number, z: number, dur: number, lift: number, fromEnd = false): void {
    const f = this.site.foot;
    this.moveRound(Math.atan2(x - f.x, z - f.z), Math.hypot(x - f.x, z - f.z), y - f.y, dur, lift, fromEnd);
  }

  /**
   * Starts a move to (a, r, h) for the phase now set: from the end of the move just finished (`fromEnd`, so time carried
   * over into it loses nothing), else from where the claw is. The claw eases shut for a grip and a swing, open otherwise.
   */
  private moveRound(a: number, r: number, h: number, dur: number, lift: number, fromEnd = false): void {
    if (fromEnd) {
      this.a0 = this.a1;
      this.r0 = this.r1;
      this.h0 = this.h1;
      this.g0 = this.g1;
    } else {
      this.a0 = this.yaw;
      this.r0 = this.r;
      this.h0 = this.h;
      this.g0 = this.grip;
    }
    this.g1 = this.phase === 'grip' || this.phase === 'swing' ? 1 : 0;
    this.lingers = false;
    this.a1 = a;
    this.r1 = r;
    this.h1 = h;
    this.dur = dur;
    this.top = this.swingTop(this.r0, this.h0, r, h, lift);
  }

  /**
   * The height over the foot a move between (r0, h0) and (r, h) swings across at: the higher end plus `lift`, at least
   * the machine's clearance, never higher than the wrist can reach at the farther radius (it only swings between them),
   * and never under the higher end.
   */
  private swingTop(r0: number, h0: number, r: number, h: number, lift: number): number {
    const rr = Math.max(r0, r), stretch = 2 * A.link - SLACK;
    const reachTop = A.shoulder + Math.sqrt(Math.max(0, stretch * stretch - rr * rr));
    const hi = Math.max(h0, h);
    return Math.max(Math.min(Math.max(hi + lift, this.site.clear), reachTop), hi);
  }

  /**
   * Where the claw is `t` s into the move under way (held at its end), eased, the turn the short way round: a grip in
   * place; any other move up to its top, across and down (each part eased, so the claw never jumps). Writes `out`;
   * changes nothing.
   */
  clawAt(t: number, out: ArmPoint): ArmPoint {
    const u = Math.min(1, Math.max(0, t / this.dur)), s = smooth(u), q = A.rise;
    let across = s, h: number;
    if (this.phase === 'grip') h = this.h0 + (this.h1 - this.h0) * s;
    else if (u < q) {
      across = 0;
      h = this.h0 + (this.top - this.h0) * smooth(u / q);
    } else if (u > 1 - q) {
      across = 1;
      h = this.top + (this.h1 - this.top) * smooth((u - 1 + q) / q);
    } else {
      across = smooth((u - q) / (1 - 2 * q));
      h = this.top;
    }
    const f = this.site.foot;
    out.yaw = this.a0 + wrapAngle(this.a1 - this.a0) * across;
    out.r = this.r0 + (this.r1 - this.r0) * across;
    out.h = h;
    out.x = f.x + Math.sin(out.yaw) * out.r;
    out.y = f.y + h;
    out.z = f.z + Math.cos(out.yaw) * out.r;
    out.grip = this.g0 + (this.g1 - this.g0) * s;
    return out;
  }

  /**
   * Where the claw will be after dt more of this move, into `out`; changes nothing. It does not see a phase change
   * inside dt: the next move starts from where this one ends, eased, so its first frame barely moves.
   */
  ahead(dt: number, out: ArmPoint): ArmPoint {
    return this.clawAt(this.t + dt * this.speed, out);
  }

  /** The claw where the move has it now. */
  private place(): void {
    const p = this.clawAt(this.t, NOW);
    this.yaw = p.yaw;
    this.r = p.r;
    this.h = p.h;
    this.claw.x = p.x;
    this.claw.y = p.y;
    this.claw.z = p.z;
    this.grip = p.grip;
  }
}

/**
 * The joints that put the wrist on the claw point (two equal links, elbow up, in the vertical plane at the arm's turn),
 * the claw hanging straight down (upper + fore + wrist = −π/2). Lifts are up from level. Writes `out`; allocates nothing.
 */
export function solveArm(arm: MachineArm, out: ArmPose): ArmPose {
  return solveAt(arm.site.foot, arm.claw.x, arm.claw.y, arm.claw.z, arm.yaw, arm.grip, out);
}

/** The joints that put the wrist of an arm on `foot` on claw point (cx, cy, cz) turned `yaw`; writes `out`. */
export function solveAt(foot: Vec3, cx: number, cy: number, cz: number, yaw: number, grip: number, out: ArmPose): ArmPose {
  const f = foot, L = A.link;
  const h = Math.hypot(cx - f.x, cz - f.z), v = cy - (f.y + A.shoulder);
  const d = Math.min(Math.hypot(h, v), 2 * L - 1e-9);
  const e = Math.atan2(v, h), k = Math.acos(d / (2 * L));
  out.yaw = yaw;
  out.upper = e + k;
  out.fore = -2 * k;
  out.wrist = -Math.PI / 2 - (e - k);
  out.grip = grip;
  return out;
}
