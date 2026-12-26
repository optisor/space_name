import { density } from '../data/densities';
import { TUNING as T } from '../data/tuning';
import { Cargo } from './cargo';
import type { OrderItem } from './orders';

/**
 * A storage yard's working (storage yard design): what stands in its towers, where the next block goes, and the arm's
 * moves. Pure. Everything is in the yard's own frame: cells from the mast's (0, 0), or the middle of a rail crane's tray,
 * the pad's first open cells at y 0, the arm's tray on +z, the crane's towers on −z. The towers are not kept here: they are the world's blocks, read through `YardWorld`.
 */
const Y = T.yard;

/** What a yard's belts bring and take. */
export type YardItem = { kind: 'block'; material: number } | { kind: 'ore'; slot: number; material: number; tonnes: number };

/** A yard's measures: the pad is cells −half..half across and z0..z1 along; a bay's middle cell; the control post's cell. */
export interface YardSpec {
  /** A rail crane: its claw's place is the trolley's x and the bridge's z, not a turn and a reach. */
  readonly crane: boolean;
  readonly half: number;
  readonly z0: number;
  readonly z1: number;
  /** M that must be open over what the machine works above; m kept free over the pad once it stands; m no wire passes under. */
  readonly over: number;
  readonly guard: number;
  readonly wall: number;
  /** From this z out, only the lane its post stands in is free for wires. */
  readonly wireLine: number;
  /** M the towers may rise to. */
  readonly high: number;
  /** The towers' places, nearest the mast first, then nearest the tray: the shortest trips. A crane's, nearest its tray first. */
  readonly bays: readonly { readonly x: number; readonly z: number }[];
  readonly tray: { readonly x: number; readonly z: number };
  readonly post: { readonly x: number; readonly z: number };
  /** Where the claw waits, over the tray. */
  readonly home: { readonly a: number; readonly r: number };
}
const PITCH = 4;
function spec(rings: number, reach: number, high: number): YardSpec {
  const bays: { x: number; z: number }[] = [];
  for (let i = -rings; i <= rings; i++) for (let j = -rings; j <= rings; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === 1)) continue;
    if (Math.hypot(PITCH * Math.abs(i) + 1, PITCH * Math.abs(j) + 1) <= reach) bays.push({ x: PITCH * i, z: PITCH * j });
  }
  bays.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z) || b.z - a.z || a.x - b.x);
  const half = Math.max(...bays.map((b) => b.x)) + 1;
  return {
    crane: false, half, z0: -half, z1: half, high, over: high + 4, guard: high + 10, wall: high, wireLine: PITCH - 1.5,
    bays, tray: { x: 0, z: PITCH }, post: { x: 2, z: half }, home: { a: 0, r: PITCH },
  };
}
export const SMALL_YARD: YardSpec = spec(1, 8, 30);

/** M a rail section is long, and the rows of towers a crane comes with. */
export const SECTION = PITCH;
const ROWS = 3;
/**
 * A rail crane with n more rail sections: 11 m wide and 16 m long at first, its rails on the outer cells, two rows of
 * towers with a lane down the middle, the tray at the front (+z) end. A section adds its two towers last, so the numbers
 * of the others stay.
 */
function craneSpec(n: number): YardSpec {
  const bays: { x: number; z: number }[] = [], C = Y.crane;
  for (let k = 1; k <= ROWS + n; k++) for (const x of [-2, 2]) bays.push({ x, z: -PITCH * k });
  return {
    crane: true, half: 5, z0: -PITCH * (ROWS + n) - 1, z1: 2, high: C.high, over: C.top, guard: C.top, wall: C.top, wireLine: 1.5,
    bays, tray: { x: 0, z: 0 }, post: { x: 4, z: 2 }, home: { a: 0, r: 0 },
  };
}
const CRANES: readonly YardSpec[] = Array.from({ length: Y.crane.sections + 1 }, (_, n) => craneSpec(n));
/** A yard machine's kind, and what a rail crane was made longer with. */
export interface YardMachine { readonly kind?: string; readonly rails?: readonly boolean[] }
export const isYard = (kind: string): kind is 'yardarm' | 'railcrane' => kind === 'yardarm' || kind === 'railcrane';
/** A yard machine's measures as it stands now. */
export const specOf = (m: YardMachine): YardSpec => (m.kind === 'railcrane' ? CRANES[Math.min(m.rails?.length ?? 0, Y.crane.sections)] : SMALL_YARD);
/** Blocks a yard's towers hold when full. */
export const yardRoom = (s: YardSpec): number => s.bays.length * 9 * s.high;

