import { TUNING as T } from '../data/tuning';
import { REGOLITH, seals } from '../geology/materials';
import { BROKEN, PLACED, placedMaterial, type BlockLookup } from '../voxel/blocks';
import { newSample, type SolidityField } from '../voxel/solidity';

const R = T.base.room;

/** Cell codes besides a material id: open, a hatch's cell (it seals), and ground not loaded. */
export const EMPTY = 0, HATCH_CELL = -1, UNKNOWN = -2;
export type CellAt = (x: number, y: number, z: number) => number;
/** What a room check reads: each cell's code, and whether a block was placed there. */
export interface RoomWorld { cell: CellAt; placed(x: number, y: number, z: number): boolean }
export interface Cell { x: number; y: number; z: number }

const OFF = 32768, SPAN = 65536;
/** One number per cell, exact while every coordinate is within ±32,767. */
export const cellKey = (x: number, y: number, z: number): number => ((x + OFF) * SPAN + (y + OFF)) * SPAN + (z + OFF);
export function keyCell(k: number): Cell {
  const z = (k % SPAN) - OFF, rest = Math.floor(k / SPAN);
  return { x: Math.floor(rest / SPAN) - OFF, y: (rest % SPAN) - OFF, z };
}

export type RoomCheck =
  | { kind: 'closed'; cells: ReadonlySet<number>; volume: number }
  | { kind: 'leak'; leak: Cell }
  | { kind: 'wall' }
  | { kind: 'unknown' };

/** The closed test's answer: a RoomCheck, or 'open' for a fill that reached maxCells (its leak not yet searched for). */
export type ClosedCheck = RoomCheck | { kind: 'open' };

