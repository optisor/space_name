import { BUILD_KINDS, LEGACY_KINDS, MODULES, STARTER_KIT, isMachineKind, type BuildKind, type MachineKind, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { refund } from './baseCost';
import { BaseShape, hullIn, type ShapeModule } from './baseShape';
import { BuilderUnit, type BuilderJSON } from './builderUnit';
import { Cargo } from './cargo';
import type { Oxygen } from './oxygen';
import type { Solidity } from './player';
import { EMPTY, STEPS, UNKNOWN, cellKey, checkClosed, findEscapeLeak, type Cell, type CellAt, type RoomWorld } from './rooms';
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

/** A module in a base part 1 save (version 1). */
interface ModuleJSONv1 { id: number; kind: string; x: number; y: number; z: number; yaw: number; legs: number[]; paid: unknown; lock?: 'in' | 'out' }
export interface MachineJSON { id: number; kind: MachineKind; x: number; y: number; z: number; yaw: number; legs: number[]; fromKit: boolean }
export interface HatchJSON { id: number; x: number; y: number; z: number; dir: Dir; fromKit: boolean }
export interface BaseJSON {
  v: 2; nextId: number; water: number; oxygen: number; hopper: number; modules: MachineJSON[]; hatches: HatchJSON[];
  kit: Kit; builder: BuilderJSON | null; rooms: { key: string; fill: number }[]; owed: ReturnType<Cargo['toJSON']>;
}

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

/** A hatch's front faces DIRS[dir] (+z, +x, −z, −x); its back the other way. */
export type Dir = 0 | 1 | 2 | 3;
export const DIRS: readonly (readonly [number, number])[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export type Side = 0 | 1;
/** An airlock hatch (base part 1b, 4): two stacked cells, x, y, z the lower one's low corner. */
export interface Hatch { id: number; x: number; y: number; z: number; dir: Dir; fromKit: boolean }
export type NewHatch = Omit<Hatch, 'id'>;
export interface HatchSide { id: number; side: Side }
/** A closed room: its cells (cellKey), volume in m³ (cells), and m³ filled with breathable air. */
export interface Room { key: string; sides: HatchSide[]; cells: ReadonlySet<number>; volume: number; fill: number }
/** Where a hatch with no closed side leaks. */
export interface Leak { hatch: number; cell: Cell }
export type Kit = Record<BuildKind, number>;
/** The room air at the chest (base part 1b, 4). */
export interface RoomAir { room: Room | null; breathable: boolean; refill: boolean }
export const NO_ROOM_AIR: Readonly<RoomAir> = { room: null, breathable: false, refill: false };
/** What the HUD's room line says about a hatch's room (ruling 9). */
export type RoomStatus = { kind: 'sealed' } | { kind: 'filling'; share: number } | { kind: 'empty'; share: number } | { kind: 'leaks'; cell: Cell } | { kind: 'none' };

export const sideKey = (id: number, side: Side): string => `${id}:${side}`;
/** The model's turn for a direction: the frame's +z onto DIRS[dir]. */
export const hatchYaw = (dir: Dir): number => (dir * Math.PI) / 2;
export const isFull = (r: Room): boolean => r.fill >= r.volume - 1e-9;

/** The cell in front of a face (its lower cell's level): where that side's room starts. */
export function front(h: Hatch, side: Side): Cell {
  const [dx, dz] = DIRS[h.dir], s = side === 0 ? 1 : -1;
  return { x: h.x + dx * s, y: h.y, z: h.z + dz * s };
}

/** The middle of a face, 1 m up. */
export function faceCentre(h: Hatch, side: Side): Vec3 {
  const [dx, dz] = DIRS[h.dir], s = side === 0 ? 0.5 : -0.5;
  return { x: h.x + 0.5 + dx * s, y: h.y + 1, z: h.z + 0.5 + dz * s };
}

/** Where your feet go after crossing to a side (base part 1b, 4): hatch.out m out from that face, at the hatch's floor. */
export function beyond(h: Hatch, side: Side): Vec3 {
  const [dx, dz] = DIRS[h.dir], s = side === 0 ? 1 : -1, d = 0.5 + T.base.hatch.out;
  return { x: h.x + 0.5 + dx * s * d, y: h.y, z: h.z + 0.5 + dz * s * d };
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
  /** Placed from the kit (taking it back returns it there); false when placed with free building. */
  fromKit?: boolean;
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
  readonly hatches: Hatch[] = [];
  /** Machines and hatches not yet placed (base part 1b, 1). */
  kit: Kit = { ...STARTER_KIT };
  builder: BuilderUnit | null = null;
  rooms: Room[] = [];
  /** The hatches whose leak the cheap check located; `leakOf` finds the rest on demand. */
  leaks: Leak[] = [];
  /** Base part 1's refund, moved into the hold as it fits (ruling 25). */
  readonly owed = new Cargo(Infinity);
  /** Bumped by every room check: the hatch screens follow it. */
  roomsRevision = 0;
  /** A room check has run since the base was made or loaded; until then `savedFill` stands. */
  checked = false;
  private readonly savedFill = new Map<string, number>();
  /** The last room check's world, and per leaking hatch the leak cell, or the side's start when its fill escaped. */
  private world: RoomWorld | null = null;
  private pending = new Map<number, { cell: Cell } | { start: Cell }>();
  private readonly leakCache = new Map<number, Cell>();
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
    const mod: Module = { id: this.nextId++, kind: m.kind, x: m.x, y: m.y, z: m.z, yaw: m.yaw, legs: [...m.legs], paid: m.paid, fromKit: m.fromKit ?? false };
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

  getHatch(id: number): Hatch | undefined {
    return this.hatches.find((h) => h.id === id);
  }

  addHatch(h: NewHatch): Hatch {
    const out: Hatch = { id: this.nextId++, x: h.x, y: h.y, z: h.z, dir: h.dir, fromKit: h.fromKit };
    this.hatches.push(out);
    this.revision++;
    return out;
  }

  removeHatch(id: number): Hatch | null {
    const i = this.hatches.findIndex((h) => h.id === id);
    if (i < 0) return null;
    const [h] = this.hatches.splice(i, 1);
    this.revision++;
    return h;
  }

  setBuilder(b: BuilderUnit | null): void {
    this.builder = b;
    this.revision++;
  }

  /** Whether a cell is one of a hatch's two. */
  hatchAt(x: number, y: number, z: number): boolean {
    return this.hatches.some((h) => h.x === x && h.z === z && (y === h.y || y === h.y + 1));
  }

  /**
   * Checks every hatch's two sides with the cheap closed test (base part 1b, 4; rulings 7, 8, 27): a side whose front
   * cell is already in a room found joins it. A closed room keeps the fill it had (or its saved fill), held to its
   * volume; an unknown check keeps that side's room as it was. A hatch with no closed side leaks where its first leaking
   * side says: a loose or porous bounding cell is known at once, a fill that escaped is searched by `leakOf` on demand.
   * Returns how many rooms holding air are gone.
   */
  recheck(world: RoomWorld): number {
    const prev = this.rooms;
    const was = (id: number, side: Side) => prev.find((r) => r.sides.some((s) => s.id === id && s.side === side));
    const rooms: Room[] = [], pending = new Map<number, { cell: Cell } | { start: Cell }>();
    // Rooms that already carry an earlier room's key and fill (a split room's other half starts empty), and sides not yet resolved.
    const claimed = new Set<Room['key']>(), unresolved = new Set<string>();
    for (const h of this.hatches) {
      let closed = false, leak: { cell: Cell } | { start: Cell } | null = null;
      for (const side of [0, 1] as const) {
        const start = front(h, side), key = sideKey(h.id, side), k0 = cellKey(start.x, start.y, start.z);
        const shared = rooms.find((r) => r.cells.has(k0));
        if (shared) {
          if (!shared.sides.some((s) => s.id === h.id && s.side === side)) shared.sides.push({ id: h.id, side });
          shared.fill = Math.min(shared.volume, Math.max(shared.fill, this.savedFill.get(key) ?? 0));
          closed = true;
          continue;
        }
        const r = checkClosed(world, start);
        if (r.kind === 'unknown') {
          const old = was(h.id, side);
          if (old) {
            if (!rooms.includes(old)) rooms.push(old);
            claimed.add(old.key);
            closed = true;
          } else unresolved.add(key);
        } else if (r.kind === 'closed') {
          // The first room to claim an old room keeps its key and fill; a half split off it starts empty under its own key.
          const old = was(h.id, side), inherit = old && !claimed.has(old.key) ? old : undefined;
          if (inherit) claimed.add(inherit.key);
          const fill = inherit ? inherit.fill : this.savedFill.get(key) ?? 0;
          rooms.push({ key: inherit?.key ?? key, sides: [{ id: h.id, side }], cells: r.cells, volume: r.volume, fill: Math.min(r.volume, fill) });
          closed = true;
        } else if (r.kind === 'leak') leak ??= { cell: r.leak };
        else if (r.kind === 'open') leak ??= { start };
      }
      if (!closed && leak) pending.set(h.id, leak);
    }
    let lost = 0;
    for (const o of prev) if (o.fill > 0 && !rooms.some((r) => r.key === o.key)) lost++;
    this.rooms = rooms;
    this.world = world;
    this.pending = pending;
    this.leaks = [...pending].flatMap(([hatch, p]) => ('cell' in p ? [{ hatch, cell: p.cell }] : []));
    this.leakCache.clear();
    for (const k of [...this.savedFill.keys()]) if (!unresolved.has(k)) this.savedFill.delete(k);
    this.checked = true;
    this.roomsRevision++;
    return lost;
  }

  /**
   * Where a leaking hatch leaks, or null when it does not (or no check has run). A fill that escaped is searched here,
   * once, and kept until the next recheck: ask only for the hatch whose leak is shown.
   */
  leakOf(h: Hatch): Cell | null {
    const p = this.pending.get(h.id);
    if (!p) return null;
    if ('cell' in p) return p.cell;
    let c = this.leakCache.get(h.id);
    if (!c && this.world) {
      c = findEscapeLeak(this.world, p.start, { x: h.x, y: h.y, z: h.z });
      this.leakCache.set(h.id, c);
    }
    return c ?? null;
  }

  /** The room holding a point (by its cell), or null. */
  roomHere(p: Vec3): Room | null {
    const k = cellKey(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
    return this.rooms.find((r) => r.cells.has(k)) ?? null;
  }

  /**
   * The air at the chest: a full room is breathable whatever the store holds (base part 1b, 4); within refillReach of one of
   * its hatch faces the suit refills.
   */
  roomAir(chest: Vec3): RoomAir {
    const room = this.roomHere(chest);
    if (!room) return NO_ROOM_AIR;
    const breathable = isFull(room);
    const refill = breathable && room.sides.some((s) => {
      const h = this.getHatch(s.id);
      if (!h) return false;
      const c = faceCentre(h, s.side);
      return Math.hypot(chest.x - c.x, chest.y - c.y, chest.z - c.z) <= T.base.room.refillReach;
    });
    return { room, breathable, refill };
  }

  /** The closed room a cell is in or borders (6-connected), or null (ruling 26). */
  bordersRoom(c: Cell): Room | null {
    for (const r of this.rooms) {
      if (r.cells.has(cellKey(c.x, c.y, c.z))) return r;
      for (const [dx, dy, dz] of STEPS) if (r.cells.has(cellKey(c.x + dx, c.y + dy, c.z + dz))) return r;
    }
    return null;
  }

  /** A hatch's room as the HUD tells it (ruling 9). */
  status(h: Hatch): RoomStatus {
    const r = this.rooms.find((o) => o.sides.some((s) => s.id === h.id));
    if (r) {
      if (isFull(r)) return { kind: 'sealed' };
      const share = r.volume > 0 ? r.fill / r.volume : 1;
      return this.oxygen > 0 ? { kind: 'filling', share } : { kind: 'empty', share };
    }
    const cell = this.leakOf(h);
    return cell ? { kind: 'leaks', cell } : { kind: 'none' };
  }

  /** The hatch whose middle is nearest a point, within `within` m, or null. */
  nearestHatch(p: Vec3, within: number): Hatch | null {
    let best: Hatch | null = null, bestD = within;
    for (const h of this.hatches) {
      const d = Math.hypot(p.x - (h.x + 0.5), p.y - (h.y + 1), p.z - (h.z + 0.5));
      if (d <= bestD) [best, bestD] = [h, d];
    }
    return best;
  }

  /** The hatch face E works from: the nearest face middle within hatch.reach of the chest, or null. */
  hatchNear(chest: Vec3): HatchSide | null {
    let best: HatchSide | null = null, bestD: number = T.base.hatch.reach;
    for (const h of this.hatches)
      for (const side of [0, 1] as const) {
        const c = faceCentre(h, side), d = Math.hypot(chest.x - c.x, chest.y - c.y, chest.z - c.z);
        if (d <= bestD) [best, bestD] = [{ id: h.id, side }, d];
      }
    return best;
  }

  /** Moves what is owed into the hold as far as it fits; returns the kg moved. */
  payOwed(hold: Cargo): number {
    if (this.owed.empty()) return 0;
    const before = this.owed.kg();
    this.owed.moveInto(hold, true);
    return before - this.owed.kg();
  }

  /** Fills each closed room from the oxygen store at fillM3PerS, o2PerM3 kg a cubic metre, while there is oxygen. */
  private fillRooms(dt: number): void {
    const R = T.base.room;
    for (const r of this.rooms) {
      if (isFull(r)) continue;
      const want = Math.min(R.fillM3PerS * dt, r.volume - r.fill, this.oxygen / R.o2PerM3);
      if (!(want > 0)) continue;
      r.fill = Math.min(r.volume, r.fill + want);
      this.oxygen = Math.max(0, this.oxygen - want * R.o2PerM3);
    }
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
    this.fillRooms(dt);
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

  /**
   * Draws dt seconds of breath from the oxygen store; false when it could not cover them (it is then empty). In a full
   * room (`inRoom`) the air is the room's: the store pays while it has any, and the answer is true either way, so the
   * suit is never drained there (base part 1b, 4).
   */
  breathe(dt: number, inRoom = false): boolean {
    const kg = dt / BREATH_SECONDS_PER_KG;
    if (this.oxygen >= kg && this.oxygen > 0) {
      this.oxygen -= kg;
      return true;
    }
    this.oxygen = 0;
    return inRoom;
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
    const rooms = this.rooms.filter((r) => r.fill > 0).map((r) => ({ key: r.key, fill: r.fill }));
    for (const [key, fill] of this.savedFill) if (!rooms.some((r) => r.key === key)) rooms.push({ key, fill });
    return {
      v: 2, nextId: this.nextId, water: this.water, oxygen: this.oxygen, hopper: this.hopper,
      // + 0 turns -0 into 0, as JSON does. Base part 1's habitat, corridor and airlock modules are not written (base part 1b, 6).
      modules: this.modules.filter((m) => isMachineKind(m.kind)).map((m) => ({
        id: m.id, kind: m.kind as MachineKind, x: m.x + 0, y: m.y + 0, z: m.z + 0, yaw: m.yaw + 0, legs: [...m.legs], fromKit: !!m.fromKit,
      })),
      hatches: this.hatches.map((h) => ({ id: h.id, x: h.x, y: h.y, z: h.z, dir: h.dir, fromKit: h.fromKit })),
      kit: { ...this.kit },
      builder: this.builder?.toJSON() ?? null,
      rooms,
      owed: this.owed.toJSON(),
    };
  }

  /**
   * Rebuilds a base, checking every field; throws 'Base is corrupt' on anything wrong. A version 1 record (base part 1)
   * loses its habitat, corridor and airlock modules, their cost owed to the hold; its machines stay, as from the kit,
   * and the kit is the starter kit less them (ruling 25).
   */
  static fromJSON(j: unknown): Base {
    const bad = () => new Error('Base is corrupt');
    try {
      const o = j as Record<string, unknown> | null;
      const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
      if (!o || typeof o !== 'object' || (o.v !== 1 && o.v !== 2) || !Array.isArray(o.modules) || !Number.isInteger(o.nextId) || (o.nextId as number) < 1) throw bad();
      const nextId = o.nextId as number;
      // The stores are held to today's tuning (lowered since the save, they are cut down, not refused).
      if (!fin(o.water) || o.water < 0 || !fin(o.oxygen) || o.oxygen < 0 || !fin(o.hopper) || o.hopper < 0) throw bad();
      const b = new Base(), ids = new Set<number>();
      const newId = (v: unknown): number => {
        if (!Number.isInteger(v) || (v as number) < 1 || (v as number) >= nextId || ids.has(v as number)) throw bad();
        ids.add(v as number);
        return v as number;
      };
      const machine = (m: Partial<MachineJSON>, fromKit: boolean): void => {
        if (!isMachineKind(m.kind)) throw bad();
        const id = newId(m.id);
        if (![m.x, m.y, m.z, m.yaw].every(fin)) throw bad();
        if (!Array.isArray(m.legs) || m.legs.length !== 4 || !m.legs.every((l) => fin(l) && l >= 0 && l <= LEG_SANE)) throw bad();
        b.modules.push({ id, kind: m.kind, x: m.x as number, y: m.y as number, z: m.z as number, yaw: m.yaw as number, legs: [...m.legs], paid: new Cargo(Infinity), fromKit });
      };
      if (o.v === 1) {
        for (const m of o.modules as Partial<ModuleJSONv1>[]) {
          if (!m || typeof m !== 'object') throw bad();
          const paid = Cargo.fromJSON(m.paid);
          if (typeof m.kind === 'string' && LEGACY_KINDS.includes(m.kind)) refund(b.owed, paid);
          else if (m.lock !== undefined) throw bad();
          else machine(m as Partial<MachineJSON>, true);
        }
        for (const k of BUILD_KINDS) b.kit[k] = Math.max(0, STARTER_KIT[k] - b.modules.filter((m) => m.kind === k).length);
      } else {
        for (const m of o.modules as Partial<MachineJSON>[]) {
          if (!m || typeof m !== 'object' || typeof m.fromKit !== 'boolean') throw bad();
          machine(m, m.fromKit);
        }
        if (!Array.isArray(o.hatches)) throw bad();
        for (const h of o.hatches as Partial<HatchJSON>[]) {
          if (!h || typeof h !== 'object' || ![h.x, h.y, h.z].every(Number.isInteger) || typeof h.fromKit !== 'boolean') throw bad();
          if (h.dir !== 0 && h.dir !== 1 && h.dir !== 2 && h.dir !== 3) throw bad();
          b.hatches.push({ id: newId(h.id), x: h.x as number, y: h.y as number, z: h.z as number, dir: h.dir, fromKit: h.fromKit });
        }
        const kit = o.kit as Partial<Record<BuildKind, unknown>> | null;
        if (!kit || typeof kit !== 'object') throw bad();
        for (const k of BUILD_KINDS) {
          if (!Number.isInteger(kit[k]) || (kit[k] as number) < 0) throw bad();
          b.kit[k] = kit[k] as number;
        }
        b.builder = o.builder === null ? null : BuilderUnit.fromJSON(o.builder);
        if (!Array.isArray(o.rooms)) throw bad();
        for (const r of o.rooms as { key?: unknown; fill?: unknown }[]) {
          if (!r || typeof r.key !== 'string' || !/^\d+:[01]$/.test(r.key) || !fin(r.fill) || r.fill < 0) throw bad();
          b.savedFill.set(r.key, r.fill);
        }
        refund(b.owed, Cargo.fromJSON(o.owed));
      }
      b.nextId = nextId;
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
    if (this.hatchAt(b.x, b.y, b.z)) return true;
    const u = this.builder;
    if (u) {
      const [w, h, d] = B.builder.size, [lx, lz] = toLocal(u, cx, cz);
      if (cy >= u.y - P.below && cy <= u.y + h + P.above && Math.abs(lx) <= w / 2 + reach && Math.abs(lz) <= d / 2 + reach) return true;
    }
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
    const shapes: ShapeModule[] = this.modules.map((m) => this.shapeOf(m));
    for (const h of this.hatches) shapes.push({ kind: 'hatch', x: h.x + 0.5, y: h.y, z: h.z + 0.5, yaw: hatchYaw(h.dir), open: [] });
    if (this.builder) shapes.push({ kind: 'builder', x: this.builder.x, y: this.builder.y, z: this.builder.z, yaw: this.builder.yaw, open: [] });
    this.shapeNow = new BaseShape(shapes);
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

/** The builder unit's footprint. */
export const builderRect = (u: { x: number; z: number; yaw: number }): Rect =>
  ({ x: u.x, z: u.z, yaw: u.yaw, hx: T.base.builder.size[0] / 2, hz: T.base.builder.size[2] / 2 });
const hatchRect = (h: { x: number; z: number }): Rect => ({ x: h.x + 0.5, z: h.z + 0.5, yaw: 0, hx: 0.5, hz: 0.5 });

/** The grid direction a yaw turns the frame's +z onto (ruling 22: with the view's yaw, the front faces you). */
export const dirFacing = (yaw: number): Dir => ((((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4) as Dir);

/** What placing a hatch needs from the world. */
export interface HatchEnv {
  /** The cells, as rooms read them (hatches answer HATCH_CELL). */
  world: CellAt;
  lander: Vec3;
  bodies: readonly Vec3[];
  short: (kind: BuildKind) => string | null;
}
export interface HatchPlacement { kind: 'hatch'; x: number; y: number; z: number; dir: Dir; why: string | null }

/**
 * Works out a hatch in a cell (base part 1b, 5; ruling 22): within range of the lander; both its cells empty;
 * something under the lower one; clear of the lander's 5 m, machines, the builder and anyone standing; then the kit.
 */
export function planHatch(base: Base, cell: Cell, dir: Dir, env: HatchEnv): HatchPlacement {
  const out: HatchPlacement = { kind: 'hatch', x: cell.x, y: cell.y, z: cell.z, dir, why: null };
  const fail = (why: string): HatchPlacement => {
    out.why = why;
    return out;
  };
  if (Math.hypot(cell.x + 0.5 - env.lander.x, cell.z + 0.5 - env.lander.z) > B.range) return fail('Too far from the lander');
  for (const k of [0, 1]) if (env.world(cell.x, cell.y + k, cell.z) !== EMPTY) return fail('Blocked');
  const below = env.world(cell.x, cell.y - 1, cell.z);
  if (below === UNKNOWN) return fail('Blocked');
  if (below === EMPTY) return fail('Needs ground under it');
  const rect = hatchRect(cell), H = T.base.hatch.size[1];
  if (distToRect(rect, env.lander) < B.landerClear) return fail('Blocked');
  if (base.modules.some((m) => overlap(rect, rectOf(m)))) return fail('Blocked');
  if (base.builder && overlap(rect, builderRect(base.builder))) return fail('Blocked');
  if (env.bodies.some((b) => distToRect(rect, b) < T.onFoot.radius && b.y < cell.y + H && b.y + T.onFoot.height > cell.y)) return fail('Blocked');
  const why = env.short('hatch');
  return why ? fail(why) : out;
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
  short: (kind: BuildKind) => string | null;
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
  if (base.hatches.some((h) => overlap(rect, hatchRect(h)))) return fail('Blocked');
  if (base.builder && overlap(rect, builderRect(base.builder))) return fail('Blocked');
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
  const why = env.short(kind as BuildKind);
  return why ? fail(why) : out;
}

/** Where a ray from o along v meets the box lo..hi (axis-aligned in that frame), within maxT; Infinity when not. */
function rayBox(o: readonly number[], v: readonly number[], lo: readonly number[], hi: readonly number[], maxT: number): number {
  let t0 = 0, t1 = maxT;
  for (let k = 0; k < 3 && t0 <= t1; k++) {
    if (Math.abs(v[k]) < 1e-12) {
      if (o[k] < lo[k] || o[k] > hi[k]) return Infinity;
      continue;
    }
    let a = (lo[k] - o[k]) / v[k], b = (hi[k] - o[k]) / v[k];
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
  }
  return t0 <= t1 ? t0 : Infinity;
}

/** Where a view ray meets a module (its footprint from its legs' feet to its top), or Infinity. */
function moduleT(m: Module, eye: Vec3, dir: Vec3, maxT: number): number {
  const d = MODULES[m.kind], c = Math.cos(m.yaw), s = Math.sin(m.yaw), dx = eye.x - m.x, dz = eye.z - m.z;
  return rayBox([dx * c - dz * s, eye.y - m.y, dx * s + dz * c], [dir.x * c - dir.z * s, dir.y, dir.x * s + dir.z * c],
    [-d.half.x, -Math.max(B.slab, ...m.legs), -d.half.z], [d.half.x, d.height, d.half.z], maxT);
}

/** The module a view ray (unit `dir`) meets first within reach, or null. */
export function pickModule(base: Base, eye: Vec3, dir: Vec3, reach: number): Module | null {
  let best: Module | null = null, bestT = reach;
  for (const m of base.modules) {
    const t = moduleT(m, eye, dir, bestT);
    if (t < bestT) [best, bestT] = [m, t];
  }
  return best;
}

/** A machine or a hatch: what X takes back. */
export type Piece = { kind: 'module'; module: Module } | { kind: 'hatch'; hatch: Hatch };

/** The machine or hatch a view ray meets first within reach, or null. */
export function pickPiece(base: Base, eye: Vec3, dir: Vec3, reach: number): Piece | null {
  let best: Piece | null = null, bestT = reach;
  for (const m of base.modules) {
    const t = moduleT(m, eye, dir, bestT);
    if (t < bestT) [best, bestT] = [{ kind: 'module', module: m }, t];
  }
  for (const h of base.hatches) {
    const t = rayBox([eye.x, eye.y, eye.z], [dir.x, dir.y, dir.z], [h.x, h.y, h.z], [h.x + 1, h.y + 2, h.z + 1], bestT);
    if (t < bestT) [best, bestT] = [{ kind: 'hatch', hatch: h }, t];
  }
  return best;
}

/** Why X may not take a piece back (base part 1b, 5), or null: you are inside a machine, or in a hatch's room. */
export function takeBackRefusal(base: Base, p: Piece, chest: Vec3): string | null {
  if (p.kind === 'module') return removeRefusal(base, p.module.id, chest);
  const r = base.roomHere(chest);
  return r && r.sides.some((s) => s.id === p.hatch.id) ? 'You are in its room' : null;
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
