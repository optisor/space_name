import { BUILD_KINDS, LEGACY_KINDS, MODULES, STARTER_KIT, isMachineKind, waterShare, type BuildKind, type MachineKind, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { refund } from './baseCost';
import type { Kit } from '../data/prices';
import type { ShipId } from '../data/ships';
import { BaseShape, extent, hullIn, landerKind, wreckKind, type LanderKind, type ShapeModule } from './baseShape';
import { BuilderUnit, type BuilderJSON } from './builderUnit';
import { BlockCargo, Cargo } from './cargo';
import { ArmInput } from './machineArm';
import { HoldSend, type SendLine } from './holdSend';
import { Orders, type OrdersJSON } from './orders';
import type { Oxygen } from './oxygen';
import type { Solidity } from './player';
import { EMPTY, STEPS, UNKNOWN, cellKey, checkClosed, escapeStart, findEscapeLeak, type Cell, type CellAt, type RoomWorld } from './rooms';
import type { ShipAir } from './shipAir';
import type { BaseScreenState } from './screens';
import { stepPower, type PowerNet, type PowerNode, type PowerUser } from './power';
import { isReactor, newReactor, offerKW, openShare, startRefusal, stepReactor, tankKg, type ReactorKind, type ReactorState } from './reactor';
import { DEFAULTS, RANK, screenKind, settingsFromJSON, settingsJSON, validSetting, withSetting, type PieceSettings, type ScreenKind, type SettingValue, type SettingsOf } from './pieceSettings';
import { liftRoomTop, liftSides, liftTop, type StopOpening } from './lift';
import { SECTION, Yard, isYard, specOf, type YardMachine } from './yard';
import { RAIL, padPart, postAt, sectionCells, toYard, trayAt, wireRooms, yardSocket, type YardAt } from './yardPlace';
import { Launcher, onGrid, skyRefusal } from './launcher';
import { besideOf, groundUnder, snapSlot, solarRows, type RowPanel, type SolarRows } from './solarRows';

const B = T.base;
/** Leg lengths come from probed ground: this much past a limit still counts as within it. */
const LEG_TOL = 0.01;
/** M, the longest leg a saved module may have: a sanity bound, not the tuning's legMax, which may change after a save. */
const LEG_SANE = 10;
/** Cells, the tallest run a saved lift may have: a sanity bound, not the tuning's maxHeight, which may change after a save. */
const LIFT_SANE = 1000;
const EPS = 1e-9;
/** No uranium to feed: the enricher's feed when the caller gives none. */
const NO_FEED = (): number => 0;
/** Kit kinds an older record may leave out. */
const OLD_KIT: readonly BuildKind[] = ['storage', 'belt', 'pole', 'battery', 'lamp', 'polelamp', 'upbelt', 'lift', 'biglift', 'smr', 'bigreactor', 'enricher', 'venttap', 'yardarm', 'fork', 'fuelmaker', 'railcrane', 'rail', 'launcher'];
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
/**
 * The last power step (mines stage 2): each network, the users that got power, the users near no node (lamp and module
 * ids), and the step's flows (equipment screens): kW granted to each user, given (+) or taken (-) by each battery, given
 * by each solar array, and each node's network id.
 */
export interface PowerReport {
  networks: PowerNet[]; on: ReadonlySet<number>; unjoined: number[];
  granted: ReadonlyMap<number, number>; battery: ReadonlyMap<number, number>; solar: ReadonlyMap<number, number>; netOf: ReadonlyMap<number, number>;
}
/** What a machine did in the last power step (equipment screens). */
export type MachineState = 'running' | 'off' | 'noPower' | 'noIce' | 'noWater' | 'waterFull' | 'oxygenFull' | 'noOre' | 'trayFull' | 'noGas' | 'fuelFull' | 'podEmpty' | 'charged';
/** A vent tap's line while the vent under it is broken (procedural decor design, 6). */
export const NO_GAS = 'No gas: the vent is broken';
const MACHINE_KINDS = ['generator', 'extractor', 'enricher', 'venttap', 'fuelmaker', 'launcher'] as const;
const E = T.enricher, FM = T.fuelMaker;

/** A module in a base part 1 save (version 1). */
interface ModuleJSONv1 { id: number; kind: string; x: number; y: number; z: number; yaw: number; legs: number[]; paid: unknown; lock?: 'in' | 'out' }
export interface MachineJSON { id: number; kind: MachineKind; x: number; y: number; z: number; yaw: number; legs: number[]; fromKit: boolean; rails?: boolean[] }
export interface HatchJSON { id: number; x: number; y: number; z: number; dir: Dir; fromKit: boolean }
/**
 * What rides a belt metre: its item as the belt's net saves it (passed through verbatim here), how far along, 0..1, and
 * the order line it is sent for (capsule ordering, 7; left out for none), and where it is sent (material network: `BeltNet`'s
 * `to`; left out for anywhere).
 */
export interface RiderJSON { item: unknown; progress: number; order?: number; to?: number }
/** A copy of a saved rider, its order tag kept only when it has one. */
const riderJSON = (r: RiderJSON): RiderJSON => ({ item: r.item, progress: r.progress, ...(r.order !== undefined ? { order: r.order } : {}), ...(r.to !== undefined ? { to: r.to } : {}) });
// Each piece as saved; + 0 turns -0 into 0, as JSON does.
const moduleJSON = (m: Module): MachineJSON => ({
  id: m.id, kind: m.kind, x: m.x + 0, y: m.y + 0, z: m.z + 0, yaw: m.yaw + 0, legs: [...m.legs], fromKit: !!m.fromKit,
  ...(m.rails?.length ? { rails: [...m.rails] } : {}),
});
const hatchJSON = (h: Hatch): HatchJSON => ({ id: h.id, x: h.x, y: h.y, z: h.z, dir: h.dir, fromKit: h.fromKit });
const beltJSON = (b: Belt): BeltJSON => ({
  id: b.id, x: b.x, y: b.y, z: b.z, dir: b.dir, fromKit: b.fromKit, floor: b.floor, ...(b.up ? { up: true } : {}), ...(b.fork ? { fork: true } : {}),
  ...(b.rider ? { rider: riderJSON(b.rider) } : {}),
});
const poleJSON = (p: Pole): Pole => ({ id: p.id, x: p.x, y: p.y, z: p.z, bracket: p.bracket, fromKit: p.fromKit, face: p.face });
const lampJSON = (l: Lamp): Lamp => ({ id: l.id, kind: l.kind, x: l.x, y: l.y, z: l.z, fromKit: l.fromKit, face: l.face });
const liftJSON = (l: Lift): Lift => ({ id: l.id, x: l.x, z: l.z, y0: l.y0, y1: l.y1, cage: l.cage + 0, fromKit: l.fromKit, size: l.size });
/**
 * A belt metre as saved; `floor` is left out by older records, whose metres rest on their cells' bottoms. `up` is saved
 * (true) only for an upright metre; older records have none.
 */
export interface BeltJSON { id: number; x: number; y: number; z: number; dir: Dir; fromKit: boolean; floor?: number; up?: boolean; fork?: boolean; rider?: RiderJSON }
export interface BaseJSON {
  /** Pieces built for others (contracts design); older records have none. */
  theirs?: number[];
  v: 2; nextId: number; water: number; oxygen: number; hopper: number; modules: MachineJSON[]; hatches: HatchJSON[]; belts?: BeltJSON[];
  kit: Kit; gifts?: boolean; builder: BuilderJSON | null; rooms: { key: string; fill: number }[]; owed: ReturnType<Cargo['toJSON']>;
  iceIn?: ReturnType<Cargo['toJSON']>;
  /** The fuel tray, the hopper's fuel to make and the fuel made in all (reactors design); older records have none. */
  fuel?: { ready: number; hopper: number; made: number };
  /** kg of ship's fuel ready (flight design, part 4); older records have none. */
  shipFuel?: number;
  /** Uranium lumps in the enrichers' arm hopper; older records have none. */
  uraniumIn?: ReturnType<Cargo['toJSON']>;
  stores?: { id: number; cargo: ReturnType<Cargo['toJSON']> }[];
  orders?: OrdersJSON;
  /** What the port's arm is still to send out of the hold (outside cargo screen); left out when nothing. */
  sending?: SendLine[];
  /** Older records have none of these four (mines stage 2). */
  poles?: Pole[];
  lamps?: Lamp[];
  wires?: Wire[];
  charge?: { id: number; kwh: number }[];
  /** Each solar panel's dust, 0 to 1 (day and night design, 7), those with any; older records have none. */
  dust?: { id: number; share: number }[];
  /** Each reactor's fuel kg, core heat °C and SCRAM (reactors design); older records have none: fresh reactors. */
  reactors?: { id: number; fuel: number; heat: number; scram?: boolean }[];
  /** Each storage yard's tray, claw, ore bin and request (storage yard design); older records have none. */
  yards?: unknown[];
  /** Each piece's settings not at their default (equipment screens); left out when all are. */
  settings?: { id: number; s: Record<string, SettingValue> }[];
  /** Base.legacyPower; left out: true when the record has no poles field, else false. */
  legacyPower?: boolean;
  /** Older records have no lifts (mines stage 4); older lifts have no size, and are size 1 (edit and big lift, 4). */
  lifts?: (Omit<Lift, 'size'> & { size?: LiftSize })[];
  /**
   * Written true by records whose lifts are wired at their towers (lift power tower). Left out or false: the lifts no
   * wire ends at are wired once after loading (`Base.wireOldLifts`).
   */
  liftWires?: boolean;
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

/**
 * Where a machine arm's post stands (machine arms design, 2): its foot, from its machine's middle and turn, the foot's
 * height and the post's point in the machine's frame (x, z).
 */
function postFoot(m: { x: number; z: number; yaw: number }, footY: number, post: readonly number[]): Vec3 {
  const [px, pz] = turn(post[0], post[1], m.yaw);
  return { x: m.x + px, y: footY, z: m.z + pz };
}

/** The builder's arm's post: off the builder's +x side, behind its front, on the builder's ground. */
export const builderPost = (u: { x: number; y: number; z: number; yaw: number }): Vec3 => postFoot(u, u.y, B.arm.post.builder);

/** An extractor's arm's post: off its +x side beside the +x −z leg, standing where that leg's foot does. */
export const extractorPost = (m: { x: number; y: number; z: number; yaw: number; legs: readonly number[] }): Vec3 =>
  postFoot(m, m.y - m.legs[1], B.arm.post.extractor);

/** An enricher's arm's post (reactors design): off its +x side, standing where its +x −z leg's foot does. */
export const enricherPost = (m: { x: number; y: number; z: number; yaw: number; legs: readonly number[] }): Vec3 =>
  postFoot(m, m.y - m.legs[1], B.arm.post.enricher);

/** A storage unit's arm's post: off its +x side, standing where its +x −z leg's foot does. */
export const storagePost = (m: { x: number; y: number; z: number; yaw: number; legs: readonly number[] }): Vec3 =>
  postFoot(m, m.y - m.legs[1], B.arm.post.storage);

/** The loading port's arm's post (conveyor belts, 9): off the port's middle in its frame, standing on the port's ground. */
export const portPost = (p: { x: number; y: number; z: number; yaw: number }): Vec3 => postFoot(p, p.y, B.arm.post.port);

/**
 * Whether a storage unit's store has no room for another light block (`fullBelowKg`), counting what rides in and what is
 * lent out: its light turns amber (logistics design, 3).
 */
export const storeFull = (s: ArmInput): boolean => s.put.limitKg - s.inKg() < B.storage.fullBelowKg;

/** Where a machine's arm's post stands: an extractor's, a storage unit's or an enricher's; null for any other kind. */
export function armPost(m: { kind: ModuleKind; x: number; y: number; z: number; yaw: number; legs: readonly number[] }): Vec3 | null {
  return m.kind === 'extractor' ? extractorPost(m) : m.kind === 'storage' ? storagePost(m) : m.kind === 'enricher' ? enricherPost(m) : null;
}

/** A machine arm's post's footprint, from its foot and its machine's turn. */
export const postRect = (foot: { x: number; z: number }, yaw: number): Rect =>
  ({ x: foot.x, z: foot.z, yaw, hx: B.arm.postWidth / 2, hz: B.arm.postWidth / 2 });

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
/**
 * One metre of conveyor belt (conveyor belts, 1): a cell, the direction it carries toward, what rides it now, and its
 * floor: how far up its cell it rests (0..1), the top of the partial ground it was laid on, else 0. It rests at y + floor.
 * An upright metre (`up`, mines stage 3) carries straight up its cell; a column's top metre tips out one cell up and
 * one forward along `dir`. A fork (`fork`, material network) sends each rider on to one of the belts that lead away from it.
 */
export interface Belt { id: number; x: number; y: number; z: number; dir: Dir; fromKit: boolean; floor: number; up?: boolean; fork?: boolean; rider?: RiderJSON }
/** A metre to add: its floor 0 unless given. */
export type NewBelt = Omit<Belt, 'id' | 'rider' | 'floor'> & { floor?: number };
export interface HatchSide { id: number; side: Side }
/** A closed room: its cells (cellKey), volume in m³ (cells), and m³ filled with breathable air. */
export interface Room { key: string; sides: HatchSide[]; cells: ReadonlySet<number>; volume: number; fill: number }
/** Where a hatch with no closed side leaks. */
export interface Leak { hatch: number; cell: Cell }
export type { Kit };
/** A leaking hatch's leak: the cell, known at once, or the start of each side whose fill escaped, searched on demand. */
type Pending = { cell: Cell } | { start: Cell } | { starts: [Cell, Cell] };
/** The room air at the chest (base part 1b, 4). */
export interface RoomAir { room: Room | null; breathable: boolean; refill: boolean }
export const NO_ROOM_AIR: Readonly<RoomAir> = { room: null, breathable: false, refill: false };
/** What the HUD's room line says about a hatch's room (base part 1b, 4). */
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

export interface Module {
  id: number;
  kind: ModuleKind;
  /** The middle of its walking floor, m. */
  x: number; y: number; z: number;
  yaw: number;
  /** Leg lengths from the floor down to the ground, in CORNERS order, m. */
  legs: number[];
  /** Placed from the kit (taking it back returns it there); false when placed with free building. */
  fromKit?: boolean;
  /** A rail crane's sections beyond what it comes with, nearest first: whether each was placed from the kit. */
  rails?: boolean[];
}
export type NewModule = Omit<Module, 'id'>;

/**
 * A power pole (mines stage 2): it takes a cell. A floor pole stands on the block below, its post rising into the cell
 * above; a bracket (no floor below) is fixed to a wall or ceiling, its wire point in its cell's middle.
 */
export interface Pole {
  id: number; x: number; y: number; z: number; bracket: boolean; fromKit: boolean;
  /** The side it is fixed to, an index into MOUNT_SIDES: a bracket's wall; a floor pole's is below (0). */
  face: number;
}
/** A new pole; with no face it is fixed below. */
export type NewPole = Omit<Pole, 'id' | 'face'> & { face?: number };
export type LampKind = 'lamp' | 'polelamp';
/**
 * A wall lamp in a cell, fixed to the side `face` (an index into MOUNT_SIDES), or a pole lamp standing in its cell on
 * the floor below (face 0) and taking the cell above too.
 */
export interface Lamp { id: number; kind: LampKind; x: number; y: number; z: number; fromKit: boolean; face: number }
/** A new lamp; with no face it is fixed below. */
export type NewLamp = Omit<Lamp, 'id' | 'face'> & { face?: number };
/** The sides a pole or lamp can be fixed to, by face index: below, above, −x, +x, −z, +z (the order a wall is looked for in). */
export const MOUNT_SIDES: readonly (readonly [number, number, number])[] = [[0, -1, 0], [0, 1, 0], [-1, 0, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1]];
/** The face index of the first closed neighbour of a cell in MOUNT_SIDES order; -1 when all six are open. */
export function mountSide(open: (ix: number, iy: number, iz: number) => boolean, x: number, y: number, z: number): number {
  return MOUNT_SIDES.findIndex(([dx, dy, dz]) => !open(x + dx, y + dy, z + dz));
}
/** The cell a pole or lamp is fixed to (a floor pole's or pole lamp's is the block under it). */
export function mountCell(p: Pole | Lamp): Cell {
  const [dx, dy, dz] = MOUNT_SIDES[p.face] ?? MOUNT_SIDES[0];
  return { x: p.x + dx, y: p.y + dy, z: p.z + dz };
}
const sameCell = (a: Cell, b: Vec3): boolean => a.x === b.x && a.y === b.y && a.z === b.z;
const validFace = (f: unknown): f is number => Number.isInteger(f) && (f as number) >= 0 && (f as number) < MOUNT_SIDES.length;
/**
 * A lift (mines stage 4): a column of cells at (x, z) from its bottom cell y0, where the cage floor rests on the floor
 * below, up to its top cell y1, whose floor is flush with the ground beside the shaft's mouth; the run takes the cells
 * over y1 the cage reaches into there too, up to `liftTop`. `cage` is the cage floor's height, m. `size`: its footprint
 * is size × size cells from (x, z) up x and z, 1 for the lift and 2 for the big lift (edit and big lift, 4).
 */
export interface Lift { id: number; x: number; z: number; y0: number; y1: number; cage: number; fromKit: boolean; size: LiftSize }
/** A lift's footprint, cells a side: 1 for the lift, 2 for the big lift. */
export type LiftSize = 1 | 2;
/** A new lift: its cage at the bottom and its size 1 unless given. */
export type NewLift = Omit<Lift, 'id' | 'cage' | 'size'> & { cage?: number; size?: LiftSize };
/** A lift's build kind: 'biglift' for size 2. */
export const liftKind = (l: { size?: number }): 'lift' | 'biglift' => (l.size === 2 ? 'biglift' : 'lift');
/** Whether a column (x, z) is in a lift's footprint. */
export const inFootprint = (l: { x: number; z: number; size?: number }, x: number, z: number): boolean => {
  const s = l.size ?? 1;
  return x >= l.x && x < l.x + s && z >= l.z && z < l.z + s;
};
/** A refusal: the piece would take a lift's cell (mines stage 4). */
export const LIFT_HERE = 'The lift runs there';
/** A refusal: the lift's bottom cell holds partial ground too low to stand the cage on. */
export const LIFT_UNEVEN = 'Not level: dig the floor clear first';
/** A wire between two nodes: a node is a pole's id, a source's (solar array or battery) module id, or a lift's id. */
export interface Wire { a: number; b: number }
/** In a planned wire, the piece being planned, which has no id yet: `Base.build` puts the new id in its place. */
export const NEW_NODE = 0;
/** Whether a machine is a power source, wired at its access point: a solar array, a battery, a reactor. */
export const isSource = (kind: ModuleKind): boolean => kind === 'solar' || kind === 'battery' || isReactor(kind);
/** Whether a machine takes wires itself, as a node: a power source, or a storage yard at its control post. */
export const isWired = (kind: ModuleKind): boolean => isSource(kind) || isYard(kind);
/** How many cells up from its own a pole or lamp takes: a floor pole and a pole lamp take the cell above too. */
const cellsTall = (p: Pole | Lamp): number => (('bracket' in p ? !p.bracket : p.kind === 'polelamp') ? 2 : 1);
/** Whether a pole or lamp would take a cell some pole or lamp of the base already takes. */
function sharesCell(base: Base, p: Pole | Lamp): boolean {
  for (let k = 0; k < cellsTall(p); k++) if (base.powerPieceAt(p.x, p.y + k, p.z)) return true;
  return false;
}

/**
 * The base on one planet (base part 1b): its machines, hatches, builder unit, rooms and stores, and the collision
 * shapes of the pieces. The shape is worked out again only when `revision` changes.
 */
/** A placement of any kind of piece. */
type AnyPlacement = Placement | RailPlacement | HatchPlacement | BeltPlacement | PolePlacement | LampPlacement | LiftPlacement;

/** A map entry taken out, with its place in the map's order. */
export interface Entry<V> { index: number; value: V }

/**
 * A piece lifted out of the base (edit and big lift, 3), with what puts it back exactly: its place in its list, each of
 * its wires with its place in `wires` (ascending), and a storage unit's store or a battery's charge with its place in
 * that map's order.
 */
export interface Moving {
  piece: Piece;
  index: number;
  wires: { index: number; wire: Wire }[];
  store: Entry<ArmInput> | null;
  charge: Entry<number> | null;
  /** A reactor's fuel, heat and SCRAM (reactors design). */
  reactor: Entry<ReactorState> | null;
  /** A storage yard's working; it holds nothing while it moves (the session lets its load go first). */
  yard: Entry<Yard> | null;
  /** A cargo launcher's pod, which goes with it. */
  launcher: Entry<Launcher> | null;
  settings: Entry<PieceSettings> | null;
  /** A lift's power want and whether it had power (Base.liftWants, liftPowered), put back with it; null for any other piece. */
  lift: { wants: boolean | undefined; ready: boolean } | null;
}

/** A piece's id. */
export const pieceId = (p: Piece): number => pieceRecord(p).id;

/** A piece's build kind: a machine's own, an upright metre's 'upbelt', a lamp's own, a bracket's 'pole', a big lift's 'biglift'. */
export function pieceKind(p: Piece): BuildKind {
  return p.kind === 'module' ? (p.section === undefined ? p.module.kind : 'rail') : p.kind === 'belt' ? (p.belt.up ? 'upbelt' : p.belt.fork ? 'fork' : 'belt') : p.kind === 'lamp' ? p.lamp.kind
    : p.kind === 'lift' ? liftKind(p.lift) : p.kind;
}

/** A placement's build kind: as `pieceKind`, an upright metre's 'upbelt', a size 2 lift's 'biglift'. */
export function placementKind(p: AnyPlacement): BuildKind {
  return p.kind === 'belt' && p.up ? 'upbelt' : p.kind === 'belt' && p.fork ? 'fork' : p.kind === 'lift' ? liftKind(p) : p.kind;
}

/** An axis-aligned box in the world. */
export interface Box { min: Vec3; max: Vec3 }

/**
 * The world box round a piece (edit and big lift, 1: the aimed piece's outline), the bounds it is aimed by: a machine's
 * turned footprint from its legs' feet to its top, a hatch's two cells, a belt metre from its cell's bottom to its top,
 * a pole or lamp by the cells it takes (a floor pole to its wire point), a lift's whole run and its power tower. Written into `out` when
 * given (no allocation).
 */
export function pieceBox(_base: Base, p: Piece, out: Box = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } }): Box {
  const { min, max } = out;
  const cell = (x: number, y: number, z: number, tall: number, side = 1): Box => {
    min.x = x; min.y = y; min.z = z;
    max.x = x + side; max.y = y + tall; max.z = z + side;
    return out;
  };
  switch (p.kind) {
    case 'module': {
      if (p.section !== undefined) {
        const r = sectionRect(p.module, p.section), c = Math.abs(Math.cos(r.yaw)), s = Math.abs(Math.sin(r.yaw)), hx = c * r.hx + s * r.hz, hz = s * r.hx + c * r.hz;
        min.x = r.x - hx; min.y = p.module.y; min.z = r.z - hz;
        max.x = r.x + hx; max.y = p.module.y + 2 * RAIL.height; max.z = r.z + hz;
        return out;
      }
      const m = p.module, d = MODULES[m.kind], c = Math.abs(Math.cos(m.yaw)), s = Math.abs(Math.sin(m.yaw));
      const hx = c * d.half.x + s * d.half.z, hz = s * d.half.x + c * d.half.z;
      min.x = m.x - hx; min.y = m.y - Math.max(0, ...m.legs); min.z = m.z - hz;
      max.x = m.x + hx; max.y = m.y + d.height; max.z = m.z + hz;
      return out;
    }
    case 'hatch': return cell(p.hatch.x, p.hatch.y, p.hatch.z, 2);
    case 'belt': { const b = p.belt; return cell(b.x, b.y, b.z, b.floor + (b.up ? 1 : T.belts.height)); }
    case 'pole': return cell(p.pole.x, p.pole.y, p.pole.z, p.pole.bracket ? 1 : T.power.poleHeight);
    case 'lamp': return cell(p.lamp.x, p.lamp.y, p.lamp.z, cellsTall(p.lamp));
    case 'lift': { const l = p.lift; return cell(l.x, l.y0, l.z, liftRoomTop(l) + 1 - l.y0, l.size); }
  }
}

