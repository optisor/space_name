import { TUNING as T } from '../data/tuning';
import { NO_OWNER, type Drop, type Drops } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { DIRS, linkBelts, type Belt, type RiderJSON } from './base';

/** The owner a drop riding a belt reports (conveyor belts, 6). */
export const BELT_OWNER = -2;

/** What `boardResting` needs of the drops. */
export type BoardDrops = Pick<Drops, 'items' | 'claim' | 'hold' | 'owner'>;

/** What the belts use of the drops. */
export type BeltDrops = Pick<Drops, 'putHeld' | 'transfer' | 'letGo' | 'owner'>;

/**
 * A rider as a save keeps it: the belt metre it is on, what it is (an item, as the arms see it, plus an ore lump's
 * tonnes), how far along, the order line it is sent for (none for no order), and where it is sent (none for anywhere).
 */
export interface RiderSave { id: number; item: unknown; progress: number; order?: number; to?: number }

/** No order: an untagged rider's tag. */
export const NO_ORDER = -1;

/**
 * Where a rider is sent (material network): the key of what takes it off (0 the builder, −3 the loading port, a store's
 * module id), an end nothing takes from, or anywhere (NO_TO: the forks choose).
 */
export const NO_TO = -1;
export const BUILDER_KEY = 0;
export const OPEN_END = -2;
/** What a fork is told to do with its rider: the exit to send it by (−1: it waits) and where it is then sent. */
export interface Way { exit: number; to: number }
/** Chooses the way on for the rider waiting on fork i, into `out`. */
export type Router = (i: number, d: Drop, out: Way) => void;

/**
 * Told of tagged riders (capsule ordering, 7): one put on a start (`on`), taken off an end by the arm `toKey` (`off`),
 * or let go off the belts some other way (`lost`: its metre taken back, or gone when the belts are laid again).
 */
export interface BeltTags {
  on(order: number): void;
  off(order: number, toKey: number): void;
  lost(order: number): void;
}

/** A cell as one number for the metre map (coordinates within ±32768). */
const cellNum = (x: number, y: number, z: number): number => ((x + 32768) * 65536 + (y + 32768)) * 65536 + (z + 32768);

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** A saved rider's order tag: a whole number from 0, else none. */
const tagOf = (r: RiderJSON | undefined): number => (r && Number.isInteger(r.order) && (r.order as number) >= 0 ? (r.order as number) : NO_ORDER);

/** Where a saved rider is sent, else anywhere. */
const toOf = (r: RiderJSON | undefined): number => (r && Number.isInteger(r.to) ? (r.to as number) : NO_TO);

/** What a saved rider is, read from its item: a block or an ore lump; null for anything else. */
function riderOf(r: RiderJSON | undefined): { kind: 'block' | 'ore'; material: number; slot: number; tonnes: number } | null {
  const s = r?.item as Record<string, unknown> | null | undefined;
  if (!s || typeof s !== 'object' || (s.kind !== 'block' && s.kind !== 'ore')) return null;
  return { kind: s.kind, material: isNum(s.material) ? s.material : 0, slot: isNum(s.slot) ? s.slot : 0, tonnes: isNum(s.tonnes) ? s.tonnes : 0 };
}

/**
 * A metre taken back before the belts were loaded with this visit's drops: what it carried as saved (`Belt.rider`)
 * becomes a resting drop on its top, unclaimed, as a rider let go would (conveyor belts, 1); a tagged one is told
 * `lost`. False when it carried none.
 */
export function spillSaved(b: Belt, drops: Pick<Drops, 'restore'>, lost: ((order: number) => void) | null = null): boolean {
  const r = riderOf(b.rider);
  if (!r) return false;
  const tag = tagOf(b.rider);
  if (tag !== NO_ORDER) lost?.(tag);
  drops.restore([{ ...r, x: b.x + 0.5, y: b.y + b.floor + T.belts.height + T.blockDig.dropSize / 2, z: b.z + 0.5 }]);
  delete b.rider;
  return true;
}

/**
 * A belt metre leaving its place (taken back or picked up) lets go of what rides it there, an ordinary drop: the net's
 * rider when the metre is in it, else the metre's saved one. Either way the saved rider is cleared, so a save while the
 * metre is moving does not copy the item (edit and big lift, final review).
 */
export function letGoRider(
  b: Belt, net: { indexOf(id: number): number; drop(i: number, drops: BeltDrops): void } | null,
  drops: BeltDrops & Pick<Drops, 'restore'>, lost: ((order: number) => void) | null = null,
): void {
  const i = net ? net.indexOf(b.id) : -1;
  if (net && i >= 0) {
    net.drop(i, drops);
    delete b.rider;
  } else spillSaved(b, drops, lost);
}