export interface Cell { x: number; y: number; z: number }
/** The world as a yard sees it, in the yard's own cells. */
export interface YardWorld {
  /** Whether the ground under the whole pad is loaded. */
  ready(): boolean;
  /** The placed block's material in a cell, 0 for none. */
  material(x: number, y: number, z: number): number;
  /** Whether a block could be set in a cell: no ground, no block and no piece there. */
  open(x: number, y: number, z: number): boolean;
  /** Sets blocks, all or none. */
  put(at: readonly Cell[], materials: readonly number[]): boolean;
  /** Takes placed blocks out, all or none. */
  take(at: readonly Cell[]): boolean;
  /** Whether you, the mule or a body stands in the box (cells' corners, m). */
  body(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean;
  /** Whether the wind is too strong to start anything. */
  windy(): boolean;
  /** M the ground round the pad stands over it, which the arm must turn over too. */
  rim(): number;
}

/** Where the claw folds to in a storm: in over the mast's foot. */
const FOLD = { r: 2, h: 3 } as const;
/** Half the room a crane's leg takes across its rail, and along it. */
export const LEG = { x: 0.3, z: 1.4 } as const;

/** What stands in a bay: each column's height and how high it may go, its blocks by material, and its lowest block's. */
export interface BayLook {
  heights: number[];
  roofs: number[];
  /** The tallest column. */
  top: number;
  blocks: number;
  counts: Map<number, number>;
  /** The material of its first block; 0 for none. */
  own: number;
  /** How many of each material can be taken from the top down before another is in the way. */
  loose: Map<number, number>;
}
const newLook = (): BayLook => ({ heights: new Array<number>(9).fill(0), roofs: new Array<number>(9).fill(0), top: 0, blocks: 0, counts: new Map(), own: 0, loose: new Map() });

const isEmpty = (l: BayLook): boolean => l.blocks === 0;
const freeIn = (l: BayLook): number => l.heights.reduce((n, h, i) => n + Math.max(0, l.roofs[i] - h), 0);

/**
 * Reads a bay. A column stands on the pad and on whatever ground is joined to it; a placed block raises it over any
 * hole under it (the claw can't reach in); ground or a piece over open cells is a roof.
 */
export function lookAt(bay: { x: number; z: number }, high: number, w: Pick<YardWorld, 'material' | 'open'>, out: BayLook = newLook()): BayLook {
  out.top = out.blocks = out.own = 0;
  out.counts.clear();
  out.loose.clear();
  const layers: Map<number, number>[] = [];
  for (let i = 0; i < 9; i++) {
    const x = bay.x - 1 + (i % 3), z = bay.z - 1 + Math.floor(i / 3);
    let h = 0, roof = high;
    for (let y = 0; y < high; y++) {
      const m = w.material(x, y, z);
      if (m) {
        h = y + 1;
        out.blocks++;
        out.counts.set(m, (out.counts.get(m) ?? 0) + 1);
        const l = (layers[y] ??= new Map<number, number>());
        l.set(m, (l.get(m) ?? 0) + 1);
      } else if (!w.open(x, y, z)) {
        if (y === h) h = y + 1;
        else {
          roof = y;
          break;
        }
      }
    }
    out.heights[i] = h;
    out.roofs[i] = roof;
    out.top = Math.max(out.top, h);
  }
  for (const l of layers) if (l) { out.own = [...l.keys()][0]; break; }
  // From the top layer down, a material is loose until a layer without it, or with another too.
  for (const m of out.counts.keys()) {
    let n = 0;
    for (let y = out.top - 1; y >= 0; y--) {
      const l = layers[y], here = l?.get(m) ?? 0;
      if (!here) break;
      n += here;
      if (l!.size > 1) break;
    }
    if (n) out.loose.set(m, n);
  }
  return out;
}

/** The cells the next n blocks take in a bay: always on its lowest column. Fewer when it is nearly full. */
export function nextCells(bay: { x: number; z: number }, l: BayLook, n: number): Cell[] {
  const h = [...l.heights], out: Cell[] = [];
  while (out.length < n) {
    let at = -1;
    for (let i = 0; i < 9; i++) if (h[i] < l.roofs[i] && (at < 0 || h[i] < h[at])) at = i;
    if (at < 0) break;
    out.push({ x: bay.x - 1 + (at % 3), y: h[at]++, z: bay.z - 1 + Math.floor(at / 3) });
  }
  return out;
}

export type YardDoing = 'idle' | 'stacking' | 'fetching' | 'off' | 'noPower' | 'storm' | 'body' | 'far';
/** What is to come down, `left` still: asked for at the computer, or (`builder`) what the builder's queue lacks (material network). */
export interface YardRequest { item: OrderItem; left: number; builder?: true }
/** One thing the yard holds, for the computer. `ready`: how many can be sent now. */
export interface YardHolds { item: OrderItem; count: number; ready: number }
/** `builder`: on its way out to the builder, not to wherever the belt goes. */
interface TrayItem { item: YardItem; out: boolean; builder?: true }
/** A move of the claw: where to (turn, reach and height of its plate, the load's top) and what it does there. */
interface Leg { a: number; r: number; h: number; act: ((w: YardWorld) => boolean) | null; t: number }

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** An item from a save, or null. */
export function yardItemOf(j: unknown): YardItem | null {
  const o = j as Partial<{ kind: string; material: number; slot: number; tonnes: number }> | null;
  if (!o || typeof o !== 'object') return null;
  if (o.kind === 'block') return Number.isInteger(o.material) && o.material! > 0 && o.material! < 254 ? { kind: 'block', material: o.material! } : null;
  if (o.kind !== 'ore' || !Number.isInteger(o.slot) || o.slot! < 1 || o.slot! > 15 || !isNum(o.tonnes) || o.tonnes <= 0) return null;
  return { kind: 'ore', slot: o.slot!, material: Number.isInteger(o.material) ? o.material! : 0, tonnes: o.tonnes };
}
const orderOf = (i: YardItem): OrderItem => (i.kind === 'block' ? { kind: 'block', material: i.material } : { kind: 'ore', slot: i.slot });
const same = (a: OrderItem, b: OrderItem): boolean =>
  a.kind === 'block' ? b.kind === 'block' && a.material === b.material : b.kind === 'ore' && a.slot === b.slot;

export interface YardJSON { id: number; tray: TrayItem[]; bin: unknown; binBay: number; mixed: number; ask?: YardRequest }

export class Yard {
  /** What lies on the tray: `out` on its way out. */
  readonly tray: TrayItem[] = [];
  /** What the claw holds, and whether it is bringing it out. */
  readonly claw: YardItem[] = [];
  private bringing = false;
  /** Whether what it is bringing out is for the builder. */
  private forBuilder = false;
  /** The ore in the steel bin, and the bay it stands in (−1: none). */
  bin = new Cargo(Y.binKg);
  binBay = -1;
  /** The bay every material without a tower goes to, once it is the last one free (−1: none yet). */
  mixed = -1;
  request: YardRequest | null = null;
  /** What came last that there was no room for; null once something is taken in. */
  refused: OrderItem | null = null;
  doing: YardDoing = 'idle';
  readonly looks: BayLook[];
  /** The claw's plate: turn (0 over the tray), reach and height over the pad, m. A crane's: x, z and height. */
  a = 0;
  r: number;
  h: number = Y.rest;
  mast: number = Y.mastLeast;
  /** The claw's grip, 0 open to 1 closed, for its model. */
  grip = 0;
  /** How many times as fast it works, and whether it goes straight to its next job (arm upgrades design); set by `YardWork`. */
  speed = 1;
  next = false;
  private readonly path: Leg[] = [];
  private since = 0;
  /** S since the last item left, while one waits to. */
  private held = 0;
  /** What waits on the tray had nowhere to go when last looked at. */
  private noRoom = false;
  private scanAt = 0;
  private sinceScan = 0;
  private scanned = false;
  /** Bays read since it was made: one a step, so the first look costs no hitch. */
  private read = 0;
  private rim = 0;
  /** Whether anything a save keeps changed; the session clears it. */
  dirty = false;