/** A piece's own record. */
function pieceRecord(p: Piece): Module | Hatch | Belt | Pole | Lamp | Lift {
  return p.kind === 'module' ? p.module : p.kind === 'hatch' ? p.hatch : p.kind === 'belt' ? p.belt
    : p.kind === 'pole' ? p.pole : p.kind === 'lamp' ? p.lamp : p.lift;
}

/** Whether a placement is of a piece's own kind: the same machine, an upright metre for an upright one, a lift of its size. */
function sameKind(p: Piece, at: AnyPlacement): boolean {
  return placementKind(at) === pieceKind(p);
}

/** Takes an id's entry out of a map, with its place in the map's order; null when it has none. */
function takeEntry<V>(m: Map<number, V>, id: number): Entry<V> | null {
  let i = 0;
  for (const [k, value] of m) {
    if (k === id) {
      m.delete(id);
      return { index: i, value };
    }
    i++;
  }
  return null;
}

/** Puts an entry back into a map at its place in the map's order. */
function putEntry<V>(m: Map<number, V>, index: number, id: number, value: V): void {
  const all = [...m];
  all.splice(Math.min(index, all.length), 0, [id, value]);
  m.clear();
  for (const [k, v] of all) m.set(k, v);
}

export class Base {
  readonly modules: Module[] = [];
  /** Bumped whenever a piece is built or taken down. */
  revision = 0;
  /** How many cells over each belt metre (by id) its top, with a rider on it, rises into (1 or 2; none: 0), as at `rampsRev`. */
  private ramps = new Map<number, number>();
  private rampsRev = -1;
  /** The base's stores, kg (base design, 3). */
  water = 0;
  oxygen = 0;
  /** Water kg left in the item the extractor is melting. */
  hopper = 0;
  /** Ice the extractors' arms brought, waiting for the hopper (machine arms design, 2): fed before the hold's. */
  iceIn = new ArmInput();
  /** Uranium lumps the enrichers' arms brought, waiting for the hopper (reactors design): fed before the hold's. */
  uraniumIn = new ArmInput();
  /** Fuel kg left to make from the lump being worked; fuel kg waiting in the tray (enricher.trayKg at most); fuel kg made in all. */
  fuelHopper = 0;
  fuelReady = 0;
  fuelMade = 0;
  /** kg of ship's fuel its makers have ready (flight design, part 4). */
  shipFuel = 0;
  /** Each storage unit's store, by module id (storage units design): blocks and ore, up to the unit's limit. */
  readonly stores = new Map<number, ArmInput>();
  /** The order to the hold (logistics design, 5): blocks and ore the storage units send by belt to the loading port. */
  orders = new Orders();
  /** What the port's arm is to put out of the hold onto a belt (outside cargo screen). */
  sending = new HoldSend();
  /** What the last network step made and used, and each machine's state. */
  network: Network = { solarKW: 0, usedKW: 0, machines: [] };
  /** The last power step's networks and who got power (mines stage 2). */
  power: PowerReport = { networks: [], on: new Set(), unjoined: [], granted: new Map(), battery: new Map(), solar: new Map(), netOf: new Map() };
  /** Each machine's state in the last power step (equipment screens). */
  private readonly machineStates = new Map<number, MachineState>();
  /** Whether the vent under a vent tap at (x, z) has gas: set by the session from the decor; true with none. */
  ventGas: (x: number, z: number) => boolean = () => true;
  /** The machines that could run in the last power step: on and below their share of their store. */
  private readonly activeMachines = new Set<number>();
  /** Bumped whenever the set of lit lamps changes, so the lamps' light is pushed only then. */
  powerRevision = 0;
  /** The lamps lit in the last power step. */
  private lit = new Set<number>();
  /** Pieces built for others, which stay (contracts design), by id. */
  readonly theirs = new Set<number>();
  readonly hatches: Hatch[] = [];
  /** The belt metres, in the order they were laid. */
  readonly belts: Belt[] = [];
  /** Power poles, lamps and the wires between nodes (mines stage 2). */
  readonly poles: Pole[] = [];
  readonly lamps: Lamp[] = [];
  readonly wires: Wire[] = [];
  /** Each battery's charge, kWh, by module id. */
  readonly charge = new Map<number, number>();
  /** Each reactor's fuel, heat, SCRAM and radiators' open share, by module id (reactors design). */
  readonly reactors = new Map<number, ReactorState>();
  /** The cargo launchers' pods, by machine id (cargo launcher design). */
  readonly launchers = new Map<number, Launcher>();
  /** Each storage yard's working, by module id (storage yard design). */
  readonly yards = new Map<number, Yard>();
  /** Whether each yard's arm wants power, set by the session as the lifts' are, and the yards that had it, or could. */
  readonly yardWants = new Map<number, boolean>();
  private yardReady = new Set<number>();
  private yardShort = new Set<number>();
  /** Lines for the HUD: a SCRAM, the big reactor's arrival. The session shows them and empties the list. */
  readonly news: string[] = [];
  /**
   * Whether a reactor was placed or moved since its radiators were last looked up over: the session then looks now,
   * not at its next period (lookUpRadiators). Not saved.
   */
  radiatorsDue = false;
  /** S since the radiators were last looked up over (skyStep). Not saved. */
  private sinceSky = Infinity;
  /** What each reactor offers in the current power step, by module id. */
  private readonly reactorOffer = new Map<number, number>();
  /** Each piece's settings by id, only once changed from the defaults. */
  private readonly settingsMap = new Map<number, PieceSettings>();
  /** Bumped by every setting change. */
  settingsRevision = 0;
  /** The lifts (mines stage 4), in the order they were laid. */
  readonly lifts: Lift[] = [];
  /**
   * Whether each lift (by id) wants power: set by the session each frame its cage has a target, read by the power step
   * as the lift's need (power.liftKW while true, nothing otherwise). Not saved.
   */
  readonly liftWants = new Map<number, boolean>();
  /**
   * An old record's lifts (by id) that no wire ended at when it loaded, waiting for `wireOldLifts` (lift power tower).
   * While any wait the record is saved as old (liftWires false), so they still get their wires after a reload.
   */
  readonly oldLifts: number[] = [];
  /** The lifts that had power in the last power step, or would have (joined to a network with a source) wanting none. */
  private liftReady = new Set<number>();
  /** Lifts without power whose network gives some, only not enough (the last power step's PowerResult.short). */
  private liftShort = new Set<number>();
  /**
   * A base loaded from a save made before power lines (no poles in it): its generators and extractors run on all its
   * solar arrays together, wherever they stand, until the first pole is built. Saved.
   */
  legacyPower = false;
  /** Machines and hatches not yet placed (base part 1b, 1). */
  kit: Kit = { ...STARTER_KIT };
  /** What the journey has to build with at any of its bases (ships and money design), set by the game; not saved here. */
  stock: Kit | null = null;
  /** A base from before machines had a price: its big reactor still comes for nothing. */
  gifts = true;
  builder: BuilderUnit | null = null;
  rooms: Room[] = [];
  /** The hatches whose leak the cheap check located; `leakOf` finds the rest on demand. */
  leaks: Leak[] = [];
  /** Base part 1's refund, moved into the hold as it fits (base part 1b, 6). */
  readonly owed = new Cargo(Infinity);
  /** Bumped by every room check: the hatch screens follow it. */
  roomsRevision = 0;
  /** A room check has run since the base was made or loaded; until then `savedFill` stands. */
  checked = false;
  private readonly savedFill = new Map<string, number>();
  /** The last room check's world, and per leaking hatch the leak cell, or the starts of the sides whose fill escaped. */
  private world: RoomWorld | null = null;
  private pending = new Map<number, Pending>();
  private readonly leakCache = new Map<number, Cell>();
  private since = 0;
  private nextId = 1;
  private cache = -1;
  private shapeNow = new BaseShape([]);

  get(id: number): Module | undefined {
    return this.modules.find((m) => m.id === id);
  }

  /** What a machine did in the last power step; 'noPower' for an id never stepped. */
  machineState(id: number): MachineState {
    return this.machineStates.get(id) ?? 'noPower';
  }

  /** Whether a lamp got power in the last power step. */
  lampOn(id: number): boolean {
    return this.power.on.has(id);
  }

  /**
   * Whether a lift had power in the last power step. One wanting none reads as powered when its tower is wired to
   * a network with a source, so its panel can say "No power" before it is asked to move.
   */
  liftPowered(id: number): boolean {
    return this.liftReady.has(id);
  }

  /** Why a lift cannot move now: null with power, "Not enough power" when its network gives too little, else "No power". */
  liftNoPower(id: number): string | null {
    return this.liftReady.has(id) ? null : this.liftShort.has(id) ? NOT_ENOUGH_POWER : NO_POWER;
  }

  /** Whether a storage yard had power in the last power step; one wanting none, whether it could have. */
  yardPowered(id: number): boolean {
    return this.yardReady.has(id);
  }

  /** Why a yard has no power: null when it has. */
  yardNoPower(id: number): string | null {
    return this.yardReady.has(id) ? null : this.yardShort.has(id) ? NOT_ENOUGH_POWER : NO_POWER;
  }

  getLift(id: number): Lift | undefined {
    return this.lifts.find((l) => l.id === id);
  }

  addLift(l: NewLift): Lift {
    const out: Lift = { id: this.nextId++, x: l.x, z: l.z, y0: l.y0, y1: l.y1, cage: l.cage ?? l.y0, fromKit: l.fromKit, size: l.size ?? 1 };
    this.lifts.push(out);
    this.revision++;
    return out;
  }

  private readonly openings = new Map<number, StopOpening>();

  /** A lift's top-stop opening, as the session found it placing the call buttons; not saved, not a base change. */
  setLiftOpening(id: number, o: StopOpening | null): void {
    if (o) this.openings.set(id, o);
    else this.openings.delete(id);
  }

  private readonly spots = new Map<number, StopOpening>();

  /** The floor beside a lift's tower its screen stands over (the highest one to stand on), as the session found it; not saved. */
  setLiftScreenSpot(id: number, o: StopOpening | null): void {
    if (o) this.spots.set(id, o);
    else this.spots.delete(id);
  }

  liftScreenSpot(id: number): StopOpening | null {
    return this.spots.get(id) ?? null;
  }

  liftOpening(id: number): StopOpening | null {
    return this.openings.get(id) ?? null;
  }

  removeLift(id: number): Lift | null {
    const i = this.lifts.findIndex((l) => l.id === id);
    if (i < 0) return null;
    const [l] = this.lifts.splice(i, 1);
    this.dropWires(id);
    this.liftWants.delete(id);
    this.liftReady.delete(id);
    this.openings.delete(id);
    this.spots.delete(id);
    this.settingsMap.delete(id);
    this.revision++;
    return l;
  }

  /**
   * Wires an old record's lifts (`oldLifts`) as a lift built now is wired: `wiresFor` from its tower's socket, past its
   * own run and tower. `ready(x, z)` says whether the world is loaded at a column (left out, it is): a lift waits for a
   * later call until every column of the wireReach square about its socket is (`reachReady`), so no node in reach is
   * refused for rock not yet loaded; one being moved waits too. A lift gone meanwhile is forgotten. Run in order, so a
   * later lift may wire to an earlier one.
   */
  wireOldLifts(env: PowerEnv, ready: (x: number, z: number) => boolean = () => true): void {
    for (let i = 0; i < this.oldLifts.length;) {
      const id = this.oldLifts[i], l = this.getLift(id), mv = this.movingNow?.piece;
      // One picked up to move waits too: put back, it is still unwired; set down, it is gone under this id.
      if ((l && !reachReady(liftSocket(l), ready)) || (mv?.kind === 'lift' && mv.lift.id === id)) {
        i++;
        continue;
      }
      this.oldLifts.splice(i, 1);
      if (!l) continue;
      for (const w of wiresFor(this, liftSocket(l), env, [], l.id)) this.addWire(l.id, w.b);
    }
  }

  /**
   * The lift whose run or tower takes a cell (any column of its footprint, y0 up to `liftRoomTop`: the cage's room and
   * the power tower's), or null.
   */
  liftAt(x: number, y: number, z: number): Lift | null {
    for (const l of this.lifts) if (inFootprint(l, x, z) && y >= l.y0 && y <= liftRoomTop(l)) return l;
    return null;
  }

  /** Adds a machine with a new id. */
  add(m: NewModule): Module {
    const mod: Module = { id: this.nextId++, kind: m.kind, x: m.x, y: m.y, z: m.z, yaw: m.yaw, legs: [...m.legs], fromKit: m.fromKit ?? false, ...(m.rails?.length ? { rails: [...m.rails] } : {}) };
    this.modules.push(mod);
    if (mod.kind === 'storage') this.stores.set(mod.id, new ArmInput(new BlockCargo(B.storage.kg)));
    // A battery starts empty.
    if (mod.kind === 'battery') this.charge.set(mod.id, 0);
    // A reactor starts empty and cold; its radiators are looked up over at once.
    if (isReactor(mod.kind)) {
      this.reactors.set(mod.id, newReactor());
      this.radiatorsDue = true;
    }
    if (isYard(mod.kind)) this.yards.set(mod.id, new Yard(specOf(mod)));
    if (mod.kind === 'launcher') this.launchers.set(mod.id, new Launcher());
    this.revision++;
    return mod;
  }

  /** Lays a rail section to a crane's far end: two more towers. */
  addRail(id: number, fromKit: boolean): void {
    const m = this.get(id);
    if (m?.kind !== 'railcrane' || (m.rails?.length ?? 0) >= T.yard.crane.sections) throw new Error('No crane to lay it to');
    (m.rails ??= []).push(fromKit);
    this.yards.get(id)!.resize(specOf(m));
    this.revision++;
  }

  /** Takes a crane's end section off; whether it had come from the kit. */
  removeRail(id: number): boolean {
    const m = this.get(id), was = m?.rails?.pop();
    if (was === undefined) throw new Error('No section to take off');
    if (!m!.rails!.length) delete m!.rails;
    this.yards.get(id)!.resize(specOf(m!));
    this.revision++;
    return was;
  }

  remove(id: number): Module | null {
    const i = this.modules.findIndex((m) => m.id === id);
    if (i < 0) return null;
    const [m] = this.modules.splice(i, 1);
    this.stores.delete(id);
    this.charge.delete(id);
    this.reactors.delete(id);
    this.yards.delete(id);
    this.launchers.delete(id);
    this.yardWants.delete(id);
    this.settingsMap.delete(id);
    this.dustMap.delete(id);
    this.dropWires(id);
    // What its order lines have not sent is cancelled; what is on its way still counts.
    this.orders.dropUnit(id);
    this.revision++;
    return m;
  }

  /** Dust on each solar panel, 0 to 1 (day and night design, 7), those with any. A panel being moved keeps its own. */
  private readonly dustMap = new Map<number, number>();

  /** A solar panel's dust, 0 (clean) to 1 (covered). */
  dustOf(id: number): number {
    return this.dustMap.get(id) ?? 0;
  }

  /** The mean dust of the panels of the row a panel stands in. */
  rowDust(id: number): number {
    if (this.dustMap.size === 0) return 0;
    const row = this.rows().rows.get(this.rowHead(id));
    if (!row) return this.dustOf(id);
    let sum = 0;
    for (const p of row) sum += this.dustOf(p);
    return sum / row.length;
  }

  /** Dust falls on every panel: `share` of a covering more. */
  settleDust(share: number): void {
    if (!(share > 0)) return;
    for (const m of this.modules) if (m.kind === 'solar') this.dustMap.set(m.id, Math.min(1, this.dustOf(m.id) + share));
  }

  /** Blows `share` of a covering off each panel within `r` m of (x, z): a dust devil passing over. */
  blowDust(x: number, z: number, r: number, share: number): void {
    if (this.dustMap.size === 0 || !(share > 0)) return;
    for (const m of this.modules) {
      if (m.kind === 'solar' && Math.hypot(m.x - x, m.z - z) <= r) this.setDust(m.id, this.dustOf(m.id) - share);
    }
  }

  /** Wipes every panel of a panel's row clean. */
  wipeRow(id: number): void {
    for (const p of this.rows().rows.get(this.rowHead(id)) ?? [id]) this.dustMap.delete(p);
  }

  private setDust(id: number, share: number): void {
    if (share > 0) this.dustMap.set(id, Math.min(1, share));
    else this.dustMap.delete(id);
  }

  private rowsRev = -1;
  private rowsNow: SolarRows = solarRows([]);

  /** The solar rows (solar rows design), worked out again only when `revision` changed. */
  rows(): SolarRows {
    if (this.rowsRev !== this.revision) {
      this.rowsRev = this.revision;
      this.rowsNow = solarRows(this.modules.filter((m) => m.kind === 'solar'));
    }
    return this.rowsNow;
  }

  /** A panel's row head (the lowest id of its row); the id itself for anything else. */
  rowHead(id: number): number {
    return this.rows().head.get(id) ?? id;
  }

  /** A reactor's light (reactors design): 'hot' over workC + 30 °C, 'run' while it offers power, else 'off'. */
  reactorLook(id: number): 'run' | 'hot' | 'off' {
    const s = this.reactors.get(id);
    if (!s) return 'off';
    if (s.heat > T.reactor.workC + 30) return 'hot';
    return (this.reactorOffer.get(id) ?? 0) > 0 ? 'run' : 'off';
  }

  /**
   * Whether a piece shows a status screen: one with a screen kind, but not a solar array that isn't its row's head
   * (solar rows: one screen for the array). Its settings are still kept and saved.
   */
  screenShown(id: number): boolean {
    if (this.screenKindOf(id) === null) return false;
    return this.get(id)?.kind !== 'solar' || this.rowHead(id) === id;
  }

  /** Gives every panel of a solar array's row its head's settings: what a panel joining a row takes (solar rows). */
  private matchRow(id: number): void {
    const rows = this.rows(), head = rows.head.get(id);
    if (head === undefined) return;
    const s = this.settingsMap.get(head);
    for (const p of rows.rows.get(head) ?? []) {
      if (p === head) continue;
      if (s) this.settingsMap.set(p, s);
      else this.settingsMap.delete(p);
    }
    this.settingsRevision++;
  }

  /** The screen kind of a module or lift id, or null for any other id. */
  screenKindOf(id: number): ScreenKind | null {
    const m = this.get(id);
    if (m) return screenKind(m.kind);
    return this.getLift(id) ? 'lift' : null;
  }

  /** The piece's settings: its stored record, else DEFAULTS[kind]; null for an id with no screen kind. */
  settingsOf(id: number): Readonly<PieceSettings> | null {
    const kind = this.screenKindOf(id);
    return kind ? this.settingsMap.get(kind === 'solar' ? this.rowHead(id) : id) ?? DEFAULTS[kind] : null;
  }

  /**
   * Typed: the stored record when it is of `kind`, else DEFAULTS[kind]. No allocation. A solar panel reads its row
   * head's record, so an old save's panels with differing switches still act as their array's one.
   */
  setting<K extends ScreenKind>(id: number, kind: K): Readonly<SettingsOf<K>> {
    const s = this.settingsMap.get(kind === 'solar' ? this.rowHead(id) : id);
    return (s && s.kind === kind ? s : DEFAULTS[kind]) as Readonly<SettingsOf<K>>;
  }

  /**
   * Sets one setting; false (nothing changed) for an id with no screen kind, an unknown key or a bad value, or a
   * reactor's Start while its core is too hot.
   */
  setSetting(id: number, key: string, value: SettingValue): boolean {
    const kind = this.screenKindOf(id);
    if (!kind || !validSetting(kind, key, value)) return false;
    // A reactor's Start (reactors design): refused while its core is too hot; Start or Shut down by hand ends a SCRAM.
    if (kind === 'reactor' && key === 'run') {
      const s = this.reactors.get(id);
      if (s && value === true && startRefusal(s)) return false;
      if (s) s.scram = false;
    }
    const next = withSetting(this.settingsMap.get(id) ?? DEFAULTS[kind], key, value);
    // An array's switch sets every panel of its row (solar rows). Settings records are only ever replaced, so the
    // panels can share one.
    const ids = kind === 'solar' ? this.rows().rows.get(this.rowHead(id)) ?? [id] : [id];
    for (const p of ids) this.settingsMap.set(p, next);
    this.settingsRevision++;
    return true;
  }

  /** A reactor's radiators' open share, from the session's look up (not saved). */
  setRadiators(id: number, open: number): void {
    const s = this.reactors.get(id);
    if (s) s.open = open;
  }

  /**
   * Looks up over every reactor's radiators (openShare in `solid`): the session's, every reactor.skyEvery s and at once
   * when `radiatorsDue`, which it clears.
   */
  lookUpRadiators(solid: Solidity): void {
    this.radiatorsDue = false;
    for (const m of this.modules) if (isReactor(m.kind)) this.setRadiators(m.id, openShare(m as Module & { kind: ReactorKind }, solid));
  }

  /**
   * The session's each step, after the shapes follow the base: looks up over the radiators at once when
   * `radiatorsDue`, else every reactor.skyEvery s. Allocates nothing.
   */
  skyStep(dt: number, solid: Solidity): void {
    this.sinceSky += dt;
    if (!this.radiatorsDue && this.sinceSky < T.reactor.skyEvery) return;
    this.sinceSky = 0;
    this.lookUpRadiators(solid);
  }

  /** Hands each news line to `say` once and empties the list; whether there were any. */
  takeNews(say: (text: string) => void): boolean {
    const n = this.news.length;
    if (n === 0) return false;
    for (let i = 0; i < n; i++) say(this.news[i]);
    this.news.length = 0;
    return true;
  }

  /** Why a reactor's Start is refused now, or null. */
  startRefusal(id: number): string | null {
    const s = this.reactors.get(id);
    return s ? startRefusal(s) : null;
  }

  /** "Small reactor 1": a machine's name numbered within its kind, in base order (as the screens number them). */
  numbered(m: Module): string {
    let n = 0;
    for (const o of this.modules) {
      if (o.kind === m.kind) n++;
      if (o === m) break;
    }
    return `${MODULES[m.kind].name} ${n}`;
  }

  getPole(id: number): Pole | undefined {
    return this.poles.find((p) => p.id === id);
  }

  addPole(p: NewPole): Pole {
    const out: Pole = { id: this.nextId++, x: p.x, y: p.y, z: p.z, bracket: p.bracket, fromKit: p.fromKit, face: p.face ?? 0 };
    this.poles.push(out);
    // The first pole ends an old save's all-in-one power: from now on machines need a node in reach.
    this.legacyPower = false;
    this.revision++;
    return out;
  }

  /** Takes a pole away with its wires. */
  removePole(id: number): Pole | null {
    const i = this.poles.findIndex((p) => p.id === id);
    if (i < 0) return null;
    const [p] = this.poles.splice(i, 1);
    this.dropWires(id);
    this.revision++;
    return p;
  }