/**
 * The belt metres as a graph, and what rides them (conveyor belts, 5 and 6). Pure: tests use plain belt lists. A rider
 * is a drop held and claimed by BELT_OWNER; each metre carries at most one, `progress` of the way (0..1) from its top
 * middle to the next metre's. Each metre's top runs straight between its joint heights (`linkBelts`), and the riders'
 * path, the top middles and the view all read them from here. The run graph and the joint heights are rebuilt only in
 * `rebuild`; `step` allocates nothing.
 *
 * A fork (material network) has several exits and no fixed next: `router` gives its rider the way on when it reaches the
 * fork, and again every T.belts.forkLook while there is none. Until then the rider waits at the fork's middle.
 */
export class BeltNet {
  private ids: number[] = [];
  private nxt = new Int32Array(0);
  private hasIn = new Uint8Array(0);
  /** Each metre's top middle (a; its height half way between its edges') and its next's x and z (b; its own for an end). */
  private ax = new Float64Array(0);
  private ay = new Float64Array(0);
  private az = new Float64Array(0);
  private bx = new Float64Array(0);
  private bz = new Float64Array(0);
  /** Each metre's joint heights: the floor height its top runs from at its back edge and to at its front edge. */
  private e0 = new Float64Array(0);
  private e1 = new Float64Array(0);
  /** 1 when a metre's next carries on its way, 0 when it turns into the next from the side. */
  private along = new Uint8Array(0);
  /** 1 for an upright metre (mines stage 3), which carries straight up its cell. */
  private upm = new Uint8Array(0);
  /** Each metre's carry (its way at belt speed); the metres by cell. */
  private cvx = new Float64Array(0);
  private cvz = new Float64Array(0);
  /** Each metre's cell floor (its y and floor), where dropped things lie under its slab. */
  private fl = new Float64Array(0);
  /** The top under the point metreUnder last found a metre at. */
  private underTop = 0;
  private readonly byCell = new Map<number, number>();
  /**
   * Joins (a metre with more than one feeder): its feeders' count, where they start in `feed`, the feeder whose rider
   * has the turn (−1 for none yet) and the next feeder's place in the round. A feeder's place in its next's list.
   */
  private feeds = new Int32Array(0);
  private feedAt = new Int32Array(0);
  private feed = new Int32Array(0);
  private turn = new Int32Array(0);
  private round = new Int32Array(0);
  /** The metres from the end back to the starts, so a queue moves on from its head. Loops come last. */
  private order = new Int32Array(0);
  private rider: (Drop | null)[] = [];
  private prog = new Float64Array(0);
  /** Each metre's rider's order tag (capsule ordering, 7): the order line it is sent for, NO_ORDER for none. */
  private tag = new Int32Array(0);
  /** Where each metre's rider is sent (NO_TO for anywhere), and how long it has stood still, s. */
  private to = new Int32Array(0);
  private still = new Float64Array(0);
  /** The forks: each one's exits (null for any other metre), s to its next look for a way on, whether its rider comes back. */
  private outs: (readonly number[] | null)[] = [];
  private wait = new Float64Array(0);
  private back = new Uint8Array(0);
  private forks = 0;
  private readonly way: Way = { exit: -1, to: NO_TO };
  /** By sink key: each metre's steps to the nearest end the sink takes from, −1 when none is that way. */
  private readonly dist = new Map<number, Int32Array>();
  /** Seconds a metre's rider has been hopping onto it (F to belt), −1 once it rides; and where it hopped from. */
  private hopT = new Float64Array(0);
  private hfx = new Float64Array(0);
  private hfy = new Float64Array(0);
  private hfz = new Float64Array(0);
  private drops: BeltDrops | null = null;
  /** Told of tagged riders put on, taken off and lost; null tells nobody. */
  tags: BeltTags | null = null;
  /** Chooses the way on at the forks; with none, a fork sends by its first exit. */
  router: Router | null = null;

