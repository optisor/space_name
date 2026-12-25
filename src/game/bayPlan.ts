import type { ItemId } from '../data/items';
import { BUILD_KINDS, type BuildKind } from '../data/modules';
import type { HerPart } from '../data/prices';
import { SHIP_IDS, SHIPS, type PartId, type ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import type { Shuttle } from './fleet';

/** Something in the bay to walk up to and look at; a part of a shuttle of yours, or (`part` null) all of it. */
export type Thing =
  | { kind: 'sale'; id: ShipId } | { kind: 'mine'; n: number; part: PartId | null } | { kind: 'item'; id: ItemId } | { kind: 'machine'; id: BuildKind }
  | { kind: 'jets' } | { kind: 'her'; part: HerPart } | { kind: 'desk' }
  /** The screen that sells ground surveys (survey design). */
  | { kind: 'survey' }
  /** A place of the board of work, or one for work you have taken on (contracts design). */
  | { kind: 'card'; slot: number } | { kind: 'job'; n: number }
  /** The door of the shuttle that flies, the way out on foot (station design). */
  | { kind: 'aboard' }
  /** In the other places: the trader's counter, the mechanic's, a part of a shuttle on its bench, your bed, a map, someone. */
  | { kind: 'counter' } | { kind: 'smith' } | { kind: 'part'; part: PartId } | { kind: 'bed' } | { kind: 'map' } | { kind: 'person'; id: number }
  /** What there is to do in the rooms (station rooms design): the storehouse, a basket of food, the class, what the machine deck wants, the laws, the stones, the geology books, the stage, the pool; a home that is shut, and what stands in one that is open. */
  | { kind: 'shelves' } | { kind: 'basket' } | { kind: 'class' } | { kind: 'wants' } | { kind: 'laws' } | { kind: 'cases' } | { kind: 'books' } | { kind: 'stage' } | { kind: 'pool' } | { kind: 'door'; n: number } | { kind: 'keep'; who: string };
type P = readonly [number, number, number];
/** What looking at a box from no further than `reach` m finds. */
export interface Target { thing: Thing; lo: P; hi: P; reach: number }
/** A ship on its pad; `n` null for one that is for sale. */
export interface Stood { id: ShipId; n: number | null; x: number; z: number }
export interface Rect { x0: number; x1: number; z0: number; z1: number }
export interface Post { x: number; z: number; r: number }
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
export const MULE_AT = { x: -25, z: -13.5 } as const;
export const DESK_AT = { x: 7, z: 14.8 } as const;
export const SURVEY_AT = { x: 13, z: 14.8 } as const;
/** The board of work on the wall beside the door: from x to the right of who reads it (−x), four cards in a row and two rows; then your own. */
export const BOARD = { x: -4.4, z: HALL.z1 - 0.08, w: 1.36, h: 1.68, gap: 0.12, y: [3.05, 1.25], jobs: -10.9 } as const;
/** Where the middle of a card is: one to take, or one of yours. */
export const cardSpot = (kind: 'card' | 'job', n: number): { x: number; y: number } => {
  const B = BOARD, row = kind === 'card' ? 4 : 2, step = B.w + B.gap;
  return { x: (kind === 'card' ? B.x : B.jobs) - B.w / 2 - (n % row) * step, y: B.y[Math.floor(n / row)] };
};
export const CARDS = { card: T.contracts.needs.length, job: T.contracts.most } as const;
const SALE_Z = -9.5, MINE_Z = 5, STEP = 9.5;

const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number): { lo: P; hi: P } => ({ lo: [x - hx, y - hy, z - hz], hi: [x + hx, y + hy, z + hz] });

/** Where the parts of a ship are to be looked at, in its own frame. */
export function partBoxes(id: ShipId): { part: PartId; lo: P; hi: P }[] {
  const S = SHIPS[id], s = S.shape, side = Math.max(...s.body.filter((b) => b[0] <= 2.5 && b[1] >= 2.5).map((b) => b[2])), d = S.footOut * Math.SQRT1_2;
  const out: { part: PartId; lo: P; hi: P }[] = [], put = (part: PartId, x: number, y: number, z: number, hx: number, hy = hx, hz = hx) => out.push({ part, ...box(x, y, z, hx, hy, hz) });
  put('engine', 0, s.flame[0] + 0.15, 0, 0.6 * s.flame[1] + 0.35, 0.45);
  for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    put('legs', x * d * 0.9, 0.55, z * d * 0.9, 0.5, 0.6);
    if (!s.pods.length || id === 'scout') put('hold', x * (side + 0.2) * Math.SQRT1_2, 2.6, z * (side + 0.2) * Math.SQRT1_2, 0.42, 0.75);
    else put('hold', x * 1.7, 3.5, z * 1.7, 1.25, 1.3);
  }
  // Tanks: one behind, one at each side.
  for (const [x, z] of [[0, -1], [-1, 0], [1, 0]]) put('tank', x * (side + 0.35), 2.45, z * (side + 0.35), 0.4, 0.75);
  // The nose, wider than the hull there, or the hull would hide it.
  const y = S.height * 0.86, h = S.height * 0.09, nose = Math.max(...s.body.filter((b) => b[1] > y - h && b[0] < y + h).map((b) => Math.max(b[2], b[3])));
  put('steering', 0, y, 0, nose + 0.05, h);
  return out;
}

/** The hall as it is with these shuttles of yours, those that fly first. */
export function planBay(mine: readonly Shuttle[], flies?: number): BayPlan {
  const ships: Stood[] = [], targets: Target[] = [], posts: Post[] = [];
  const rects: Rect[] = [
    { x0: -HALL.x, x1: RACK_AT.x + 0.45, z0: RACK_AT.z - 1, z1: RACK_AT.z + 7 * RACK_AT.step + 1 },
    { x0: CRATES_AT.x - 1.1, x1: HALL.x, z0: CRATES_AT.z - 1.4, z1: CRATES_AT.z + (BUILD_KINDS.length / 2 - 1) * CRATES_AT.step + 1.4 },
    ...[DESK_AT, SURVEY_AT].map((d) => ({ x0: d.x - 1.6, x1: d.x + 1.6, z0: d.z - 0.6, z1: d.z + 0.6 })),
    { x0: MULE_AT.x - 1.1, x1: MULE_AT.x + 1.1, z0: MULE_AT.z - 1.7, z1: MULE_AT.z + 1.7 },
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
  targets.push({ thing: { kind: 'jets' }, ...box(MULE_AT.x, 0.8, MULE_AT.z, 1, 0.9, 1.6), reach: 6 }, { thing: { kind: 'desk' }, ...box(DESK_AT.x, 1.1, DESK_AT.z, 1.6, 1.1, 0.6), reach: 4 }, { thing: { kind: 'survey' }, ...box(SURVEY_AT.x, 1.1, SURVEY_AT.z, 1.6, 1.1, 0.6), reach: 4 });
  for (const kind of ['card', 'job'] as const) for (let n = 0; n < CARDS[kind]; n++) {
    const c = cardSpot(kind, n);
    targets.push({ thing: kind === 'card' ? { kind, slot: n } : { kind, n }, ...box(c.x, c.y, BOARD.z, BOARD.w / 2, BOARD.h / 2, 0.06), reach: 7 });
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