  addLamp(l: NewLamp): Lamp {
    const out: Lamp = { id: this.nextId++, kind: l.kind, x: l.x, y: l.y, z: l.z, fromKit: l.fromKit, face: l.face ?? 0 };
    this.lamps.push(out);
    this.revision++;
    return out;
  }

  removeLamp(id: number): Lamp | null {
    const i = this.lamps.findIndex((l) => l.id === id);
    if (i < 0) return null;
    const [l] = this.lamps.splice(i, 1);
    this.revision++;
    return l;
  }

  /** Whether an id names a wire's possible end: a pole, a solar array or battery, a storage yard, or a lift (at its tower's socket). */
  isNode(id: number): boolean {
    if (this.poles.some((p) => p.id === id) || this.lifts.some((l) => l.id === id)) return true;
    const m = this.get(id);
    return !!m && isWired(m.kind);
  }

  /**
   * Adds a wire between two nodes; false (and nothing added) for a missing node, a loop, a wire already there, or with
   * maxWires wires already.
   */
  addWire(a: number, b: number): boolean {
    if (this.wires.length >= T.power.maxWires || a === b || !this.isNode(a) || !this.isNode(b)) return false;
    if (this.wires.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a))) return false;
    this.wires.push({ a, b });
    this.revision++;
    return true;
  }

  /** Takes away every wire ending at a node. */
  private dropWires(id: number): void {
    for (let i = this.wires.length - 1; i >= 0; i--) if (this.wires[i].a === id || this.wires[i].b === id) this.wires.splice(i, 1);
  }

  /** The pole or lamp taking a cell (a floor pole and a pole lamp take the cell above theirs too), or null. */
  powerPieceAt(x: number, y: number, z: number): Pole | Lamp | null {
    for (const p of this.poles) if (p.x === x && p.z === z && y >= p.y && y < p.y + cellsTall(p)) return p;
    for (const l of this.lamps) if (l.x === x && l.z === z && y >= l.y && y < l.y + cellsTall(l)) return l;
    return null;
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

  addBelt(b: NewBelt): Belt {
    const out: Belt = { id: this.nextId++, x: b.x, y: b.y, z: b.z, dir: b.dir, fromKit: b.fromKit, floor: b.floor ?? 0, ...(b.up ? { up: true } : {}), ...(b.fork ? { fork: true } : {}) };
    this.belts.push(out);
    this.revision++;
    return out;
  }

  removeBelt(id: number): Belt | null {
    const i = this.belts.findIndex((b) => b.id === id);
    if (i < 0) return null;
    const [b] = this.belts.splice(i, 1);
    this.revision++;
    return b;
  }

  /** The belt metre in a cell, or null. */
  beltAt(x: number, y: number, z: number): Belt | null {
    return this.belts.find((b) => b.x === x && b.y === y && b.z === z) ?? null;
  }

  /** Whether a cell is where an upright column tips out (mines stage 3): the cell over its top metre, holding no metre. */
  tipsOutAt(x: number, y: number, z: number): boolean {
    return !!this.beltAt(x, y - 1, z)?.up && !this.beltAt(x, y, z);
  }

  /**
   * Whether a belt ramp runs under a cell (conveyor belts, 5): the top of the metre in the cell below, or two below,
   * rises into this cell with a rider on it (`risesAbove`), so a block may not go here. The joint heights are worked out
   * again only when the base changes.
   */
  rampUnder(x: number, y: number, z: number): boolean {
    const b1 = this.beltAt(x, y - 1, z), b2 = this.beltAt(x, y - 2, z);
    if (!b1 && !b2) return false;
    return (!!b1 && this.rampUp(b1) >= 1) || (!!b2 && this.rampUp(b2) >= 2);
  }

  /** How many cells over a belt metre its top, with a rider on it, rises into: 0, 1 or 2 (conveyor belts, 5). */
  rampUp(b: Belt): number {
    if (this.rampsRev !== this.revision) {
      const { e0, e1 } = linkBelts(this.belts);
      this.ramps = new Map();
      this.belts.forEach((t, i) => {
        // An upright metre's own cell holds it; the cell over a column's top is kept by `tipsOutAt`.
        if (t.up) return;
        const up = risesAbove(t, e0[i], e1[i], 2) ? 2 : risesAbove(t, e0[i], e1[i]) ? 1 : 0;
        if (up) this.ramps.set(t.id, up);
      });
      this.rampsRev = this.revision;
    }
    return this.ramps.get(b.id) ?? 0;
  }

  /**
   * Builds a placement (base part 1b, 5): placed from the kit (`fromKit`) it leaves the kit; free building takes nothing.
   * A pole's, source's or lift's planned wires are made, to their nodes still standing.
   */
  build(p: AnyPlacement, fromKit: boolean): void {
    const id = this.place(p, fromKit), kind = placementKind(p);
    // Its own first, then the journey's.
    if (fromKit) (this.kit[kind] > 0 || !this.stock ? this.kit : this.stock)[kind]--;
    if (p.kind === 'solar') this.matchRow(id);
  }

  /** Adds a placement's piece with a new id, and a pole's, source's or lift's planned wires; the kit is left alone. Its id. */
  private place(p: AnyPlacement, fromKit: boolean): number {
    let id: number, wires: Wire[] | undefined;
    if (p.kind === 'rail') {
      this.addRail(p.crane, fromKit);
      return p.crane;
    }
    if (p.kind === 'lift') [id, wires] = [this.addLift({ x: p.x, z: p.z, y0: p.y0, y1: p.y1, fromKit, size: p.size }).id, p.wires];
    else if (p.kind === 'hatch') id = this.addHatch({ x: p.x, y: p.y, z: p.z, dir: p.dir, fromKit }).id;
    else if (p.kind === 'belt') id = this.addBelt({ x: p.x, y: p.y, z: p.z, dir: p.dir, fromKit, floor: p.floor, ...(p.up ? { up: true } : {}), ...(p.fork ? { fork: true } : {}) }).id;
    else if (p.kind === 'pole') [id, wires] = [this.addPole({ x: p.x, y: p.y, z: p.z, bracket: p.bracket, fromKit, face: p.face }).id, p.wires];
    else if ('legs' in p) [id, wires] = [this.add({ kind: p.kind, x: p.x, y: p.y, z: p.z, yaw: p.yaw, legs: p.legs, fromKit, rails: p.rails }).id, p.wires];
    else id = this.addLamp({ kind: p.kind, x: p.x, y: p.y, z: p.z, fromKit, face: p.face }).id;
    if (wires) for (const w of wires) this.addWire(id, w.a === NEW_NODE ? w.b : w.a);
    return id;
  }

  /** The piece being moved (M), out of the base; null when none. */
  get moving(): Moving | null {
    return this.movingNow;
  }
  private movingNow: Moving | null = null;

  /** The list a piece of a kind stands in. */
  private listOf(kind: Piece['kind']): { id: number }[] {
    return kind === 'module' ? this.modules : kind === 'hatch' ? this.hatches : kind === 'belt' ? this.belts
      : kind === 'pole' ? this.poles : kind === 'lamp' ? this.lamps : this.lifts;
  }

  /**
   * Lifts a piece out of the base (edit and big lift, 3): removed from the world (no collision, no placement clash,
   * its wires let go) but kept in `moving` with its place, wires, store and charge. A belt metre: the caller drops its
   * rider first. Throws with a piece already moving or one not on the base.
   */
  pickUp(p: Piece): Moving {
    if (this.movingNow) throw new Error('A piece is already moving');
    const id = pieceId(p), list = this.listOf(p.kind), index = list.findIndex((x) => x.id === id);
    if (index < 0) throw new Error('Not on the base');
    const wires: { index: number; wire: Wire }[] = [];
    this.wires.forEach((w, i) => {
      if (w.a === id || w.b === id) wires.push({ index: i, wire: w });
    });
    const lift = p.kind === 'lift' ? { wants: this.liftWants.get(id), ready: this.liftReady.has(id) } : null;
    const mv: Moving = { piece: p, index, wires, store: takeEntry(this.stores, id), charge: takeEntry(this.charge, id), reactor: takeEntry(this.reactors, id), yard: takeEntry(this.yards, id), launcher: takeEntry(this.launchers, id), settings: takeEntry(this.settingsMap, id), lift };
    list.splice(index, 1);
    this.dropWires(id);
    if (lift) {
      this.liftWants.delete(id);
      this.liftReady.delete(id);
    }
    this.movingNow = mv;
    this.revision++;
    return mv;
  }

  /** Puts the moving piece back exactly where it was, with its old id, wires, store and charge; moving = null. */
  putBack(): void {
    const mv = this.movingNow;
    if (!mv) return;
    this.movingNow = null;
    const p = mv.piece, id = pieceId(p), list = this.listOf(p.kind);
    list.splice(Math.min(mv.index, list.length), 0, pieceRecord(p));
    for (const w of mv.wires) this.wires.splice(Math.min(w.index, this.wires.length), 0, w.wire);
    if (mv.store) putEntry(this.stores, mv.store.index, id, mv.store.value);
    if (mv.charge) putEntry(this.charge, mv.charge.index, id, mv.charge.value);
    if (mv.reactor) putEntry(this.reactors, mv.reactor.index, id, mv.reactor.value);
    if (mv.yard) putEntry(this.yards, mv.yard.index, id, mv.yard.value);
    if (mv.launcher) putEntry(this.launchers, mv.launcher.index, id, mv.launcher.value);
    if (mv.settings) putEntry(this.settingsMap, mv.settings.index, id, mv.settings.value);
    if (mv.lift) {
      if (mv.lift.wants !== undefined) this.liftWants.set(id, mv.lift.wants);
      if (mv.lift.ready) this.liftReady.add(id);
    }
    this.revision++;
  }

  /**
   * Builds the moving piece at a placement of its own kind (edit and big lift, 3) with a new id: the same fromKit, its
   * store and charge moved to the new id (and its order lines with them), the kit unchanged, its wires the
   * placement's; moving = null. Throws with nothing moving or a placement of another kind.
   */
  setDown(p: AnyPlacement): void {
    const mv = this.movingNow;
    if (!mv) throw new Error('Nothing is moving');
    const piece = mv.piece;
    if (!sameKind(piece, p)) throw new Error('A placement of another kind');
    const old = pieceId(piece);
    this.movingNow = null;
    const id = this.place(p, pieceRecord(piece).fromKit ?? false);
    if (mv.store) this.stores.set(id, mv.store.value);
    if (mv.charge) this.charge.set(id, mv.charge.value);
    if (mv.reactor) this.reactors.set(id, mv.reactor.value);
    if (mv.launcher) this.launchers.set(id, mv.launcher.value);
    if (mv.settings) this.settingsMap.set(id, mv.settings.value);
    const dust = this.dustOf(old);
    this.dustMap.delete(old);
    this.setDust(id, dust);
    let moved = false;
    for (const l of this.orders.lines) if (l.unit === old) [l.unit, moved] = [id, true];
    if (moved) this.orders.revision++;
    if (p.kind === 'solar') this.matchRow(id);
  }

  /** Takes a piece back (base part 1b, 5): one placed from the kit goes back into it. Returns its kind and whether it did. */
  takeBack(p: Piece): { kind: BuildKind; fromKit: boolean } {
    if (p.kind === 'module' && p.section !== undefined) {
      const from = this.removeRail(p.module.id);
      if (from) (this.stock ?? this.kit).rail++;
      return { kind: 'rail', fromKit: from };
    }
    // A crane's sections come with it.
    if (p.kind === 'module') for (const from of p.module.rails ?? []) if (from) (this.stock ?? this.kit).rail++;
    const kind = pieceKind(p), fromKit = !!pieceRecord(p).fromKit;
    if (p.kind === 'hatch') this.removeHatch(p.hatch.id);
    else if (p.kind === 'lift') this.removeLift(p.lift.id);
    else if (p.kind === 'belt') this.removeBelt(p.belt.id);
    else if (p.kind === 'pole') this.removePole(p.pole.id);
    else if (p.kind === 'lamp') this.removeLamp(p.lamp.id);
    else this.remove(p.module.id);
    if (fromKit) (this.stock ?? this.kit)[kind]++;
    return { kind, fromKit };
  }

  /** How many of a kind there are to build here. */
  left(kind: BuildKind): number {
    return this.kit[kind] + (this.stock?.[kind] ?? 0);
  }

  /** The lander's loading port as a collision piece, once it stands on its ground (logistics design, 1); not saved. */
  get port(): ShapeModule | null {
    return this.portShape;
  }
  private portShape: ShapeModule | null = null;

  setPort(m: ShapeModule | null): void {
    this.portShape = m;
    this.revision++;
  }

  /** The lander's pad point (its middle on the ground), or null when not known; not saved: the session sets it each visit. */
  get lander(): Vec3 | null {
    return this.landerAt;
  }
  private landerAt: Vec3 | null = null;
  private landerYaw = 0;
  private landerShape: LanderKind = 'lander';

  /** Null while it is away (flight design). */
  setLander(at: Vec3 | null, yaw = 0, ship: ShipId = 'basic'): void {
    this.landerShape = landerKind(ship);
    this.landerAt = at;
    this.landerYaw = yaw;
    this.revision++;
  }

  /** The marks where a base's first lander stood, and the wrecks lying about (flight design): set by the session, saved with the ship. */
  marks: readonly { x: number; z: number }[] = [];
  private wreckShapes: readonly ShapeModule[] = [];
  setWrecks(list: readonly { x: number; y: number; z: number; yaw: number; ship?: ShipId }[]): void {
    this.wreckShapes = list.map((w) => ({ kind: wreckKind(w.ship ?? 'basic'), x: w.x, y: w.y - 0.5, z: w.z, yaw: w.yaw }));
    this.revision++;
  }

  /** Whether building is allowed at (x, z): within base.range of the lander or of a mark. */
  inRange(x: number, z: number, lander: { x: number; z: number }): boolean {
    return Math.hypot(x - lander.x, z - lander.z) <= B.range || this.marks.some((m) => Math.hypot(x - m.x, z - m.z) <= B.range);
  }

  /** Whether a footprint is too close to the lander, or to a mark, which is kept free to come down on. */
  byLander(rect: Rect, lander: { x: number; z: number }): boolean {
    return distToRect(rect, lander) < B.landerClear || this.marks.some((m) => distToRect(rect, m) < B.landerClear);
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
   * Checks every hatch's two sides with the cheap closed test (base part 1b, 4): a side whose front
   * cell is already in a room found joins it. A closed room keeps the fill it had (or its saved fill), held to its
   * volume; an unknown check keeps that side's room as it was. Two rooms that became one (a wall between them dug) pour
   * their fills together, held to its volume, and neither counts as gone. A hatch with no closed side leaks: at a loose
   * or porous bounding cell of either side, known at once; else where the fill that escaped leaks, searched by
   * `leakOf` on demand. Returns how many rooms holding air are gone.
   */
  recheck(world: RoomWorld): number {
    const prev = this.rooms;
    const was = (id: number, side: Side) => prev.find((r) => r.sides.some((s) => s.id === id && s.side === side));
    const rooms: Room[] = [], pending = new Map<number, Pending>();
    // Rooms that already carry an earlier room's key and fill (a split room's other half starts empty), and sides not yet resolved.
    const claimed = new Set<Room['key']>(), unresolved = new Set<string>();
    for (const h of this.hatches) {
      let closed = false, bounded: Cell | null = null;
      const open: Cell[] = [];
      for (const side of [0, 1] as const) {
        const start = front(h, side), key = sideKey(h.id, side), k0 = cellKey(start.x, start.y, start.z);
        const shared = rooms.find((r) => r.cells.has(k0));
        if (shared) {
          if (!shared.sides.some((s) => s.id === h.id && s.side === side)) shared.sides.push({ id: h.id, side });
          // A room this side was in before, not yet claimed, has merged into this one: its air comes along.
          const old = was(h.id, side);
          if (old && !claimed.has(old.key) && old.key !== shared.key) {
            claimed.add(old.key);
            shared.fill += old.fill;
          }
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
        } else if (r.kind === 'leak') bounded ??= r.leak;
        else if (r.kind === 'open') open.push(start);
      }
      if (closed) continue;
      if (bounded) pending.set(h.id, { cell: bounded });
      else if (open.length === 2) pending.set(h.id, { starts: [open[0], open[1]] });
      else if (open.length === 1) pending.set(h.id, { start: open[0] });
    }
    let lost = 0;
    for (const o of prev) if (o.fill > 0 && !claimed.has(o.key) && !rooms.some((r) => r.key === o.key)) lost++;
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
      const origin = { x: h.x, y: h.y, z: h.z };
      c = findEscapeLeak(this.world, 'start' in p ? p.start : escapeStart(this.world, p.starts), origin);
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

  /** The closed room a cell is in or borders (6-connected), or null (base part 1b, 4). */
  bordersRoom(c: Cell): Room | null {
    for (const r of this.rooms) {
      if (r.cells.has(cellKey(c.x, c.y, c.z))) return r;
      for (const [dx, dy, dz] of STEPS) if (r.cells.has(cellKey(c.x + dx, c.y + dy, c.z + dz))) return r;
    }
    return null;
  }

  /**
   * Whether a loose or porous block is refused in a cell (base part 1b, 4): in or beside a closed room, or at the leak
   * shown for a hatch within room.near of it. `leaks` false leaves out the second, while the last check's world is stale.
   */
  refusesLeaky(c: Cell, leaks: boolean): boolean {
    if (this.bordersRoom(c)) return true;
    if (!leaks) return false;
    const near = T.base.room.near;
    return this.hatches.some((h) => {
      if (Math.hypot(c.x - h.x, c.y - h.y, c.z - h.z) > near) return false;
      const l = this.leakOf(h);
      return !!l && l.x === c.x && l.y === c.y && l.z === c.z;
    });
  }

  /** A hatch's room as the HUD tells it (base part 1b, 4). */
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

  /**
   * Fills the rooms by dt, and runs the network once for every whole `tick` passed (base design, 3). `sun` is the
   * sun's height factor; `feed` hands the extractor the water in the hold's next ice-bearing item (0 for none);
   * `feedUranium` hands the enricher the fuel kg in the next uranium lump (0 for none; reactors design).
   */
  step(dt: number, sun: number, feed: () => number, feedUranium: () => number = NO_FEED): void {
    this.fillRooms(dt);
    this.since += dt;
    while (this.since >= B.tick) {
      this.since -= B.tick;
      this.tick(B.tick, sun, feed, feedUranium);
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

  /** Fills the suit tank from the oxygen store (in a full room by a hatch); returns the breathing-seconds moved. */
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

  /** What a hatch's wall screen shows: the last network step and the stores. */
  screenState(sun: number): BaseScreenState {
    const n = this.network;
    let lamps = 0, machines = 0;
    for (const id of this.power.unjoined) if (this.lamps.some((l) => l.id === id)) lamps++; else machines++;
    return {
      solarKW: n.solarKW, usedKW: n.usedKW, sun, waterKg: this.water, waterMaxKg: B.waterMaxKg,
      oxygenKg: this.oxygen, oxygenMaxKg: B.oxygenMaxKg, machines: n.machines,
      networks: this.power.networks.map((net) => {
        const lampsOff = net.offUsers.filter((id) => this.lamps.some((l) => l.id === id)).length;
        return {
          id: net.id, inKW: net.inKW, usedKW: net.usedKW, batteryKWh: net.batteryKWh, batteryMaxKWh: net.batteryMaxKWh,
          off: lampsOff, machinesOff: net.offUsers.length - lampsOff, source: net.source,
        };
      }),
      unjoined: { lamps, machines },
    };
  }

  /** The base as saved: with a piece moving, as if it had been put back (its old place, wires and contents). */
  toJSON(): BaseJSON {
    const rooms = this.rooms.filter((r) => r.fill > 0).map((r) => ({ key: r.key, fill: r.fill }));
    for (const [key, fill] of this.savedFill) if (!rooms.some((r) => r.key === key)) rooms.push({ key, fill });
    const modules = this.modules.map(moduleJSON), hatches = this.hatches.map(hatchJSON), belts = this.belts.map(beltJSON);
    const poles = this.poles.map(poleJSON), lamps = this.lamps.map(lampJSON), lifts = this.lifts.map(liftJSON);
    const wires = this.wires.map((w) => ({ a: w.a, b: w.b }));
    const stores = [...this.stores].map(([id, s]) => ({ id, cargo: s.toJSON() }));
    const charge = [...this.charge].map(([id, kwh]) => ({ id, kwh }));
    const reactors = [...this.reactors].map(([id, s]) => reactorJSON(id, s));
    const settingsAll: { id: number; s: PieceSettings }[] = [...this.settingsMap].map(([id, s]) => ({ id, s }));
    const mv = this.movingNow;
    if (mv) {
      const p = mv.piece, at = mv.index;
      if (p.kind === 'module') modules.splice(at, 0, moduleJSON(p.module));
      else if (p.kind === 'hatch') hatches.splice(at, 0, hatchJSON(p.hatch));
      else if (p.kind === 'belt') belts.splice(at, 0, beltJSON(p.belt));
      else if (p.kind === 'pole') poles.splice(at, 0, poleJSON(p.pole));
      else if (p.kind === 'lamp') lamps.splice(at, 0, lampJSON(p.lamp));
      else lifts.splice(at, 0, liftJSON(p.lift));
      for (const w of mv.wires) wires.splice(w.index, 0, { a: w.wire.a, b: w.wire.b });
      if (mv.store) stores.splice(mv.store.index, 0, { id: pieceId(p), cargo: mv.store.value.toJSON() });
      if (mv.charge) charge.splice(mv.charge.index, 0, { id: pieceId(p), kwh: mv.charge.value });
      if (mv.reactor) reactors.splice(mv.reactor.index, 0, reactorJSON(pieceId(p), mv.reactor.value));
      if (mv.settings) settingsAll.splice(mv.settings.index, 0, { id: pieceId(p), s: mv.settings.value });
    }
    const yards = [...this.yards].map(([id, y]): unknown => y.toJSON(id));
    if (mv?.yard) yards.splice(mv.yard.index, 0, mv.yard.value.toJSON(pieceId(mv.piece)));
    const launchers = [...this.launchers].map(([id, l]): unknown => l.toJSON(id));
    if (mv?.launcher) launchers.splice(mv.launcher.index, 0, mv.launcher.value.toJSON(pieceId(mv.piece)));
    const settings: { id: number; s: Record<string, SettingValue> }[] = [];
    for (const e of settingsAll) {
      const s = settingsJSON(e.s);
      if (s) settings.push({ id: e.id, s });
    }
    return {
      v: 2, nextId: this.nextId, water: this.water, oxygen: this.oxygen, hopper: this.hopper,
      modules, hatches, belts,
      kit: { ...this.kit }, ...(this.gifts ? {} : { gifts: false }),
      builder: this.builder?.toJSON() ?? null,
      rooms,
      owed: this.owed.toJSON(),
      iceIn: this.iceIn.toJSON(),
      fuel: { ready: this.fuelReady, hopper: this.fuelHopper, made: this.fuelMade }, shipFuel: this.shipFuel,
      uraniumIn: this.uraniumIn.toJSON(),
      stores,
      orders: this.orders.toJSON(),
      ...(this.sending.lines.length ? { sending: this.sending.toJSON() } : {}),
      poles, lamps, wires, charge,
      ...(settings.length ? { settings } : {}),
      ...(reactors.length ? { reactors } : {}),
      ...(yards.length ? { yards } : {}),
      ...(launchers.length ? { launchers } : {}),
      ...(this.dustMap.size ? { dust: [...this.dustMap].map(([id, share]) => ({ id, share })) } : {}),
      ...(this.theirs.size ? { theirs: [...this.theirs] } : {}),
      legacyPower: this.legacyPower,
      lifts,
      // Lifts are wired at their towers; false while an old record's lifts still wait for their wires.
      liftWires: this.oldLifts.length === 0,
    };
  }

  /**
   * Rebuilds a base, checking every field; throws 'Base is corrupt' on anything wrong. A version 1 record (base part 1)
   * loses its habitat, corridor and airlock modules, their cost owed to the hold; its machines stay, as from the kit,
   * and the kit is the starter kit less them (base part 1b, 6).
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
        b.modules.push({ id, kind: m.kind, x: m.x as number, y: m.y as number, z: m.z as number, yaw: m.yaw as number, legs: [...m.legs], fromKit });
        if (m.rails !== undefined) {
          if (m.kind !== 'railcrane' || !Array.isArray(m.rails) || !m.rails.length || m.rails.length > T.yard.crane.sections || !m.rails.every((r) => typeof r === 'boolean')) throw bad();
          b.modules[b.modules.length - 1].rails = [...m.rails];
        }
        if (m.kind === 'storage') b.stores.set(id, new ArmInput(new BlockCargo(B.storage.kg)));
        if (m.kind === 'battery') b.charge.set(id, 0);
        if (isReactor(m.kind)) b.reactors.set(id, newReactor());
        if (isYard(m.kind)) b.yards.set(id, new Yard(specOf(b.modules[b.modules.length - 1])));
        if (m.kind === 'launcher') b.launchers.set(id, new Launcher());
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
        b.legacyPower = true;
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
        // Older records have no belts.
        if (o.belts !== undefined) {
          if (!Array.isArray(o.belts)) throw bad();
          for (const h of o.belts as Partial<BeltJSON>[]) {
            if (!h || typeof h !== 'object' || ![h.x, h.y, h.z].every(Number.isInteger) || typeof h.fromKit !== 'boolean') throw bad();
            if (h.dir !== 0 && h.dir !== 1 && h.dir !== 2 && h.dir !== 3) throw bad();
            // An older record has no floors: its metres' cells were cleared when laid.
            if (h.floor !== undefined && (!fin(h.floor) || h.floor < 0 || h.floor >= 1)) throw bad();
            // An older record has no upright metres.
            if (h.up !== undefined && typeof h.up !== 'boolean') throw bad();
            // Nor forks.
            if (h.fork !== undefined && (typeof h.fork !== 'boolean' || (h.fork && h.up))) throw bad();
            const belt: Belt = { id: newId(h.id), x: h.x as number, y: h.y as number, z: h.z as number, dir: h.dir, fromKit: h.fromKit, floor: h.floor ?? 0 };
            if (h.up) belt.up = true;
            if (h.fork) belt.fork = true;
            if (h.rider !== undefined) {
              const r = h.rider as Partial<RiderJSON> | null;
              if (!r || typeof r !== 'object' || !fin(r.progress) || r.progress < 0 || r.progress > 1) throw bad();
              if (r.order !== undefined && !(Number.isInteger(r.order) && r.order >= 0)) throw bad();
              if (r.to !== undefined && !Number.isInteger(r.to)) throw bad();
              belt.rider = riderJSON(r as RiderJSON);
            }
            b.belts.push(belt);
          }
        }
        // Older records have no poles, lamps, wires or charge (mines stage 2): their machines keep the old power.
        if (o.legacyPower !== undefined && typeof o.legacyPower !== 'boolean') throw bad();
        b.legacyPower = typeof o.legacyPower === 'boolean' ? o.legacyPower : o.poles === undefined;
        if (o.poles !== undefined) {
          if (!Array.isArray(o.poles)) throw bad();
          for (const p of o.poles as Partial<Pole>[]) {
            if (!p || typeof p !== 'object' || ![p.x, p.y, p.z].every(Number.isInteger) || typeof p.bracket !== 'boolean' || typeof p.fromKit !== 'boolean') throw bad();
            // Records before faces were kept have none: fixed below.
            if (p.face !== undefined && !validFace(p.face)) throw bad();
            // A floor pole stands on the block below.
            if (!p.bracket && (p.face ?? 0) !== 0) throw bad();
            const pole: Pole = { id: newId(p.id), x: p.x as number, y: p.y as number, z: p.z as number, bracket: p.bracket, fromKit: p.fromKit, face: p.face ?? 0 };
            if (sharesCell(b, pole)) throw bad();
            b.poles.push(pole);
          }
          // A pole ends the old power, whatever the record says.
          if (b.poles.length) b.legacyPower = false;
        }
        if (o.lamps !== undefined) {
          if (!Array.isArray(o.lamps)) throw bad();
          for (const l of o.lamps as Partial<Lamp>[]) {
            if (!l || typeof l !== 'object' || ![l.x, l.y, l.z].every(Number.isInteger) || typeof l.fromKit !== 'boolean') throw bad();
            if (l.kind !== 'lamp' && l.kind !== 'polelamp') throw bad();
            if (l.face !== undefined && !validFace(l.face)) throw bad();
            // A pole lamp stands on the block below.
            if (l.kind === 'polelamp' && (l.face ?? 0) !== 0) throw bad();
            const lamp: Lamp = { id: newId(l.id), kind: l.kind, x: l.x as number, y: l.y as number, z: l.z as number, fromKit: l.fromKit, face: l.face ?? 0 };
            if (sharesCell(b, lamp)) throw bad();
            b.lamps.push(lamp);
          }
        }
        // Older records have no lifts (mines stage 4). Read before the wires, which may end at a lift (lift power tower). A cage saved mid-move loads on the nearest whole metre of its run;
        // the session puts it on the nearest stop once it has the world.
        if (o.lifts !== undefined) {
          if (!Array.isArray(o.lifts)) throw bad();
          for (const l of o.lifts as Partial<Lift>[]) {
            if (!l || typeof l !== 'object' || ![l.x, l.z, l.y0, l.y1].every(Number.isInteger) || typeof l.fromKit !== 'boolean' || !fin(l.cage)) throw bad();
            // Older lifts have no size: size 1 (edit and big lift, 4).
            if (l.size !== undefined && l.size !== 1 && l.size !== 2) throw bad();
            const y0 = l.y0 as number, y1 = l.y1 as number, x = l.x as number, z = l.z as number, size: LiftSize = l.size ?? 1;
            if (y1 <= y0 || y1 - y0 >= LIFT_SANE) throw bad();
            // No two footprints sharing a column over heights both runs take. Only the runs (the cage's room), not the
            // towers: a record made before the towers may hold pieces in what are now tower cells, and still loads.
            const meets = (o2: Lift): boolean => o2.x < x + size && x < o2.x + o2.size && o2.z < z + size && z < o2.z + o2.size;
            if (b.lifts.some((o2) => meets(o2) && o2.y0 <= liftTop({ y1 }) && y0 <= liftTop(o2))) throw bad();
            const cage = Math.min(y1, Math.max(y0, Math.round(l.cage)));
            b.lifts.push({ id: newId(l.id), x, z, y0, y1, cage, fromKit: l.fromKit, size });
          }
        }
        if (o.wires !== undefined) {
          if (!Array.isArray(o.wires)) throw bad();
          for (const w of o.wires as Partial<Wire>[]) {
            if (!w || typeof w !== 'object' || !Number.isInteger(w.a) || !Number.isInteger(w.b)) throw bad();
            // Each end a node, no loop, none listed twice.
            if (!b.addWire(w.a as number, w.b as number)) throw bad();
          }
        }
        // A record from before lifts were wired (no liftWires: true) has lifts no wire ends at: each is wired once, by
        // `wireOldLifts` (the session's first steps with the world loaded there), as a lift built now would be.
        if (o.liftWires !== undefined && typeof o.liftWires !== 'boolean') throw bad();
        if (o.liftWires !== true) {
          for (const l of b.lifts) if (!b.wires.some((w) => w.a === l.id || w.b === l.id)) b.oldLifts.push(l.id);
        }
        if (o.charge !== undefined) {
          if (!Array.isArray(o.charge)) throw bad();
          const seen = new Set<number>();
          for (const c of o.charge as { id?: unknown; kwh?: unknown }[]) {
            if (!c || typeof c !== 'object' || !fin(c.kwh) || seen.has(c.id as number) || b.get(c.id as number)?.kind !== 'battery') throw bad();
            seen.add(c.id as number);
            b.charge.set(c.id as number, Math.min(T.power.batteryKWh, Math.max(0, c.kwh)));
          }
        }
        // Reactors (reactors design): older records have none. Fuel over the tank is cut to it; heat is held to the
        // sane range; an entry for a machine that isn't a reactor is corrupt.
        if (o.reactors !== undefined) {
          if (!Array.isArray(o.reactors)) throw bad();
          const seen = new Set<number>();
          for (const e of o.reactors as { id?: unknown; fuel?: unknown; heat?: unknown; scram?: unknown }[]) {
            const m = e && typeof e === 'object' ? b.get(e.id as number) : undefined;
            if (!m || !isReactor(m.kind) || seen.has(m.id) || !fin(e.fuel) || e.fuel < 0 || !fin(e.heat)) throw bad();
            if (e.scram !== undefined && typeof e.scram !== 'boolean') throw bad();
            seen.add(m.id);
            Object.assign(b.reactors.get(m.id)!, {
              fuel: Math.min(tankKg(m.kind), e.fuel), heat: Math.min(2000, Math.max(-300, e.heat)), scram: e.scram === true,
            });
          }
        }
        // Storage yards (storage yard design): older records have none. A yard with no entry is empty-handed.
        if (o.yards !== undefined) {
          if (!Array.isArray(o.yards)) throw bad();
          const seen = new Set<number>();
          for (const e of o.yards as { id?: unknown }[]) {
            const id = e && typeof e === 'object' ? (e.id as number) : NaN;
            if (!b.yards.has(id) || seen.has(id)) throw bad();
            seen.add(id);
            b.yards.set(id, Yard.fromJSON(e, specOf(b.get(id)!)));
          }
        }
        // Cargo launchers (cargo launcher design): one with no entry is empty.
        if (o.launchers !== undefined) {
          if (!Array.isArray(o.launchers)) throw bad();
          const seen = new Set<number>();
          for (const e of o.launchers as { id?: unknown }[]) {
            const id = e && typeof e === 'object' ? (e.id as number) : NaN;
            if (!b.launchers.has(id) || seen.has(id)) throw bad();
            seen.add(id);
            b.launchers.set(id, Launcher.fromJSON(e));
          }
        }
        if (o.theirs !== undefined) {
          if (!Array.isArray(o.theirs) || !o.theirs.every((id) => ids.has(id as number))) throw bad();
          for (const id of o.theirs) b.theirs.add(id as number);
        }
        if (o.settings !== undefined) {
          if (!Array.isArray(o.settings)) throw bad();
          const seen = new Set<number>();
          for (const e of o.settings as { id?: unknown; s?: unknown }[]) {
            if (!e || typeof e !== 'object' || seen.has(e.id as number)) throw bad();
            const kind = b.screenKindOf(e.id as number);
            if (!kind) throw bad();
            seen.add(e.id as number);
            b.settingsMap.set(e.id as number, settingsFromJSON(kind, e.s));
          }
        }
        // Dust is no reason to lose a base: a bad entry is left out, its panel clean.
        if (Array.isArray(o.dust)) {
          for (const e of o.dust as { id?: unknown; share?: unknown }[]) {
            if (e && typeof e === 'object' && fin(e.share) && b.get(e.id as number)?.kind === 'solar') b.setDust(e.id as number, e.share);
          }
        }
        const kit = o.kit as Partial<Record<BuildKind, unknown>> | null;
        b.gifts = o.gifts !== false;
        if (!kit || typeof kit !== 'object') throw bad();
        // How many of a kind stand in the base.
        const placed = (k: BuildKind): number => k === 'belt' ? b.belts.filter((t) => !t.up && !t.fork).length
          : k === 'fork' ? b.belts.filter((t) => t.fork).length
          : k === 'upbelt' ? b.belts.filter((t) => t.up).length : k === 'lift' || k === 'biglift' ? b.lifts.filter((l) => liftKind(l) === k).length
          : k === 'pole' ? b.poles.length
          : k === 'lamp' || k === 'polelamp' ? b.lamps.filter((l) => l.kind === k).length
          : k === 'rail' ? b.modules.reduce((n, m) => n + (m.rails?.length ?? 0), 0) : b.modules.filter((m) => m.kind === k).length;
        for (const k of BUILD_KINDS) {
          // An older record has no storage units, belt metres, poles, batteries, lamps, upright belts, lifts or big lifts in its kit:
          // the starter kit less those placed. A base that builds with what the journey bought gets none.
          if (OLD_KIT.includes(k) && kit[k] === undefined) {
            b.kit[k] = b.gifts ? Math.max(0, STARTER_KIT[k] - placed(k)) : 0;
            continue;
          }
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
        // Older records have none: it starts empty. It holds water-bearing items only: ice-bearing blocks and ore lumps
        // (which slot holds water is the planet's, unknown here; the feed passes over any other).
        if (o.stores !== undefined) {
          if (!Array.isArray(o.stores)) throw bad();
          for (const s of o.stores as { id?: unknown; cargo?: unknown }[]) {
            if (!s || typeof s !== 'object' || !b.stores.has(s.id as number) || b.get(s.id as number)?.kind !== 'storage') throw bad();
            b.stores.set(s.id as number, new ArmInput(BlockCargo.load(s.cargo, B.storage.kg)));
          }
        }
        if (o.iceIn !== undefined) {
          b.iceIn = ArmInput.fromJSON(o.iceIn);
          if (!b.iceIn.put.stacks.every((s) => (s.item.kind === 'block' ? waterShare(s.item.material) > 0 : s.item.kind === 'ore'))) throw bad();
        }
        if (o.uraniumIn !== undefined) {
          b.uraniumIn = ArmInput.fromJSON(o.uraniumIn);
          // Ore lumps only (which slot is uranium is the planet's, unknown here; the feed passes over any other).
          if (!b.uraniumIn.put.stacks.every((s) => s.item.kind === 'ore')) throw bad();
        }
        if (o.shipFuel !== undefined) {
          if (!fin(o.shipFuel) || o.shipFuel < 0) throw bad();
          b.shipFuel = Math.min(FM.tankKg, o.shipFuel);
        }
        if (o.fuel !== undefined) {
          const f = o.fuel as { ready?: unknown; hopper?: unknown; made?: unknown } | null;
          // A tray a float hair under 0 (taking canisters rounds) loads as empty; a really negative one is corrupt.
          if (!f || typeof f !== 'object' || !fin(f.ready) || f.ready < -1e-6 || !fin(f.hopper) || f.hopper < 0 || !fin(f.made) || f.made < 0) throw bad();
          b.fuelReady = Math.min(E.trayKg, Math.max(0, f.ready));
          b.fuelHopper = Math.min(E.trayKg, f.hopper);
          b.fuelMade = f.made;
        }
        // Older records have no orders. A line may outlive its unit (taken back): it finishes as its riders arrive. One
        // whose unit is missing but not marked gone is made gone, so it never waits for a unit that can't send.
        if (o.orders !== undefined) {
          b.orders = Orders.fromJSON(o.orders);
          for (const l of [...b.orders.lines]) if (!l.gone && b.get(l.unit)?.kind !== 'storage') b.orders.dropUnit(l.unit);
        }
        if (o.sending !== undefined) b.sending = HoldSend.fromJSON(o.sending);
      }
      b.nextId = nextId;
      b.water = Math.min(o.water, B.waterMaxKg);
      b.oxygen = Math.min(o.oxygen, B.oxygenMaxKg);
      b.hopper = o.hopper;
      b.revision++;
      // An old save's mixed row: every panel takes its row head's switch, so a later split can't flip one.
      for (const [head, ids] of b.rows().rows) if (ids.length > 1) b.matchRow(head);
      return b;
    } catch {
      throw bad();
    }
  }

  /**
   * One network step of dt seconds (base design, 3; mines stage 2): the power networks run through the solver. Solar
   * arrays give their kW at the sun's height, batteries give and take; lamps come first, then the oxygen generators,
   * then the water extractors, each with what its network has left, fed one item at a time while the water store has
   * room. Machines run timeScale times their real rate.
   */
  private tick(dt: number, sun: number, feed: () => number, feedUranium: () => number): void {
    const hours = (dt * B.timeScale) / 3600;
    // A clean panel's; dust takes up to weather.dustLoss of each one's (day and night design, 7).
    const panelKW = MODULES.solar.kw * Math.max(0, sun);
    const dusty = (id: number) => panelKW * (1 - T.weather.dustLoss * this.dustOf(id));
    const nodes: PowerNode[] = [], users: PowerUser[] = [];
    for (const p of this.poles) nodes.push({ id: p.id, ...polePoint(p) });
    // A lift is a plain node at its tower's socket: no source.
    for (const l of this.lifts) nodes.push({ id: l.id, ...liftSocket(l) });
    // A solar array switched off gives 0 kW, as at night; a battery gives and takes as its mode says, by its priority.
    // A reactor (reactors design) offers rated × its Most power while it runs with fuel; 0 otherwise, as a solar array at night.
    const offer = this.reactorOffer;
    offer.clear();
    let reactorOn = false;
    for (const m of this.modules) {
      if (m.kind === 'solar') nodes.push({ id: m.id, ...accessPoint(m), kw: this.setting(m.id, 'solar').on ? dusty(m.id) : 0 });
      else if (m.kind === 'battery') {
        const s = this.setting(m.id, 'battery');
        nodes.push({ id: m.id, ...accessPoint(m), battery: true, give: s.mode !== 'charge', take: s.mode !== 'give', rank: RANK[s.priority] });
      } else if (isReactor(m.kind)) {
        const set = this.setting(m.id, 'reactor'), kw = offerKW(MODULES[m.kind].kw, this.reactors.get(m.id)!, set.run, set.limit);
        offer.set(m.id, kw);
        if (kw > 0) reactorOn = true;
        nodes.push({ id: m.id, ...accessPoint(m), kw });
      } else if (isYard(m.kind)) nodes.push({ id: m.id, ...accessPoint(m) });
    }
    // An old save's base (no poles yet): its machines run on all the solar arrays together, wherever they stand, as
    // before power lines. The arrays are joined by wires made for this step only, and each machine is put at the first
    // array's access point.
    const solarIds = this.modules.filter((m) => m.kind === 'solar').map((m) => m.id);
    const legacy = this.legacyPower && solarIds.length > 0;
    const legacyAt = legacy ? accessPoint(this.get(solarIds[0])!) : null;
    // A row's cables join its panels as wires do (solar rows); they are not wires. This runs once a tick, not each frame.
    const cables = this.rows().cables, own = cables.length ? [...this.wires, ...cables] : this.wires;
    const wires = legacy ? [...own, ...solarIds.slice(1).map((id) => ({ a: solarIds[0], b: id }))] : own;
    const machineAt = (m: Module): Vec3 | null => legacyAt ?? userPoint(this, m.id);
    // The machines that can run: switched on and below their share of their store (equipment screens). Only these are
    // counted in `fed`; an idle one is still a user, wanting nothing, so it joins (or is not joined) as before.
    const active = this.activeMachines;
    active.clear();
    let extractorActive = false, enricherActive = false;
    for (const m of this.modules) {
      if (m.kind === 'enricher') {
        // An enricher (reactors design) runs while switched on and the fuel tray has room.
        if (this.setting(m.id, 'enricher').on && this.fuelReady < E.trayKg - EPS) { active.add(m.id); enricherActive = true; }
      } else if (m.kind === 'extractor') {
        const s = this.setting(m.id, 'extractor');
        if (s.on && this.water < s.stopAt * B.waterMaxKg - EPS) { active.add(m.id); extractorActive = true; }
      } else if (m.kind === 'venttap') {
        // A vent tap (surface decor design, 8) runs while switched on and the water store is under its Stop at.
        const s = this.setting(m.id, 'extractor');
        if (s.on && this.water < s.stopAt * B.waterMaxKg - EPS && this.ventGas(m.x, m.z)) active.add(m.id);
      } else if (m.kind === 'generator') {
        const s = this.setting(m.id, 'generator');
        if (s.on && this.oxygen < s.keepAt * B.oxygenMaxKg - EPS) active.add(m.id);
      } else if (m.kind === 'fuelmaker') {
        if (this.setting(m.id, 'fuelmaker').on && this.shipFuel < FM.tankKg - EPS) active.add(m.id);
      } else if (m.kind === 'launcher') {
        // Its coils charge for what is in the pod.
        if (this.setting(m.id, 'launcher').on && !this.launchers.get(m.id)!.charged) active.add(m.id);
      }
    }
    // The active machines that can get power: joined to a network with a source giving power now, a switched-on solar
    // array in sun or a running reactor (machines never draw on batteries).
    const fed = { generator: 0, extractor: 0, enricher: 0, venttap: 0, fuelmaker: 0, launcher: 0 };
    if (panelKW > 0 || reactorOn) {
      const net = networkOf(this), lit = new Set<number>();
      for (const m of this.modules) {
        if (m.kind === 'solar' ? panelKW > 0 && this.setting(m.id, 'solar').on : (offer.get(m.id) ?? 0) > 0) lit.add(net.get(m.id)!);
      }
      for (const m of this.modules) {
        if ((m.kind !== 'generator' && m.kind !== 'extractor' && m.kind !== 'enricher' && m.kind !== 'venttap' && m.kind !== 'fuelmaker' && m.kind !== 'launcher') || !active.has(m.id)) continue;
        const p = machineAt(m);
        if (!p) continue;
        if (legacy) {
          if (lit.size > 0) fed[m.kind]++;
          continue;
        }
        const at = nearestNode(nodes, p, net);
        if (at !== null && lit.has(net.get(at)!)) fed[m.kind]++;
      }
    }
    if (extractorActive && this.hopper <= EPS) this.hopper = Math.max(0, feed());
    if (enricherActive && this.fuelHopper <= EPS) this.fuelHopper = Math.max(0, feedUranium());
    for (const l of this.lamps) {
      const p = userPoint(this, l.id);
      if (p) users.push({ id: l.id, ...p, kw: T.power.lampKW });
    }
    // What each active machine wants this step: its share, among the machines that can run, of the room up to its own
    // stop (or keep) level, at most its kW. High machines are users first, then normal, then low; within a rank the
    // generators come before the extractors, each in module order.
    for (let rank = 0; rank <= 2; rank++) {
      for (const kind of MACHINE_KINDS) {
        for (const m of this.modules) {
          if (m.kind !== kind) continue;
          const s = this.setting(m.id, kind === 'venttap' ? 'extractor' : kind);
          if (RANK[s.priority] !== rank) continue;
          const p = machineAt(m);
          if (!p) continue;
          // An idle machine (off, or at its share) still joins its network, wanting nothing.
          let kw = 0;
          if (!active.has(m.id)) { /* idle: wants nothing */ }
          else if (kind === 'generator') {
            const keep = (this.setting(m.id, 'generator').keepAt * B.oxygenMaxKg - this.oxygen) / B.o2PerWaterKg;
            kw = Math.min(MODULES.generator.kw, (Math.min(this.water, keep) * B.splitKWhPerKg) / hours / Math.max(1, fed.generator));
          } else if (kind === 'enricher') {
            const room = E.trayKg - this.fuelReady;
            kw = Math.min(MODULES.enricher.kw, (Math.min(room, this.fuelHopper) * E.kWhPerKg) / hours / Math.max(1, fed.enricher));
          } else if (kind === 'fuelmaker') {
            kw = Math.min(MODULES.fuelmaker.kw, (Math.min(FM.tankKg - this.shipFuel, this.water) * FM.kWhPerKg) / hours / Math.max(1, fed.fuelmaker));
          } else if (kind === 'launcher') {
            const l = this.launchers.get(m.id)!;
            kw = Math.min(MODULES.launcher.kw, (l.need() - l.charge) / hours);
          } else if (kind === 'venttap') {
            const room = this.setting(m.id, 'extractor').stopAt * B.waterMaxKg - this.water;
            kw = Math.min(MODULES.venttap.kw, (MODULES.venttap.kw * room) / (T.decor.vent.kgPerH * hours) / Math.max(1, fed.venttap));
          } else {
            const room = this.setting(m.id, 'extractor').stopAt * B.waterMaxKg - this.water;
            kw = Math.min(MODULES.extractor.kw, (Math.min(room, this.hopper) * B.meltKWhPerKg) / hours / Math.max(1, fed.extractor));
          }
          users.push({ id: m.id, x: p.x, y: p.y, z: p.z, kw, flexible: true });
        }
      }
    }
    // A lift is a fixed user while it wants power (mines stage 4); standing, it is a probe that takes nothing and asks
    // whether it could run now, so its panel says so before it is asked to move. It joins only its own node, so it has
    // power only through a wire to its tower (lift power tower).
    for (const l of this.lifts) users.push({ id: l.id, ...liftSocket(l), kw: liftKW(l), probe: !this.liftWants.get(l.id), node: l.id });
    // A storage yard's arm the same, at its control post: a battery can run it.
    for (const m of this.modules) {
      if (isYard(m.kind)) users.push({ id: m.id, ...accessPoint(m), kw: MODULES[m.kind].kw, probe: !this.yardWants.get(m.id), node: m.id });
    }
    const r = stepPower({ nodes, wires, users, charge: this.charge }, hours);
    // Which lifts have power: a wanting one when it got it, a standing one when it could get it. One without is short
    // when its network's sources give something now, only not enough.
    const ready = new Set<number>();
    for (const l of this.lifts) if (this.liftWants.get(l.id) ? r.on.has(l.id) : r.ready.has(l.id)) ready.add(l.id);
    this.liftReady = ready;
    this.liftShort = this.yardShort = r.short;
    const yardReady = new Set<number>();
    for (const m of this.modules) if (isYard(m.kind) && (this.yardWants.get(m.id) ? r.on.has(m.id) : r.ready.has(m.id))) yardReady.add(m.id);
    this.yardReady = yardReady;
    // Reactors (reactors design): each burns fuel for its share of what was used and its core heads for its heat. A
    // running one (offering power: so never one already SCRAMmed) at scramC shuts down, its Run turned to Shut down,
    // and the HUD is told once.
    for (const m of this.modules) {
      if (!isReactor(m.kind)) continue;
      const s = this.reactors.get(m.id)!, given = r.solar.get(m.id) ?? 0;
      if (!stepReactor(s, MODULES[m.kind].kw, given, (offer.get(m.id) ?? 0) > 0, dt, hours)) continue;
      this.settingsMap.set(m.id, withSetting(this.setting(m.id, 'reactor'), 'run', false));
      this.settingsRevision++;
      this.news.push(`${this.numbered(m)} shut down: too hot (SCRAM). Start it again from its screen at ${T.reactor.restartC} °C or under.`);
    }

    let genKW = 0, extKW = 0;
    for (const m of this.modules) {
      if (m.kind === 'generator') genKW += r.granted.get(m.id) ?? 0;
      else if (m.kind === 'extractor') extKW += r.granted.get(m.id) ?? 0;
    }
    const split = Math.min(this.water, (genKW * hours) / B.splitKWhPerKg);
    this.water = Math.max(0, this.water - split);
    this.oxygen = Math.min(B.oxygenMaxKg, this.oxygen + split * B.o2PerWaterKg);
    const melt = Math.min(this.hopper, (extKW * hours) / B.meltKWhPerKg);
    this.water = Math.min(B.waterMaxKg, this.water + melt);
    let tapKW = 0;
    for (const m of this.modules) if (m.kind === 'venttap') tapKW += r.granted.get(m.id) ?? 0;
    this.water = Math.min(B.waterMaxKg, this.water + (tapKW / MODULES.venttap.kw) * T.decor.vent.kgPerH * hours);
    this.hopper = Math.max(0, this.hopper - melt);
    let fuelKW = 0;
    for (const m of this.modules) if (m.kind === 'fuelmaker') fuelKW += r.granted.get(m.id) ?? 0;
    const burnt = Math.min(this.water, FM.tankKg - this.shipFuel, (fuelKW * hours) / FM.kWhPerKg);
    this.water = Math.max(0, this.water - burnt);
    this.shipFuel += burnt;
    // Each launcher's coils take what it was given (cargo launcher design).
    for (const [id, l] of this.launchers) l.charge = Math.min(l.need(), l.charge + (r.granted.get(id) ?? 0) * hours);
    // The enrichers (reactors design): fuel made from what they were given, into the shared tray. At arrivesAt kg made
    // in all, the big reactor arrives in the kit (once per base).
    let enrKW = 0;
    for (const m of this.modules) if (m.kind === 'enricher') enrKW += r.granted.get(m.id) ?? 0;
    const made = Math.min(this.fuelHopper, E.trayKg - this.fuelReady, (enrKW * hours) / E.kWhPerKg);
    if (made > 0) {
      this.fuelHopper = Math.max(0, this.fuelHopper - made);
      this.fuelReady = Math.min(E.trayKg, this.fuelReady + made);
      const before = this.fuelMade;
      this.fuelMade += made;
      if (this.gifts && before < E.arrivesAt && this.fuelMade >= E.arrivesAt) {
        this.kit.bigreactor++;
        this.news.push('A 1000 kW reactor has arrived: it is on the build bar.');
      }
    }

    // Each machine's state, and the hatch screen's line for it.
    const states = this.machineStates;
    states.clear();
    const kw = (v: number) => `${v.toFixed(1)} kW`;
    const share = (v: number) => `${Math.round(v * 100)}%`;
    const machines: Machine[] = [];
    const count: Partial<Record<ModuleKind, number>> = {};
    for (const m of this.modules) {
      if (m.kind !== 'solar' && m.kind !== 'generator' && m.kind !== 'extractor' && m.kind !== 'enricher' && m.kind !== 'venttap' && m.kind !== 'fuelmaker' && m.kind !== 'launcher' && !isReactor(m.kind)) continue;
      const g = r.granted.get(m.id) ?? 0;
      let text: string;
      if (m.kind === 'solar') text = !this.setting(m.id, 'solar').on ? 'Switched off' : panelKW > EPS ? kw(dusty(m.id)) : 'No sun';
      else if (isReactor(m.kind)) {
        const s = this.reactors.get(m.id)!;
        // What it gives (a source's share), not a user's grant.
        text = s.scram ? 'SCRAM: too hot' : !this.setting(m.id, 'reactor').run ? 'Shut down' : s.fuel <= EPS ? 'No fuel' : kw(r.solar.get(m.id) ?? 0);
      } else if (m.kind === 'enricher') {
        const s = this.setting(m.id, 'enricher');
        const st: MachineState = !s.on ? 'off' : !active.has(m.id) ? 'trayFull' : g > EPS ? 'running' : this.fuelHopper <= EPS ? 'noOre' : 'noPower';
        states.set(m.id, st);
        text = st === 'off' ? 'Switched off' : st === 'trayFull' ? 'Fuel tray full' : st === 'running' ? `Enriching · ${kw(g)}` : st === 'noOre' ? 'No uranium ore' : 'No power';
      } else if (m.kind === 'generator') {
        const s = this.setting(m.id, 'generator');
        const st: MachineState = !s.on ? 'off' : !active.has(m.id) ? 'oxygenFull' : g > EPS ? 'running' : this.water <= EPS ? 'noWater' : 'noPower';
        states.set(m.id, st);
        text = st === 'off' ? 'Switched off' : st === 'oxygenFull' ? (s.keepAt === 1 ? 'Oxygen store full' : `Oxygen store at ${share(s.keepAt)}`)
          : st === 'running' ? `Splitting water · ${kw(g)}` : st === 'noWater' ? 'No water' : 'No power';
      } else if (m.kind === 'fuelmaker') {
        const st: MachineState = !this.setting(m.id, 'fuelmaker').on ? 'off' : !active.has(m.id) ? 'fuelFull' : g > EPS ? 'running' : this.water <= EPS ? 'noWater' : 'noPower';
        states.set(m.id, st);
        text = st === 'off' ? 'Switched off' : st === 'fuelFull' ? 'Fuel ready' : st === 'running' ? `Making fuel · ${kw(g)}` : st === 'noWater' ? 'No water' : 'No power';
      } else if (m.kind === 'launcher') {
        const l = this.launchers.get(m.id)!;
        const st: MachineState = !this.setting(m.id, 'launcher').on ? 'off' : l.pod.empty() ? 'podEmpty' : g > EPS ? 'running' : l.charged ? 'charged' : 'noPower';
        states.set(m.id, st);
        text = st === 'off' ? 'Switched off' : st === 'podEmpty' ? 'Waiting for cargo' : st === 'running' ? `Charging · ${kw(g)}` : st === 'charged' ? 'Charged' : 'No power';
      } else if (m.kind === 'venttap') {
        const s = this.setting(m.id, 'extractor');
        const st: MachineState = !s.on ? 'off' : !this.ventGas(m.x, m.z) ? 'noGas' : !active.has(m.id) ? 'waterFull' : g > EPS ? 'running' : 'noPower';
        states.set(m.id, st);
        text = st === 'off' ? 'Switched off' : st === 'noGas' ? NO_GAS : st === 'waterFull' ? (s.stopAt === 1 ? 'Water store full' : `Water store at ${share(s.stopAt)}`)
          : st === 'running' ? `Tapping · ${kw(g)}` : 'No power';
      } else {
        const s = this.setting(m.id, 'extractor');
        const st: MachineState = !s.on ? 'off' : !active.has(m.id) ? 'waterFull' : g > EPS ? 'running' : this.hopper <= EPS ? 'noIce' : 'noPower';
        states.set(m.id, st);
        text = st === 'off' ? 'Switched off' : st === 'waterFull' ? (s.stopAt === 1 ? 'Water store full' : `Water store at ${share(s.stopAt)}`)
          : st === 'running' ? `Melting ice · ${kw(g)}` : st === 'noIce' ? 'No ice in the hold' : 'No power';
      }
      const i = (count[m.kind] = (count[m.kind] ?? 0) + 1);
      machines.push({ name: `${MODULES[m.kind].name} ${i}`, text });
    }

    // The lamps' light changes only when the set of lit lamps does.
    const lit = new Set<number>();
    for (const l of this.lamps) if (r.on.has(l.id)) lit.add(l.id);
    let changed = lit.size !== this.lit.size;
    if (!changed) for (const id of lit) if (!this.lit.has(id)) { changed = true; break; }
    if (changed) this.powerRevision++;
    this.lit = lit;
    this.power = { networks: r.networks, on: r.on, unjoined: r.unjoined, granted: r.granted, battery: r.battery, solar: r.solar, netOf: r.netOf };
    let solarKW = 0, usedKW = 0;
    for (const net of r.networks) { solarKW += net.inKW; usedKW += net.usedKW; }
    this.network = { solarKW, usedKW, machines };
  }

  /** The pieces' collision shapes; the same object until the base changes. */
  shape(): BaseShape {
    this.refresh();
    return this.shapeNow;
  }

  /**
   * Whether a 1 m block (by its low corner) is kept whole for a piece (base design, 5): within protect.margin of a
   * footprint, from protect.below under the lowest leg's foot to protect.above over the roof.
   */
  protects(b: Vec3): boolean {
    const P = B.protect, cx = b.x + 0.5, cy = b.y + 0.5, cz = b.z + 0.5;
    // However the footprint is turned, a block whose middle is within its half diagonal of the margin touches it.
    const reach = P.margin + Math.SQRT1_2;
    if (this.hatchAt(b.x, b.y, b.z)) return true;
    // The block under a lift's bottom: its cage rests on it there.
    if (this.liftAt(b.x, b.y + 1, b.z)?.y0 === b.y + 1) return true;
    // The cell under a belt metre, and the ground in its own cell: the metre stands on them.
    for (const t of this.belts) if (t.x === b.x && t.z === b.z && (t.y - 1 === b.y || t.y === b.y)) return true;
    // A pole's or lamp's cells, and the cell it is fixed to: the block a floor pole or a pole lamp stands on, a
    // bracket's or wall lamp's wall. Neither can be dug while it is there, so nothing is left floating.
    if (this.powerPieceAt(b.x, b.y, b.z)) return true;
    for (const t of this.poles) if (sameCell(mountCell(t), b)) return true;
    for (const t of this.lamps) if (sameCell(mountCell(t), b)) return true;
    const pt = this.portShape;
    if (pt) {
      const e = extent('port');
      if (cy >= pt.y - P.below && cy <= pt.y + e.height + P.above && Math.abs(cx - pt.x) <= e.hx + reach && Math.abs(cz - pt.z) <= e.hz + reach) return true;
    }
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
    return this.padUnder(b);
  }

  private readonly padCell = { x: 0, y: 0, z: 0 };

  /** Whether a block is the top layer of a storage yard's pad: it is kept whole. */
  padUnder(b: Vec3): boolean {
    for (const m of this.modules) {
      if (!isYard(m.kind)) continue;
      const c = toYard(m, b.x, b.y, b.z, this.padCell);
      if (c.y === -1 && padPart(c.x, c.z, specOf(m))) return true;
    }
    return false;
  }

  /**
   * Why nothing may be put in a cell for a storage yard's sake, or null: over its tray, its mast or its post, and for a
   * piece (`tower` true) in a tower's place too. Its lanes are free. A rail crane's rails, and all its pad from the
   * height its towers end at up to its bridge's top, are kept open.
   */
  yardRefusal(x: number, y: number, z: number, tower: boolean): string | null {
    for (const m of this.modules) {
      if (!isYard(m.kind)) continue;
      const s = specOf(m), c = toYard(m, x, y, z, this.padCell), part = c.y >= 0 && c.y < s.guard ? padPart(c.x, c.z, s) : null;
      if (part === null) continue;
      if (s.crane && (part === 'rail' || part === 'tray' || c.y >= s.high)) return YARD_CRANE;
      if ( part === 'lane' || (part === 'post' && c.y > 2)) continue;
      if (part !== 'bay') return YARD_ARM;
      if (tower) return YARD_TOWER;
    }
    return null;
  }

  private refresh(): void {
    if (this.cache === this.revision) return;
    this.cache = this.revision;
    const shapes: ShapeModule[] = this.modules.map((m) => ({ kind: m.kind, x: m.x, y: m.y, z: m.z, yaw: m.yaw }));
    for (const h of this.hatches) shapes.push({ kind: 'hatch', x: h.x + 0.5, y: h.y, z: h.z + 0.5, yaw: hatchYaw(h.dir) });
    // A belt's slab is flat at its floor; the walker steps over the rest of its top.
    for (const t of this.belts) shapes.push({ kind: 'belt', x: t.x + 0.5, y: t.y + t.floor, z: t.z + 0.5, yaw: 0 });
    // A floor pole's post is solid; brackets and lamps are not.
    for (const p of this.poles) if (!p.bracket) shapes.push({ kind: 'pole', x: p.x + 0.5, y: p.y, z: p.z + 0.5, yaw: 0 });
    const u = this.builder;
    if (u) shapes.push({ kind: 'builder', x: u.x, y: u.y, z: u.z, yaw: u.yaw }, { kind: 'post', ...builderPost(u), yaw: u.yaw });
    // Each machine arm's post is solid too (machine arms design, 2), inside its machine's protected margin.
    for (const m of this.modules) {
      const post = armPost(m);
      if (post) shapes.push({ kind: 'post', ...post, yaw: m.yaw });
    }
    // A storage yard's mast, tray and control post, with its foot.
    for (const m of this.modules) {
      if (!isYard(m.kind)) continue;
      shapes.push({ kind: 'yardpost', ...postAt(m), yaw: m.yaw });
      if (m.kind === 'yardarm') {
        shapes.push({ kind: 'yardmast', x: m.x, y: m.y, z: m.z, yaw: m.yaw, id: m.id, top: this.yards.get(m.id)?.mast ?? 0 });
        shapes.push({ kind: 'yardtray', ...trayAt(m), yaw: m.yaw });
        continue;
      }
      // A rail crane's rails, a shape for each 4 m, and its bridge's legs where they stand now (`setBridge`).
      const s = specOf(m), r = this.yards.get(m.id)?.r ?? 0;
      for (const side of [-1, 1]) {
        const at = (z: number): { x: number; y: number; z: number; yaw: number } => {
          const [ox, oz] = turn(side * s.half, z, m.yaw);
          return { x: m.x + ox, y: m.y, z: m.z + oz, yaw: m.yaw };
        };
        for (let z = s.z1 + 0.5 - SECTION / 2; z > s.z0; z -= SECTION) shapes.push({ kind: 'cranerail', ...at(z) });
        shapes.push({ kind: 'craneleg', ...at(r), id: m.id, side: side * s.half, from: { x: m.x, z: m.z } });
      }
    }
    // The port's arm's post with the port (conveyor belts, 9).
    if (this.portShape) shapes.push(this.portShape, { kind: 'post', ...portPost(this.portShape), yaw: this.portShape.yaw });
    // The lander (solid things): its body, legs and pads, once its pad point is known.
    const ld = this.landerAt;
    if (ld) shapes.push({ kind: this.landerShape, x: ld.x, y: ld.y, z: ld.z, yaw: this.landerYaw });
    shapes.push(...this.wreckShapes);
    // Each lift's power tower over its top stop.
    for (const l of this.lifts) shapes.push({ kind: l.size === 2 ? 'bigtower' : 'tower', x: l.x + l.size / 2, y: l.y1, z: l.z + l.size / 2, yaw: 0 });
    // Each lift's cage at its floor's height now; the session moves it with setCage between rebuilds.
    this.shapeNow = new BaseShape(shapes, this.lifts.map((l) => ({ id: l.id, x: l.x, z: l.z, y0: l.y0, top: liftTop(l), y: l.cage, size: l.size })));
  }
}

/** A footprint: middle, yaw and half extents. */
export interface Rect { x: number; z: number; yaw: number; hx: number; hz: number }

export const rectOf = (m: { kind: ModuleKind; x: number; z: number; yaw: number }): Rect =>
  ({ x: m.x, z: m.z, yaw: m.yaw, hx: MODULES[m.kind].half.x, hz: MODULES[m.kind].half.z });

/** A storage yard's whole pad on the ground. */
export function padRect(m: { x: number; z: number; yaw: number } & YardMachine): Rect {
  const s = specOf(m);
  return stripRect(m, s.half, s.z0, s.z1);
}
/** The cells z0 to z1 along a yard's frame, across all its width. */
function stripRect(m: { x: number; z: number; yaw: number }, half: number, z0: number, z1: number): Rect {
  const [ox, oz] = turn(0, (z0 + z1) / 2, m.yaw);
  return { x: m.x + ox, z: m.z + oz, yaw: m.yaw, hx: half + 0.5, hz: (z1 - z0 + 1) / 2 };
}
/** A crane's k-th rail section on the ground, laid or not. */
export function sectionRect(m: { x: number; z: number; yaw: number }, k: number): Rect {
  const { z0, z1 } = sectionCells(k);
  return stripRect(m, specOf({ kind: 'railcrane' }).half, z0, z1);
}
/** A rail section to lay to a crane (`crane` its id, −1 for none near): the world cell its frame turns about, `pad` its cells coloured. */
export interface RailPlacement { kind: 'rail'; crane: number; x: number; y: number; z: number; yaw: number; why: string | null; pad: Uint8Array }
/** The storage yards' pads: no machine, hatch, lift or builder stands on one. */
const padRects = (base: Base): Rect[] => base.modules.filter((m) => isYard(m.kind)).map(padRect);
/** Refusals: the cell is the yard's arm's, or a tower's. */
export const YARD_ARM = "The storage yard's arm needs that open";
export const YARD_CRANE = 'The rail crane needs that open';
export const YARD_TOWER = 'A storage yard tower stands there';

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
/**
 * Whether E works the builder unit rather than the lander (base part 1b, 3): the view's ray from the eye meets the
 * builder's box within its reach. Looking anywhere else, E boards as it always did.
 */
export function builderLooked(u: { x: number; y: number; z: number; yaw: number }, eye: Vec3, dir: Vec3): boolean {
  const [w, h, d] = T.base.builder.size, reach = T.base.builder.reach;
  // The ray in the builder's frame: the box spans ±w/2 across, ±d/2 along, and its height up from its foot.
  const [ox, oz] = toLocal(u, eye.x, eye.z), [tx, tz] = toLocal(u, eye.x + dir.x, eye.z + dir.z);
  const o = [ox, eye.y - u.y, oz], v = [tx - ox, dir.y, tz - oz], lo = [-w / 2, 0, -d / 2], hi = [w / 2, h, d / 2];
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len < 1e-9) return false;
  let t0 = 0, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    const k = v[i] / len;
    if (Math.abs(k) < 1e-12) {
      if (o[i] < lo[i] || o[i] > hi[i]) return false;
      continue;
    }
    let a = (lo[i] - o[i]) / k, b = (hi[i] - o[i]) / k;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return false;
  }
  // Within reach along the ground from where you stand, as the builder's reach is measured.
  return (t0 * Math.hypot(v[0], v[2])) / len <= reach;
}
const hatchRect = (h: { x: number; z: number }): Rect => ({ x: h.x + 0.5, z: h.z + 0.5, yaw: 0, hx: 0.5, hz: 0.5 });
/** A lift's footprint on the ground: size × size cells from (x, z). */
const liftRect = (l: { x: number; z: number; size?: number }): Rect => {
  const h = (l.size ?? 1) / 2;
  return { x: l.x + h, z: l.z + h, yaw: 0, hx: h, hz: h };
};

/** The loading port's footprint. */
const portRect = (p: ShapeModule): Rect => ({ x: p.x, z: p.z, yaw: p.yaw, hx: extent('port').hx, hz: extent('port').hz });

/**
 * Footprints a new piece keeps clear of besides machines, hatches and the builder: the machine arms' posts (machine arms
 * design, 2), the loading port and its arm's post (conveyor belts, 9).
 */
function fixtures(base: Base): Rect[] {
  const out: Rect[] = [];
  if (base.builder) out.push(postRect(builderPost(base.builder), base.builder.yaw));
  for (const m of base.modules) {
    const post = armPost(m);
    if (post) out.push(postRect(post, m.yaw));
  }
  if (base.port) out.push(portRect(base.port), postRect(portPost(base.port), base.port.yaw));
  return out;
}

/**
 * Every footprint on the base's ground: machines, hatches, belt metres, the builder, the arm posts and the loading port
 * (what a storage arm's hand-off spot keeps clear of, logistics design 3).
 */
export function pieceRects(base: Base): Rect[] {
  const out = base.modules.map(rectOf);
  for (const h of base.hatches) out.push(hatchRect(h));
  for (const b of base.belts) out.push(hatchRect(b));
  if (base.builder) out.push(builderRect(base.builder));
  out.push(...fixtures(base), ...padRects(base));
  return out;
}

/**
 * Whether the builder unit, and its arm's post, would stand clear of the loading port, the belt metres and the lifts'
 * shafts at a spot.
 */
export function builderFits(base: Base, s: { x: number; y: number; z: number; yaw: number }): boolean {
  const own = [builderRect(s), postRect(builderPost(s), s.yaw)];
  const others = base.belts.map(hatchRect);
  for (const l of base.lifts) others.push(liftRect(l));
  others.push(...padRects(base));
  if (base.port) others.push(portRect(base.port));
  return !own.some((r) => others.some((o) => overlap(r, o)));
}

/** The grid direction a yaw turns the frame's +z onto (base part 1b, 5: with the view's yaw, the front faces you). */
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
 * Works out a hatch in a cell (base part 1b, 5): within range of the lander; both its cells empty;
 * something under the lower one; clear of the lander's 5 m, machines, the builder, the arm posts, the loading port, belt
 * metres and anyone standing; then the kit.
 */
export function planHatch(base: Base, cell: Cell, dir: Dir, env: HatchEnv): HatchPlacement {
  const out: HatchPlacement = { kind: 'hatch', x: cell.x, y: cell.y, z: cell.z, dir, why: null };
  const fail = (why: string): HatchPlacement => {
    out.why = why;
    return out;
  };
  if (!base.inRange(cell.x + 0.5, cell.z + 0.5, env.lander)) return fail('Too far from the lander');
  if (base.liftAt(cell.x, cell.y, cell.z) || base.liftAt(cell.x, cell.y + 1, cell.z)) return fail(LIFT_HERE);
  for (const k of [0, 1]) if (env.world(cell.x, cell.y + k, cell.z) !== EMPTY) return fail('Blocked');
  const below = env.world(cell.x, cell.y - 1, cell.z);
  if (below === UNKNOWN) return fail('Blocked');
  if (below === EMPTY) return fail('Needs ground under it');
  const rect = hatchRect(cell), H = T.base.hatch.size[1];
  if (base.byLander(rect, env.lander)) return fail('Blocked');
  if ([...base.modules.map(rectOf), ...padRects(base)].some((r) => overlap(rect, r))) return fail('Blocked');
  if (base.builder && overlap(rect, builderRect(base.builder))) return fail('Blocked');
  if (fixtures(base).some((f) => overlap(rect, f))) return fail('Blocked');
  if (base.beltAt(cell.x, cell.y, cell.z) || base.beltAt(cell.x, cell.y + 1, cell.z)) return fail('Blocked');
  if (base.powerPieceAt(cell.x, cell.y, cell.z) || base.powerPieceAt(cell.x, cell.y + 1, cell.z)) return fail('Blocked');
  if (env.bodies.some((b) => distToRect(rect, b) < T.onFoot.radius && b.y < cell.y + H && b.y + T.onFoot.height > cell.y)) return fail('Blocked');
  if (wireHits(base, cellBox(cell, 2))) return fail(ON_WIRE);
  const why = env.short('hatch');
  return why ? fail(why) : out;
}

/** What `linkBelts` works out. */
export interface BeltLinks { next: Int32Array<ArrayBuffer>; e0: Float64Array<ArrayBuffer>; e1: Float64Array<ArrayBuffer>; exits: ReadonlyMap<number, readonly number[]> }

/**
 * The belts' run graph and joint heights (conveyor belts, 5). A metre's next is the belt one step along its direction
 * at the same height, else a step up, else a step down, never one pointing straight back into it, and never one whose
 * floor is more than T.belts.maxStep above or below its own (that metre is then a run's end).
 *
 * Upright metres (mines stage 3): one's next is the upright metre straight over it; a column's top metre's is the flat
 * belt one cell up and one forward along its direction, else none. A flat belt links into an upright metre only at
 * its own height, and only into a column's bottom metre, from any side. An upright metre's joint heights are its own
 * floor (`e0`) and the floor a metre over it (`e1`); they are not used for its path.
 *
 * The joint heights are floor heights (y + floor) at each metre's back edge (`e0`) and front edge (`e1`): the back edge
 * is the highest floor of the metre and every metre feeding it, and the front edge is its next's back edge, or its own
 * floor at a run's end. Its top runs straight between them, T.belts.height up, so a whole-block step is a ramp on the
 * lower metre, a dip is bridged level and a join's feeders share its back edge; the top is never under either floor.
 *
 * A fork (material network) has no next of its own: `exits` has the belts it can send on to, by its index. Those are the
 * belts beside it (a step up or down as for a next) that lead straight away from it, or start there and lead off to a
 * side; and, straight ahead of it (`dir`), another fork. Any belt pointing at a fork leads into it. It stands level, as high as the
 * highest floor of its own, its feeders' and its exits'.
 */
export function linkBelts(belts: readonly Belt[]): BeltLinks {
  const n = belts.length, next = new Int32Array(n).fill(-1), e0 = new Float64Array(n), e1 = new Float64Array(n);
  const cell = new Map<number, number>();
  belts.forEach((b, i) => cell.set(cellKey(b.x, b.y, b.z), i));
  const at = (x: number, y: number, z: number) => cell.get(cellKey(x, y, z));
  const upAt = (x: number, y: number, z: number): boolean => {
    const j = at(x, y, z);
    return j !== undefined && !!belts[j].up;
  };
  belts.forEach((b, i) => {
    const [dx, dz] = DIRS[b.dir];
    if (b.fork) return;
    if (b.up) {
      const j = at(b.x, b.y + 1, b.z);
      if (j !== undefined && belts[j].up) next[i] = j;
      else {
        const h = at(b.x + dx, b.y + 1, b.z + dz);
        if (h !== undefined && !belts[h].up) next[i] = h;
      }
      return;
    }
    for (const dy of [0, 1, -1]) {
      const j = at(b.x + dx, b.y + dy, b.z + dz);
      if (j === undefined) continue;
      const o = belts[j], [ex, ez] = DIRS[o.dir];
      if (o.up) {
        if (dy !== 0 || upAt(o.x, o.y - 1, o.z)) continue;
        next[i] = j;
        break;
      }
      if (!o.fork && o.x + ex === b.x && o.z + ez === b.z) continue;
      if (Math.abs(o.y + o.floor - b.y - b.floor) > T.belts.maxStep + EPS) continue;
      next[i] = j;
      break;
    }
  });
  const exits = forkExits(belts, next, at, upAt);
  belts.forEach((b, i) => (e0[i] = b.y + b.floor));
  for (let i = 0; i < n; i++) {
    const j = next[i];
    if (j >= 0 && !belts[i].up && !belts[j].up) e0[j] = Math.max(e0[j], belts[i].y + belts[i].floor);
  }
  // Forks stand level with their highest neighbour; one leading into another settles in a few rounds.
  for (let k = 0, again = exits.size > 0; again && k < 8; k++) {
    again = false;
    for (const [i, out] of exits) {
      let top = e0[i];
      for (const j of out) if (!belts[j].up) top = Math.max(top, belts[j].fork ? e0[j] : belts[j].y + belts[j].floor);
      if (top > e0[i]) (e0[i] = top, again = true);
      for (const j of out) if (!belts[j].up && e0[j] < top) (e0[j] = top, again = true);
    }
  }
  for (let i = 0; i < n; i++) {
    const b = belts[i];
    e1[i] = b.fork ? e0[i] : b.up ? b.y + 1 + b.floor : next[i] >= 0 ? e0[next[i]] : b.y + b.floor;
  }
  return { next, e0, e1, exits };
}

/** Each fork's exits (`linkBelts`), by its index, in the order of DIRS. */
function forkExits(
  belts: readonly Belt[], next: Int32Array, at: (x: number, y: number, z: number) => number | undefined, upAt: (x: number, y: number, z: number) => boolean,
): Map<number, number[]> {
  const out = new Map<number, number[]>();
  let fed: Set<number> | null = null;
  belts.forEach((b, i) => {
    if (!b.fork) return;
    fed ??= new Set(next);
    const list: number[] = [];
    DIRS.forEach(([dx, dz], d) => {
      for (const dy of [0, 1, -1]) {
        const j = at(b.x + dx, b.y + dy, b.z + dz);
        if (j === undefined) continue;
        const o = belts[j], back = o.dir === (d + 2) % 4;
        if (o.fork) {
          if (b.dir !== d || back) break;
        } else if (o.up) {
          if (dy !== 0) continue;
          if (upAt(o.x, o.y - 1, o.z) || fed!.has(j)) break;
        } else if (back || (o.dir !== d && fed!.has(j))) break;
        if (!o.up && Math.abs(o.y + o.floor - b.y - b.floor) > T.belts.maxStep + EPS) continue;
        list.push(j);
        break;
      }
    });
    out.set(i, list);
  });
  return out;
}

/**
 * Whether a metre's top between joint heights e0 and e1, with a rider on it (a drop's height over the top), rises into
 * the cell `up` cells above it (1 by default), which must then be clear (conveyor belts, 5). A steep step onto fuller
 * ground can reach two up.
 */
export function risesAbove(b: Belt, e0: number, e1: number, up = 1): boolean {
  return Math.max(e0, e1) + T.belts.height + T.blockDig.dropSize > b.y + up + EPS;
}

/**
 * Why laying `nb` leaves no room over a top that rises into a cell above it, or null: its own top and those of the
 * metres whose joint heights it changes. Each cell it rises into (one up, and two up for a steep one) must be empty and
 * hold no belt, pole or lamp ('No room for the ramp'), and no wire may run through it (ON_WIRE) (conveyor belts, 5).
 */
function rampRoom(base: Base, nb: Belt, world: CellAt): string | null {
  const was = linkBelts(base.belts), belts = [...base.belts, nb], now = linkBelts(belts), m = belts.length - 1;
  const check = (b: Belt, up: number): string | null => {
    const { x, z } = b, y = b.y + up;
    if (world(x, y, z) !== EMPTY || base.beltAt(x, y, z) || base.powerPieceAt(x, y, z) || base.liftAt(x, y, z)) return 'No room for the ramp';
    return wireHits(base, cellBox({ x, y, z })) ? ON_WIRE : null;
  };
  for (let k = 0; k <= m; k++) {
    if (k !== m && was.e0[k] === now.e0[k] && was.e1[k] === now.e1[k]) continue;
    const b = belts[k];
    if (b.up) continue;
    for (const up of [1, 2]) {
      if (!risesAbove(b, now.e0[k], now.e1[k], up)) continue;
      const why = check(b, up);
      if (why) return why;
    }
  }
  return null;
}

/** A refusal: the ground in the cell is too full to lay a belt on, and the cell above takes it (conveyor belts, 1). */
export const TOO_FULL = 'Too full: lay it one higher';

/** What placing a belt metre needs from the world: the same as a hatch. */
export interface BeltEnv extends HatchEnv {
  /**
   * How far up a cell of partial ground its ground's top is at the cell's middle (0..1), or null where the cell holds
   * no partial ground. A belt rests on that ground and keeps it. Left out, no cell holds partial ground.
   */
  floorAt?: (cell: Cell) => number | null;
}
/** `up` marks an upright metre (mines stage 3): `planUpBelt`'s; `fork` a belt fork (material network); left out for a flat one. */
export interface BeltPlacement { kind: 'belt'; x: number; y: number; z: number; dir: Dir; floor: number; up?: boolean; fork?: boolean; why: string | null }

/**
 * Works out a belt metre in a cell (conveyor belts, 1): within range of the lander; the cell empty or partial ground no
 * fuller than T.belts.maxFloor (the metre rests on top of it), with something under it (partial ground only if fuller);
 * clear of the lander, machines, the builder, hatches, the arm posts, the loading port, anyone standing, and any belt
 * there or straight over or under it; room over every top it makes rise into the cell above (conveyor belts, 5); then the kit.
 */
export function planBelt(base: Base, cell: Cell, dir: Dir, env: BeltEnv, fork = false): BeltPlacement {
  const floor = env.floorAt?.(cell) ?? null;
  const out: BeltPlacement = { kind: 'belt', x: cell.x, y: cell.y, z: cell.z, dir, floor: floor ?? 0, ...(fork ? { fork: true } : {}), why: null };
  const fail = (why: string): BeltPlacement => {
    out.why = why;
    return out;
  };
  if (!base.inRange(cell.x + 0.5, cell.z + 0.5, env.lander)) return fail('Too far from the lander');
  if (base.liftAt(cell.x, cell.y, cell.z)) return fail(LIFT_HERE);
  const yard = base.yardRefusal(cell.x, cell.y, cell.z, true);
  if (yard) return fail(yard);
  if (env.world(cell.x, cell.y, cell.z) !== EMPTY && floor === null) return fail('Blocked');
  if (base.tipsOutAt(cell.x, cell.y, cell.z)) return fail(TIPS_OUT);
  if (floor !== null && floor > T.belts.maxFloor + EPS) return fail(TOO_FULL);
  const below = env.world(cell.x, cell.y - 1, cell.z);
  if (below === UNKNOWN) return fail('Blocked');
  // Partial ground under it is support only when it nearly fills its cell, whatever its middle reads.
  const under = env.floorAt?.({ x: cell.x, y: cell.y - 1, z: cell.z }) ?? null;
  if (under !== null ? under <= T.belts.maxFloor + EPS : below === EMPTY) return fail('Needs ground under it');
  const rect = hatchRect(cell), H = T.belts.height;
  if (base.byLander(rect, env.lander)) return fail('Blocked');
  if (base.beltAt(cell.x, cell.y, cell.z) || base.beltAt(cell.x, cell.y + 1, cell.z) || base.beltAt(cell.x, cell.y - 1, cell.z)) return fail('Blocked');
  if (base.modules.some((m) => overlap(rect, rectOf(m)))) return fail('Blocked');
  if (base.builder && overlap(rect, builderRect(base.builder))) return fail('Blocked');
  if (base.hatches.some((h) => overlap(rect, hatchRect(h)))) return fail('Blocked');
  if (fixtures(base).some((f) => overlap(rect, f))) return fail('Blocked');
  if (env.bodies.some((b) => distToRect(rect, b) < T.onFoot.radius && b.y < cell.y + out.floor + H && b.y + T.onFoot.height > cell.y)) return fail('Blocked');
  if (base.powerPieceAt(cell.x, cell.y, cell.z)) return fail('Blocked');
  const ramp = rampRoom(base, { id: -1, x: cell.x, y: cell.y, z: cell.z, dir, fromKit: false, floor: out.floor, ...(fork ? { fork: true } : {}) }, env.world);
  if (ramp) return fail(ramp);
  if (wireHits(base, cellBox(cell))) return fail(ON_WIRE);
  const why = env.short(fork ? 'fork' : 'belt');
  return why ? fail(why) : out;
}

/** A refusal: the cell over an upright column's top, where what it carries tips out, must stay open (mines stage 3). */
export const TIPS_OUT = 'An upright belt tips out there';

/**
 * Works out an upright belt metre in a cell (mines stage 3): within range of the lander; the cell open (no ground, not
 * the partial kind either) and the cell over it open too, for what tips out; on closed ground (partial ground only if
 * fuller than T.belts.maxFloor) or on another upright metre; clear of the lander, machines, the builder, hatches, the
 * arm posts, the loading port, anyone standing, any belt in its cell or under it, poles and lamps in either cell, a belt
 * ramp rising into either, and wires through either; then the kit.
 */
export function planUpBelt(base: Base, cell: Cell, dir: Dir, env: BeltEnv): BeltPlacement & { up: true } {
  const out: BeltPlacement & { up: true } = { kind: 'belt', x: cell.x, y: cell.y, z: cell.z, dir, floor: 0, up: true, why: null };
  const fail = (why: string): BeltPlacement & { up: true } => {
    out.why = why;
    return out;
  };
  const { x, y, z } = cell;
  if (!base.inRange(x + 0.5, z + 0.5, env.lander)) return fail('Too far from the lander');
  // Its own cell, and the cell over it that what it carries tips out into.
  if (base.liftAt(x, y, z) || base.liftAt(x, y + 1, z)) return fail(LIFT_HERE);
  const yard = base.yardRefusal(x, y, z, true);
  if (yard) return fail(yard);
  if (env.world(x, y, z) !== EMPTY || env.floorAt?.(cell) != null || base.beltAt(x, y, z)) return fail('Blocked');
  const below = env.world(x, y - 1, z), under = base.beltAt(x, y - 1, z);
  if (below === UNKNOWN) return fail('Blocked');
  if (under && !under.up) return fail('Needs ground under it');
  const partial = env.floorAt?.({ x, y: y - 1, z }) ?? null;
  if (!under && (partial !== null ? partial <= T.belts.maxFloor + EPS : below === EMPTY)) return fail('Needs ground under it');
  const rect = hatchRect(cell);
  if (base.byLander(rect, env.lander)) return fail('Blocked');
  if (base.modules.some((m) => overlap(rect, rectOf(m)))) return fail('Blocked');
  if (base.builder && overlap(rect, builderRect(base.builder))) return fail('Blocked');
  if (base.hatches.some((h) => overlap(rect, hatchRect(h)) && h.y <= y + 1 && h.y + 2 > y)) return fail('Blocked');
  if (fixtures(base).some((f) => overlap(rect, f))) return fail('Blocked');
  if (base.powerPieceAt(x, y, z)) return fail('Blocked');
  if (env.bodies.some((b) => distToRect(rect, b) < T.onFoot.radius && b.y < y + 1 && b.y + T.onFoot.height > y)) return fail('Blocked');
  if (env.world(x, y + 1, z) !== EMPTY || base.beltAt(x, y + 1, z) || base.powerPieceAt(x, y + 1, z)) return fail('No room above it');
  if (base.rampUnder(x, y, z) || base.rampUnder(x, y + 1, z)) return fail(RAMP_UNDER);
  if (wireHits(base, cellBox(cell, 2))) return fail(ON_WIRE);
  const why = env.short('upbelt');
  return why ? fail(why) : out;
}

/** What laying a lift needs from the world. */
export interface LiftEnv {
  /** Whether a world cell is open (no ground or block in it). */
  open(ix: number, iy: number, iz: number): boolean;
  /**
   * The planet's original ground height over a column's middle, m (undug): only how high a column must be open to
   * count as open to the sky.
   */
  surface(x: number, z: number): number;
  /** How far up a cell its partial ground is (0..1), or null where it holds none, as for belts. Left out, none. */
  floorAt?: (cell: Cell) => number | null;
  /** Why the kit cannot give a piece, or null. */
  short(kind: BuildKind): string | null;
  /** The lander: a lift stands within base.range of it, as every piece does. */
  lander: Vec3;
}
/**
 * A lift to lay: its footprint, size × size cells from (x, z) up x and z (1 for the lift, 2 for the big lift), from its
 * bottom cell y0 to its top stop's cell y1.
 */
export interface LiftPlacement { kind: 'lift'; x: number; z: number; y0: number; y1: number; size: LiftSize; wires: Wire[]; why: string | null }

/**
 * The low corner of a size × size footprint laid from an aimed cell (edit and big lift, 4): the aimed cell is the
 * corner nearest the viewer, the others lying away from them along x and z. Looking along -x, the footprint runs to -x
 * of the aimed cell (its corner one lower); along +x, or straight across, up from it; the same in z.
 */
export function liftCorner(cell: { x: number; z: number }, size: number, viewDir: { x: number; z: number }): { x: number; z: number } {
  const back = size - 1;
  return { x: viewDir.x < 0 ? cell.x - back : cell.x, z: viewDir.z < 0 ? cell.z - back : cell.z };
}

/**
 * Works out a lift laid from an aimed floor cell (mines stage 4), within base.range of the lander. A big lift (size 2,
 * edit and big lift, 4) takes the 2 × 2 footprint whose corner nearest the viewer is the aimed cell (`liftCorner`, by
 * `viewDir`), and every rule below holds for each of its columns. Each floor cell holding partial ground fuller than
 * T.belts.maxFloor starts it one cell up; partial ground less full, or floors not all at one height, is refused
 * (LIFT_UNEVEN). Its bottom cells (y0) are open on closed ground. Going up through open cells, its top stop (y1) is the
 * first height whose columns are open to the sky (from it up to 3 cells over it and to 2 m over each column's original
 * ground) with a floor beside the footprint to step out onto: a side cell open, on closed ground, and open to the sky
 * too. A closed cell on the way: blocked; none within lift.maxHeight cells: too tall. A top under 2 cells up is looked
 * past (in a shaft a cell wider the bottom beside it reads as a floor open to the sky) to one from 2 up; with none, it
 * is not a shaft. The cells over y1 the cage reaches into (`liftTop`) and the power tower's (`towerTop`) must be open. No belt, upright belt or its
 * tip-out, belt ramp, pole, lamp, hatch, other lift, machine, the builder, an arm post or the loading port in any cell
 * of the run or the tower; no wire through them; then the kit ('lift', or 'biglift' for size 2); then its wires (`wiresFor`
 * from its tower's socket, `liftSocket`).
 */
export function planLift(base: Base, cell: Cell, env: LiftEnv, size: LiftSize = 1, viewDir: { x: number; z: number } = { x: 0, z: 0 }): LiftPlacement {
  const { x, z } = liftCorner(cell, size, viewDir);
  const out: LiftPlacement = { kind: 'lift', x, z, y0: cell.y, y1: cell.y, size, wires: [], why: null };
  const fail = (why: string): LiftPlacement => {
    out.why = why;
    return out;
  };
  // Each column of the footprint, (x, z) first.
  const cols: [number, number][] = [];
  for (let i = 0; i < size; i++) for (let k = 0; k < size; k++) cols.push([x + i, z + k]);
  const half = size / 2;
  if (!base.inRange(x + half, z + half, env.lander)) return fail('Too far from the lander');
  // Each floor cell's partial ground: all must start the run at the same height.
  let up: boolean | null = null;
  for (const [cx, cz] of cols) {
    const floor = env.floorAt?.({ x: cx, y: cell.y, z: cz }) ?? null;
    const full = floor !== null && floor > EPS;
    if (full && floor <= T.belts.maxFloor + EPS) return fail(LIFT_UNEVEN);
    if (up !== null && up !== full) return fail(LIFT_UNEVEN);
    up = full;
  }
  if (up) out.y0 = out.y1 = cell.y + 1;
  const y0 = out.y0;
  for (const [cx, cz] of cols) if (!env.open(cx, y0, cz)) return fail('Blocked');
  for (const [cx, cz] of cols) if (env.open(cx, y0 - 1, cz)) return fail('Needs ground under it');
  // Whether a column is open from y up to 3 cells over it and to 2 m over its original ground.
  const sky = (cx: number, cz: number, y: number): boolean => {
    const top = Math.max(y + 3, Math.ceil(env.surface(cx + 0.5, cz + 0.5) + 2) - 1);
    for (let k = y; k <= top; k++) if (!env.open(cx, k, cz)) return false;
    return true;
  };
  const sides = liftSides({ x, z, size });
  const stepOut = (y: number): boolean => sides.some((c) =>
    env.open(c.x, y, c.z) && !env.open(c.x, y - 1, c.z) && sky(c.x, c.z, y));
  const allOpen = (y: number): boolean => cols.every(([cx, cz]) => env.open(cx, y, cz));
  // The first top from a height up; null at a closed cell or past maxHeight.
  const find = (from: number): number | null => {
    for (let y = from; y - y0 + 1 <= T.lift.maxHeight; y++) {
      if (!allOpen(y)) return null;
      if (stepOut(y) && cols.every(([cx, cz]) => sky(cx, cz, y))) return y;
    }
    return null;
  };
  const first = find(y0);
  if (first === null) {
    for (let y = y0; y - y0 + 1 <= T.lift.maxHeight; y++) if (!allOpen(y)) return fail('Blocked');
    return fail('Too tall for a lift');
  }
  // A top under 2 cells up may be only the shaft's own bottom beside it (a shaft a cell wider): look on from 2 up.
  const y1 = first - y0 >= 2 ? first : find(y0 + 2);
  out.y1 = y1 ?? first;
  if (y1 === null) return fail('Lay it at the bottom of a shaft');
  // The cage's room over the top stop and the power tower's cells, up to the higher.
  const top = liftRoomTop(out);
  for (let y = y1 + 1; y <= top; y++) if (!allOpen(y)) return fail('Blocked');
  for (const [cx, cz] of cols) {
    for (let y = y0; y <= top; y++) {
      if (base.beltAt(cx, y, cz) || base.tipsOutAt(cx, y, cz) || base.rampUnder(cx, y, cz)) return fail('Blocked');
      if (base.powerPieceAt(cx, y, cz) || base.hatchAt(cx, y, cz) || base.liftAt(cx, y, cz)) return fail('Blocked');
    }
  }
  const rect = liftRect(out), yTop = top + 1;
  if (base.modules.some((m) => m.y - Math.max(0, ...m.legs) < yTop && m.y + MODULES[m.kind].height > y0 && overlap(rect, rectOf(m)))) return fail('Blocked');
  if (padRects(base).some((r) => overlap(rect, r))) return fail('Blocked');
  if (base.builder && base.builder.y < yTop && base.builder.y + B.builder.size[1] > y0 && overlap(rect, builderRect(base.builder))) return fail('Blocked');
  if (fixtures(base).some((f) => overlap(rect, f))) return fail('Blocked');
  const box = liftBox(out);
  if (wireHits(base, box)) return fail(ON_WIRE);
  const why = env.short(liftKind(out));
  if (why) return fail(why);
  // Its wires from the tower's socket, as a source's; none is no refusal (it says "No power" until a pole is near).
  // Its own tower is no obstacle to them: only its cage's room is.
  out.wires = wiresFor(base, liftSocket(out), env, [liftRunBox(out)]);
  // Past maxWires none would be made: it plans none, so its ghost shows none.
  if (base.wires.length + out.wires.length > T.power.maxWires) out.wires = [];
  return out;
}

/** A lift's words while it has no power, or too little (its panel's and its call button's). */
export const NO_POWER = 'No power';
export const NOT_ENOUGH_POWER = 'Not enough power';

/** A refusal: a power wire passes through the piece's room (mines stage 2). */
export const ON_WIRE = 'A power wire runs there';
/** A refusal: a pole or a wall lamp with no closed cell beside it. */
export const NEEDS_SUPPORT = 'It needs a floor, a wall or a ceiling';

/** A floor pole's wire point is at its top; a bracket's is its cell's middle. */
export const polePoint = (p: { x: number; y: number; z: number; bracket: boolean }): Vec3 =>
  ({ x: p.x + 0.5, y: p.y + (p.bracket ? 0.5 : T.power.poleHeight), z: p.z + 0.5 });

/**
 * A source's access point: the socket on its mast, mastOut past its +x side, mastHeight over its floor. A storage
 * yard's: the top of its control post.
 */
export function accessPoint(m: { kind: ModuleKind; x: number; y: number; z: number; yaw: number }): Vec3 {
  if (isYard(m.kind)) return yardSocket(m);
  const [ox, oz] = turn(MODULES[m.kind].half.x + T.power.mastOut, 0, m.yaw);
  return { x: m.x + ox, y: m.y + T.power.mastHeight, z: m.z + oz };
}

/** Where wires meet a node: a pole's wire point, a source's access point or a lift's socket; null for anything else. */
export function wirePoint(base: Base, id: number): Vec3 | null {
  const p = base.getPole(id);
  if (p) return polePoint(p);
  const l = base.getLift(id);
  if (l) return liftSocket(l);
  const m = base.get(id);
  return m && isWired(m.kind) ? accessPoint(m) : null;
}

/** Where a lift joins power (mines stage 4): its top cells' middle (the big lift's, over its 2 × 2's middle). */
export const liftPoint = (l: { x: number; z: number; y1: number; size?: number }): Vec3 => {
  const h = (l.size ?? 1) / 2;
  return { x: l.x + h, y: l.y1 + 0.5, z: l.z + h };
};

/**
 * Whether the world is loaded over the wireReach square about a point: `ready` at every column of a grid over it, a
 * quarter of wireReach apart (its corners, edges and middle among them).
 */
export function reachReady(p: Vec3, ready: (x: number, z: number) => boolean): boolean {
  const r = T.power.wireReach, step = r / 4;
  for (let dx = -r; dx <= r + EPS; dx += step) for (let dz = -r; dz <= r + EPS; dz += step) if (!ready(p.x + dx, p.z + dz)) return false;
  return true;
}

/**
 * A lift's wire point (lift power tower): the socket box on its tower's leg at the footprint's +x/+z corner, half a
 * post in from the corner so it lies in the lift's own tower cell, lift.tower.socket over its top stop's floor.
 */
export const liftSocket = (l: { x: number; z: number; y1: number; size?: number }): Vec3 => {
  const s = l.size ?? 1, inset = T.lift.post / 2;
  return { x: l.x + s - inset, y: l.y1 + T.lift.tower.socket, z: l.z + s - inset };
};

/** What a lift draws while it moves, kW: power.liftKW, or lift.bigPower for the big lift (edit and big lift, 4). */
export const liftKW = (l: { size?: number }): number => (l.size === 2 ? T.lift.bigPower : T.power.liftKW);

/**
 * Where a power user is, for joining and wire distance: a wall lamp's cell middle, a pole lamp's light, a lift's
 * socket (it joins its own node there), a generator's, extractor's or enricher's middle 1 m up; null for anything else.
 */
export function userPoint(base: Base, id: number): Vec3 | null {
  const l = base.lamps.find((o) => o.id === id);
  if (l) return { x: l.x + 0.5, y: l.y + (l.kind === 'polelamp' ? T.power.poleLampLight : 0.5), z: l.z + 0.5 };
  const lift = base.getLift(id);
  if (lift) return liftSocket(lift);
  const m = base.get(id);
  if (m && isYard(m.kind)) return accessPoint(m);
  return m && (m.kind === 'generator' || m.kind === 'extractor' || m.kind === 'enricher' || m.kind === 'venttap' || m.kind === 'fuelmaker' || m.kind === 'launcher') ? { x: m.x, y: m.y + 1, z: m.z } : null;
}

/**
 * The node a user at `p` joins, as the power solver picks it: the nearest within the area among networks with a source
 * (a solar array or a battery); only with none in reach, the nearest of any network. The lower id wins a tie; null for
 * none. `net` gives each node's network.
 */
export function nearestNode(nodes: readonly PowerNode[], p: Vec3, net: ReadonlyMap<number, number>): number | null {
  const sourced = new Set<number>();
  for (const nd of nodes) if (nd.kw !== undefined || nd.battery) sourced.add(net.get(nd.id) ?? nd.id);
  // In id order, as the solver scans them, so the lower id wins a tie the same way.
  const byId = nodes.slice().sort((q, r) => q.id - r.id), reach2 = T.power.area * T.power.area;
  for (const withSource of [true, false]) {
    let best: number | null = null, bestD2 = Infinity;
    for (const nd of byId) {
      if (withSource && !sourced.has(net.get(nd.id) ?? nd.id)) continue;
      const dx = nd.x - p.x, dy = nd.y - p.y, dz = nd.z - p.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 <= reach2 && d2 < bestD2 - EPS) { best = nd.id; bestD2 = d2; }
    }
    if (best !== null) return best;
  }
  return null;
}

/** What planning poles, lamps and wires needs from the world. */
export interface PowerEnv {
  /** Whether a world cell is open (no ground or block in it). */
  open(ix: number, iy: number, iz: number): boolean;
  /** Why the kit cannot give a piece, or null. */
  short(kind: BuildKind): string | null;
  /** The player's and the mule's feet: no floor pole or pole lamp is put where they stand. Left out, nobody. */
  bodies?: readonly Vec3[];
}

/** Whether anyone stands in `cells` cells stacked up from a cell (their radius past its edge counts). */
function standsIn(env: PowerEnv, cell: Cell, cells: number): boolean {
  const rect = hatchRect(cell);
  return !!env.bodies?.some((b) => distToRect(rect, b) < T.onFoot.radius && b.y < cell.y + cells && b.y + T.onFoot.height > cell.y);
}

/**
 * A box a wire may not pass through: a footprint (middle, yaw, half extents) from y0 up to y1. A cell's is `cellBox`;
 * a machine's is its footprint from its feet to its top.
 */
export interface WireBox { x: number; z: number; yaw: number; hx: number; hz: number; y0: number; y1: number }

/** The box of a cell, or of `cells` cells stacked up from it. */
export const cellBox = (c: Cell, cells = 1): WireBox => ({ x: c.x + 0.5, z: c.z + 0.5, yaw: 0, hx: 0.5, hz: 0.5, y0: c.y, y1: c.y + cells });
/** A lift's whole run and its tower as a box: its footprint from its bottom cell y0 up through `liftRoomTop`. */
const liftBox = (l: { x: number; z: number; y0: number; y1: number; size?: number }): WireBox =>
  ({ ...liftRect(l), y0: l.y0, y1: liftRoomTop(l) + 1 });
/**
 * A lift's run without its tower: its footprint from y0 up through `liftTop`, the cage's room. Its own wires, from the
 * socket high in the tower, keep out of only this.
 */
const liftRunBox = (l: { x: number; z: number; y0: number; y1: number; size?: number }): WireBox =>
  ({ ...liftRect(l), y0: l.y0, y1: liftTop(l) + 1 });
/** Whether a point lies in a lift's run or tower (its footprint, edges included, from y0 to over `liftRoomTop`). */
const inLiftRoom = (l: Lift, p: Vec3): boolean =>
  p.x >= l.x && p.x <= l.x + l.size && p.z >= l.z && p.z <= l.z + l.size && p.y >= l.y0 && p.y <= liftRoomTop(l) + 1;

/** A box's edges are pulled in this far, so a wire along a face between two cells counts for neither. */
const WIRE_SKIN = 1e-6;

/** Whether the segment a..b passes through a box (the slab method, in the box's frame). */
export function segmentHits(a: Vec3, b: Vec3, box: WireBox): boolean {
  const [ax, az] = toLocal(box, a.x, a.z), [bx, bz] = toLocal(box, b.x, b.z);
  const o = [ax, a.y, az], v = [bx - ax, b.y - a.y, bz - az];
  const lo = [-box.hx + WIRE_SKIN, box.y0 + WIRE_SKIN, -box.hz + WIRE_SKIN], hi = [box.hx - WIRE_SKIN, box.y1 - WIRE_SKIN, box.hz - WIRE_SKIN];
  let t0 = 0, t1 = 1;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(v[k]) < 1e-12) {
      if (o[k] < lo[k] || o[k] > hi[k]) return false;
      continue;
    }
    let p = (lo[k] - o[k]) / v[k], q = (hi[k] - o[k]) / v[k];
    if (p > q) [p, q] = [q, p];
    t0 = Math.max(t0, p);
    t1 = Math.min(t1, q);
    if (t0 > t1) return false;
  }
  return true;
}