  constructor(private specNow: YardSpec = SMALL_YARD) {
    this.r = specNow.home.r;
    this.looks = specNow.bays.map(newLook);
  }

  get spec(): YardSpec {
    return this.specNow;
  }

  /**
   * A rail crane made longer or shorter. New places are read before it goes on. Of what a place now gone had to do with,
   * nothing is lost: a load on its way there is on the tray again, as in a save, and the bridge is no farther than its rails.
   */
  resize(s: YardSpec): void {
    const had = this.looks.length, n = s.bays.length, end = s.bays[n - 1].z;
    this.specNow = s;
    this.looks.length = Math.min(had, n);
    while (this.looks.length < n) this.looks.push(newLook());
    this.scanAt = 0;
    if (n > had) {
      this.scanned = false;
      this.read = Math.min(this.read, had);
    }
    if (this.mixed >= n) this.mixed = -1;
    if (this.r >= end && this.path.every((l) => l.r >= end)) return;
    // Over the towers there: the claw may have been low between those that went.
    if (this.r < end) this.h = Math.max(this.h, this.safe());
    this.r = Math.max(this.r, end);
    this.path.length = 0;
    for (const item of this.claw.splice(0)) this.tray.push({ item, out: this.bringing, ...(this.bringing && this.forBuilder ? { builder: true } : {}) });
    this.bringing = false;
    this.dirty = true;
  }

  /** Whether the places from bay i on hold nothing now; null before they have been read. */
  emptyFrom(i: number, w: YardWorld | null): boolean | null {
    if (!this.scanned) return null;
    for (let k = i; k < this.looks.length; k++) if (k === this.binBay || !isEmpty(w ? this.look(k, w) : this.looks[k])) return false;
    return true;
  }

  /** Whether it has a move to make, so it wants power. */
  get wants(): boolean {
    return this.path.length > 0;
  }

  /** Whether every tower has been read at least once. */
  get known(): boolean {
    return this.scanned;
  }

  get blocks(): number {
    return this.looks.reduce((n, l) => n + l.blocks, 0);
  }

