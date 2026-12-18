// Solar rows (solar rows design): solar arrays touching side by side, turned alike, are one array. Found from where
// the panels stand; nothing is saved. Pure: no Three.js, and not base.ts (which uses this).
import { MODULES } from '../data/modules';
import { TUNING as T } from '../data/tuning';

const R = T.base.solarRow;

/** A panel as rows read it: a solar array's id, the middle of its floor, its turn and its legs. */
export interface RowPanel { id: number; x: number; y: number; z: number; yaw: number; legs: readonly number[] }

/** M between the middles of two neighbours: a panel's width, as they touch. */
export const PITCH = 2 * MODULES.solar.half.x;

/** a − b as an angle in (−π, π]. */
function turnDiff(a: number, b: number): number {
  const t = Math.PI * 2;
  let d = (a - b) % t;
  if (d <= -Math.PI) d += t;
  else if (d > Math.PI) d -= t;
  return d;
}

/**
 * Which side of `a` panel `b` touches in line: 1 on a's +x, −1 on its −x, 0 neither (turned another way, out of line,
 * not touching, or more than solarRow.step up or down).
 */
export function besideOf(a: RowPanel, b: RowPanel): -1 | 0 | 1 {
  if (Math.abs(turnDiff(a.yaw, b.yaw)) > R.tol || Math.abs(a.y - b.y) > R.step) return 0;
  // b's middle in a's frame (as base.ts's toLocal).
  const c = Math.cos(a.yaw), s = Math.sin(a.yaw), dx = b.x - a.x, dz = b.z - a.z;
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  if (Math.abs(lz) > R.tol) return 0;
  if (Math.abs(lx - PITCH) <= R.tol) return 1;
  return Math.abs(lx + PITCH) <= R.tol ? -1 : 0;
}

/** The ground under a panel's middle: its floor less its mean leg (exact on a flat slope). */
export const groundUnder = (p: RowPanel): number => p.y - (p.legs[0] + p.legs[1] + p.legs[2] + p.legs[3]) / 4;

/** Line pieces per cable: down the first stand, along the ground, up the second. */
export const CABLE_PIECES = 3;

function put(arr: Float32Array, k: number, x: number, y: number, z: number): number {
  arr[k] = x;
  arr[k + 1] = y;
  arr[k + 2] = z;
  return k + 3;
}

/**
 * Writes a cable (solar rows) into line positions from float `k`, two points a piece: from the foot of a's stand (the
 * middle of its floor) down to solarRow.cableLift over the ground under it, straight along to the same over the
 * ground under b's, and up to b's stand foot. The next free float. Allocates nothing.
 */
export function writeCable(arr: Float32Array, k: number, a: RowPanel, b: RowPanel): number {
  const ga = groundUnder(a) + R.cableLift, gb = groundUnder(b) + R.cableLift;
  k = put(arr, k, a.x, a.y, a.z);
  k = put(arr, k, a.x, ga, a.z);
  k = put(arr, k, a.x, ga, a.z);
  k = put(arr, k, b.x, gb, b.z);
  k = put(arr, k, b.x, gb, b.z);
  return put(arr, k, b.x, b.y, b.z);
}

export interface SolarRows {
  /** Each panel's row head: the lowest id of its row (a lone panel heads its own). */
  head: Map<number, number>;
  /** Each head's panels in order along +x, by ascending head. */
  rows: Map<number, number[]>;
  /** One per pair of neighbours, `a` the one on the −x side. */
  cables: { a: number; b: number }[];
}

/** The rows: chains of neighbours, each from the panel with none on its −x side. */
export function solarRows(panels: readonly RowPanel[]): SolarRows {
  const n = panels.length, plus = new Array<number>(n).fill(-1), minus = new Array<number>(n).fill(-1);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n && plus[i] < 0; j++) {
      if (i !== j && besideOf(panels[i], panels[j]) === 1) {
        plus[i] = j;
        minus[j] = i;
      }
    }
  }
  const seen = new Array<boolean>(n).fill(false), lists: number[][] = [];
  for (let i = 0; i < n; i++) {
    if (minus[i] >= 0 || seen[i]) continue;
    const ids: number[] = [];
    for (let k = i; k >= 0 && !seen[k]; k = plus[k]) {
      seen[k] = true;
      ids.push(panels[k].id);
    }
    lists.push(ids);
  }
  // Panels in line never close a loop; any panel left over stands alone.
  for (let i = 0; i < n; i++) if (!seen[i]) lists.push([panels[i].id]);
  const out: SolarRows = { head: new Map(), rows: new Map(), cables: [] };
  const heads = lists.map((ids) => ({ head: Math.min(...ids), ids })).sort((p, q) => p.head - q.head);
  for (const { head, ids } of heads) {
    out.rows.set(head, ids);
    for (let k = 0; k < ids.length; k++) {
      out.head.set(ids[k], head);
      if (k) out.cables.push({ a: ids[k - 1], b: ids[k] });
    }
  }
  return out;
}

/** A free slot past a row's end: its middle, the row's turn, the row's head, and the end panel it touches. */
export interface RowSlot { x: number; z: number; yaw: number; head: number; next: number }

/**
 * The slot past a row's end (+x end first, then −x) whose middle is nearest ground point (x, z), within solarRow.snap;
 * a tie goes to the row met first, the lower head. Null when none is in reach.
 */
export function snapSlot(panels: readonly RowPanel[], rows: SolarRows, x: number, z: number): RowSlot | null {
  const byId = new Map(panels.map((p) => [p.id, p]));
  let best: RowSlot | null = null, bestD = R.snap + 1e-9;
  for (const [head, ids] of rows.rows) {
    for (const side of [1, -1] as const) {
      const p = byId.get(side > 0 ? ids[ids.length - 1] : ids[0]);
      if (!p) continue;
      const sx = p.x + side * PITCH * Math.cos(p.yaw), sz = p.z - side * PITCH * Math.sin(p.yaw);
      const d = Math.hypot(sx - x, sz - z);
      if (d < bestD - 1e-9) {
        best = { x: sx, z: sz, yaw: p.yaw, head, next: p.id };
        bestD = d;
      }
    }
  }
  return best;
}
