import { ARM_SPEEDS, NO_ARMS, type ArmSteps } from '../data/prices';
import { TUNING as T } from '../data/tuning';
import { PLACED, placedMaterial, type BlockLookup, type BlockPos } from '../voxel/blocks';
import type { Drop, Drops, Pickup } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { DIRS, NO_POWER, linkBelts, turn, type Base, type Belt, type Module } from './base';
import { BUILDER_KEY, NO_ORDER, NO_TO, OPEN_END, type BeltNet } from './belts';
import { takesIn } from './pieceSettings';
import { isYard, specOf, type YardSpec, type Cell, type Yard, type YardItem, type YardWorld } from './yard';
import { padPart, toWorld, toYard, trayAt } from './yardPlace';

/** The storage yards at work in the world (storage yard design): their belts, their blocks and their power. No Three.js. */

const PLAIN = NO_ARMS();
/** The claim a yard has on a drop in its hands for a moment: clear of the arms' keys. */
const yardKey = (id: number): number => -1000 - id;

/** The yard whose tray the cell (x, y, z) is, a metre up or down allowed as a belt's step is; −1 for none. */
function trayOf(base: Base, x: number, y: number, z: number): number {
  for (const m of base.modules) {
    if (!isYard(m.kind)) continue;
    const c = toYard(m, x, y, z);
    if (Math.abs(c.y) <= 1 && padPart(c.x, c.z, specOf(m)) === 'tray') return m.id;
  }
  return -1;
}

/** The yard a belt metre starts beside the tray of and leads away from; −1 for none. */
const leaves = (base: Base, b: Belt): number => trayOf(base, b.x - DIRS[b.dir][0], b.y, b.z - DIRS[b.dir][1]);
/** The yard whose tray a belt metre touches with a side; −1 for none. */
function beside(base: Base, b: Belt): number {
  const side = trayOf(base, b.x + DIRS[b.dir][1], b.y, b.z + DIRS[b.dir][0]);
  return side >= 0 ? side : trayOf(base, b.x - DIRS[b.dir][1], b.y, b.z - DIRS[b.dir][0]);
}
/**
 * The yard a belt metre feeds, if it is a run's end: the one whose tray it points into, else one whose tray it touches
 * with a side, unless it is a belt out itself; −1 for none.
 */
function feeds(base: Base, b: Belt): number {
  if (b.up) return -1;
  const into = trayOf(base, b.x + DIRS[b.dir][0], b.y, b.z + DIRS[b.dir][1]);
  if (into >= 0 || leaves(base, b) >= 0) return into;
  return beside(base, b);
}
/** A belt metre at a yard's tray: its index among the base's belts, and the yard. */
export interface TrayBelt { i: number; id: number }
const trayBelts = new WeakMap<Base, { rev: number; ins: TrayBelt[]; outs: TrayBelt[] }>();
/**
 * The belts at the yards' trays: the ends that feed one (`feeds`), and the metres things leave by. Those lead away from
 * the tray, or start alongside it and run off elsewhere: a run that starts and ends at the same tray only feeds it. A
 * fork is neither. Worked out again only when the base changes.
 */
export function yardBelts(base: Base): { ins: readonly TrayBelt[]; outs: readonly TrayBelt[] } {
  let f = trayBelts.get(base);
  if (f && f.rev === base.revision) return f;
  f = { rev: base.revision, ins: [], outs: [] };
  trayBelts.set(base, f);
  if (!base.yards.size) return f;
  const belts = base.belts, { next, exits } = linkBelts(belts), fed = new Set(next);
  for (const out of exits.values()) for (const j of out) fed.add(j);
  for (let i = 0; i < belts.length; i++) {
    const b = belts[i];
    if (b.fork) continue;
    if (next[i] < 0) {
      const id = feeds(base, b);
      if (id >= 0) f.ins.push({ i, id });
    }
    const away = leaves(base, b);
    if (away >= 0) f.outs.push({ i, id: away });
    if (away >= 0 || fed.has(i) || b.up) continue;
    const id = beside(base, b);
    if (id < 0) continue;
    let e = i;
    for (let k = 0; k < belts.length && next[e] >= 0; k++) e = next[e];
    if (next[e] >= 0 || belts[e].fork || feeds(base, belts[e]) !== id) f.outs.push({ i, id });
  }
  return f;
}
/** The yard the end at index i of the base's belts feeds; −1 for none. */
export const yardFed = (base: Base, i: number): number => yardBelts(base).ins.find((e) => e.i === i)?.id ?? -1;

/** What the yards need of the world. */
export interface YardGround {
  blocks: BlockLookup;
  /** Whether natural ground is in a cell; null while it is not loaded. */
  natural(x: number, y: number, z: number): boolean | null;
  ready(x: number, z: number): boolean;
  /** The undug ground's height. */
  surface(x: number, z: number): number;
  setLayer(at: readonly BlockPos[], materials: readonly number[]): boolean;
  takeLayer(at: readonly BlockPos[]): boolean;
  /** Feet of you, the mule and the bodies, in the order you, mule, bodies. */
  bodies: readonly Vec3[];
  /** The wind now, as a share of the world's strongest. */
  wind: number;
}

