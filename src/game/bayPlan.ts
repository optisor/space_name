import type { ItemId } from '../data/items';
import { BUILD_KINDS, type BuildKind } from '../data/modules';
import { SOLD_MULES, type SoldMule } from '../data/mules';
import { ARM_IDS, type ArmId, type ArmStep, type HerPart } from '../data/prices';
import { noseOf } from '../space/models';
import { AUTO_AT, HULL_IDS, hullRadiusAt, SHIP_IDS, SHIPS, type HullId, type PartId, type ShipId, type ShipShape } from '../data/ships';
import type { WallWorld } from '../data/walls';
import type { Shuttle } from './fleet';

/** Something in the bay to walk up to and look at; a part of a shuttle of yours, or (`part` null) all of it. */
export type Thing =
  | { kind: 'sale'; id: ShipId } | { kind: 'mine'; n: number; part: PartId | null } | { kind: 'item'; id: ItemId } | { kind: 'machine'; id: BuildKind }
  | { kind: 'jets' } | { kind: 'mule'; id: SoldMule } | { kind: 'arm'; id: ArmId; what: keyof ArmStep } | { kind: 'her'; part: HerPart }
  /** Another mothership, on its plinth at the window (leasing design). */
  | { kind: 'hull'; id: HullId }
  /** The scales in the trading post, where ore is sold. */
  | { kind: 'desk' }
  /** The library's screen that sells ground surveys (survey design). */
  | { kind: 'survey' }
  /** The flight office's counter, and its clerk's place (flight office design). */
  | { kind: 'office' }
  /** The door to the ship in the window wall, beside the office. */
  | { kind: 'gate' }
  /** In the trading post: a place of the board of work, or one for work you have taken on (contracts design). */
  | { kind: 'card'; slot: number } | { kind: 'job'; n: number }
  /** Beside its door: special work to take, and yours (special contracts design). */
  | { kind: 'special'; slot: number } | { kind: 'duty'; n: number }
  /** A seat of the flight simulator: to fly the lander in, or her (simulator design). */
  | { kind: 'seat'; ship: 'lander' | 'her' }
  /** The door of the shuttle that flies, the way out on foot (station design). */
  | { kind: 'aboard' }
  /** In the other places: the trader's counter, the mechanic's, a part of a shuttle on its bench, your bed, a map, someone. */
  | { kind: 'counter' } | { kind: 'smith' } | { kind: 'part'; part: PartId } | { kind: 'bed' } | { kind: 'map' } | { kind: 'person'; id: number }
  /** What there is to do in the rooms (station rooms design): the storehouse, a basket of food, the class, what the machine deck wants, the laws, the stones, the geology books, the stage, the pool; a home that is shut, and what stands in one that is open. */
  | { kind: 'shelves' } | { kind: 'basket' } | { kind: 'class' } | { kind: 'wants' } | { kind: 'laws' } | { kind: 'cases' } | { kind: 'books' } | { kind: 'stage' } | { kind: 'pool' } | /** A picture in the pub: pays for its world on all walls (station walls design). */ { kind: 'world'; id: WallWorld } | { kind: 'door'; n: number } | { kind: 'keep'; who: string };
type P = readonly [number, number, number];
/** What looking at a box from no further than `reach` m finds. */
export interface Target { thing: Thing; lo: P; hi: P; reach: number }
/** A ship on its pad; `n` null for one that is for sale. */
export interface Stood { id: ShipId; n: number | null; x: number; z: number }
/** Solid; `top`: how high it is, for what one can jump onto. One without a height stops you always. */
export interface Rect { x0: number; x1: number; z0: number; z1: number; top?: number }
export interface Post { x: number; z: number; r: number; top?: number }
export interface BayPlan { ships: Stood[]; targets: Target[]; rects: Rect[]; posts: Post[]; /** The steps to the door of the shuttle that flies. */ out: { x: number; z: number; back: number } | null }