  /** Every item and block it has in hand: on the tray and in the claw. */
  inHand(): YardItem[] {
    return [...this.tray.map((t) => t.item), ...this.claw];
  }

  private bayEmpty(i: number): boolean {
    return i !== this.binBay && isEmpty(this.looks[i]) && freeIn(this.looks[i]) > 0;
  }

  /** The bay an item goes to now, or −1 for no room. A block's own tower, else an empty bay (the last one mixed), else the mixed one. */
  dest(item: YardItem): number {
    const empty = this.looks.findIndex((_, i) => this.bayEmpty(i));
    if (item.kind === 'ore') {
      if (this.binBay >= 0) return this.bin.kg() + item.tonnes * 1000 <= Y.binKg ? this.binBay : -1;
      return empty;
    }
    const own = this.looks.findIndex((l, i) => i !== this.mixed && i !== this.binBay && l.own === item.material && freeIn(l) > 0);
    if (own >= 0) return own;
    if (this.mixed >= 0 && isEmpty(this.looks[this.mixed]) && this.looks.some((_, i) => i !== this.mixed && this.bayEmpty(i))) this.mixed = -1;
    const empties = this.looks.filter((_, i) => i !== this.mixed && this.bayEmpty(i)).length;
    if (empties > 1 || (empties === 1 && this.mixed >= 0)) return this.looks.findIndex((_, i) => i !== this.mixed && this.bayEmpty(i));
    if (empties === 1) return (this.mixed = empty);
    return this.mixed >= 0 && freeIn(this.looks[this.mixed]) > 0 ? this.mixed : -1;
  }

  /** Whether the tray takes an item from a belt now. One there is no room for is remembered as `refused`. */
  accepts(item: YardItem): boolean {
    if (!this.scanned || this.request || this.bringing || this.tray.length >= Y.tray || this.tray.some((t) => t.out)) return false;
    const ok = this.room(item);
    this.refused = ok ? null : orderOf(item);
    return ok;
  }

  /** Whether its towers have room for an item over all in hand and what is on its way here: so many blocks, so much ore. */
  room(item: YardItem, blocks = 0, oreKg = 0): boolean {
    if (!this.scanned) return false;
    let n = blocks, kg = this.bin.kg() + oreKg;
    for (const t of this.tray) if (t.item.kind === 'ore') kg += t.item.tonnes * 1000; else n++;
    for (const i of this.claw) if (i.kind === 'ore') kg += i.tonnes * 1000; else n++;
    if (item.kind === 'ore') return kg + item.tonnes * 1000 <= Y.binKg && (this.binBay >= 0 || this.looks.some((_, i) => this.bayEmpty(i)));
    // Room in its own towers, in empty bays and in the mixed one.
    let free = 0;
    this.looks.forEach((l, i) => {
      if (i !== this.binBay && (i === this.mixed || isEmpty(l) || l.own === item.material)) free += freeIn(l);
    });
    return n < free;
  }

  /** An item from a belt, which `accepts` took. */
  give(item: YardItem): void {
    this.tray.push({ item, out: false });
    this.since = 0;
    this.noRoom = false;
    this.dirty = true;
  }

  /** The next item leaving by the belt out, or null; `sent` once it is on the belt. */
  leaving(): YardItem | null {
    return this.tray.find((t) => t.out)?.item ?? null;
  }

  /** Whether the next item leaving is for the builder. */
  get leavingToBuilder(): boolean {
    return !!this.tray.find((t) => t.out)?.builder;
  }

  sent(): void {
    const i = this.tray.findIndex((t) => t.out);
    if (i >= 0) this.tray.splice(i, 1);
    this.held = 0;
    this.dirty = true;
  }

  /** What is on its way out and how many are still to go onto the belt; null for nothing. */
  outgoing(): YardRequest | null {
    const item = this.request?.item ?? (this.bringing && this.claw.length ? orderOf(this.claw[0]) : null) ?? (this.sending ? orderOf(this.leaving()!) : null);
    if (!item) return null;
    return { item, left: (this.request?.left ?? 0) + (this.bringing ? this.claw.length : 0) + this.tray.filter((t) => t.out).length };
  }

  /** Whether what waits to leave has waited so long that the belt out must be full. */
  get jammed(): boolean {
    return this.sending && this.held > Y.jam;
  }

  /** All it holds, blocks by number first, then ore. */
  holds(): YardHolds[] {
    const by = new Map<number, YardHolds>();
    this.looks.forEach((l) => {
      for (const [m, n] of l.counts) {
        const e = by.get(m) ?? { item: { kind: 'block' as const, material: m }, count: 0, ready: 0 };
        e.count += n;
        e.ready += l.loose.get(m) ?? 0;
        by.set(m, e);
      }
    });
    const out = [...by.values()].sort((p, q) => q.count - p.count || (p.item as { material: number }).material - (q.item as { material: number }).material);
    for (const s of this.bin.stacks) if (s.item.kind === 'ore') out.push({ item: s.item, count: s.count, ready: s.count });
    return out;
  }

