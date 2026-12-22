import { TUNING as T } from '../data/tuning';
import { PLACED, placedMaterial, type BlockLookup, type BlockPos } from '../voxel/blocks';
import type { Drop, Drops, Pickup } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { DIRS, NO_POWER, linkBelts, type Base, type Belt, type Module } from './base';
import type { BeltNet } from './belts';
import { SMALL_YARD, type Cell, type Yard, type YardItem, type YardWorld } from './yard';
import { padPart, toWorld, toYard, trayAt } from './yardPlace';

/** The storage yards at work in the world (storage yard design): their belts, their blocks and their power. No Three.js. */

/** The claim a yard has on a drop in its hands for a moment: clear of the arms' keys. */
const yardKey = (id: number): number => -1000 - id;

/** The yard whose tray the cell (x, y, z) is, a metre up or down allowed as a belt's step is; −1 for none. */
function trayOf(base: Base, x: number, y: number, z: number): number {
  for (const m of base.modules) {
    if (m.kind !== 'yardarm') continue;
    const c = toYard(m, x, y, z);
    if (Math.abs(c.y) <= 1 && padPart(c.x, c.z) === 'tray') return m.id;
  }
  return -1;
}

/** The yard a belt metre starts beside the tray of and leads away from; −1 for none. */
const leaves = (base: Base, b: Belt): number => trayOf(base, b.x - DIRS[b.dir][0], b.y, b.z - DIRS[b.dir][1]);
/**
 * The yard a belt metre feeds, if it is a run's end: the one whose tray it points into, else one whose tray it touches
 * with a side, unless it is a belt out itself; −1 for none.
 */
function feeds(base: Base, b: Belt): number {
  if (b.up) return -1;
  const into = trayOf(base, b.x + DIRS[b.dir][0], b.y, b.z + DIRS[b.dir][1]);
  if (into >= 0 || leaves(base, b) >= 0) return into;
  const side = trayOf(base, b.x + DIRS[b.dir][1], b.y, b.z + DIRS[b.dir][0]);
  return side >= 0 ? side : trayOf(base, b.x - DIRS[b.dir][1], b.y, b.z - DIRS[b.dir][0]);
}
const fedYards = new WeakMap<Base, { rev: number; ids: Set<number> }>();
/** Whether any belt ends at a yard's tray. Worked out again only when the base changes. */
function isFed(base: Base, id: number): boolean {
  let f = fedYards.get(base);
  if (!f || f.rev !== base.revision) {
    const { next } = linkBelts(base.belts);
    f = { rev: base.revision, ids: new Set(base.belts.filter((_, i) => next[i] < 0).map((b) => feeds(base, b))) };
    fedYards.set(base, f);
  }
  return f.ids.has(id);
}
/** Whether the end at index i of the base's belts feeds a yard. */
export const yardFedBy = (base: Base, i: number): boolean => base.yards.size > 0 && feeds(base, base.belts[i]) >= 0;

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
const HIGH = SMALL_YARD.high, SIDE = 2 * SMALL_YARD.half + 1;

/** One yard's cells as the arm sees them. Ground never grows, so what each cell holds of it is looked up once. */
export class YardSite implements YardWorld {
  /** By cell: 0 not looked up, 1 ground, 2 none. */
  private readonly ground = new Uint8Array(SIDE * SIDE * HIGH);
  private readonly c = { x: 0, y: 0, z: 0 };
  world: YardGround | null = null;

  constructor(readonly m: Module) {}

  private get g(): YardGround {
    return this.world!;
  }

  ready(): boolean {
    const r = SMALL_YARD.half + 1, m = this.m;
    for (let x = -r; x <= r; x += r) for (let z = -r; z <= r; z += r) if (!this.g.ready(m.x + x, m.z + z)) return false;
    return true;
  }

  material(x: number, y: number, z: number): number {
    const c = toWorld(this.m, x, y, z, this.c);
    return placedMaterial(this.g.blocks.state(c.x, c.y, c.z));
  }

  open(x: number, y: number, z: number): boolean {
    if (y < 0 || y >= HIGH) return y >= HIGH;
    const c = toWorld(this.m, x, y, z, this.c), st = this.g.blocks.state(c.x, c.y, c.z);
    if (st !== 0) return st < PLACED;
    const i = (y * SIDE + z + SMALL_YARD.half) * SIDE + x + SMALL_YARD.half;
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
    const m = this.m, r = SMALL_YARD.half + 3;
    let top = 0;
    for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) if (Math.max(Math.abs(x), Math.abs(z)) > SMALL_YARD.half) top = Math.max(top, this.g.surface(m.x + x, m.z + z) - m.y);
    return top;
  }
}

