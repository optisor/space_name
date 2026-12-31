import { mulberry32 } from '../core/random';

/** The inside of a silent ship (special contracts design): cells of a metre, open or not. z runs from her lock (0) to her bridge (less). */
export type RoomKind = 'lock' | 'spine' | 'bridge' | 'engine' | 'quarters' | 'galley' | 'lab' | 'hold' | 'medbay' | 'store' | 'garden';
export const ROOM_NAMES: Readonly<Record<RoomKind, string>> = { lock: 'Air lock', spine: 'Passage', bridge: 'Bridge', engine: 'Engine room', quarters: 'Cabins', galley: 'Galley', lab: 'Laboratory', hold: 'Hold', medbay: 'Sick bay', store: 'Store', garden: 'Garden' };
export interface P3 { x: number; y: number; z: number }
export interface WreckRoom { kind: RoomKind; lo: P3; hi: P3; mid: P3; /** Its door's middle, and the way out of the passage through it. */ door: P3; way: P3 }
export interface WreckPlan { rooms: WreckRoom[]; open: Set<number>; /** Cells of the bridge's door: shut without power. */ shut: Set<number> }

export const cellKey = (x: number, y: number, z: number): number => (x + 64) + (y + 64) * 128 + (z + 100) * 16384;
const SIDE: readonly RoomKind[] = ['engine', 'quarters', 'galley', 'lab', 'hold', 'medbay', 'store', 'garden'];
const LONG = 32;

export function planWreck(seed: number): WreckPlan {
  const r = mulberry32(seed ^ 0x3c3c), rooms: WreckRoom[] = [], open = new Set<number>(), shut = new Set<number>();
  const carve = (lo: P3, hi: P3, to = open) => {
    for (let x = lo.x; x < hi.x; x++) for (let y = lo.y; y < hi.y; y++) for (let z = lo.z; z < hi.z; z++) to.add(cellKey(x, y, z));
  };
  const room = (kind: RoomKind, lo: P3, hi: P3, door: P3, way: P3) => {
    carve(lo, hi);
    rooms.push({ kind, lo, hi, mid: { x: (lo.x + hi.x) / 2, y: (lo.y + hi.y) / 2, z: (lo.z + hi.z) / 2 }, door, way });
  };
  const at = (x: number, y: number, z: number): P3 => ({ x, y, z });
  room('lock', at(-2, -2, 1), at(2, 2, 6), at(0, 0, 0.5), at(0, 0, 1));
  carve(at(-1, -1, 0), at(1, 1, 1));
  room('spine', at(-2, -2, -LONG), at(2, 2, 0), at(0, 0, 0), at(0, 0, -1));
  room('bridge', at(-4, -3, -LONG - 9), at(4, 3, -LONG - 1), at(0, 0, -LONG - 0.5), at(0, 0, -1));
  carve(at(-1, -1, -LONG - 1), at(1, 1, -LONG), shut);
  // Eight rooms off the passage: left, right, over and under it, at four places along it.
  const places: [number, number][] = [];
  for (let k = 0; k < 4; k++) for (let w = 0; w < 4; w++) places.push([k, w]);
  const kinds = [...SIDE];
  for (const l of [places, kinds] as unknown[][]) for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  // Not her engine right beside the lock: there would be nothing to it.
  const e = kinds.indexOf('engine'), far = places.findIndex(([k], i) => i < kinds.length && k >= 2);
  [kinds[e], kinds[far < 0 ? e : far]] = [kinds[far < 0 ? e : far], kinds[e]];
  kinds.forEach((kind, i) => {
    const [k, w] = places[i], z = -3 - k * 8, deep = 5 + Math.floor(r() * 3), way = [at(-1, 0, 0), at(1, 0, 0), at(0, 1, 0), at(0, -1, 0)][w];
    // Along `way` from the passage's wall: one cell of door, then the room.
    const lo = at(-3, -3, z - 5), hi = at(3, 3, z + 1);
    const dl = at(-1, -1, z - 3), dh = at(1, 1, z - 1);
    for (const a of ['x', 'y'] as const) if (way[a]) {
      [lo[a], hi[a]] = way[a] > 0 ? [3, 3 + deep] : [-3 - deep, -3];
      [dl[a], dh[a]] = way[a] > 0 ? [2, 3] : [-3, -2];
    }
    if (way.y) [lo.x, hi.x] = [-2, 2];
    else [lo.y, hi.y] = [-2, 2];
    room(kind, lo, hi, at((dl.x + dh.x) / 2, (dl.y + dh.y) / 2, (dl.z + dh.z) / 2), way);
    carve(dl, dh);
  });
  return { rooms, open, shut };
}

export const roomAt = (p: WreckPlan, x: number, y: number, z: number): WreckRoom | null =>
  p.rooms.find((r) => x >= r.lo.x && x < r.hi.x && y >= r.lo.y && y < r.hi.y && z >= r.lo.z && z < r.hi.z) ?? null;
/** Whether a body of `r` m has room at a point. */
export function free(p: WreckPlan, power: boolean, x: number, y: number, z: number, r: number): boolean {
  for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) for (let j = Math.floor(y - r); j <= Math.floor(y + r); j++) for (let k = Math.floor(z - r); k <= Math.floor(z + r); k++) {
    const c = cellKey(i, j, k);
    if (!p.open.has(c) && !(power && p.shut.has(c))) return false;
  }
  return true;
}