  /** Asks for n of an item; how many will come (0: none can). It goes before what the builder still lacks. */
  ask(item: OrderItem, n: number): number {
    const have = this.holds().find((h) => same(h.item, item))?.ready ?? 0, k = Math.min(Math.floor(n), have);
    if (!(k > 0) || (this.request && !this.request.builder)) return 0;
    this.request = { item, left: k };
    this.dirty = true;
    return k;
  }

  /** Whether it could start on a load for the builder now: nothing asked for, nothing on its way out. */
  get free(): boolean {
    return this.scanned && !this.request && !this.bringing && !this.sending;
  }

  /** Brings n blocks of a material down for the builder, a load at most (material network). */
  supply(material: number, n: number): void {
    this.request = { item: { kind: 'block', material }, left: Math.min(n, Y.tray), builder: true };
    this.dirty = true;
  }

  /** The builder lacks only n of what is still to come down for it: no more than that is fetched. */
  trim(n: number): void {
    const q = this.request;
    if (!q?.builder || q.left <= n) return;
    if (n > 0) q.left = n;
    else this.request = null;
    this.dirty = true;
  }

  /** Writes the material of each block on its way to the builder from `n` on in `out`; returns the count after them. */
  coming(out: number[], n: number, withRequest = true): number {
    const q = this.request;
    if (withRequest && q?.builder && q.item.kind === 'block') for (let i = 0; i < q.left; i++) out[n++] = q.item.material;
    if (this.bringing && this.forBuilder) for (const i of this.claw) if (i.kind === 'block') out[n++] = i.material;
    for (const t of this.tray) if (t.out && t.builder && t.item.kind === 'block') out[n++] = t.item.material;
    return n;
  }

  /** Whether all that is on its way out is for the builder. */
  get feeding(): boolean {
    return !(this.request && !this.request.builder) && !(this.bringing && !this.forBuilder) && !this.tray.some((t) => t.out && !t.builder);
  }

  /** Whether something on the tray waits to leave by a belt out. */
  get sending(): boolean {
    return this.tray.some((t) => t.out);
  }

  /** With no belt to leave by and nothing asked for, what waited to leave is put away again. */
  keep(): void {
    if (this.request) return;
    for (const t of this.tray) this.stay(t);
  }

  private stay(t: TrayItem): void {
    t.out = false;
    delete t.builder;
  }

  /** Stops the request: what the claw already has still comes. With nothing more asked for, what waits on the tray is put away again. */
  cancel(): void {
    if (!this.request) this.keep();
    this.request = null;
    this.held = 0;
    this.dirty = true;
  }

  private center(i: number): { a: number; r: number } {
    const b = this.spec.bays[i];
    if (this.spec.crane) return { a: b.x, r: b.z };
    return { a: Math.atan2(b.x, b.z), r: Math.hypot(b.x, b.z) };
  }

  /** The plate's height at which its load passes `clear` over every tower. */
  private safe(): number {
    let top = Math.max(1, this.rim);
    for (const l of this.looks) top = Math.max(top, l.top);
    return top + Y.clear + 1;
  }

  /** Up over every tower, round, and down to height h over a turn and reach; then `act`. */
  private go(a: number, r: number, h: number, act: Leg['act']): void {
    const last = this.path[this.path.length - 1] ?? this;
    if (Math.abs(last.a - a) > 1e-6 || Math.abs(last.r - r) > 1e-6) {
      const up = Math.max(this.safe(), last.h, h);
      this.path.push({ a: last.a, r: last.r, h: up, act: null, t: 0 }, { a, r, h: up, act: null, t: 0 });
    }
    this.path.push({ a, r, h, act, t: 0 });
  }

  private toTray(h: number, act: Leg['act']): void {
    this.go(this.spec.home.a, this.spec.home.r, h, act);
  }

  private home(): void {
    this.toTray(Y.rest, null);
  }

  /** A job is done, the claw empty: back over the tray, or (`next`) on from here with whatever is next (`step` plans it). */
  private done(): void {
    if (!this.next) this.home();
  }

  /** Looks at bay i again. */
  private look(i: number, w: YardWorld): BayLook {
    const l = lookAt(this.spec.bays[i], this.spec.high, w, this.looks[i]);
    if (i === this.mixed && isEmpty(l) && !this.claw.length) this.mixed = -1;
    return l;
  }

  private lookAll(w: YardWorld): void {
    for (let i = 0; i < this.looks.length; i++) this.look(i, w);
  }