/** The hall, m: you come in on the side of +z, and her nose and space are behind the window at −z. */
export const HALL = { x: 32, z0: -20, z1: 17, height: 11 } as const;
export const DOOR = { x: 0, z: 14.5 } as const;
/** The rack of gear along the left wall: a column for each slot, a shelf for each tier, and one column of small things. */
export const RACK: readonly (readonly ItemId[])[] = [
  ['suit1', 'suit2', 'suit3'], ['helmet1', 'helmet2', 'helmet3'], ['breath1', 'breath2', 'breath3'], ['jet1', 'jet2', 'jet3'],
  ['backpack1', 'backpack2', 'backpack3'], ['boots1', 'boots2', 'boots3'], ['laser1', 'laser2', 'laser3'], ['pack', 'charge', 'fuel'],
];
export const RACK_AT = { x: -HALL.x + 0.6, z: 1.5, step: 1.5, y: [0.35, 1.15, 1.95], size: 0.62 } as const;
export const CRATES_AT = { x: HALL.x - 1.1, z: -12, step: 2.5, y: [0.3, 2.35], size: 1.7 } as const;
export const HER_AT: Readonly<Record<HerPart, number>> = { hold: -9, tank: -3, engine: 3, bay: 9, autopilot: 15 };
export const HER_Z = -18.2;
/** Her hulls on plinths at the window (leasing design), left of her parts and right of them. */
export const HULLS_AT: Readonly<Record<HullId, number>> = { standard: -19, ox: -23.4, clipper: 19.6, freighter: 23.8, carrier: 28.2 };
export const HULL_Z = HER_Z + 1.6;
/** How small they are there. */
export const PLINTH_SCALE = 0.0175;
export const MULE_AT = { x: -25, z: -13.5 } as const;
/** The mules there are to buy, beside it (mules design). */
export const MULES_AT: Readonly<Record<SoldMule, { x: number; z: number }>> = { expedition: { x: -28.3, z: -13.5 }, pearl: { x: -28.3, z: -17.9 } };
/** The arms on their shelf along the left wall, behind the mule (arm upgrades design): a column for each type, its two upgrades under it. */
export const ARMS_AT = { x: -HALL.x + 0.75, z: -9.9, step: 1.5, shelf: 1.55, y: { next: 1.27, speed: 0.8 } } as const;
const SALE_Z = -9.5, MINE_Z = 5, STEP = 9.5;

const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number): { lo: P; hi: P } => ({ lo: [x - hx, y - hy, z - hz], hi: [x + hx, y + hy, z + hz] });

/** Where the parts of a ship are to be looked at, in its own frame. */
export function partBoxes(id: ShipId): { part: PartId; lo: P; hi: P }[] {
  const S = SHIPS[id], s: ShipShape = S.shape, side = Math.max(...s.body.filter((b) => b[0] <= 2.5 && b[1] >= 2.5).map((b) => b[2])), d = S.footOut * Math.SQRT1_2;
  const out: { part: PartId; lo: P; hi: P }[] = [], put = (part: PartId, x: number, y: number, z: number, hx: number, hy = hx, hz = hx) => out.push({ part, ...box(x, y, z, hx, hy, hz) });
  for (const [x, z] of s.bells ?? [[0, 0]]) put('engine', x, s.flame[0] + 0.25, z, 0.6 * s.flame[1] + (s.bells ? 0.1 : 0.35), s.bells ? 0.3 : 0.45);
  for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    put('legs', x * d * (s.bells ? 1 : 0.9), 0.55, z * d * (s.bells ? 1 : 0.9), 0.5, 0.6);
    if (id !== 'hauler') put('hold', x * (side + 0.2) * Math.SQRT1_2, 2.6, z * (side + 0.2) * Math.SQRT1_2, 0.42, 0.75);
    else put('hold', x * 1.3, 3.4, z * 1.3, 0.95, 1.2);
  }
  // Tanks: one behind, one at each side.
  for (const [x, z] of [[0, -1], [-1, 0], [1, 0]]) put('tank', x * (side + 0.35), 2.45, z * (side + 0.35), 0.4, 0.75);
  // The nose, wider than the hull there, or the hull would hide it.
  const y = S.height * 0.86, h = S.height * 0.09, nose = Math.max(...s.body.filter((b) => b[1] > y - h && b[0] < y + h).map((b) => Math.max(b[2], b[3])));
  put('steering', 0, y, 0, nose + 0.05, h);
  const ay = AUTO_AT.up * S.height, ar = hullRadiusAt(s, ay)! + 0.12;
  put('autopilot', Math.sin(AUTO_AT.round) * ar, ay, Math.cos(AUTO_AT.round) * ar, 0.3, S.height * 0.045);
  return out;
}