/**
 * Whether any of the base's wires passes through a box: what refuses building there ("A power wire runs there"). A
 * wire with an end in `skip` is passed over (solar rows: the masts a snapped panel stands over).
 */
export function wireHits(base: Base, box: WireBox, skip?: ReadonlySet<number>): boolean {
  for (const w of base.wires) {
    if (skip && (skip.has(w.a) || skip.has(w.b))) continue;
    const a = wirePoint(base, w.a), b = wirePoint(base, w.b);
    if (a && b && segmentHits(a, b, box)) return true;
  }
  return false;
}

/** A footprint as a box from y0 up to y1. */
const boxOf = (r: Rect, y0: number, y1: number): WireBox => ({ x: r.x, z: r.z, yaw: r.yaw, hx: r.hx, hz: r.hz, y0, y1 });

/** A machine arm's post as a box, from its foot up to its shoulder. */
const postBox = (foot: Vec3, yaw: number): WireBox => boxOf(postRect(foot, yaw), foot.y, foot.y + extent('post').height);

/**
 * A machine's boxes for wires: its footprint from its lowest foot to its roof (between the legs and under a solar panel
 * too), and its arm's post, if it has one.
 */
export function moduleBoxes(m: { kind: ModuleKind; x: number; y: number; z: number; yaw: number; legs: readonly number[] }): WireBox[] {
  if (isYard(m.kind)) return yardBoxes(m);
  const out = [boxOf(rectOf(m), m.y - Math.max(0, ...m.legs), m.y + MODULES[m.kind].height)];
  const post = armPost(m);
  if (post) out.push(postBox(post, m.yaw));
  return out;
}