  /** Plans the next job, if there is one. */
  private plan(w: YardWorld): void {
    const waiting = this.tray.filter((t) => !t.out);
    if (waiting.length && ((this.next && !this.noRoom) || waiting.length >= Y.tray || this.request || this.since >= Y.waitLayer)) {
      this.lookAll(w);
      if (waiting.some((t) => this.dest(t.item) >= 0)) {
        this.toTray(1.15, (now) => this.lift(now));
        return;
      }
      // No room any more (someone built there): it goes out with what was asked for, or waits.
      if (this.request) for (const t of waiting) t.out = true;
      this.since = 0;
      this.noRoom = true;
    }
    const q = this.request;
    // Straight to the next: a load is fetched while the last one still leaves, and waits over it.
    if (!q || (this.next ? this.tray.some((t) => !t.out) : this.tray.length)) return;
    this.lookAll(w);
    if (q.item.kind === 'ore') {
      if (this.binBay < 0 || !this.bin.stacks.some((s) => same(s.item as OrderItem, q.item))) return this.cancel();
      const c = this.center(this.binBay);
      this.go(c.a, c.r, 3.2, () => this.fetchOre());
      return;
    }
    // From the smallest tower that has it on top, so towers empty one by one.
    const m = q.item.material;
    let at = -1;
    this.looks.forEach((l, i) => {
      if (l.loose.has(m) && (at < 0 || l.blocks < this.looks[at].blocks)) at = i;
    });
    if (at < 0) return this.cancel();
    const c = this.center(at);
    this.go(c.a, c.r, this.looks[at].top, (now) => this.fetch(at, m, now));
  }

  /** At the tray: grips what has somewhere to go. */
  private lift(w: YardWorld): boolean {
    for (let i = 0; i < this.tray.length && this.claw.length < Y.tray;) {
      if (this.tray[i].out || this.dest(this.tray[i].item) < 0) i++;
      else this.claw.push(this.tray.splice(i, 1)[0].item);
    }
    this.bringing = false;
    this.dirty = true;
    this.nextDrop(w);
    return true;
  }

  private nextDrop(w: YardWorld): void {
    if (!this.claw.length) return this.done();
    const at = this.dest(this.claw[0]);
    // Nowhere left to set it: back on the tray.
    if (at < 0) {
      this.toTray(1.15 + Math.ceil(this.tray.length / 9), () => {
        for (const item of this.claw.splice(0)) this.tray.push({ item, out: false });
        this.since = 0;
        this.home();
        return true;
      });
      return;
    }
    const c = this.center(at), ore = this.claw[0].kind === 'ore';
    this.go(c.a, c.r, ore ? 4.2 : this.look(at, w).top + 1, (now) => this.drop(at, now));
  }

  /** Over a bay: sets down everything in the claw that goes there. False: someone is in the way. */
  private drop(at: number, w: YardWorld): boolean {
    const l = this.look(at, w);
    if (this.claw[0].kind === 'ore') {
      if (this.binBay < 0 && this.bayEmpty(at)) this.binBay = at;
      if (at === this.binBay) {
        for (let i = 0; i < this.claw.length;) {
          const it = this.claw[i];
          if (it.kind === 'ore' && this.bin.add({ kind: 'ore', slot: it.slot }, it.tonnes * 1000)) this.claw.splice(i, 1);
          else i++;
        }
      }
    } else {
      const first = this.claw[0].material;
      const going = this.claw.filter((i) => i.kind === 'block' && (at === this.mixed ? this.dest(i) === at : i.material === first)) as { kind: 'block'; material: number }[];
      const cells = nextCells(this.spec.bays[at], l, going.length);
      for (const c of cells) if (w.body(c.x, c.y, c.z, c.x + 1, c.y + 1, c.z + 1)) return false;
      const set = going.slice(0, cells.length);
      if (cells.length && !w.put(cells, set.map((i) => i.material))) return false;
      for (const i of set) this.claw.splice(this.claw.indexOf(i), 1);
      this.look(at, w);
    }
    this.dirty = true;
    this.nextDrop(w);
    return true;
  }

  /** On a tower's top layer: takes up to a claw's load of the material. */
  private fetch(at: number, m: number, w: YardWorld): boolean {
    // Asked for something else since it set out.
    if (this.request && !same(this.request.item, { kind: 'block', material: m })) return this.done(), true;
    const l = this.look(at, w), b = this.spec.bays[at], y = l.top - 1, cells: Cell[] = [];
    const n = Math.min(Y.tray, this.request?.left ?? 0);
    for (let i = 0; i < 9 && cells.length < n; i++) {
      const x = b.x - 1 + (i % 3), z = b.z - 1 + Math.floor(i / 3);
      if (l.heights[i] === l.top && w.material(x, y, z) === m) cells.push({ x, y, z });
    }
    if (cells.length && !w.take(cells)) return false;
    for (let i = 0; i < cells.length; i++) this.claw.push({ kind: 'block', material: m });
    this.look(at, w);
    this.bringOut(cells.length);
    return true;
  }

  private fetchOre(): boolean {
    const q = this.request;
    if (q && q.item.kind !== 'ore') return this.done(), true;
    let n = 0;
    if (q) for (; n < Math.min(Y.tray, q.left); n++) {
      const i = this.bin.stacks.findIndex((s) => same(s.item as OrderItem, q.item));
      if (i < 0) break;
      const slot = (this.bin.stacks[i].item as { slot: number }).slot;
      this.claw.push({ kind: 'ore', slot, material: 0, tonnes: this.bin.takeAt(i, 1) / 1000 });
    }
    if (this.bin.empty()) this.binBay = -1;
    this.bringOut(n);
    return true;
  }