const itemOf = (d: Drop): YardItem => (d.kind === 'block' ? { kind: 'block', material: d.material } : { kind: 'ore', slot: d.slot, material: d.material, tonnes: d.tonnes });
/** An item as a drop holds it. */
export const pickupOf = (i: YardItem): Pickup =>
  i.kind === 'block' ? { kind: 'block', material: i.material, slot: 0, tonnes: 0 } : { kind: 'ore', material: i.material, slot: i.slot, tonnes: i.tonnes };

/** All the base's yards, stepped by the session. */
export class YardWork {
  readonly sites = new Map<number, YardSite>();
  /** Each belt metre feeding a yard or leaving one: its index, and its yard. Worked out again when the base changes. */
  private ins: { i: number; id: number }[] = [];
  private outs: { i: number; id: number }[] = [];
  private rev = -1;

  /** Whether a yard has a belt to send by. */
  hasOut(base: Base, id: number): boolean {
    this.sync(base);
    return this.outs.some((o) => o.id === id);
  }

  /** Forgets what it looked up: another visit's world. */
  reset(): void {
    this.sites.clear();
    this.rev = -1;
  }

  private sync(base: Base): void {
    if (this.rev === base.revision) return;
    this.rev = base.revision;
    this.ins = [];
    this.outs = [];
    for (const [id, s] of this.sites) if (base.get(id) !== s.m) this.sites.delete(id);
    if (!base.yards.size) return;
    base.belts.forEach((b, i) => {
      const f = feeds(base, b), l = leaves(base, b);
      if (f >= 0) this.ins.push({ i, id: f });
      if (l >= 0) this.outs.push({ i, id: l });
    });
  }

  /** Moves every yard on by dt seconds, after the belts have moved. Whether anything a save keeps changed. */
  step(dt: number, base: Base, net: BeltNet, drops: Pick<Drops, 'putHeld' | 'take'>, g: YardGround): boolean {
    this.sync(base);
    if (!base.yards.size) return false;
    let dirty = false;
    for (const m of base.modules) {
      const y = base.yards.get(m.id);
      if (!y) continue;
      let site = this.sites.get(m.id);
      if (!site) this.sites.set(m.id, (site = new YardSite(m)));
      site.world = g;
      const on = base.setting(m.id, 'yard').on;
      y.step(dt, site, on, base.yardPowered(m.id));
      base.yardWants.set(m.id, on && y.wants && y.doing !== 'far');
      this.takeIn(m.id, y, net, drops);
      this.sendOut(m, y, net, drops);
      if (y.dirty) dirty = true;
      y.dirty = false;
    }
    return dirty;
  }

  private takeIn(id: number, y: Yard, net: BeltNet, drops: Pick<Drops, 'take'>): void {
    for (const e of this.ins) {
      if (e.id !== id) continue;
      const d = net.endRider(e.i);
      if (!d) continue;
      const item = itemOf(d);
      if (!y.accepts(item) || !net.release(d, yardKey(id))) continue;
      drops.take(d.id);
      y.give(item);
    }
  }

  private sendOut(m: Module, y: Yard, net: BeltNet, drops: Pick<Drops, 'putHeld' | 'take'>): void {
    if (!y.leaving()) return;
    let any = false;
    for (const o of this.outs) {
      if (o.id !== m.id || !net.isStart(o.i)) continue;
      any = true;
      const item = y.leaving();
      if (!item || net.taken(o.i)) continue;
      const p = pickupOf(item), key = yardKey(m.id), d = drops.putHeld(p.kind, p.material, p.slot, p.tonnes, trayAt(m), key);
      if (net.accept(d, o.i, key)) y.sent();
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
  if (!base.setting(id, 'yard').on) return { text: 'Switched off', warn: false };
  if (y.wants && !base.yardPowered(id)) return { text: base.yardNoPower(id) ?? NO_POWER, warn: true };
  if (y.doing === 'body') return { text: 'Waiting: someone is under the arm', warn: true };
  if (y.doing === 'storm') return { text: 'Folded: too windy', warn: true };
  if (y.jammed) return { text: 'The belt out is full', warn: true };
  const o = y.outgoing();
  if (o) return { text: `Sending ${name(o.item)}: ${o.left} left`, warn: false };
  if (y.refused) return { text: `Full: no room for ${name(y.refused)}`, warn: true };
  if (!base.yardPowered(id)) return { text: base.yardNoPower(id) ?? NO_POWER, warn: true };
  if (y.doing === 'stacking') return { text: 'Stacking', warn: false };
  return !isFed(base, id) ? { text: NO_IN, warn: true } : { text: 'Waiting for blocks', warn: false };
}