/** The six neighbours of a cell. */
export const STEPS: readonly (readonly [number, number, number])[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** Whether nothing solid (nor unloaded) stands within `sky` cells straight above a cell. */
export function openSky(world: RoomWorld, c: Cell): boolean {
  for (let k = 1; k <= R.sky; k++) if (world.cell(c.x, c.y + k, c.z) !== EMPTY) return false;
  return true;
}

interface Box { lo: Cell; hi: Cell }

/** The box (low and high cell) holding every placed block within leakSteps of the hatch, or null for none. */
function placedBox(world: RoomWorld, o: Cell): Box | null {
  const n = R.leakSteps;
  let box: Box | null = null;
  for (let dz = -n; dz <= n; dz++)
    for (let dy = -n; dy <= n; dy++)
      for (let dx = -n; dx <= n; dx++) {
        if (dx * dx + dy * dy + dz * dz > n * n) continue;
        const x = o.x + dx, y = o.y + dy, z = o.z + dz;
        if (!world.placed(x, y, z)) continue;
        if (!box) box = { lo: { x, y, z }, hi: { x, y, z } };
        else {
          box.lo = { x: Math.min(box.lo.x, x), y: Math.min(box.lo.y, y), z: Math.min(box.lo.z, z) };
          box.hi = { x: Math.max(box.hi.x, x), y: Math.max(box.hi.y, y), z: Math.max(box.hi.z, z) };
        }
      }
  return box;
}

/**
 * The leak on an escape path (base part 1b, 4), the path running from the hatch outward: the first cell with open sky;
 * else the first outside the box of placed blocks within leakSteps of the hatch (the first cell when there are none);
 * else the path's end.
 */
function escapeLeak(world: RoomWorld, origin: Cell, path: readonly Cell[]): Cell {
  for (const c of path) if (openSky(world, c)) return c;
  const box = placedBox(world, origin);
  if (!box) return path[0];
  const out = path.find((c) => c.x < box.lo.x || c.x > box.hi.x || c.y < box.lo.y || c.y > box.hi.y || c.z < box.lo.z || c.z > box.hi.z);
  return out ?? path[path.length - 1];
}

/** A cell reader that asks the world once per cell. */
function memo(world: RoomWorld): CellAt {
  const codes = new Map<number, number>();
  return (x, y, z) => {
    const k = cellKey(x, y, z);
    let c = codes.get(k);
    if (c === undefined) codes.set(k, (c = world.cell(x, y, z)));
    return c;
  };
}

/**
 * The cheap closed test (base part 1b, 4; rulings 4 to 7): the 6-connected empty cells from `start`, the cell in front
 * of a face. Closed when the fill stays under maxCells and every bounding cell seals (hatch cells seal). A fill that
 * stays under the limit with a loose or porous bounding cell leaks at the first such cell met. A fill that reaches
 * maxCells is 'open': the leak search (`findEscapeLeak`) says where. A face against a solid cell has no room ('wall');
 * unloaded ground met before the fill escapes makes the check 'unknown'.
 */
export function checkClosed(world: RoomWorld, start: Cell): ClosedCheck {
  const first = world.cell(start.x, start.y, start.z);
  if (first === UNKNOWN) return { kind: 'unknown' };
  if (first !== EMPTY) return { kind: 'wall' };
  const at = memo(world);
  const queue: number[] = [cellKey(start.x, start.y, start.z)];
  const seen = new Set<number>(queue);
  let boundary: Cell | null = null;
  for (let head = 0; head < queue.length; head++) {
    const c = keyCell(queue[head]);
    for (const [dx, dy, dz] of STEPS) {
      const x = c.x + dx, y = c.y + dy, z = c.z + dz, code = at(x, y, z);
      if (code === UNKNOWN) return { kind: 'unknown' };
      if (code === EMPTY) {
        const n = cellKey(x, y, z);
        if (seen.has(n)) continue;
        seen.add(n);
        queue.push(n);
      } else if (code !== HATCH_CELL && !boundary && !seals(code)) boundary = { x, y, z };
    }
    if (queue.length >= R.maxCells) return { kind: 'open' };
  }
  if (boundary) return { kind: 'leak', leak: boundary };
  return { kind: 'closed', cells: new Set(queue), volume: queue.length };
}

/**
 * The deeper leak search for a fill that reached maxCells: breadth first from `start` to the first cell leakSteps out
 * (or the deepest within searchMax), the leak where `escapeLeak` says. `origin` is the hatch's lower cell.
 */
export function findEscapeLeak(world: RoomWorld, start: Cell, origin: Cell): Cell {
  const at = memo(world);
  const k0 = cellKey(start.x, start.y, start.z);
  const queue: number[] = [k0];
  const parent = new Map<number, number>([[k0, -1]]);
  const depth = new Map<number, number>([[k0, 0]]);
  const pathTo = (k: number): Cell[] => {
    const out: Cell[] = [];
    for (let p = k; p !== -1; p = parent.get(p)!) out.push(keyCell(p));
    return out.reverse();
  };
  let escaped = false;
  for (let head = 0; head < queue.length; head++) {
    const k = queue[head], d = depth.get(k)!;
    if (escaped && d >= R.leakSteps) return escapeLeak(world, origin, pathTo(k));
    const c = keyCell(k);
    for (const [dx, dy, dz] of STEPS) {
      const x = c.x + dx, y = c.y + dy, z = c.z + dz;
      if (at(x, y, z) !== EMPTY) continue;
      const n = cellKey(x, y, z);
      if (parent.has(n) || queue.length >= R.searchMax) continue;
      parent.set(n, k);
      depth.set(n, d + 1);
      queue.push(n);
    }
    if (queue.length >= R.maxCells) escaped = true;
  }
  return escapeLeak(world, origin, pathTo(queue[queue.length - 1]));
}

/** The room on one side of a hatch: the closed test, and for a fill that escapes, the leak search. */
export function checkRoom(world: RoomWorld, start: Cell, origin: Cell): RoomCheck {
  const r = checkClosed(world, start);
  return r.kind === 'open' ? { kind: 'leak', leak: findEscapeLeak(world, start, origin) } : r;
}

/**
 * The planet's cells for room checks (ruling 1): a hatch's cell; else a broken block is empty and a placed one its
 * material; else untouched ground by its centre sample, solid or empty; UNKNOWN where its tiles are not loaded.
 */
export function worldCells(field: Pick<SolidityField, 'natural'>, blocks: BlockLookup, hatch: (x: number, y: number, z: number) => boolean): RoomWorld {
  const s = newSample();
  return {
    cell(x, y, z) {
      if (hatch(x, y, z)) return HATCH_CELL;
      const st = blocks.state(x, y, z);
      if (st === BROKEN) return EMPTY;
      const m = placedMaterial(st);
      if (m) return m;
      if (!field.natural(x + 0.5, y + 0.5, z + 0.5, s)) return UNKNOWN;
      return s.solidity > 0 ? s.material || REGOLITH : EMPTY;
    },
    placed: (x, y, z) => blocks.state(x, y, z) >= PLACED,
  };
}