  private bringOut(n: number): void {
    const q = this.request;
    if (n) this.forBuilder = !!q?.builder;
    if (q) {
      q.left -= n;
      if (q.left <= 0 || n === 0) this.request = null;
    }
    this.dirty = true;
    if (!this.claw.length) return this.done();
    this.bringing = true;
    this.toTray(1.15, () => {
      if (this.tray.some((t) => t.out)) return false;
      for (const item of this.claw.splice(0)) this.tray.push({ item, out: true, ...(this.forBuilder ? { builder: true } : {}) });
      this.bringing = false;
      this.dirty = true;
      this.done();
      return true;
    });
  }

  /** Whether the load, lowered to a leg's height, would come down on someone. */
  private under(l: Leg, w: YardWorld): boolean {
    if (l.h >= this.h - 1e-9) return false;
    const crane = this.spec.crane, x = (crane ? l.a : Math.sin(l.a) * l.r) + 0.5, z = (crane ? l.r : Math.cos(l.a) * l.r) + 0.5;
    return w.body(x - 1.5, l.h - 1, z - 1.5, x + 1.5, this.h, z + 1.5);
  }

  /** Whether someone stands on the rails where the bridge's legs are, or just ahead of them as they roll. */
  private onRails(l: Leg, w: YardWorld): boolean {
    const d = l.r - this.r, go = Math.sign(d) * Math.min(Math.abs(d), Y.crane.look * this.speed);
    if (!this.spec.crane || Math.abs(d) < 1e-6) return false;
    const z0 = this.r + Math.min(0, go) - LEG.z + 0.5, z1 = this.r + Math.max(0, go) + LEG.z + 0.5, h = this.spec.half;
    return [-h, h].some((x) => w.body(x + 0.5 - LEG.x, 0, z0, x + 0.5 + LEG.x, this.spec.guard, z1));
  }

  /** S the claw takes over a leg's moves, all three at once. */
  private timeFor(da: number, dr: number, dh: number): number {
    const C = Y.crane;
    return this.spec.crane ? Math.max(Math.abs(da) / C.trolley, Math.abs(dr) / C.bridge, Math.abs(dh) / C.hoist)
      : Math.max(Math.abs(da) / Y.slew, Math.abs(dr) / Y.rise, Math.abs(dh) / Y.rise);
  }

  /** Moves on by dt seconds. `on`: switched on; `powered`: its network gives it what it draws. */
  step(dt: number, w: YardWorld, on: boolean, powered: boolean): void {
    const crane = this.spec.crane, home = this.spec.home;
    if (!crane) {
      // Over every tower, and over wherever the claw is and is going.
      let need = Math.max(this.safe(), this.h);
      for (const l of this.path) need = Math.max(need, l.h);
      const goal = Math.max(Y.mastLeast, need + Y.shoulder + 0.5);
      const grows = Y.mastGrows * this.speed * dt;
      this.mast += Math.max(-grows, Math.min(grows, goal - this.mast));
    }
    if (!w.ready()) {
      this.doing = 'far';
      return;
    }
    if (!this.scanned) {
      this.look(this.read++, w);
      this.doing = 'far';
      if (this.read < this.looks.length) return;
      // A crane never leaves its pad.
      this.rim = crane ? 0 : Math.min(this.spec.high, w.rim());
      this.scanned = true;
    }
    this.since += dt;
    this.held = this.sending ? this.held + dt : 0;
    this.sinceScan += dt;
    if (this.sinceScan >= Y.scanEvery) {
      this.sinceScan = 0;
      this.scanAt = (this.scanAt + 1) % this.looks.length;
      this.look(this.scanAt, w);
    }
    // Its moves run faster, not its waits.
    let left = dt * this.speed;
    // A bound on the moves in one step, not behaviour.
    for (let k = 0; k < 16; k++) {
      if (!on) {
        this.doing = 'off';
        return;
      }
      if (!this.path.length) {
        const away = Math.abs(this.r - home.r) > 1e-6 || ((crane || this.next) && Math.abs(this.a - home.a) > 1e-6) || (this.next && Math.abs(this.h - Y.rest) > 1e-6);
        // In a storm a crane waits over its tray, an arm folded.
        if (w.windy() && crane) {
          if (!away) {
            this.doing = 'storm';
            return;
          }
          this.home();
        } else if (w.windy()) {
          if (Math.abs(this.r - FOLD.r) < 1e-6) {
            this.doing = 'storm';
            return;
          }
          // Not from over a tower it just worked on.
          if (this.next && away) this.home();
          else this.path.push({ a: this.a, r: FOLD.r, h: Math.max(FOLD.h, this.h), act: null, t: 0 });
        } else this.plan(w);
        if (!this.path.length && away && !w.windy()) this.home();
        if (!this.path.length) {
          this.doing = 'idle';
          return;
        }
      }
      if (!powered) {
        this.doing = 'noPower';
        return;
      }
      const l = this.path[0];
      // The next load waits high over the tray while the last one leaves it.
      if (this.bringing && l.act && this.sending) {
        this.doing = 'fetching';
        return;
      }
      // The claw climbs no faster than its mast is tall: the shoulder rides on it.
      if (!crane && l.h > this.h + 1e-9 && l.h + Y.shoulder > this.mast) {
        this.doing = this.request || this.bringing ? 'fetching' : 'stacking';
        return;
      }
      if (this.under(l, w) || this.onRails(l, w)) {
        this.doing = 'body';
        return;
      }
      this.doing = this.request || this.bringing ? 'fetching' : 'stacking';
      let da = l.a - this.a;
      // The short way round; a crane's is metres along its bridge.
      if (!crane && Math.abs(da) > Math.PI) da -= Math.sign(da) * 2 * Math.PI;
      const need = this.timeFor(da, l.r - this.r, l.h - this.h);
      if (need > left) {
        const s = left / need;
        this.a += da * s;
        this.r += (l.r - this.r) * s;
        this.h += (l.h - this.h) * s;
        return;
      }
      left -= need;
      this.a = l.a;
      this.r = l.r;
      this.h = l.h;
      if (l.act) {
        const pause = Y.grip - l.t;
        if (pause > left) {
          l.t += left;
          return;
        }
        left -= Math.max(0, pause);
        l.t = Y.grip;
        // The act plans what follows it, after this leg is gone.
        this.path.shift();
        if (!l.act(w)) {
          this.path.unshift(l);
          this.doing = 'body';
          return;
        }
      } else this.path.shift();
      if (left <= 0) return;
    }
  }