/** The flight office's counter at the window, between a mothership's plinth and her hold (flight office design). */
export const OFFICE_AT = { x: -15.4, z: -17.5 } as const;
/** The door to the ship in the window wall, beside the office: its frame's middle. */
export const GATE_AT = { x: -11.75, z: HALL.z0 + 0.35 } as const;
/** Its frame: how wide each side of it is and how deep, m. */
export const DOOR_WALL = { w: 0.6, deep: 1.1 } as const;
/** The gangway behind it to her nose: half its floor's width, where the door's middle is and where it ends. */
export const GANGWAY = { half: 1.1, z0: GATE_AT.z, z1: -56 } as const;
/** Whether you have come to its end, at the hatch into her. */
export const atHatch = (p: { x: number; z: number }): boolean => p.z < GANGWAY.z1 + 0.9 && Math.abs(p.x - GATE_AT.x) < GANGWAY.half;

/** The hall as it is with these shuttles of yours, those that fly first. */
export function planBay(mine: readonly Shuttle[], flies?: number): BayPlan {
  const ships: Stood[] = [], targets: Target[] = [], posts: Post[] = [];
  const rects: Rect[] = [
    { x0: -HALL.x, x1: RACK_AT.x + 0.45, z0: RACK_AT.z - 1, z1: RACK_AT.z + 7 * RACK_AT.step + 1 },
    { x0: CRATES_AT.x - 1.1, x1: HALL.x, z0: CRATES_AT.z - 1.4, z1: CRATES_AT.z + (Math.ceil(BUILD_KINDS.length / 2) - 1) * CRATES_AT.step + 1.4 },
    { x0: -HALL.x, x1: ARMS_AT.x + 0.5, z0: ARMS_AT.z - 0.8, z1: ARMS_AT.z + (ARM_IDS.length - 1) * ARMS_AT.step + 0.8 },
    ...[MULE_AT, ...SOLD_MULES.map((id) => MULES_AT[id])].map((m) => ({ x0: m.x - 1.1, x1: m.x + 1.1, z0: m.z - 1.7, z1: m.z + 1.7 })),
  ];
  const row = (n: number, i: number) => (i - (n - 1) / 2) * Math.min(STEP, 50 / Math.max(1, n - 1));
  SHIP_IDS.forEach((id, i) => ships.push({ id, n: null, x: row(SHIP_IDS.length, i), z: SALE_Z }));
  const shown = [...mine].sort((a, b) => Number(a.wrecked) - Number(b.wrecked)).slice(0, 8);
  shown.forEach((s, i) => ships.push({ id: s.id, n: s.n, x: row(shown.length, i), z: MINE_Z }));
  const mineAt = ships.filter((p) => p.n !== null), way = mineAt.find((p) => p.n === flies) ?? mineAt[0], out = way && ladderOf(way);
  if (out) {
    targets.push({ thing: { kind: 'aboard' }, ...box(out.x, 1.7, out.z, 0.75, 1.7, 0.6), reach: 6 });
    rects.push({ x0: out.x - 0.45, x1: out.x + 0.45, z0: out.z - 0.5, z1: out.z + 0.5 });
  }
  for (const p of ships) {
    const S = SHIPS[p.id], d = S.footOut * Math.SQRT1_2, low = Math.max(...S.shape.body.filter((b) => b[0] < 1.6).map((b) => Math.max(b[2], b[3])));
    posts.push({ x: p.x, z: p.z, r: low });
    for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) posts.push({ x: p.x + x * d, z: p.z + z * d, r: 0.35 });
    const thing: Thing = p.n === null ? { kind: 'sale', id: p.id } : { kind: 'mine', n: p.n, part: null }, whole = p.n === null || !mine.find((s) => s.n === p.n)!.wrecked;
    // A wreck lies on its side: one box for all of it.
    if (!whole) {
      targets.push({ thing, ...box(p.x, S.height * 0.4, p.z, S.footOut * 0.8, S.height * 0.4, S.footOut * 0.8), reach: 9 });
      continue;
    }
    for (const [y0, y1, r0, r1] of S.shape.body) targets.push({ thing, ...box(p.x, (y0 + y1) / 2, p.z, Math.max(r0, r1) * 0.92, (y1 - y0) / 2, Math.max(r0, r1) * 0.92), reach: 9 });
    if (p.n === null) for (const [x, z, y0, y1, r] of S.shape.pods) targets.push({ thing, ...box(p.x + x, (y0 + y1) / 2, p.z + z, r, (y1 - y0) / 2, r), reach: 9 });
    else for (const b of partBoxes(p.id)) targets.push({ thing: { kind: 'mine', n: p.n, part: b.part }, lo: [b.lo[0] + p.x, b.lo[1], b.lo[2] + p.z], hi: [b.hi[0] + p.x, b.hi[1], b.hi[2] + p.z], reach: 9 });
  }
  RACK.forEach((col, i) => col.forEach((id, j) => targets.push({ thing: { kind: 'item', id }, ...box(RACK_AT.x, RACK_AT.y[j] + 0.35, RACK_AT.z + i * RACK_AT.step, 0.45, 0.36, RACK_AT.step * 0.48), reach: 5 })));
  BUILD_KINDS.forEach((id, i) => {
    const c = Math.floor(i / 2);
    targets.push({ thing: { kind: 'machine', id }, ...box(CRATES_AT.x, CRATES_AT.y[i % 2] + 0.9, CRATES_AT.z + c * CRATES_AT.step, 1, 0.98, 1.2), reach: 6 });
  });
  for (const part of Object.keys(HER_AT) as HerPart[]) {
    targets.push({ thing: { kind: 'her', part }, ...box(HER_AT[part], 1.3, HER_Z, 1, 1.3, 1), reach: 6 });
    posts.push({ x: HER_AT[part], z: HER_Z, r: 1 });
  }
  for (const id of HULL_IDS) {
    // The model on the plinth is longer than it, at head height: both are as wide as the model.
    const long = -noseOf(id) * PLINTH_SCALE, half = long + 0.1, tall = 1.1 + long * 1.25, x = HULLS_AT[id];
    targets.push({ thing: { kind: 'hull', id }, ...box(x, tall / 2, HULL_Z, half, tall / 2, 1), reach: 6 });
    rects.push({ x0: x - half, x1: x + half, z0: HULL_Z - 0.8, z1: HULL_Z + 0.95 });
  }
  ARM_IDS.forEach((id, i) => {
    // The model on the shelf counts as the first of the two.
    const z = ARMS_AT.z + i * ARMS_AT.step, half = ARMS_AT.step * 0.48;
    targets.push({ thing: { kind: 'arm', id, what: 'next' }, lo: [ARMS_AT.x - 0.45, 1.06, z - half], hi: [ARMS_AT.x + 0.47, 2.6, z + half], reach: 5 });
    targets.push({ thing: { kind: 'arm', id, what: 'speed' }, lo: [ARMS_AT.x - 0.45, 0.55, z - half], hi: [ARMS_AT.x + 0.47, 1.03, z + half], reach: 5 });
  });
  targets.push({ thing: { kind: 'jets' }, ...box(MULE_AT.x, 0.8, MULE_AT.z, 1, 0.9, 1.6), reach: 6 });
  for (const id of SOLD_MULES) targets.push({ thing: { kind: 'mule', id }, ...box(MULES_AT[id].x, 0.8, MULES_AT[id].z, 1, 0.9, 1.6), reach: 6 });
  targets.push({ thing: { kind: 'office' }, ...box(OFFICE_AT.x, 1.1, OFFICE_AT.z, 1.3, 1.1, 0.5), reach: 6 });
  rects.push({ x0: OFFICE_AT.x - 1.35, x1: OFFICE_AT.x + 1.35, z0: OFFICE_AT.z - 0.5, z1: OFFICE_AT.z + 0.5 });
  // Its side walls: nobody but the clerk gets behind the counter.
  for (const s of [-1, 1]) {
    const x = OFFICE_AT.x + s * 1.75;
    rects.push({ x0: x - 0.08, x1: x + 0.08, z0: HALL.z0, z1: OFFICE_AT.z + 0.35 });
  }
  targets.push({ thing: { kind: 'gate' }, ...box(GATE_AT.x, 1.3, GATE_AT.z, GANGWAY.half, 1.3, 0.15), reach: 6 });
  // The door's frame.
  for (const s of [-1, 1]) {
    const x = GATE_AT.x + s * (GANGWAY.half + DOOR_WALL.w / 2);
    rects.push({ x0: x - DOOR_WALL.w / 2, x1: x + DOOR_WALL.w / 2, z0: GATE_AT.z - DOOR_WALL.deep / 2, z1: GATE_AT.z + DOOR_WALL.deep / 2 });
  }
  return { ships, targets, rects, posts, out: out ?? null };
}