/** M round a body's middle that a load keeps off: the mule's, and anyone's. */
const CLEAR = { mule: 1.4, body: 0.5 } as const;

/** One yard's cells as the arm sees them. Ground never grows, so what each cell holds of it is looked up once. */
export class YardSite implements YardWorld {
  /** By cell: 0 not looked up, 1 ground, 2 none. */
  private readonly ground: Uint8Array;
  private readonly side: number;
  private readonly c = { x: 0, y: 0, z: 0 };
  world: YardGround | null = null;

  constructor(readonly m: Module, readonly spec: YardSpec = specOf(m)) {
    this.side = 2 * spec.half + 1;
    this.ground = new Uint8Array(this.side * (spec.z1 - spec.z0 + 1) * spec.high);
  }

  private get g(): YardGround {
    return this.world!;
  }

  ready(): boolean {
    const s = this.spec, r = s.half + 1, m = this.m, n = Math.ceil((s.z1 - s.z0 + 2) / r);
    for (let x = -r; x <= r; x += r) for (let i = 0; i <= n; i++) {
      const [ox, oz] = turn(x, s.z0 - 1 + ((s.z1 - s.z0 + 2) * i) / n, m.yaw);
      if (!this.g.ready(m.x + ox, m.z + oz)) return false;
    }
    return true;
  }

  material(x: number, y: number, z: number): number {
    const c = toWorld(this.m, x, y, z, this.c);
    return placedMaterial(this.g.blocks.state(c.x, c.y, c.z));
  }

  open(x: number, y: number, z: number): boolean {
    const s = this.spec;
    if (y < 0 || y >= s.high) return y >= s.high;
    const c = toWorld(this.m, x, y, z, this.c), st = this.g.blocks.state(c.x, c.y, c.z);
    if (st !== 0) return st < PLACED;
    const i = (y * (s.z1 - s.z0 + 1) + z - s.z0) * this.side + x + s.half;
    if (this.ground[i] === 0) {
      const n = this.g.natural(c.x, c.y, c.z);
      if (n === null) return false;
      this.ground[i] = n ? 1 : 2;
    }
    return this.ground[i] === 2;
  }

  private cells(at: readonly Cell[]): BlockPos[] {
    return at.map((p) => toWorld(this.m, p.x, p.y, p.z));
  }

  put(at: readonly Cell[], materials: readonly number[]): boolean {
    return this.g.setLayer(this.cells(at), materials);
  }

  take(at: readonly Cell[]): boolean {
    return this.g.takeLayer(this.cells(at));
  }

  body(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    const m = this.m, c = Math.round(Math.cos(m.yaw)), s = Math.round(Math.sin(m.yaw));
    const list = this.g.bodies;
    for (let i = 0; i < list.length; i++) {
      const b = list[i], r = i === 1 ? CLEAR.mule : CLEAR.body, dx = b.x - m.x, dz = b.z - m.z, y = b.y - m.y;
      const x = dx * c - dz * s + 0.5, z = dx * s + dz * c + 0.5;
      if (x >= x0 - r && x <= x1 + r && z >= z0 - r && z <= z1 + r && y + T.onFoot.height >= y0 && y <= y1) return true;
    }
    return false;
  }

  windy(): boolean {
    return this.g.wind >= T.yard.foldWind;
  }

  rim(): number {
    const m = this.m, half = this.spec.half, r = half + 3;
    let top = 0;
    for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) if (Math.max(Math.abs(x), Math.abs(z)) > half) top = Math.max(top, this.g.surface(m.x + x, m.z + z) - m.y);
    return top;
  }
}

/** A drop as a yard's item. */
export const itemOf = (d: Drop): YardItem => (d.kind === 'block' ? { kind: 'block', material: d.material } : { kind: 'ore', slot: d.slot, material: d.material, tonnes: d.tonnes });
/** An item as a drop holds it. */
export const pickupOf = (i: YardItem): Pickup =>
  i.kind === 'block' ? { kind: 'block', material: i.material, slot: 0, tonnes: 0 } : { kind: 'ore', material: i.material, slot: i.slot, tonnes: i.tonnes };

/** All the base's yards, stepped by the session. */
export class YardWork {
  readonly sites = new Map<number, YardSite>();
  private rev = -1;

  /** Whether a yard has a belt to send by. */
  hasOut(base: Base, id: number): boolean {
    return yardBelts(base).outs.some((o) => o.id === id);
  }

  /** Reads a crane's last n places again, so that what stands there now is known. */
  lookAtEnd(m: Module, y: Yard, n: number): void {
    const s = this.sites.get(m.id);
    if (s?.world && s.spec === y.spec) for (let i = y.spec.bays.length - n; i < y.spec.bays.length; i++) y.emptyFrom(i, s);
  }