  /** Empties the tray and the claw, as when it is taken back; what they held. */
  spill(): YardItem[] {
    const out = this.inHand();
    this.tray.length = this.claw.length = this.path.length = 0;
    this.request = null;
    this.bringing = false;
    this.a = this.spec.home.a;
    this.r = this.spec.home.r;
    this.h = Y.rest;
    return out;
  }

  /** The claw's load is saved as on the tray: a load coming out still goes out. */
  toJSON(id: number): YardJSON {
    const tray = [...this.tray, ...this.claw.map((item) => ({ item, out: this.bringing, builder: this.bringing && this.forBuilder }))]
      .map((t) => ({ item: { ...t.item }, out: t.out, ...(t.out && t.builder ? { builder: true as const } : {}) }));
    return { id, tray, bin: this.bin.toJSON(), binBay: this.binBay, mixed: this.mixed, ...(this.request ? { ask: { item: { ...this.request.item }, left: this.request.left, ...(this.request.builder ? { builder: true as const } : {}) } } : {}) };
  }

  /** From a save; throws on anything corrupt. */
  static fromJSON(j: unknown, s: YardSpec = SMALL_YARD): Yard {
    const bad = (): Error => new Error('Yard is corrupt'), o = j as Partial<YardJSON> | null, y = new Yard(s);
    const bay = (v: unknown): number => {
      if (!Number.isInteger(v) || (v as number) < -1 || (v as number) >= s.bays.length) throw bad();
      return v as number;
    };
    if (!o || typeof o !== 'object' || !Array.isArray(o.tray) || o.tray.length > 2 * Y.tray) throw bad();
    for (const t of o.tray as { item?: unknown; out?: unknown; builder?: unknown }[]) {
      const item = yardItemOf(t?.item);
      if (!item || typeof t.out !== 'boolean') throw bad();
      y.tray.push({ item, out: t.out, ...(t.out && t.builder === true ? { builder: true } : {}) });
    }
    const bin = Cargo.fromJSON(o.bin);
    for (const st of bin.stacks) {
      if (st.item.kind !== 'ore') throw bad();
      y.bin.stacks.push(st);
    }
    y.binBay = bay(o.binBay);
    y.mixed = bay(o.mixed);
    if (y.bin.empty() !== y.binBay < 0) throw bad();
    if (o.ask !== undefined) {
      const q = o.ask as Partial<YardRequest> | null, it = q?.item as Partial<{ kind: string; material: number; slot: number }> | undefined;
      const item: OrderItem | null = it?.kind === 'block' && Number.isInteger(it.material) ? { kind: 'block', material: it.material! }
        : it?.kind === 'ore' && Number.isInteger(it.slot) ? { kind: 'ore', slot: it.slot! } : null;
      if (!item || !Number.isInteger(q!.left) || q!.left! < 1) throw bad();
      y.request = { item, left: q!.left!, ...(q!.builder === true ? { builder: true } : {}) };
    }
    return y;
  }
}

/** Kg of an item, for messages and drops. */
export const yardKg = (i: YardItem): number => (i.kind === 'block' ? density(i.material) * 1000 : i.tonnes * 1000);