/** The steps up to a shuttle's door, on the side of the hall's door: their middle on the floor, and how far the hull's middle is behind. */
export function ladderOf(p: Pick<Stood, 'id' | 'x' | 'z'>): { x: number; z: number; back: number } {
  const side = Math.max(...SHIPS[p.id].shape.body.filter((b) => b[0] <= 3.4 && b[1] >= 1.6).map((b) => Math.max(b[2], b[3]))), back = side + 0.75;
  return { x: p.x, z: p.z + back, back };
}

/** Where on a thing its mark sits for someone at x, z: on the side turned to them, so that looking at the mark finds the thing. */
export function markOn(t: Target, x: number, z: number): [number, number, number] {
  const cx = (t.lo[0] + t.hi[0]) / 2, cz = (t.lo[2] + t.hi[2]) / 2, dx = x - cx, dz = z - cz;
  const k = Math.min(1, 1 / Math.max(1e-6, Math.abs(dx) / ((t.hi[0] - t.lo[0]) / 2), Math.abs(dz) / ((t.hi[2] - t.lo[2]) / 2)));
  return [cx + dx * k, (t.lo[1] + t.hi[1]) / 2, cz + dz * k];
}

/** What a line from `eye` along `dir` (of length 1) meets first within its reach, or null. */
export function lookedAt(targets: readonly Target[], eye: P, dir: P): Target | null {
  let best: Target | null = null, bestT = Infinity;
  for (const t of targets) {
    let a = 0, b = Math.min(t.reach, bestT);
    for (let i = 0; i < 3 && a <= b; i++) {
      if (Math.abs(dir[i]) < 1e-9) {
        if (eye[i] < t.lo[i] || eye[i] > t.hi[i]) b = -1;
        continue;
      }
      const p = (t.lo[i] - eye[i]) / dir[i], q = (t.hi[i] - eye[i]) / dir[i];
      a = Math.max(a, Math.min(p, q));
      b = Math.min(b, Math.max(p, q));
    }
    if (a <= b && a < bestT) {
      best = t;
      bestT = a;
    }
  }
  return best;
}