/** A storage yard's boxes: its towers' room, but the lane its control post stands in, and the post. */
function yardBoxes(m: YardAt): WireBox[] {
  const s = specOf(m), out = wireRooms(s).map(([x0, x1, z0, z1]): WireBox => {
    const [ox, oz] = turn((x0 + x1) / 2, (z0 + z1) / 2, m.yaw);
    return { x: m.x + ox, z: m.z + oz, yaw: m.yaw, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, y0: m.y, y1: m.y + s.wall };
  });
  const e = extent('yardpost');
  out.push({ ...postAt(m), yaw: m.yaw, hx: e.hx, hz: e.hz, y0: m.y, y1: m.y + e.height });
  return out;
}

/** Every piece's box a wire may not pass through, but poles and lamps (cells, which `wireClear` walks). */
function pieceBoxes(base: Base, own: readonly Lift[] = []): WireBox[] {
  const out: WireBox[] = [];
  for (const m of base.modules) out.push(...moduleBoxes(m));
  for (const h of base.hatches) out.push(cellBox(h, 2));
  // A belt metre's cell, and the cells over it its ramp rises into; a column's top metre's, and the cell it tips out into.
  for (const b of base.belts) out.push(cellBox(b, b.up ? (base.tipsOutAt(b.x, b.y + 1, b.z) ? 2 : 1) : 1 + base.rampUp(b)));
  // A lift's whole run and tower; a lift a wire ends at (its socket) keeps it out of only its cage's room.
  for (const l of base.lifts) out.push(own.includes(l) ? liftRunBox(l) : liftBox(l));
  const u = base.builder;
  if (u) out.push(boxOf(builderRect(u), u.y, u.y + B.builder.size[1]), postBox(builderPost(u), u.yaw));
  const pt = base.port;
  if (pt) out.push(boxOf(portRect(pt), pt.y, pt.y + extent('port').height), postBox(portPost(pt), pt.yaw));
  return out;
}