  /**
   * The graph of a belt list (`linkBelts`: a metre's next is the belt one step along its direction at the same height,
   * else a step up, else down, within T.belts.maxStep) and each metre's joint heights. A rider whose metre is gone is
   * let go where it is, unclaimed, into the drops last given (a tagged one is told `lost`).
   */
  rebuild(belts: readonly Belt[]): void {
    const n = belts.length, H = T.belts.height;
    // What rides stays with its metre by id.
    const kept = new Map<number, { d: Drop; p: number; tag: number; to: number; on: number }>();
    for (let i = 0; i < this.ids.length; i++) {
      const d = this.rider[i];
      if (d) kept.set(this.ids[i], { d, p: this.prog[i], tag: this.tag[i], to: this.to[i], on: this.outs[i] && this.nxt[i] >= 0 ? this.ids[this.nxt[i]] : -1 });
    }
    const { next, e0, e1, exits } = linkBelts(belts);
    this.ids = belts.map((b) => b.id);
    this.nxt = next;
    this.outs = belts.map((_, i) => exits.get(i) ?? null);
    this.forks = exits.size;
    this.dist.clear();
    this.e0 = e0;
    this.e1 = e1;
    this.hasIn = new Uint8Array(n);
    this.ax = new Float64Array(n);
    this.ay = new Float64Array(n);
    this.az = new Float64Array(n);
    this.bx = new Float64Array(n);
    this.bz = new Float64Array(n);
    this.along = new Uint8Array(n);
    this.upm = Uint8Array.from(belts, (b) => (b.up ? 1 : 0));
    this.cvx = Float64Array.from(belts, (b) => DIRS[b.dir][0] * T.belts.speed);
    this.cvz = Float64Array.from(belts, (b) => DIRS[b.dir][1] * T.belts.speed);
    this.fl = Float64Array.from(belts, (b) => b.y + b.floor);
    this.byCell.clear();
    belts.forEach((b, i) => this.byCell.set(cellNum(b.x, b.y, b.z), i));
    this.rider = new Array<Drop | null>(n).fill(null);
    this.prog = new Float64Array(n);
    this.tag = new Int32Array(n).fill(NO_ORDER);
    this.to = new Int32Array(n).fill(NO_TO);
    this.still = new Float64Array(n);
    this.wait = new Float64Array(n);
    this.back = new Uint8Array(n);
    // A hop under way lands at once: the rider is placed on its metre below.
    this.hopT = new Float64Array(n).fill(-1);
    this.hfx = new Float64Array(n);
    this.hfy = new Float64Array(n);
    this.hfz = new Float64Array(n);
    belts.forEach((b, i) => {
      this.ax[i] = b.x + 0.5;
      this.az[i] = b.z + 0.5;
      // An upright metre's rider starts at its cell's bottom middle.
      this.ay[i] = b.up ? e0[i] + H : (e0[i] + e1[i]) / 2 + H;
    });
    // Feeders: how many each metre has, and for a join their list.
    this.feeds = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      const j = next[i] < 0 ? i : next[i];
      this.bx[i] = this.ax[j];
      this.bz[i] = this.az[j];
      if (next[i] < 0) continue;
      this.hasIn[j] = 1;
      this.feeds[j]++;
      this.along[i] = belts[i].dir === belts[j].dir ? 1 : 0;
    }
    for (const out of exits.values()) for (const j of out) {
      this.hasIn[j] = 1;
      this.feeds[j]++;
    }
    this.feedAt = new Int32Array(n);
    for (let i = 1; i < n; i++) this.feedAt[i] = this.feedAt[i - 1] + this.feeds[i - 1];
    this.feed = new Int32Array(n + [...exits.values()].reduce((k, o) => k + o.length, 0));
    const filled = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      for (const j of this.exitsOf(i)) this.feed[this.feedAt[j] + filled[j]++] = i;
    }
    this.turn = new Int32Array(n).fill(-1);
    this.round = new Int32Array(n);
    // Steps to the end (a fork's farthest; Infinity round a loop), then from the nearest end back.
    const depth = new Array<number>(n).fill(Infinity), left = belts.map((_, i) => this.exitsOf(i).length);
    const done: number[] = [];
    left.forEach((k, i) => {
      if (!k) (depth[i] = 0, done.push(i));
    });
    for (let q = 0; q < done.length; q++) {
      const j = done[q];
      for (let k = 0; k < this.feeds[j]; k++) {
        const f = this.feed[this.feedAt[j] + k];
        if (--left[f] === 0) (depth[f] = depth[j] + 1, done.push(f));
      }
    }
    this.order = Int32Array.from(depth.map((_, i) => i).sort((a, b) => depth[a] - depth[b] || a - b));
    for (let i = 0; i < n; i++) {
      const r = kept.get(this.ids[i]);
      if (!r) continue;
      this.rider[i] = r.d;
      this.tag[i] = r.tag;
      this.to[i] = r.to;
      // A fork's rider on its way out goes on, when the belt it was sent by still leads from it.
      const on = r.on >= 0 ? (this.outs[i]?.find((j) => this.ids[j] === r.on) ?? -1) : -1;
      if (on >= 0) this.sendOn(i, on);
      this.prog[i] = next[i] < 0 ? 0 : r.p;
      kept.delete(this.ids[i]);
      this.place(i);
    }
    for (const r of kept.values()) {
      this.drops?.letGo(r.d, BELT_OWNER);
      if (r.tag !== NO_ORDER) this.tags?.lost(r.tag);
    }
  }

  /** Rebuilds for a new visit and remakes the riders from the belts' saved ones (with their order tags), as held drops of `drops`. */
  load(belts: readonly Belt[], drops: BeltDrops): void {
    this.ids = [];
    this.drops = drops;
    this.rebuild(belts);
    const at = { x: 0, y: 0, z: 0 };
    belts.forEach((b, i) => {
      const r = riderOf(b.rider);
      if (!r || !isNum(b.rider?.progress)) return;
      this.top(i, at);
      const d = drops.putHeld(r.kind, r.material, r.slot, r.tonnes, at, BELT_OWNER);
      this.rider[i] = d;
      this.prog[i] = this.nxt[i] < 0 ? 0 : Math.min(1, Math.max(0, b.rider!.progress));
      this.tag[i] = tagOf(b.rider);
      this.to[i] = toOf(b.rider);
      this.place(i);
    });
  }

  /**
   * The flat or ramp metre whose slab a body (feet or lowest point at y) rests on: at most `above` over its top, down to
   * a little under the slab (`fromFloor`: down to a little under its cell's floor, for dropped things, which lie on the
   * floor under the slab); −1 for none or an upright metre. The top under the point goes to `underTop`. Allocates nothing.
   */
  metreUnder(x: number, y: number, z: number, above: number, fromFloor = false): number {
    const ix = Math.floor(x), iz = Math.floor(z), iy = Math.floor(y + 0.05);
    for (let k = 0; k < 3; k++) {
      const i = this.byCell.get(cellNum(ix, iy - k, iz));
      if (i === undefined || this.upm[i]) continue;
      // The slab's top under the point: a ramp's runs from its back edge to its front along its way.
      const fx = x - ix, fz = z - iz, vx = this.cvx[i], vz = this.cvz[i];
      const u = vx > 0 ? fx : vx < 0 ? 1 - fx : vz > 0 ? fz : 1 - fz;
      // The collision slab is flat at the cell floor, so feet may rest at fl + height even under a ramp's drawn surface.
      const top = this.surface(i, u), drawn = top - T.belts.height, flat = this.fl[i] + T.belts.height;
      const slab = drawn < flat ? drawn : flat, low = fromFloor && this.fl[i] < slab ? this.fl[i] : slab;
      if (y >= low - 0.05 && y <= top + above) {
        this.underTop = top;
        return i;
      }
    }
    return -1;
  }

  /**
   * As carryAt, for a ground item (its lowest point at y) lying from its metre's cell floor to just over its top (solid
   * things): `out.y` is the belt's top under it, where it lies while carried. Allocates nothing.
   */
  carryItem(x: number, y: number, z: number, out: { x: number; y: number; z: number }): boolean {
    const i = this.metreUnder(x, y, z, T.belts.ride, true);
    if (i < 0) return false;
    out.x = this.cvx[i];
    out.y = this.underTop;
    out.z = this.cvz[i];
    return true;
  }

  /** The belt's motion (m/s, its way at belt speed) under feet at (x, y, z), into `out`; false when not on a flat or ramp metre. */
  carryAt(x: number, y: number, z: number, out: { x: number; z: number }): boolean {
    const i = this.metreUnder(x, y, z, T.belts.ride);
    if (i < 0) return false;
    out.x = this.cvx[i];
    out.z = this.cvz[i];
    return true;
  }

  /**
   * Resting, unclaimed drops lying on a flat or ramp metre board it, as riders (BELT_OWNER), from where they lie along
   * it. One on a taken metre is set on the belt's top to wait. Allocates nothing.
   */
  boardResting(drops: BoardDrops): void {
    const half = T.blockDig.dropSize / 2;
    for (const d of drops.items) {
      if (d.held || !d.resting || d.flight >= 0 || drops.owner(d.id) !== NO_OWNER) continue;
      const i = this.metreUnder(d.x, d.y - half, d.z, T.belts.maxStep, true);
      if (i < 0) continue;
      if (this.rider[i]) {
        // Waits on the belt's top until the metre is free.
        d.y = this.surface(i, 0.5) + half;
        continue;
      }
      if (!drops.claim(d, BELT_OWNER) || !drops.hold(d, BELT_OWNER)) continue;
      const j = this.nxt[i], ex = this.bx[i] - this.ax[i], ez = this.bz[i] - this.az[i], l2 = ex * ex + ez * ez;
      const p = j < 0 || l2 === 0 ? 0 : ((d.x - this.ax[i]) * ex + (d.z - this.az[i]) * ez) / l2;
      this.rider[i] = d;
      this.prog[i] = Math.min(0.99, Math.max(0, p));
      this.tag[i] = NO_ORDER;
      this.place(i);
    }
  }

  /** The riders for a save, each as the belt metre's id, its item, its progress and its order tag (when it has one). */
  riders(): readonly RiderSave[] {
    const out: RiderSave[] = [];
    this.rider.forEach((d, i) => {
      if (!d) return;
      const item = d.kind === 'block' ? { kind: 'block', material: d.material } : { kind: 'ore', slot: d.slot, material: d.material, tonnes: d.tonnes };
      const order = this.tag[i], to = this.to[i];
      out.push({ id: this.ids[i], item, progress: this.prog[i], ...(order !== NO_ORDER ? { order } : {}), ...(to !== NO_TO ? { to } : {}) });
    });
    return out;
  }

  /** The metre i carries onto; −1 for an end, and for a fork whose rider has no way on yet. */
  next(i: number): number {
    return this.nxt[i];
  }

  /** Every metre i can carry onto: a fork's exits, another metre's next, none for an end. */
  exitsOf(i: number): readonly number[] {
    return this.outs[i] ?? (this.nxt[i] >= 0 ? [this.nxt[i]] : []);
  }

  isFork(i: number): boolean {
    return !!this.outs[i];
  }

  /** Whether there is any fork. */
  get forked(): boolean {
    return this.forks > 0;
  }

  /**
   * Who takes from each end (its key by metre, NO_TO for metres that are no end), so `far` can tell how far each metre
   * is from them. Worked out from the ends back, so a loop is followed once. Forgotten when the belts are laid again.
   */
  setSinks(sinks: ArrayLike<number>): void {
    this.dist.clear();
    const n = this.ids.length, queue: number[] = [];
    for (const key of new Set(Array.from(sinks))) {
      if (key === NO_TO) continue;
      const d = new Int32Array(n).fill(-1);
      queue.length = 0;
      for (let i = 0; i < n; i++) if (sinks[i] === key) (d[i] = 0, queue.push(i));
      for (let q = 0; q < queue.length; q++) {
        const j = queue[q];
        for (let k = 0; k < this.feeds[j]; k++) {
          const f = this.feed[this.feedAt[j] + k];
          if (d[f] < 0) (d[f] = d[j] + 1, queue.push(f));
        }
      }
      this.dist.set(key, d);
    }
  }

  /** M of belt from metre i to the nearest end `key` takes from, by whatever forks; −1 when no belt leads there. */
  far(i: number, key: number): number {
    const d = this.dist.get(key);
    return d && i >= 0 && i < d.length ? d[i] : -1;
  }

  /** Where metre i's rider is sent; NO_TO for anywhere, or no rider. */
  toAt(i: number): number {
    return this.to[i];
  }

  /** S metre i's rider has stood still; 0 with none. */
  stillAt(i: number): number {
    return this.still[i];
  }

  /** A start: nothing points into it. */
  isStart(i: number): boolean {
    return this.hasIn[i] === 0;
  }

  /** An end: it has no next, and is no fork. */
  isEnd(i: number): boolean {
    return this.nxt[i] < 0 && !this.outs[i];
  }

  /** Whether a metre is upright (mines stage 3). */
  isUp(i: number): boolean {
    return this.upm[i] === 1;
  }

  /**
   * A metre's top middle, where a rider on it sits, written into `out`: on a ramp, half way up it; on an upright metre,
   * its cell's bottom middle, where a rider put on it starts.
   */
  top(i: number, out: Vec3): Vec3 {
    out.x = this.ax[i];
    out.y = this.ay[i];
    out.z = this.az[i];
    return out;
  }

  /** Whether a metre's top slopes: its back and front edges are at different heights. An upright metre is no ramp. */
  isRamp(i: number): boolean {
    return this.upm[i] === 0 && this.e0[i] !== this.e1[i];
  }

  /**
   * The height of a metre's top `u` of the way (0..1) from its back edge to its front edge. An upright metre's is its
   * bottom's, where a rider comes onto it from a belt or an arm.
   */
  surface(i: number, u: number): number {
    if (this.upm[i]) return this.e0[i] + T.belts.height;
    return this.e0[i] * (1 - u) + this.e1[i] * u + T.belts.height;
  }

  /**
   * Puts a drop the arm `fromKey` holds onto a free start, tagged with the order line it is sent for (`order`, told
   * `on`) and where it is sent (`to`); it passes to BELT_OWNER. False when the start is taken, the drop is not held, or `fromKey` is not the arm
   * holding it (a drop already riding is the belt's, not any arm's).
   */
  accept(d: Drop, i: number, fromKey: number, order = NO_ORDER, to = NO_TO): boolean {
    if (!this.drops || i < 0 || i >= this.ids.length || !this.isStart(i) || this.rider[i] || !d.held) return false;
    if (fromKey === NO_OWNER || fromKey === BELT_OWNER || !this.drops.transfer(d, fromKey, BELT_OWNER)) return false;
    this.rider[i] = d;
    this.prog[i] = 0;
    this.tag[i] = order;
    this.to[i] = to;
    this.place(i);
    if (order !== NO_ORDER) this.tags?.on(order);
    return true;
  }

  /** The order tag of metre i's rider: NO_ORDER (−1) for none, or no rider. */
  orderAt(i: number): number {
    return i >= 0 && i < this.tag.length && this.rider[i] ? this.tag[i] : NO_ORDER;
  }

  /** Whether a rider is on metre i, and the rider there (or null). */
  taken(i: number): boolean {
    return !!this.rider[i];
  }

  riderAt(i: number): Drop | null {
    return this.rider[i] ?? null;
  }

  /** The belt id of metre i, and the metre of a belt id (−1 when it has none). */
  idAt(i: number): number {
    return this.ids[i];
  }

  indexOf(id: number): number {
    return this.ids.indexOf(id);
  }

  /** How many metres the graph has. */
  get length(): number {
    return this.ids.length;
  }

  /** The rider waiting on an end, or null. */
  endRider(i: number): Drop | null {
    return this.nxt[i] < 0 && !this.outs[i] && this.hopT[i] < 0 ? this.rider[i] ?? null : null;
  }

  /** Whether metre i's rider is still hopping onto it (F to belt). */
  hopping(i: number): boolean {
    return i >= 0 && i < this.hopT.length && this.hopT[i] >= 0;
  }

  /**
   * Where F puts a drop (F to belt): on the run of the flat or ramp metre whose top middle is nearest (x, y, z) within
   * `reach`, the free metre nearest the point, looked for back up the run (at a join, the feeder carrying straight on,
   * else the first) and on down it to its end, never past an upright metre and never farther than `within` from the
   * point; ties go upstream. −1 when no flat or ramp metre is within reach or none on its run is free. Allocates nothing.
   */
  freeNear(x: number, y: number, z: number, reach: number, within: number = T.belts.fWithin): number {
    const n = this.ids.length, d2 = (i: number) => (this.ax[i] - x) ** 2 + (this.ay[i] - y) ** 2 + (this.az[i] - z) ** 2;
    let best = -1, bd = reach * reach;
    for (let i = 0; i < n; i++) if (!this.upm[i] && d2(i) <= bd) (best = i, bd = d2(i));
    if (best < 0) return -1;
    let out = -1, od = within * within + 1e-9;
    for (let i = best, k = 0; i >= 0 && k < n; k++, i = this.upstream(i)) if (this.freeFor(i) && d2(i) < od) (out = i, od = d2(i));
    for (let i = this.nxt[best], k = 0; i >= 0 && !this.upm[i] && k < n; k++, i = this.nxt[i]) if (this.freeFor(i) && d2(i) < od) (out = i, od = d2(i));
    return out;
  }

  /**
   * Whether a drop F puts on metre i would sit clear: no rider on it, and none behind on a feeder so far along that it
   * would be within a drop's size of it (it waits where it is behind a hopper).
   */
  private freeFor(i: number): boolean {
    if (this.rider[i]) return false;
    const at = this.feedAt[i], lim = 1 - T.blockDig.dropSize;
    for (let k = 0; k < this.feeds[i]; k++) {
      const f = this.feed[at + k];
      if (this.rider[f] && this.nxt[f] === i && this.prog[f] > lim) return false;
    }
    return true;
  }

  /** The flat or ramp metre feeding metre i: one carrying straight on into it first, else its first feeder; −1 for none. */
  private upstream(i: number): number {
    const at = this.feedAt[i], c = this.feeds[i];
    let out = -1;
    for (let k = 0; k < c; k++) {
      const f = this.feed[at + k];
      if (this.upm[f]) continue;
      if (this.along[f] && !this.outs[f]) return f;
      if (out < 0) out = f;
    }
    return out;
  }

  /**
   * F puts a lying drop onto free flat or ramp metre i (F to belt): it is claimed and held by the belt at once, as the
   * metre's rider at its start, and hops there over T.belts.hopTime in an arc before it rides on. A save while it hops
   * keeps it as that rider. False when the metre is taken or upright, or the drop is held or another's.
   */
  hop(d: Drop, i: number, drops: Pick<Drops, 'claim' | 'hold' | 'owner'>): boolean {
    if (i < 0 || i >= this.ids.length || this.upm[i] || this.rider[i] || d.held || d.flight >= 0) return false;
    if (drops.owner(d.id) !== NO_OWNER || !drops.claim(d, BELT_OWNER) || !drops.hold(d, BELT_OWNER)) return false;
    this.rider[i] = d;
    this.prog[i] = 0;
    this.tag[i] = NO_ORDER;
    this.hopT[i] = 0;
    this.hfx[i] = d.x;
    this.hfy[i] = d.y;
    this.hfz[i] = d.z;
    return true;
  }

  /**
   * The builder's Take all puts a block straight onto free flat or ramp metre i: a new drop held by the belt at `at`
   * (the builder's tray), which hops over to the metre as F's do. Null when the metre is taken or upright.
   */
  hopNew(material: number, at: Vec3, i: number, drops: Pick<Drops, 'putHeld'>): Drop | null {
    if (i < 0 || i >= this.ids.length || this.upm[i] || this.rider[i]) return null;
    const d = drops.putHeld('block', material, 0, 0, at, BELT_OWNER);
    this.rider[i] = d;
    this.prog[i] = 0;
    this.tag[i] = NO_ORDER;
    this.hopT[i] = 0;
    this.hfx[i] = d.x;
    this.hfy[i] = d.y;
    this.hfz[i] = d.z;
    return d;
  }

  /** Hands an end's waiting rider to an arm: its claim and hold move to `toKey` and it leaves the belt (a tagged one told `off`). */
  release(d: Drop, toKey: number): boolean {
    const i = this.rider.indexOf(d);
    if (i < 0 || !this.drops || !this.isEnd(i) || !this.drops.transfer(d, BELT_OWNER, toKey)) return false;
    this.rider[i] = null;
    const tag = this.left(i);
    if (tag !== NO_ORDER) this.tags?.off(tag, toKey);
    return true;
  }

  /** A metre is taken back: its rider is let go where it is, unclaimed, and falls to rest (a tagged one told `lost`). */
  drop(i: number, drops: BeltDrops): void {
    const d = this.rider[i];
    if (!d) return;
    drops.letGo(d, BELT_OWNER);
    this.rider[i] = null;
    this.hopT[i] = -1;
    const tag = this.left(i);
    if (tag !== NO_ORDER) this.tags?.lost(tag);
  }

  /** Metre i's rider has left it: nothing of it stays on the metre, and a fork is to choose again. Its order tag. */
  private left(i: number): number {
    const tag = this.tag[i];
    this.tag[i] = NO_ORDER;
    this.to[i] = NO_TO;
    this.still[i] = 0;
    this.wait[i] = 0;
    this.back[i] = 0;
    if (this.outs[i]) this.nxt[i] = -1;
    return tag;
  }

  /** Fork i's rider goes on by its exit j. */
  private sendOn(i: number, j: number): void {
    this.nxt[i] = j;
    this.bx[i] = this.ax[j];
    this.bz[i] = this.az[j];
    this.along[i] = this.cvx[j] * (this.ax[j] - this.ax[i]) + this.cvz[j] * (this.az[j] - this.az[i]) > 0 ? 1 : 0;
    this.back[i] = 0;
  }

  /**
   * Looks for a way on for the rider on fork i. One already on its way, its exit stuck, comes back to the fork's middle
   * when there is another.
   */
  private look(i: number, d: Drop): void {
    this.wait[i] = T.belts.forkLook;
    const w = this.way;
    w.exit = -1;
    w.to = this.to[i];
    if (this.router) this.router(i, d, w);
    else w.exit = this.outs[i]![0] ?? -1;
    if (w.exit < 0 || w.exit === this.nxt[i]) return;
    if (this.nxt[i] >= 0 && this.prog[i] > 0) this.back[i] = 1;
    else {
      this.to[i] = w.to;
      this.sendOn(i, w.exit);
    }
  }

  /**
   * Moves the riders on by dt seconds, the head of each queue first, and writes where their drops are. A rider comes no
   * nearer than a metre behind the one ahead. Into a join, one feeder at a time has the turn, round its feeders: the
   * others' riders wait at their metres' middles, a metre short of the join's, and so does the turn's while the join is
   * taken, unless it carries straight on behind the join's rider. Allocates nothing.
   */
  step(dt: number, drops: BeltDrops): void {
    this.drops = drops;
    const adv = dt * T.belts.speed;
    for (let k = 0; k < this.order.length; k++) {
      let i = this.order[k];
      const d = this.rider[i];
      if (!d) continue;
      if (this.hopT[i] >= 0) {
        this.stepHop(d, i, dt);
        continue;
      }
      const was = this.prog[i];
      if (this.outs[i]) {
        if (this.back[i]) {
          this.prog[i] = Math.max(0, was - adv);
          if (this.prog[i] === 0) (this.back[i] = 0, this.nxt[i] = -1);
          this.place(i);
          continue;
        }
        this.wait[i] -= dt;
        if (this.wait[i] <= 0 && (this.nxt[i] < 0 || this.still[i] > T.belts.forkStuck)) this.look(i, d);
      }
      const j = this.nxt[i];
      if (j < 0) this.prog[i] = 0;
      else {
        let p = this.prog[i] + adv;
        const join = this.feeds[j] > 1;
        if (join && this.turnOf(j) !== i) p = Math.min(p, this.prog[i]);
        else if (this.rider[j]) {
          // Held up behind a rider: it comes no nearer than a metre behind it (into a join from the side, a metre back).
          p = Math.min(p, join && !this.along[i] ? this.prog[i] : Math.max(this.prog[i], this.prog[j]));
        } else if (p >= 1) {
          if (join) {
            this.turn[j] = -1;
            this.round[j] = (this.placeIn(j, i) + 1) % this.feeds[j];
          }
          this.rider[j] = d;
          this.rider[i] = null;
          this.to[j] = this.to[i];
          this.tag[j] = this.left(i);
          this.still[j] = 0;
          // A fork chooses as the rider reaches it, so it goes on without a stop.
          if (this.outs[j]) this.look(j, d);
          this.prog[j] = this.nxt[j] < 0 ? 0 : Math.min(1, p - 1);
          i = j;
          p = this.prog[j];
        }
        this.prog[i] = p;
      }
      if (i === this.order[k]) this.still[i] = this.prog[i] === was ? this.still[i] + dt : 0;
      this.place(i);
    }
  }

  /**
   * Moves a hopping rider dt seconds on its arc (F to belt): straight from where it lay to its metre's start, lifted by
   * T.belts.hopArc at the middle; at the end it rides.
   */
  private stepHop(d: Drop, i: number, dt: number): void {
    // Frames summed to the hop's time land it, whatever their rounding.
    const t = Math.min(1, (this.hopT[i] += dt) / T.belts.hopTime);
    if (t >= 1 - 1e-9) {
      this.hopT[i] = -1;
      this.place(i);
      return;
    }
    const tx = this.ax[i], ty = this.surface(i, 0.5) + T.blockDig.dropSize / 2, tz = this.az[i];
    d.x = this.hfx[i] + (tx - this.hfx[i]) * t;
    d.y = this.hfy[i] + (ty - this.hfy[i]) * t + 4 * T.belts.hopArc * t * (1 - t);
    d.z = this.hfz[i] + (tz - this.hfz[i]) * t;
  }

  /** The feeder of join j whose rider has the turn: kept until it is in, else the next in the round with a rider; −1 for none. */
  private turnOf(j: number): number {
    const t = this.turn[j];
    if (t >= 0 && this.rider[t] && this.nxt[t] === j) return t;
    const at = this.feedAt[j], c = this.feeds[j];
    this.turn[j] = -1;
    for (let k = 0; k < c; k++) {
      const f = this.feed[at + ((this.round[j] + k) % c)];
      if (this.rider[f] && this.nxt[f] === j) {
        this.turn[j] = f;
        break;
      }
    }
    return this.turn[j];
  }

  /** Feeder i's place in the list of those feeding join j. */
  private placeIn(j: number, i: number): number {
    let k = 0;
    while (k < this.feeds[j] - 1 && this.feed[this.feedAt[j] + k] !== i) k++;
    return k;
  }

  /**
   * Writes a metre's rider where its progress puts it, half a drop over the path: straight from this metre's top middle
   * to the next's, at the height of the top it is over (this metre's for the first half, the next's for the second), or
   * into a turn blended from one middle height to the other.
   */
  private place(i: number): void {
    const d = this.rider[i];
    if (!d) return;
    const p = this.prog[i], j = this.nxt[i];
    if (this.upm[i]) {
      this.placeUp(d, i, p, j);
      return;
    }
    d.x = this.ax[i] + (this.bx[i] - this.ax[i]) * p;
    d.z = this.az[i] + (this.bz[i] - this.az[i]) * p;
    // Straight on, the top it is over: this metre's, then the next's. Into a turn, it goes from this metre's middle height
    // to the next's middle height over this metre's second half, so it does not jump onto a ramp from its side.
    let y: number;
    if (j < 0) y = this.surface(i, 0.5);
    else if (this.along[i]) y = p < 0.5 ? this.surface(i, 0.5 + p) : this.surface(j, p - 0.5);
    else y = p < 0.5 ? this.surface(i, 0.5) + (this.surface(j, 0.5) - this.surface(i, 0.5)) * 2 * p : this.surface(j, 0.5);
    d.y = y + T.blockDig.dropSize / 2;
  }

  /**
   * An upright metre's rider (mines stage 3): straight up its cell's middle, 1 m over the metre, from its bottom to the
   * next metre's bottom. An end holds its rider at its bottom. A column's top metre rises the 1 m over the first
   * T.belts.upRise of the way, to its lip, then tips forward to the belt in front's middle, at that belt's top.
   */
  private placeUp(d: Drop, i: number, p: number, j: number): void {
    const R = T.belts.upRise, y0 = this.ay[i];
    let x = this.ax[i], z = this.az[i], y = y0;
    if (j >= 0 && this.upm[j]) y = y0 + p;
    else if (j >= 0 && p <= R) y = y0 + p / R;
    else if (j >= 0) {
      const f = (p - R) / (1 - R);
      x += (this.bx[i] - x) * f;
      z += (this.bz[i] - z) * f;
      y = y0 + 1 + (this.surface(j, 0.5) - y0 - 1) * f;
    }
    d.x = x;
    d.y = y + T.blockDig.dropSize / 2;
    d.z = z;
  }
}