/** A step along the floor, sliding along walls, shelves and feet; `r`: how wide you are. */
export function stepIn(plan: BayPlan, at: { x: number; z: number }, dx: number, dz: number, r = 0.35): void {
  // Never more at a time than half of you, so nothing thin is stepped over.
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r / 2)));
  for (let i = 0; i < n; i++) {
    at.x += dx / n;
    at.z += dz / n;
    for (const p of plan.posts) {
      const x = at.x - p.x, z = at.z - p.z, d = Math.hypot(x, z), m = p.r + r;
      if (d >= m) continue;
      at.x = p.x + (d > 1e-6 ? x / d : 1) * m;
      at.z = p.z + (d > 1e-6 ? z / d : 0) * m;
    }
    for (const q of plan.rects) {
      if (at.x <= q.x0 - r || at.x >= q.x1 + r || at.z <= q.z0 - r || at.z >= q.z1 + r) continue;
      const out = [at.x - q.x0 + r, q.x1 + r - at.x, at.z - q.z0 + r, q.z1 + r - at.z], k = out.indexOf(Math.min(...out));
      if (k === 0) at.x = q.x0 - r;
      else if (k === 1) at.x = q.x1 + r;
      else if (k === 2) at.z = q.z0 - r;
      else at.z = q.z1 + r;
    }
    at.x = Math.max(-HALL.x + r, Math.min(HALL.x - r, at.x));
    at.z = Math.max(HALL.z0 + r, Math.min(HALL.z1 - r, at.z));
  }
}