/**
 * Calls `visit` with each cell the segment a..b passes through, from a's cell to b's in order (a voxel walk), until it
 * returns false; false then.
 */
function walkCells(a: Vec3, b: Vec3, visit: (x: number, y: number, z: number) => boolean): boolean {
  const p = [a.x, a.y, a.z], d = [b.x - a.x, b.y - a.y, b.z - a.z];
  const c = p.map(Math.floor), e = [b.x, b.y, b.z].map(Math.floor);
  const step = [0, 0, 0], tMax = [Infinity, Infinity, Infinity], tDelta = [Infinity, Infinity, Infinity];
  for (let k = 0; k < 3; k++) {
    if (d[k] > 0) [step[k], tMax[k], tDelta[k]] = [1, (c[k] + 1 - p[k]) / d[k], 1 / d[k]];
    else if (d[k] < 0) [step[k], tMax[k], tDelta[k]] = [-1, (c[k] - p[k]) / d[k], -1 / d[k]];
  }
  // One step per cell boundary crossed: the walk ends in b's cell.
  const n = Math.abs(e[0] - c[0]) + Math.abs(e[1] - c[1]) + Math.abs(e[2] - c[2]);
  for (let i = 0; ; i++) {
    if (!visit(c[0], c[1], c[2])) return false;
    if (i >= n) return true;
    const k = tMax[0] <= tMax[1] && tMax[0] <= tMax[2] ? 0 : tMax[1] <= tMax[2] ? 1 : 2;
    c[k] += step[k];
    tMax[k] += tDelta[k];
  }
}