  /** Forgets what it looked up: another visit's world. */
  reset(): void {
    this.sites.clear();
    this.rev = -1;
  }

  private sync(base: Base): void {
    if (this.rev === base.revision) return;
    this.rev = base.revision;
    for (const [id, s] of this.sites) if (base.get(id) !== s.m) this.sites.delete(id);
  }

  /** Moves every yard on by dt seconds, after the belts have moved. Whether anything a save keeps changed. */
  step(dt: number, base: Base, net: BeltNet, drops: Pick<Drops, 'putHeld' | 'take'>, g: YardGround, bought: Readonly<ArmSteps> = PLAIN): boolean {
    this.sync(base);
    if (!base.yards.size) return false;
    let dirty = false;
    for (const m of base.modules) {
      const y = base.yards.get(m.id);
      if (!y) continue;
      let site = this.sites.get(m.id);
      if (site?.spec !== y.spec) this.sites.set(m.id, (site = new YardSite(m, y.spec)));
      site.world = g;
      const mode = base.setting(m.id, 'yard').mode, on = mode !== 'off', belts = yardBelts(base);
      const had = bought[y.spec.crane ? 'railcrane' : 'yardarm'];
      y.speed = ARM_SPEEDS[had.speed];
      y.next = had.next > 0;
      y.step(dt, site, on, base.yardPowered(m.id));
      base.yardWants.set(m.id, on && y.wants && y.doing !== 'far');
      if (takesIn(mode)) this.takeIn(m.id, y, belts.ins, net, drops);
      this.sendOut(m, y, belts.outs, net, drops);
      if (y.dirty) dirty = true;
      y.dirty = false;
    }
    return dirty;
  }

  private takeIn(id: number, y: Yard, ins: readonly TrayBelt[], net: BeltNet, drops: Pick<Drops, 'take'>): void {
    for (const e of ins) {
      if (e.id !== id) continue;
      const d = net.endRider(e.i);
      if (!d) continue;
      const item = itemOf(d);
      if (!y.accepts(item) || !net.release(d, yardKey(id))) continue;
      drops.take(d.id);
      y.give(item);
    }
  }

  private sendOut(m: Module, y: Yard, outs: readonly TrayBelt[], net: BeltNet, drops: Pick<Drops, 'putHeld' | 'take'>): void {
    if (!y.leaving()) return;
    let any = false;
    for (const o of outs) {
      if (o.id !== m.id || !net.isStart(o.i)) continue;
      // What the builder lacks leaves only by a belt that leads there; what you asked for, to a belt's open end if one is that way.
      const feed = y.leavingToBuilder;
      if (feed && net.far(o.i, BUILDER_KEY) < 0) continue;
      const to = feed ? BUILDER_KEY : net.far(o.i, OPEN_END) >= 0 ? OPEN_END : NO_TO;
      any = true;
      const item = y.leaving();
      if (!item || net.taken(o.i)) continue;
      const p = pickupOf(item), key = yardKey(m.id), d = drops.putHeld(p.kind, p.material, p.slot, p.tonnes, trayAt(m), key);
      if (net.accept(d, o.i, key, NO_ORDER, to)) y.sent();
      else drops.take(d.id);
    }
    if (!any) y.keep();
  }
}

/** No belt brings anything: the usual slip is one that stops short of the tray, or runs on past it. */
export const NO_IN = 'No belt ends at the tray';

/** What a yard is doing, for its screen; `warn` lights its lamp amber. `name` names an item. */
export function yardLine(base: Base, id: number, name: (i: { kind: 'block'; material: number } | { kind: 'ore'; slot: number }) => string): { text: string; warn: boolean } {
  const y = base.yards.get(id)!;
  if (base.setting(id, 'yard').mode === 'off') return { text: 'Switched off', warn: false };
  if (y.wants && !base.yardPowered(id)) return { text: base.yardNoPower(id) ?? NO_POWER, warn: true };
  if (y.doing === 'body') return { text: y.spec.crane ? 'Waiting: someone is in its way' : 'Waiting: someone is under the arm', warn: true };
  if (y.doing === 'storm') return { text: y.spec.crane ? 'Parked: too windy' : 'Folded: too windy', warn: true };
  if (y.jammed) return { text: 'The belt out is full', warn: true };
  const o = y.outgoing();
  if (o) return { text: `${y.feeding ? 'For the builder' : 'Sending'}: ${name(o.item)}, ${o.left} left`, warn: false };
  if (y.refused) return { text: `Full: no room for ${name(y.refused)}`, warn: true };
  if (!base.yardPowered(id)) return { text: base.yardNoPower(id) ?? NO_POWER, warn: true };
  if (y.doing === 'stacking') return { text: 'Stacking', warn: false };
  return !yardBelts(base).ins.some((e) => e.id === id) ? { text: NO_IN, warn: true } : { text: 'Waiting for blocks', warn: false };
}
