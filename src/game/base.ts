import { MODULES, isModuleKind, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { BaseShape, hullIn, type ShapeModule } from './baseShape';
import { Cargo } from './cargo';
import type { Oxygen } from './oxygen';
import type { Solidity } from './player';
import type { ShipAir } from './shipAir';
import type { BaseScreenState } from './screens';

const B = T.base;
/** Leg lengths come from probed ground: this much past a limit still counts as within it. */
const LEG_TOL = 0.01;
/** M, the longest leg a saved module may have: a sanity bound, not the tuning's legMax, which may change after a save. */
const LEG_SANE = 10;
const EPS = 1e-9;
/** Game seconds of breath in 1 kg of oxygen: a real day's 0.84 kg at the suit's time rate (about 2,143). */
export const BREATH_SECONDS_PER_KG = 86400 / B.breathKgPerDay / B.timeScale;
/** The lander's oxygen reserve when full, breathing-seconds (cockpit design, 4). */
const SHIP_FULL = T.cockpit.o2Refills * T.onFoot.o2Seconds;

/** The sun's height factor (base design, 3): the sine of its elevation from a world look's sunDir, never below 0. */
export function sunHeight(dir: readonly [number, number, number]): number {
  const l = Math.hypot(dir[0], dir[1], dir[2]);
  return l > 0 ? Math.max(0, dir[1] / l) : 0;
}

/** A machine on the wall screen: "Oxygen generator 1", "Splitting water · 3.0 kW". */
export interface Machine { name: string; text: string }
/** What the last network step made and used. */
export interface Network { solarKW: number; usedKW: number; machines: Machine[] }

/** The base's air where the chest is (base design, 4). */
export interface AirHere {
  /** The pressurised module whose room holds it, or null. */
  module: Module | null;
  /** You breathe the base's oxygen: in a group with an airlock, or in an airlock cycled in. */
  breathable: boolean;
  /** In an airlock cycled in: the suit tank refills. */
  refill: boolean;
}
export const NO_AIR: Readonly<AirHere> = { module: null, breathable: false, refill: false };

export interface ModuleJSON {
  id: number; kind: ModuleKind; x: number; y: number; z: number; yaw: number; legs: number[];
  paid: ReturnType<Cargo['toJSON']>;
  /** Airlocks only: one cycling is saved as where it was going. */
  lock?: 'in' | 'out';
}
export interface BaseJSON { v: 1; nextId: number; water: number; oxygen: number; hopper: number; modules: ModuleJSON[] }

/** A module-frame offset turned by yaw into the world, as Three turns an object about y. */
export function turn(x: number, z: number, yaw: number): [number, number] {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [x * c + z * s, -x * s + z * c];
}

/** A world point (x, z) in a module's frame. */
export function toLocal(m: { x: number; z: number; yaw: number }, x: number, z: number): [number, number] {
  const c = Math.cos(m.yaw), s = Math.sin(m.yaw), dx = x - m.x, dz = z - m.z;
  return [dx * c - dz * s, dx * s + dz * c];
}

/** The yaw that turns the frame's +z onto a direction. */
export const heading = (x: number, z: number): number => Math.atan2(x, z);

/** An angle in (−π, π]. */
export function wrap(a: number): number {
  const t = Math.PI * 2;
  let r = a % t;
  if (r <= -Math.PI) r += t;
  else if (r > Math.PI) r -= t;
  return r;
}

/** The legs' corners, as signs of the half extents: −x−z, +x−z, +x+z, −x+z. */
export const CORNERS: readonly (readonly [number, number])[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/** Where a module's four legs stand in the world (x, z), in CORNERS order. */
export function legPoints(kind: ModuleKind, x: number, z: number, yaw: number): [number, number][] {
  const d = MODULES[kind];
  return CORNERS.map(([sx, sz]) => {
    const [ox, oz] = turn(sx * d.half.x * d.legs, sz * d.half.z * d.legs, yaw);
    return [x + ox, z + oz];
  });
}

/** An airlock: open to the outside, cycling in, open to the base, or cycling out (base design, 4). */
export type LockState = 'out' | 'in' | 'toIn' | 'toOut';

export interface Module {
  id: number;
  kind: ModuleKind;
  /** The middle of its walking floor, m. */
  x: number; y: number; z: number;
  yaw: number;
  /** Leg lengths from the floor down to the ground, in CORNERS order, m. */
  legs: number[];
  /** What it cost, given back when it is taken down; empty when it was built free. */
  paid: Cargo;
}
export type NewModule = Omit<Module, 'id'>;

/** A port in the world: `key` is "moduleId:portIndex"; n points out. */
export interface WorldPort { key: string; id: number; index: number; x: number; y: number; z: number; nx: number; nz: number }

/** A pressurised group: modules joined through their ports, and the airlocks among them. */
export interface Group { ids: number[]; airlocks: number[] }

/**
 * The base on one planet (base design): its modules, which ports are joined, the pressurised groups and the
 * modules' collision shapes. Joins, groups and the shape are worked out again only when `revision` changes.
 */
export class Base {
  readonly modules: Module[] = [];
  /** Bumped whenever a module is built or taken down, or a door opens or shuts. */
  revision = 0;
  /** The base's stores, kg (base design, 3). */
  water = 0;
  oxygen = 0;
  /** Water kg left in the item the extractor is melting. */
  hopper = 0;
  /** What the last network step made and used, and each machine's state. */
  network: Network = { solarKW: 0, usedKW: 0, machines: [] };
  private since = 0;
  private nextId = 1;
  private readonly locks = new Map<number, { state: LockState; t: number }>();
  private cache = -1;
  private readonly joined = new Set<string>();
  private links: [number, number][] = [];
  private groupList: Group[] = [];
  private readonly groupOf = new Map<number, Group>();
  private shapeNow = new BaseShape([]);

  get(id: number): Module | undefined {
    return this.modules.find((m) => m.id === id);
  }

  /** Adds a module with a new id; an airlock starts open to the outside. */
  add(m: NewModule): Module {
    const mod: Module = { id: this.nextId++, kind: m.kind, x: m.x, y: m.y, z: m.z, yaw: m.yaw, legs: [...m.legs], paid: m.paid };
    this.modules.push(mod);
    if (mod.kind === 'airlock') this.locks.set(mod.id, { state: 'out', t: 0 });
    this.revision++;
    return mod;
  }

  remove(id: number): Module | null {
    const i = this.modules.findIndex((m) => m.id === id);
    if (i < 0) return null;
    const [m] = this.modules.splice(i, 1);
    this.locks.delete(id);
    this.revision++;
    return m;
  }

  lock(id: number): LockState | null {
    return this.locks.get(id)?.state ?? null;
  }

  /** E at an airlock: starts it cycling the other way (both doors shut meanwhile); false while it cycles, or for no airlock. */
  cycle(id: number): boolean {
    const l = this.locks.get(id);
    if (!l || l.state === 'toIn' || l.state === 'toOut') return false;
    l.state = l.state === 'out' ? 'toIn' : 'toOut';
    l.t = B.cycle;
    this.revision++;
    return true;
  }

  /**
   * Advances the airlocks by dt, and runs the network once for every whole `tick` passed (base design, 3). `sun` is the
   * sun's height factor; `feed` hands the extractor the water in the hold's next ice-bearing item (0 for none).
   */
  step(dt: number, sun: number, feed: () => number): void {
    for (const l of this.locks.values()) {
      if (l.state !== 'toIn' && l.state !== 'toOut') continue;
      l.t -= dt;
      if (l.t > 0) continue;
      l.state = l.state === 'toIn' ? 'in' : 'out';
      l.t = 0;
      this.revision++;
    }
    this.since += dt;
    while (this.since >= B.tick) {
      this.since -= B.tick;
      this.tick(B.tick, sun, feed);
    }
  }

  /** Draws dt seconds of breath from the oxygen store; false when it could not cover them (it is then empty). */
  breathe(dt: number): boolean {
    const kg = dt / BREATH_SECONDS_PER_KG;
    if (this.oxygen >= kg && this.oxygen > 0) {
      this.oxygen -= kg;
      return true;
    }
    this.oxygen = 0;
    return false;
  }

  /** Fills the suit tank from the oxygen store (in an airlock); returns the breathing-seconds moved. */
  refill(tank: Oxygen): number {
    const moved = tank.fill(Math.min(this.oxygen * BREATH_SECONDS_PER_KG, tank.capacity - tank.left));
    this.oxygen = Math.max(0, this.oxygen - moved / BREATH_SECONDS_PER_KG);
    return moved;
  }

  /** Tops up the lander's oxygen reserve from the store (cockpit design, 4); returns the breathing-seconds moved. */
  topUp(ship: ShipAir): number {
    const s = Math.min(Math.max(0, SHIP_FULL - ship.seconds), this.oxygen * BREATH_SECONDS_PER_KG);
    if (s <= 0) return 0;
    ship.seconds = Math.min(SHIP_FULL, ship.seconds + s);
    this.oxygen = Math.max(0, this.oxygen - s / BREATH_SECONDS_PER_KG);
    return s;
  }

  /** What the habitat's wall screen shows: the last network step and the stores. */
  screenState(sun: number): BaseScreenState {
    const n = this.network;
    return {
      solarKW: n.solarKW, usedKW: n.usedKW, sun, waterKg: this.water, waterMaxKg: B.waterMaxKg,
      oxygenKg: this.oxygen, oxygenMaxKg: B.oxygenMaxKg, machines: n.machines,
    };
  }

  /** The base's air at the chest. */
  air(chest: Vec3): AirHere {
    const m = this.roomAt(chest);
    if (!m) return NO_AIR;
    if (m.kind === 'airlock') {
      const inside = this.lock(m.id) === 'in';
      return { module: m, breathable: inside, refill: inside };
    }
    return { module: m, breathable: (this.groupOfModule(m.id)?.airlocks.length ?? 0) > 0, refill: false };
  }

  /** The airlock E works on from here: the one you are in, else the nearest with a door within doorReach of the chest. */
  lockNear(chest: Vec3): Module | null {
    const here = this.roomAt(chest);
    if (here?.kind === 'airlock') return here;
    const hz = MODULES.airlock.half.z;
    let best: Module | null = null, bestD: number = B.doorReach;
    for (const m of this.modules) {
      if (m.kind !== 'airlock') continue;
      for (const end of [-1, 1]) {
        const [ox, oz] = turn(0, end * hz, m.yaw);
        const d = Math.hypot(chest.x - (m.x + ox), chest.y - (m.y + 1), chest.z - (m.z + oz));
        if (d <= bestD) {
          bestD = d;
          best = m;
        }
      }
    }
    return best;
  }

  /**
   * Whether feet stand clear of both of an airlock's doorways, so its doors can shut; and the mule's footprint, when
   * given (centre on the ground, its length along its heading).
   */
  doorClear(m: Module, feet: Vec3, mule?: { x: number; y: number; z: number; heading: number }): boolean {
    const r = T.onFoot.radius, hz = MODULES.airlock.half.z, [lx, lz] = toLocal(m, feet.x, feet.z);
    const clearOf = (): boolean => {
      if (Math.abs(lx) > B.door.width / 2 + r) return true;
      if (feet.y > m.y + B.door.height || feet.y + T.onFoot.height < m.y) return true;
      const a = Math.abs(lz);
      return a < hz - B.wall - r || a > hz + r;
    };
    if (!clearOf()) return false;
    if (!mule || mule.y > m.y + B.door.height || mule.y + T.gear.muleBody[1] < m.y) return true;
    const body: Rect = { x: mule.x, z: mule.z, yaw: mule.heading, hx: T.gear.muleWidth / 2, hz: T.gear.muleLength / 2 };
    return [-1, 1].every((end) => {
      const [ox, oz] = turn(0, end * (hz - B.wall / 2), m.yaw);
      return !overlap(body, { x: m.x + ox, z: m.z + oz, yaw: m.yaw, hx: B.door.width / 2, hz: B.wall / 2 }, 0);
    });
  }

  toJSON(): BaseJSON {
    return {
      v: 1, nextId: this.nextId, water: this.water, oxygen: this.oxygen, hopper: this.hopper,
      modules: this.modules.map((m) => {
        const l = this.locks.get(m.id)?.state;
        return {
          id: m.id, kind: m.kind, x: m.x + 0, y: m.y + 0, z: m.z + 0, yaw: m.yaw + 0, legs: [...m.legs], paid: m.paid.toJSON(), // + 0 turns -0 into 0, as JSON does
          ...(l ? { lock: l === 'in' || l === 'toIn' ? ('in' as const) : ('out' as const) } : {}),
        };
      }),
    };
  }

  /** Rebuilds a base, checking every field; throws 'Base is corrupt' on anything wrong. */
  static fromJSON(j: unknown): Base {
    const bad = () => new Error('Base is corrupt');
    try {
      const o = j as Partial<BaseJSON> | null;
      const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
      if (!o || typeof o !== 'object' || o.v !== 1 || !Array.isArray(o.modules) || !Number.isInteger(o.nextId) || (o.nextId as number) < 1) throw bad();
      // The stores are held to today's tuning (lowered since the save, they are cut down, not refused).
      if (!fin(o.water) || o.water < 0) throw bad();
      if (!fin(o.oxygen) || o.oxygen < 0) throw bad();
      if (!fin(o.hopper) || o.hopper < 0) throw bad();
      const b = new Base();
      for (const m of o.modules as Partial<ModuleJSON>[]) {
        if (!m || typeof m !== 'object' || !isModuleKind(m.kind) || !Number.isInteger(m.id)) throw bad();
        const id = m.id as number;
        if (id < 1 || id >= (o.nextId as number) || b.get(id)) throw bad();
        if (![m.x, m.y, m.z, m.yaw].every(fin)) throw bad();
        if (!Array.isArray(m.legs) || m.legs.length !== 4 || !m.legs.every((l) => fin(l) && l >= 0 && l <= LEG_SANE)) throw bad();
        if (m.kind === 'airlock' ? m.lock !== 'in' && m.lock !== 'out' : m.lock !== undefined) throw bad();
        b.modules.push({ id, kind: m.kind, x: m.x as number, y: m.y as number, z: m.z as number, yaw: m.yaw as number, legs: [...m.legs], paid: Cargo.fromJSON(m.paid) });
        if (m.kind === 'airlock') b.locks.set(id, { state: m.lock as 'in' | 'out', t: 0 });
      }
      b.nextId = o.nextId as number;
      b.water = Math.min(o.water, B.waterMaxKg);
      b.oxygen = Math.min(o.oxygen, B.oxygenMaxKg);
      b.hopper = o.hopper;
      b.revision++;
      return b;
    } catch {
      throw bad();
    }
  }

  /** Every port of every pressurised module, in the world. */
  ports(): WorldPort[] {
    const out: WorldPort[] = [];
    for (const m of this.modules) {
      const d = MODULES[m.kind];
      if (!d.pressurised) continue;
      d.ports.forEach((q, i) => {
        const [ox, oz] = turn(q.x, q.z, m.yaw), [nx, nz] = turn(q.nx, q.nz, m.yaw);
        out.push({ key: `${m.id}:${i}`, id: m.id, index: i, x: m.x + ox, y: m.y, z: m.z + oz, nx, nz });
      });
    }
    return out;
  }

  isJoined(key: string): boolean {
    this.refresh();
    return this.joined.has(key);
  }

  freePorts(): WorldPort[] {
    this.refresh();
    return this.ports().filter((p) => !this.joined.has(p.key));
  }

  /** The pressurised groups; with `without`, as they would be with that module taken down. */
  groups(without?: number): Group[] {
    this.refresh();
    return without === undefined ? this.groupList : this.makeGroups(without);
  }

  groupOfModule(id: number): Group | null {
    this.refresh();
    return this.groupOf.get(id) ?? null;
  }

  /**
   * One network step of dt seconds (base design, 3): solar power at the sun's height; the oxygen generator first (up to
   * its kW each), then the water extractor with what is left, fed one item at a time while the water store has room.
   * Machines run timeScale times their real rate.
   */
  private tick(dt: number, sun: number, feed: () => number): void {
    const hours = (dt * B.timeScale) / 3600;
    const n = { solar: 0, generator: 0, extractor: 0 };
    for (const m of this.modules) if (m.kind === 'solar' || m.kind === 'generator' || m.kind === 'extractor') n[m.kind]++;
    const solarKW = n.solar * MODULES.solar.kw * Math.max(0, sun);
    let left = solarKW;
    const splitWant = Math.min(this.water, Math.max(0, (B.oxygenMaxKg - this.oxygen) / B.o2PerWaterKg));
    const genKW = n.generator ? Math.min(left, n.generator * MODULES.generator.kw, (splitWant * B.splitKWhPerKg) / hours) : 0;
    const split = (genKW * hours) / B.splitKWhPerKg;
    this.water = Math.max(0, this.water - split);
    this.oxygen = Math.min(B.oxygenMaxKg, this.oxygen + split * B.o2PerWaterKg);
    left -= genKW;
    const room = Math.max(0, B.waterMaxKg - this.water);
    if (n.extractor && room > EPS && this.hopper <= EPS) this.hopper = Math.max(0, feed());
    const meltWant = Math.min(room, this.hopper);
    const extKW = n.extractor ? Math.min(left, n.extractor * MODULES.extractor.kw, (meltWant * B.meltKWhPerKg) / hours) : 0;
    const melt = (extKW * hours) / B.meltKWhPerKg;
    this.water = Math.min(B.waterMaxKg, this.water + melt);
    this.hopper = Math.max(0, this.hopper - melt);
    const kw = (v: number) => `${v.toFixed(1)} kW`;
    const solarText = solarKW > EPS ? kw(solarKW / Math.max(1, n.solar)) : 'No sun';
    const genText = genKW > EPS ? `Splitting water · ${kw(genKW / n.generator)}`
      : this.oxygen >= B.oxygenMaxKg - EPS ? 'Oxygen store full' : this.water <= EPS ? 'No water' : 'No power';
    const extText = extKW > EPS ? `Melting ice · ${kw(extKW / n.extractor)}`
      : room <= EPS ? 'Water store full' : this.hopper <= EPS ? 'No ice in the hold' : 'No power';
    const count: Partial<Record<ModuleKind, number>> = {};
    const machines: Machine[] = [];
    for (const m of this.modules) {
      const text = m.kind === 'solar' ? solarText : m.kind === 'generator' ? genText : m.kind === 'extractor' ? extText : null;
      if (text === null) continue;
      const i = (count[m.kind] = (count[m.kind] ?? 0) + 1);
      machines.push({ name: `${MODULES[m.kind].name} ${i}`, text });
    }
    this.network = { solarKW, usedKW: genKW + extKW, machines };
  }

  shapeModules(): ShapeModule[] {
    this.refresh();
    return this.modules.map((m) => this.shapeOf(m));
  }

  /** The modules' collision shapes; the same object until the base changes. */
  shape(): BaseShape {
    this.refresh();
    return this.shapeNow;
  }

  /** The pressurised module whose room holds a point (the chest), or null. */
  roomAt(p: Vec3): Module | null {
    const i = this.shape().room(p.x, p.y, p.z);
    return i >= 0 ? this.modules[i] : null;
  }

  /**
   * Whether a 1 m block (by its low corner) is kept whole for a module (base design, 5): within protect.margin of a
   * footprint, from protect.below under the lowest leg's foot to protect.above over the roof.
   */
  protects(b: Vec3): boolean {
    const P = B.protect, cx = b.x + 0.5, cy = b.y + 0.5, cz = b.z + 0.5;
    // However the footprint is turned, a block whose middle is within its half diagonal of the margin touches it.
    const reach = P.margin + Math.SQRT1_2;
    for (const m of this.modules) {
      const d = MODULES[m.kind];
      if (cy < m.y - Math.max(0, ...m.legs) - P.below || cy > m.y + d.height + P.above) continue;
      const [lx, lz] = toLocal(m, cx, cz);
      if (Math.abs(lx) <= d.half.x + reach && Math.abs(lz) <= d.half.z + reach) return true;
    }
    return false;
  }

  private makeGroups(without: number): Group[] {
    const ids = this.modules.filter((m) => MODULES[m.kind].pressurised && m.id !== without).map((m) => m.id);
    const parent = new Map<number, number>(ids.map((id) => [id, id]));
    const root = (id: number): number => {
      let r = id;
      while (parent.get(r) !== r) r = parent.get(r)!;
      return r;
    };
    for (const [a, b] of this.links) if (parent.has(a) && parent.has(b)) parent.set(root(a), root(b));
    const out = new Map<number, Group>();
    for (const id of ids) {
      const r = root(id);
      let g = out.get(r);
      if (!g) out.set(r, (g = { ids: [], airlocks: [] }));
      g.ids.push(id);
      if (this.get(id)?.kind === 'airlock') g.airlocks.push(id);
    }
    return [...out.values()];
  }

  /** The doors: a habitat's and a corridor's open where joined; an airlock's inner when joined and cycled in, outer when out. */
  private shapeOf(m: Module): ShapeModule {
    const j = (i: number) => this.joined.has(`${m.id}:${i}`);
    const lock = this.locks.get(m.id)?.state;
    const open = m.kind === 'airlock' ? [j(0) && lock === 'in', lock === 'out']
      : m.kind === 'habitat' || m.kind === 'corridor' ? [j(0), j(1)] : [];
    return { kind: m.kind, x: m.x, y: m.y, z: m.z, yaw: m.yaw, open };
  }

  private refresh(): void {
    if (this.cache === this.revision) return;
    this.cache = this.revision;
    const ports = this.ports();
    this.joined.clear();
    this.links = [];
    for (let i = 0; i < ports.length; i++) {
      for (let j = i + 1; j < ports.length; j++) {
        const a = ports[i], b = ports[j];
        if (a.id === b.id || Math.abs(a.y - b.y) > B.joinGap || Math.hypot(a.x - b.x, a.z - b.z) > B.joinGap) continue;
        if (a.nx * b.nx + a.nz * b.nz > -0.99) continue;
        this.joined.add(a.key);
        this.joined.add(b.key);
        this.links.push([a.id, b.id]);
      }
    }
    this.groupList = this.makeGroups(-1);
    this.groupOf.clear();
    for (const g of this.groupList) for (const id of g.ids) this.groupOf.set(id, g);
    this.shapeNow = new BaseShape(this.modules.map((m) => this.shapeOf(m)));
  }
}

/** Where a ghost snaps to: its middle, floor and yaw, and the port it joins. */
export interface Snap { x: number; y: number; z: number; yaw: number; port: string }

/**
 * The free port a pressurised ghost joins (base design, 1 and 5): for each free port and each of the ghost's ports,
 * the place that puts the two together facing each other; the free port nearest the aim, within `snap` of the aim.
 */
export function snapTo(base: Base, kind: ModuleKind, x: number, z: number): Snap | null {
  const d = MODULES[kind];
  if (!d.pressurised) return null;
  let best: Snap | null = null, bestD = B.snap + 1e-9;
  for (const p of base.freePorts()) {
    for (const q of d.ports) {
      const yaw = wrap(heading(-p.nx, -p.nz) - heading(q.nx, q.nz));
      const [ox, oz] = turn(q.x, q.z, yaw);
      const cx = p.x - ox, cz = p.z - oz, dist = Math.hypot(p.x - x, p.z - z);
      if (dist < bestD) {
        bestD = dist;
        best = { x: cx, y: p.y, z: cz, yaw, port: p.key };
      }
    }
  }
  return best;
}

/** A footprint: middle, yaw and half extents. */
export interface Rect { x: number; z: number; yaw: number; hx: number; hz: number }

export const rectOf = (m: { kind: ModuleKind; x: number; z: number; yaw: number }): Rect =>
  ({ x: m.x, z: m.z, yaw: m.yaw, hx: MODULES[m.kind].half.x, hz: MODULES[m.kind].half.z });

function project(r: Rect, ax: number, az: number): [number, number] {
  const c = Math.cos(r.yaw), s = Math.sin(r.yaw), mid = r.x * ax + r.z * az;
  const ext = r.hx * Math.abs(c * ax - s * az) + r.hz * Math.abs(s * ax + c * az);
  return [mid - ext, mid + ext];
}

/** Whether two footprints overlap by more than `gap` (separating axes); touching ones do not. */
export function overlap(a: Rect, b: Rect, gap = 0.02): boolean {
  for (const r of [a, b]) {
    const c = Math.cos(r.yaw), s = Math.sin(r.yaw);
    for (const [ax, az] of [[c, -s], [s, c]] as const) {
      const [a0, a1] = project(a, ax, az), [b0, b1] = project(b, ax, az);
      if (a1 <= b0 + gap || b1 <= a0 + gap) return false;
    }
  }
  return true;
}

/** Ground distance from a footprint to a point; 0 inside it. */
export function distToRect(r: Rect, p: { x: number; z: number }): number {
  const [lx, lz] = toLocal(r, p.x, p.z);
  return Math.hypot(Math.max(0, Math.abs(lx) - r.hx), Math.max(0, Math.abs(lz) - r.hz));
}

/**
 * The ground's height under (x, z), looking down from `top` at most `depth`: NaN when `top` is itself in rock (or not
 * loaded), −Infinity when no ground is found.
 */
export function groundBelow(s: Solidity, x: number, z: number, top: number, depth: number): number {
  const solid = (y: number) => !(s(x, y, z) <= 0);
  if (solid(top)) return NaN;
  const step = 0.25;
  for (let y = top - step; y >= top - depth - 1e-9; y -= step) {
    if (!solid(y)) continue;
    let lo = y, hi = y + step;
    for (let k = 0; k < 12; k++) {
      const mid = (lo + hi) / 2;
      if (solid(mid)) lo = mid;
      else hi = mid;
    }
    return hi;
  }
  return -Infinity;
}

/** Where a view ray (unit `dir`) first meets solid within reach, or null (also when the eye is in rock). */
export function aimGround(s: Solidity, eye: Vec3, dir: Vec3, reach: number): Vec3 | null {
  const step = 0.25;
  const hit = (t: number) => !(s(eye.x + dir.x * t, eye.y + dir.y * t, eye.z + dir.z * t) <= 0);
  if (hit(0)) return null;
  for (let t = step; t <= reach + 1e-9; t += step) {
    if (!hit(t)) continue;
    let lo = t - step, hi = t;
    for (let k = 0; k < 10; k++) {
      const mid = (lo + hi) / 2;
      if (hit(mid)) hi = mid;
      else lo = mid;
    }
    return { x: eye.x + dir.x * lo, y: eye.y + dir.y * lo, z: eye.z + dir.z * lo };
  }
  return null;
}

/** What a placement needs from the world: its blocks (without the base), the lander, who stands about, the hold. */
export interface PlaceEnv {
  world: Solidity;
  lander: Vec3;
  /** The player's and the mule's feet: no module is built on them. */
  bodies: readonly Vec3[];
  /** Why the hold cannot pay for a module, or null (also when building is free). */
  short: (kind: ModuleKind) => string | null;
}

/** Where a module would stand and whether it can be built: `why` is null when it can. */
export interface Placement {
  kind: ModuleKind;
  x: number; y: number; z: number;
  yaw: number;
  legs: number[];
  /** The port it joins, or null. */
  snapped: string | null;
  why: string | null;
}

/**
 * Whether ground is in the space a module would take up: probed every `probe` m, and every `probeFine` m just over
 * its floor, where a low bump between the legs would poke through.
 */
function hullBlocked(kind: ModuleKind, x: number, y: number, z: number, yaw: number, world: Solidity): boolean {
  const d = MODULES[kind], c = Math.cos(yaw), s = Math.sin(yaw);
  const layer = (h: number, step: number): boolean => {
    for (let lx = -d.half.x + step / 2; lx < d.half.x; lx += step) {
      for (let lz = -d.half.z + step / 2; lz < d.half.z; lz += step) {
        if (!hullIn(kind, lx, h, lz)) continue;
        if (!(world(x + lx * c + lz * s, y + h, z - lx * s + lz * c) <= 0)) return true;
      }
    }
    return false;
  };
  if (layer(B.probeFloor, B.probeFine)) return true;
  for (let h = B.probe / 2; h < d.height; h += B.probe) if (layer(h, B.probe)) return true;
  return false;
}

/**
 * Works out a ghost (base design, 1 and 5): snapped to a port near the aim, or where aimed and turned by `yaw`; legs
 * from the ground under its four legs and middle. Reasons, the first found: too far from the lander; blocked by a
 * module, the lander, the player or the mule; ground missing, or in rock at the probe's top (too steep unless snapped, then blocked);
 * ground too high under a snapped floor (blocked) or too low (too steep); ground in its room (blocked); the hold.
 */
export function plan(base: Base, kind: ModuleKind, aim: Vec3, yaw: number, env: PlaceEnv): Placement {
  const snap = snapTo(base, kind, aim.x, aim.z);
  const out: Placement = {
    kind, x: snap?.x ?? aim.x, y: snap?.y ?? aim.y, z: snap?.z ?? aim.z, yaw: snap?.yaw ?? wrap(yaw),
    legs: [0, 0, 0, 0], snapped: snap?.port ?? null, why: null,
  };
  const fail = (why: string): Placement => {
    out.why = why;
    return out;
  };
  if (Math.hypot(out.x - env.lander.x, out.z - env.lander.z) > B.range) return fail('Too far from the lander');
  const rect = rectOf(out);
  if (base.modules.some((m) => overlap(rect, rectOf(m)))) return fail('Blocked');
  if (distToRect(rect, env.lander) < B.landerClear) return fail('Blocked');
  if (env.bodies.some((b) => distToRect(rect, b) < T.onFoot.radius)) return fail('Blocked');
  const top = out.y + B.legMax + 1;
  const points: [number, number][] = [...legPoints(kind, out.x, out.z, out.yaw), [out.x, out.z]];
  const ground = points.map(([x, z]) => groundBelow(env.world, x, z, top, B.groundDepth));
  // Unsnapped, ground that starts in rock at a leg or has none under it is a hillside.
  if (!snap && ground.some((g) => Number.isNaN(g) || g === -Infinity)) return fail('Too steep');
  if (ground.some(Number.isNaN)) return fail('Blocked');
  if (ground.some((g) => g === -Infinity)) return fail('Too steep');
  if (!snap) out.y = Math.max(...ground) + B.legMin;
  const y = out.y;
  out.legs = ground.slice(0, 4).map((g) => y - g);
  if (ground.some((g) => y - g < B.legMin - LEG_TOL)) return fail('Blocked');
  if (ground.some((g) => y - g > B.legMax + LEG_TOL)) return fail('Too steep');
  if (hullBlocked(kind, out.x, y, out.z, out.yaw, env.world)) return fail('Blocked');
  const why = env.short(kind);
  return why ? fail(why) : out;
}

/** The module a view ray (unit `dir`) meets first within reach (its footprint from its legs' feet to its top), or null. */
export function pickModule(base: Base, eye: Vec3, dir: Vec3, reach: number): Module | null {
  let best: Module | null = null, bestT = reach;
  for (const m of base.modules) {
    const d = MODULES[m.kind], c = Math.cos(m.yaw), s = Math.sin(m.yaw);
    const dx = eye.x - m.x, dz = eye.z - m.z;
    const o = [dx * c - dz * s, eye.y - m.y, dx * s + dz * c];
    const v = [dir.x * c - dir.z * s, dir.y, dir.x * s + dir.z * c];
    const lo = [-d.half.x, -Math.max(B.slab, ...m.legs), -d.half.z], hi = [d.half.x, d.height, d.half.z];
    let t0 = 0, t1 = bestT;
    for (let k = 0; k < 3 && t0 <= t1; k++) {
      if (Math.abs(v[k]) < 1e-12) {
        if (o[k] < lo[k] || o[k] > hi[k]) t0 = Infinity;
        continue;
      }
      let a = (lo[k] - o[k]) / v[k], b = (hi[k] - o[k]) / v[k];
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
    }
    if (t0 <= t1 && t0 < bestT) {
      bestT = t0;
      best = m;
    }
  }
  return best;
}

/**
 * Why X may not take a module down (base design, 5), or null: you are inside it, or the group you are in would lose
 * its only airlock.
 */
export function removeRefusal(base: Base, id: number, chest: Vec3): string | null {
  const m = base.get(id);
  if (!m) return 'Nothing to take down';
  const d = MODULES[m.kind], [lx, lz] = toLocal(m, chest.x, chest.z);
  if (Math.abs(lx) <= d.half.x && Math.abs(lz) <= d.half.z && chest.y >= m.y - B.slab && chest.y <= m.y + d.height) return 'You are inside it';
  const here = base.roomAt(chest);
  if (!here || !base.groupOfModule(here.id)?.airlocks.length) return null;
  const after = base.groups(id).find((g) => g.ids.includes(here.id));
  return after && after.airlocks.length === 0 ? 'That would leave you without an airlock' : null;
}