/**
 * Whether a wire from a to b has nothing in its way (mines stage 2). Every cell it passes through but the cells its end
 * pieces take (both of a floor pole's or a pole lamp's) is open, its end cells too (an access point inside rock wires
 * nowhere); no cell it passes through holds a pole or lamp other than the pieces at its two ends; and it meets no
 * piece's box (`moduleBoxes`, hatches' and belts' cells, the builder, the port and the arm posts: the boxes `wireHits`
 * refuses building in). `extra` boxes are in the way too (a machine or lift being planned). A lift a wire ends at (its
 * socket inside its tower) is in its way only by its cage's room: its tower's cells and box are its own.
 */
export function wireClear(base: Base, a: Vec3, b: Vec3, env: PowerEnv, extra: readonly WireBox[] = []): boolean {
  const endA = base.powerPieceAt(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z));
  const endB = base.powerPieceAt(Math.floor(b.x), Math.floor(b.y), Math.floor(b.z));
  const ownLifts = base.lifts.filter((l) => inLiftRoom(l, a) || inLiftRoom(l, b));
  const cells = walkCells(a, b, (x, y, z) => {
    const p = base.powerPieceAt(x, y, z);
    // Every cell an end piece takes is its own; so are an end lift's tower cells.
    const own = p !== null && (p === endA || p === endB);
    const lift = ownLifts.length ? base.liftAt(x, y, z) : null;
    if (lift && ownLifts.includes(lift) && y > liftTop(lift)) return !p;
    if (!own && !env.open(x, y, z)) return false;
    return !p || own;
  });
  if (!cells) return false;
  for (const box of pieceBoxes(base, ownLifts)) if (segmentHits(a, b, box)) return false;
  for (const box of extra) if (segmentHits(a, b, box)) return false;
  return true;
}

/** Each power node's network (a pole's, source's or lift's id to the lowest node id joined to it by wires). */
export function networkOf(base: Base): Map<number, number> {
  const ids = [...base.poles.map((p) => p.id), ...base.modules.filter((m) => isWired(m.kind)).map((m) => m.id), ...base.lifts.map((l) => l.id)];
  return networks(base, ids);
}

/** Each node's network: the connected parts of the wire graph, by the lowest node id in each. */
function networks(base: Base, ids: readonly number[]): Map<number, number> {
  const up = new Map<number, number>(ids.map((id) => [id, id]));
  const root = (id: number): number => {
    let r = id;
    while (up.get(r) !== r) r = up.get(r) as number;
    for (let c = id; c !== r;) {
      const n = up.get(c) as number;
      up.set(c, r);
      c = n;
    }
    return r;
  };
  for (const w of base.wires) {
    if (!up.has(w.a) || !up.has(w.b)) continue;
    const ra = root(w.a), rb = root(w.b);
    if (ra !== rb) up.set(Math.max(ra, rb), Math.min(ra, rb));
  }
  // A row's cables join its panels as wires do (solar rows); they are not wires.
  for (const w of base.rows().cables) {
    if (!up.has(w.a) || !up.has(w.b)) continue;
    const ra = root(w.a), rb = root(w.b);
    if (ra !== rb) up.set(Math.max(ra, rb), Math.min(ra, rb));
  }
  return new Map(ids.map((id) => [id, root(id)]));
}

/**
 * The wires a new node at `from` makes (mines stage 2): to each network of today's wire graph over the poles, sources
 * and lifts, one wire to its nearest node (ties: the lower id) within wireReach whose wire is clear. Each wire's `a` is
 * NEW_NODE, standing for the new piece. `self`, a node already in the base (an old save's lift), is passed over; so are
 * the networks of the `joined` nodes, which the new piece joins by its cable (solar rows).
 */
export function wiresFor(base: Base, from: Vec3, env: PowerEnv, extra: readonly WireBox[] = [], self?: number, joined: readonly number[] = []): Wire[] {
  const nodes: { id: number; p: Vec3; d: number }[] = [];
  for (const p of base.poles) nodes.push({ id: p.id, p: polePoint(p), d: 0 });
  for (const m of base.modules) if (isWired(m.kind)) nodes.push({ id: m.id, p: accessPoint(m), d: 0 });
  for (const l of base.lifts) if (l.id !== self) nodes.push({ id: l.id, p: liftSocket(l), d: 0 });
  const near = nodes.filter((n) => (n.d = Math.hypot(n.p.x - from.x, n.p.y - from.y, n.p.z - from.z)) <= T.power.wireReach);
  if (!near.length) return [];
  near.sort((a, b) => a.d - b.d || a.id - b.id);
  const net = networks(base, nodes.map((n) => n.id)), done = new Set<number>(), out: Wire[] = [];
  // The networks the new node joins by its cable (solar rows) get no wire.
  for (const id of joined) done.add(net.get(id) ?? id);
  for (const n of near) {
    const r = net.get(n.id) as number;
    if (done.has(r) || !wireClear(base, from, n.p, env, extra)) continue;
    done.add(r);
    out.push({ a: NEW_NODE, b: n.id });
  }
  return out;
}

/** Whether a cell is taken for a new pole or lamp: by a pole or lamp, a belt, a hatch, or a machine's kept room. */
const taken = (base: Base, x: number, y: number, z: number): boolean => !!base.powerPieceAt(x, y, z) || base.protects({ x, y, z });

/** A refusal: a belt ramp's top, with a rider on it, rises into the cell (conveyor belts, 5). */
export const RAMP_UNDER = 'A belt ramp runs under it';

/** A refusal: the wires a piece needs would take the base past maxWires. */
export const TOO_MANY_WIRES = 'Too many wires';

/** `face` is the side it is fixed to (MOUNT_SIDES): a bracket's wall, below for a floor pole. */
export interface PolePlacement { kind: 'pole'; x: number; y: number; z: number; bracket: boolean; face: number; wires: Wire[]; why: string | null }

/**
 * Works out a power pole in a cell (mines stage 2): the cell open and not taken; on a floor (closed below, open above)
 * it stands as a pole, else beside any closed cell it is a bracket, else it is refused; no wire through its cells; its
 * wires (`wiresFor` from its wire point); then the kit.
 */
export function planPole(base: Base, cell: Cell, env: PowerEnv): PolePlacement {
  const out: PolePlacement = { kind: 'pole', x: cell.x, y: cell.y, z: cell.z, bracket: false, face: 0, wires: [], why: null };
  const fail = (why: string): PolePlacement => {
    out.why = why;
    return out;
  };
  const { x, y, z } = cell;
  if (base.liftAt(x, y, z)) return fail(LIFT_HERE);
  const yard = base.yardRefusal(x, y, z, true);
  if (yard) return fail(yard);
  if (!env.open(x, y, z) || taken(base, x, y, z)) return fail('Blocked');
  const floor = !env.open(x, y - 1, z) && env.open(x, y + 1, z);
  if (floor && base.liftAt(x, y + 1, z)) return fail(LIFT_HERE);
  if (floor && taken(base, x, y + 1, z)) return fail('Blocked');
  if (base.tipsOutAt(x, y, z) || (floor && base.tipsOutAt(x, y + 1, z))) return fail(TIPS_OUT);
  if (base.rampUnder(x, y, z) || (floor && base.rampUnder(x, y + 1, z))) return fail(RAMP_UNDER);
  if (!floor) {
    const face = mountSide(env.open, x, y, z);
    if (face < 0) return fail(NEEDS_SUPPORT);
    out.bracket = true;
    out.face = face;
  }
  // Someone may walk under a bracket; a floor pole stands where they would.
  if (floor && standsIn(env, cell, 2)) return fail('Blocked');
  if (wireHits(base, cellBox(cell, floor ? 2 : 1))) return fail(ON_WIRE);
  out.wires = wiresFor(base, polePoint(out), env);
  if (base.wires.length + out.wires.length > T.power.maxWires) return fail(TOO_MANY_WIRES);
  const why = env.short('pole');
  return why ? fail(why) : out;
}

/** `face` is the side it is fixed to (MOUNT_SIDES): a wall lamp's wall, below for a pole lamp. */
export interface LampPlacement { kind: LampKind; x: number; y: number; z: number; face: number; why: string | null }

/**
 * Works out a lamp in a cell (mines stage 2): the cell open and not taken; a wall lamp beside a closed cell (a wall, a
 * floor or a ceiling); a pole lamp on a closed cell with the open cell above free; no wire through its cells; the kit.
 */
export function planLamp(base: Base, kind: LampKind, cell: Cell, env: PowerEnv): LampPlacement {
  const out: LampPlacement = { kind, x: cell.x, y: cell.y, z: cell.z, face: 0, why: null };
  const fail = (why: string): LampPlacement => {
    out.why = why;
    return out;
  };
  const { x, y, z } = cell;
  if (base.liftAt(x, y, z) || (kind === 'polelamp' && base.liftAt(x, y + 1, z))) return fail(LIFT_HERE);
  const yard = base.yardRefusal(x, y, z, true);
  if (yard) return fail(yard);
  if (!env.open(x, y, z) || taken(base, x, y, z)) return fail('Blocked');
  if (base.tipsOutAt(x, y, z) || (kind === 'polelamp' && base.tipsOutAt(x, y + 1, z))) return fail(TIPS_OUT);
  if (kind === 'lamp') {
    out.face = mountSide(env.open, x, y, z);
    if (out.face < 0) {
      out.face = 0;
      return fail(NEEDS_SUPPORT);
    }
  } else {
    if (env.open(x, y - 1, z)) return fail('It needs a floor');
    if (!env.open(x, y + 1, z) || taken(base, x, y + 1, z)) return fail('No room above it');
  }
  if (base.rampUnder(x, y, z) || (kind === 'polelamp' && base.rampUnder(x, y + 1, z))) return fail(RAMP_UNDER);
  // A wall lamp's cell stays walkable; a pole lamp stands where someone would.
  if (kind === 'polelamp' && standsIn(env, cell, 2)) return fail('Blocked');
  if (wireHits(base, cellBox(cell, kind === 'polelamp' ? 2 : 1))) return fail(ON_WIRE);
  const why = env.short(kind);
  return why ? fail(why) : out;
}

/**
 * Why a block may not be placed in a cell for the base's sake (base part 1b, 4; mines stage 2), or null: a belt, a pole
 * or a lamp in it, a machine's, the builder's or a hatch's footprint, a belt ramp under it, a wire through it.
 */
export function blockRefusal(base: Base, b: Cell): string | null {
  if (base.liftAt(b.x, b.y, b.z)) return LIFT_HERE;
  const yard = base.yardRefusal(b.x, b.y, b.z, false);
  if (yard) return yard;
  if (base.beltAt(b.x, b.y, b.z)) return "Can't place a block on a belt";
  if (base.tipsOutAt(b.x, b.y, b.z)) return TIPS_OUT;
  const piece = base.powerPieceAt(b.x, b.y, b.z);
  if (piece) return 'kind' in piece ? 'A lamp is there' : 'A power pole is there';
  if (base.protects(b)) return "Can't place a block in a machine's, the builder's or a hatch's footprint";
  if (base.rampUnder(b.x, b.y, b.z)) return RAMP_UNDER;
  if (wireHits(base, cellBox(b))) return ON_WIRE;
  return null;
}

/**
 * What firing at a kept block says (base part 1b, 4; conveyor belts, 3; mines stage 2): a belt on it or in its cell, a
 * pole or a lamp in its cell or fixed to it, else 'Protected by a module'.
 */
export function digRefusal(base: Base, b: Cell): string {
  if (base.beltAt(b.x, b.y + 1, b.z) || base.beltAt(b.x, b.y, b.z)) return 'A belt stands on it';
  const piece = base.powerPieceAt(b.x, b.y, b.z) ?? base.poles.find((p) => sameCell(mountCell(p), b))
    ?? base.lamps.find((l) => sameCell(mountCell(l), b));
  if (piece) return 'kind' in piece ? 'A lamp is fixed to it: take it back first' : 'A power pole stands on it: take it back first';
  if (base.liftAt(b.x, b.y + 1, b.z)?.y0 === b.y + 1) return 'The lift stands on it';
  if (base.padUnder(b)) return 'The storage yard stands on it';
  return 'Protected by a module';
}

/**
 * Whether a world cell is open for poles, lamps and wires (mines stage 2), as the session reads it: no ground or placed
 * block at its middle (`world` NaN, not loaded, counts as closed). The base's own pieces are not read here: poles and
 * lamps are caught by `powerPieceAt`, the rest by the wire boxes and `protects`, so a machine's body does not shut its
 * own access point in, and nothing is fixed to a base piece that may be taken away.
 */
export function powerOpenFor(world: Solidity): (x: number, y: number, z: number) => boolean {
  return (x, y, z) => world(x + 0.5, y + 0.5, z + 0.5) <= 0;
}

/** The light cell of each lamp lit in the last power step: a wall lamp's own cell, a pole lamp's cell above. */
export function litLampCells(base: Base): Cell[] {
  const out: Cell[] = [];
  for (const l of base.lamps) if (base.lampOn(l.id)) out.push({ x: l.x, y: l.y + (l.kind === 'polelamp' ? 1 : 0), z: l.z });
  return out;
}

/** Pushes the lit lamps' light cells to the light grid, only when `powerRevision` changed since the last push. */
export class LampLight {
  private rev = NaN;

  /** Calls `set` with the lit lamps' cells when they changed (or after `reset`); true when it did. */
  sync(base: Base, set: (cells: Cell[]) => void): boolean {
    if (base.powerRevision === this.rev) return false;
    this.rev = base.powerRevision;
    set(litLampCells(base));
    return true;
  }

  /** The next `sync` pushes whatever the revision: a new light grid. */
  reset(): void {
    this.rev = NaN;
  }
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

/** How far under a cell's top `cellFloor` starts reading, m: inside the cell, past any rounding of its top face. */
const CELL_TOP = 1e-4;

/**
 * How far up a cell its ground's top is at the cell's middle, over the cell's bottom (0..1): 1 when the ground fills the
 * middle to the top (or is not loaded), 0 when the middle is clear down to the bottom. Read from just under the cell's
 * top, so what is in the cell above (a placed block is solid from its bottom face) never reads as this cell full.
 */
export function cellFloor(s: Solidity, c: Cell): number {
  const top = groundBelow(s, c.x + 0.5, c.z + 0.5, c.y + 1 - CELL_TOP, 1);
  return Number.isNaN(top) ? 1 : Math.min(1, Math.max(0, top - c.y));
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
  /** The player's and the mule's feet: no machine is built on them. */
  bodies: readonly Vec3[];
  /** Why the kit cannot give a piece, or null. */
  short: (kind: BuildKind) => string | null;
  /**
   * Whether a world cell is open, for a source's wires' sight test. Left out, a cell is open where `world` reads empty
   * at its middle.
   */
  open?: (ix: number, iy: number, iz: number) => boolean;
}

/** Where a machine would stand and whether it can be built: `why` is null when it can. */
export interface Placement {
  kind: ModuleKind;
  x: number; y: number; z: number;
  yaw: number;
  legs: number[];
  why: string | null;
  /** A solar array's or battery's wires to make from its access point (each `a` is NEW_NODE); left out for others. */
  wires?: Wire[];
  /** A solar array snapped into a row (solar rows): the panel it touches; left out for one placed where aimed. */
  next?: number;
  /** The rail sections of a crane on the move (storage yard design). */
  rails?: boolean[];
}

/** What a snapped solar array joins (solar rows): wires ending at `skip` don't refuse it; `joined` nodes' networks get no wire. */
export interface RowJoin { skip: ReadonlySet<number>; joined: readonly number[] }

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
 * Works out a machine's ghost (base design, 1 and 5): where aimed and turned by `yaw`, legs from the ground under its
 * four legs and middle. Reasons, the first found: too far from the lander; blocked (it or an extractor's arm post) by a
 * machine, a hatch, the builder, an arm post, the loading port, the lander, the player or the mule; ground missing or in rock at the probe's top (too steep); legs too long (too
 * steep); ground in its room (blocked); the kit. Belt metres block it as hatches do.
 */
export function plan(base: Base, kind: ModuleKind, aim: Vec3, yaw: number, env: PlaceEnv, row?: RowJoin): Placement {
  const out: Placement = { kind, x: aim.x, y: aim.y, z: aim.z, yaw: wrap(yaw), legs: [0, 0, 0, 0], why: null };
  if (kind === 'launcher') Object.assign(out, onGrid(aim.x, aim.z, yaw));
  const fail = (why: string): Placement => {
    out.why = why;
    return out;
  };
  if (!base.inRange(out.x, out.z, env.lander)) return fail('Too far from the lander');
  // Its footprint and, for a machine with an arm, its post's (machine arms design, 2).
  const rect = rectOf(out), post = armPost(out), own = post ? [rect, postRect(post, out.yaw)] : [rect];
  const others = [...base.modules.map(rectOf), ...base.hatches.map(hatchRect), ...base.belts.map(hatchRect), ...fixtures(base), ...padRects(base)];
  if (base.builder) others.push(builderRect(base.builder));
  if (own.some((r) => others.some((o) => overlap(r, o)))) return fail('Blocked');
  if (base.byLander(rect, env.lander)) return fail('Blocked');
  if (env.bodies.some((b) => own.some((r) => distToRect(r, b) < T.onFoot.radius))) return fail('Blocked');
  const top = out.y + B.legMax + 1;
  const points: [number, number][] = [...legPoints(kind, out.x, out.z, out.yaw), [out.x, out.z]];
  const ground = points.map(([x, z]) => groundBelow(env.world, x, z, top, B.groundDepth));
  // Ground that starts in rock at a leg or has none under it is a hillside.
  if (ground.some((g) => Number.isNaN(g) || g === -Infinity)) return fail('Too steep');
  const y = (out.y = Math.max(...ground) + B.legMin);
  out.legs = ground.slice(0, 4).map((g) => y - g);
  if (ground.some((g) => y - g > B.legMax + LEG_TOL)) return fail('Too steep');
  if (hullBlocked(kind, out.x, y, out.z, out.yaw, env.world)) return fail('Blocked');
  const shut = kind === 'launcher' ? skyRefusal(env.world, out.x, y + MODULES.launcher.height, out.z) : null;
  if (shut) return fail(shut);
  // A pole or lamp under, in or over its footprint, between its feet and its top.
  const feet = y - Math.max(0, ...out.legs), roof = y + MODULES[kind].height;
  if (base.lifts.some((l) => l.y0 < roof && liftRoomTop(l) + 1 > feet && own.some((r) => overlap(r, liftRect(l))))) return fail(LIFT_HERE);
  const pieces: (Pole | Lamp)[] = [...base.poles, ...base.lamps];
  if (pieces.some((p) => p.y < roof && p.y + cellsTall(p) > feet && own.some((r) => overlap(r, hatchRect(p))))) return fail('Blocked');
  // Its footprint from its feet to its roof, and its arm's post.
  const boxes = moduleBoxes(out);
  if (boxes.some((b) => wireHits(base, b, row?.skip))) return fail(ON_WIRE);
  if (isSource(kind)) {
    const world = env.world;
    const open = env.open ?? ((ix: number, iy: number, iz: number) => world(ix + 0.5, iy + 0.5, iz + 0.5) <= 0);
    // Its own boxes, not yet in the base, stand in the way too.
    out.wires = wiresFor(base, accessPoint(out), { open, short: env.short }, boxes, undefined, row?.joined);
    if (base.wires.length + out.wires.length > T.power.maxWires) return fail(TOO_MANY_WIRES);
  }
  const why = env.short(kind);
  return why ? fail(why) : out;
}

/** A refusal: a panel snapped into a row more than solarRow.step up or down from the panel it touches. */
export const ROW_STEP = 'Not level with the row';

/**
 * Works out a solar array (solar rows design): aimed within solarRow.snap of the free slot past a row's end, it stands
 * in that slot, turned as the row, touching `next`; else where aimed, as `plan` does. Snapped, the panels it touches (on
 * either side of the slot) are passed to `plan`: only the wire of the one on its −x side doesn't refuse it (its mast
 * stands under it), and their network gets no wire (its cable joins it). It is refused ROW_STEP more than solarRow.step up or down from `next`.
 */
export function planSolar(base: Base, aim: Vec3, yaw: number, env: PlaceEnv): Placement {
  const panels = base.modules.filter((m) => m.kind === 'solar'), rows = base.rows();
  const slot = snapSlot(panels, rows, aim.x, aim.z);
  if (!slot) return plan(base, 'solar', aim, yaw, env);
  const next = base.get(slot.next)!;
  const probe: RowPanel = { id: NEW_NODE, x: slot.x, y: next.y, z: slot.z, yaw: slot.yaw, legs: next.legs };
  const skip = new Set<number>(), joined: number[] = [];
  for (const m of panels) {
    if (besideOf(probe, m) === 0) continue;
    joined.push(m.id);
    if (besideOf(probe, m) === -1) skip.add(m.id); // only the panel whose mast it stands over
  }
  // Its legs are found from the ground under the panel it touches.
  const out = plan(base, 'solar', { x: slot.x, y: groundUnder(next), z: slot.z }, slot.yaw, env, { skip, joined });
  out.next = slot.next;
  if (!out.why && Math.abs(out.y - next.y) > T.base.solarRow.step) out.why = ROW_STEP;
  return out;
}

/** Where a ray from o along v meets the box lo..hi (axis-aligned in that frame), within maxT; Infinity when not. */
export function rayBox(o: readonly number[], v: readonly number[], lo: readonly number[], hi: readonly number[], maxT: number): number {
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
    [-d.half.x, -Math.max(0, ...m.legs), -d.half.z], [d.half.x, d.height, d.half.z], maxT);
}

/** A machine, a hatch, a belt metre, a pole or a lamp: what X takes back. `section`: only that rail section of a crane, 0 the nearest. */
export type Piece = { kind: 'module'; module: Module; section?: number } | { kind: 'hatch'; hatch: Hatch } | { kind: 'belt'; belt: Belt }
  | { kind: 'pole'; pole: Pole } | { kind: 'lamp'; lamp: Lamp } | { kind: 'lift'; lift: Lift };

/** The machine, hatch, belt metre, pole or lamp a view ray meets first within reach, or null. */
export function pickPiece(base: Base, eye: Vec3, dir: Vec3, reach: number): Piece | null {
  return pickPieceT(base, eye, dir, reach)?.piece ?? null;
}

/**
 * The piece a view ray meets first within reach, unless the ground (`ground`, its distance along the ray: Infinity
 * when not met) is met first: rock in front of a lift's run, a wall in front of a machine. Null else.
 */
export function pickPieceInSight(base: Base, eye: Vec3, dir: Vec3, reach: number, ground: number): Piece | null {
  const hit = pickPieceT(base, eye, dir, reach);
  return hit && inSight(hit.t, ground) ? hit.piece : null;
}

/** Whether a piece met `t` m along a view ray is seen with the ground met `ground` m along it: not behind the ground. */
export const inSight = (t: number, ground: number): boolean => t <= ground + 0.05;

/** The piece a view ray meets first within reach, with how far along the ray it is met; null when none. */
export function pickPieceT(base: Base, eye: Vec3, dir: Vec3, reach: number): { piece: Piece; t: number } | null {
  let best: Piece | null = null, bestT = reach;
  for (const m of base.modules) {
    const t = moduleT(m, eye, dir, bestT);
    if (t < bestT) [best, bestT] = [{ kind: 'module', module: m }, t];
    if (!isYard(m.kind)) continue;
    // Each rail section a crane was made longer with, by its rails.
    for (let k = 0; k < (m.rails?.length ?? 0); k++) {
      const r = sectionRect(m, k), [ex, ez] = toLocal(r, eye.x, eye.z), [tx, tz] = toLocal(r, eye.x + dir.x, eye.z + dir.z);
      for (const side of [-1, 1]) {
        const x = side * (r.hx - 0.5), ts = rayBox([ex, eye.y - m.y, ez], [tx - ex, dir.y, tz - ez], [x - 0.5, 0, -r.hz], [x + 0.5, 2 * RAIL.height, r.hz], bestT);
        if (ts < bestT) [best, bestT] = [{ kind: 'module', module: m, section: k }, ts];
      }
    }
    // A storage yard by its control post too.
    const p = postAt(m), e = extent('yardpost');
    const tp = rayBox([eye.x, eye.y, eye.z], [dir.x, dir.y, dir.z], [p.x - e.hx, p.y, p.z - e.hz], [p.x + e.hx, p.y + e.height, p.z + e.hz], bestT);
    if (tp < bestT) [best, bestT] = [{ kind: 'module', module: m }, tp];
  }
  for (const h of base.hatches) {
    const t = rayBox([eye.x, eye.y, eye.z], [dir.x, dir.y, dir.z], [h.x, h.y, h.z], [h.x + 1, h.y + 2, h.z + 1], bestT);
    if (t < bestT) [best, bestT] = [{ kind: 'hatch', hatch: h }, t];
  }
  for (const b of base.belts) {
    const t = rayBox([eye.x, eye.y, eye.z], [dir.x, dir.y, dir.z], [b.x, b.y, b.z], [b.x + 1, b.y + b.floor + (b.up ? 1 : T.belts.height), b.z + 1], bestT);
    if (t < bestT) [best, bestT] = [{ kind: 'belt', belt: b }, t];
  }
  // A pole or lamp by the cells it takes; a floor pole up to its wire point.
  for (const p of base.poles) {
    const t = rayBox([eye.x, eye.y, eye.z], [dir.x, dir.y, dir.z], [p.x, p.y, p.z], [p.x + 1, p.y + (p.bracket ? 1 : T.power.poleHeight), p.z + 1], bestT);
    if (t < bestT) [best, bestT] = [{ kind: 'pole', pole: p }, t];
  }
  for (const l of base.lamps) {
    const t = rayBox([eye.x, eye.y, eye.z], [dir.x, dir.y, dir.z], [l.x, l.y, l.z], [l.x + 1, l.y + cellsTall(l), l.z + 1], bestT);
    if (t < bestT) [best, bestT] = [{ kind: 'lamp', lamp: l }, t];
  }
  // A lift by its whole run and its power tower; not from inside them, where every look would meet it.
  for (const l of base.lifts) {
    if (inLiftRoom(l, eye)) continue;
    const t = rayBox([eye.x, eye.y, eye.z], [dir.x, dir.y, dir.z], [l.x, l.y0, l.z], [l.x + l.size, liftRoomTop(l) + 1, l.z + l.size], bestT);
    if (t < bestT) [best, bestT] = [{ kind: 'lift', lift: l }, t];
  }
  return best ? { piece: best, t: bestT } : null;
}

/**
 * Why X may not take a piece back (base part 1b, 5), or null: you are inside a machine, or in a hatch's room, or an
 * upright metre has another standing on it.
 */
export function takeBackRefusal(base: Base, p: Piece, chest: Vec3): string | null {
  if (base.theirs.has(pieceId(p))) return THEIRS;
  if (p.kind === 'module') return p.section === undefined ? removeRefusal(base, p.module.id, chest) : railRefusal(base, p.module, p.section);
  if (p.kind === 'belt' && p.belt.up && base.beltAt(p.belt.x, p.belt.y + 1, p.belt.z)?.up) return 'Take the metres above it back first';
  if (p.kind === 'lift') return insideLift(p.lift, chest) ? 'You are in the lift' : null;
  if (p.kind === 'belt' || p.kind === 'pole' || p.kind === 'lamp') return null;
  const r = base.roomHere(chest);
  return r && r.sides.some((s) => s.id === p.hatch.id) ? 'You are in its room' : null;
}

/** A reactor's save entry: its fuel and heat, and its SCRAM only when set. */
const reactorJSON = (id: number, s: ReactorState): { id: number; fuel: number; heat: number; scram?: boolean } =>
  ({ id, fuel: s.fuel, heat: s.heat, ...(s.scram ? { scram: true } : {}) });

/** Whether a point is inside a lift's run (its whole footprint, up to the cage's room; not its tower, `inLiftRoom`). */
export const insideLift = (l: Lift, p: Vec3): boolean =>
  p.x >= l.x && p.x <= l.x + l.size && p.z >= l.z && p.z <= l.z + l.size && p.y >= l.y0 && p.y <= liftTop(l) + 1;

/** Why a crane's rail section may not come off, or null: it is not the end one, or its two places hold something. */
function railRefusal(base: Base, m: Module, k: number): string | null {
  if (k !== (m.rails?.length ?? 0) - 1) return END_FIRST;
  const y = base.yards.get(m.id), empty = y ? y.emptyFrom(specOf(m).bays.length - 2, null) : null;
  return empty ? null : empty === null ? 'The crane is still looking at its towers' : TOWERS_THERE;
}
export const END_FIRST = 'Take the end section off first', TOWERS_THERE = 'Clear its two towers first', RAIL_MOVE = 'Take it off with X and lay it again';

/** Why X may not take a machine back (base design, 5), or null: it holds something, or you are inside it. */
export function removeRefusal(base: Base, id: number, chest: Vec3): string | null {
  const m = base.get(id);
  if (!m) return 'Nothing to take down';
  if (base.stores.get(id)?.holds()) return 'Empty it first';
  if ((base.reactors.get(id)?.fuel ?? 0) >= T.reactor.keepFuel) return 'It holds fuel: burn it first';
  if (base.yards.get(id)?.bin.empty() === false) return EMPTY_BIN;
  return insideRefusal(m, chest);
}

/** A refusal: it was built for somebody else, who keeps it. */
export const THEIRS = 'You built it for a client: it stays';

/** A refusal: a storage yard with ore in its bin stays where it is. */
export const EMPTY_BIN = 'Empty the ore bin first';

/** 'You are inside it' when the chest is inside a machine; null else. */
function insideRefusal(m: Module, chest: Vec3): string | null {
  const d = MODULES[m.kind], [lx, lz] = toLocal(m, chest.x, chest.z);
  return Math.abs(lx) <= d.half.x && Math.abs(lz) <= d.half.z && chest.y >= m.y && chest.y <= m.y + d.height ? 'You are inside it' : null;
}

/**
 * Why M may not pick a piece up (edit and big lift, 3), or null: as for taking it back (inside a machine, in the lift,
 * in the hatch's room), but a storage unit's contents go with it; an upright metre with metres above it is refused.
 */
export function moveRefusal(base: Base, p: Piece, chest: Vec3): string | null {
  if (base.theirs.has(pieceId(p))) return THEIRS;
  if (p.kind === 'module' && p.section !== undefined) return RAIL_MOVE;
  if (p.kind === 'module' && base.yards.get(p.module.id)?.bin.empty() === false) return EMPTY_BIN;
  if (p.kind === 'module') return base.get(p.module.id) ? insideRefusal(p.module, chest) : 'Nothing to move';
  if (p.kind === 'belt' && p.belt.up && base.beltAt(p.belt.x, p.belt.y + 1, p.belt.z)?.up) return MOVE_ABOVE_FIRST;
  return takeBackRefusal(base, p, chest);
}

/** The refusal to move an upright belt metre with metres standing on it. */
export const MOVE_ABOVE_FIRST = 'Move the metres above it first';
