import type { GeologyMeta } from '../geology/model';
import type { Landform } from './types';

/** Side of one square of the index, in metres. */
const BUCKET = 128;
const EMPTY: readonly Landform[] = [];

interface Index {
  n: number;
  buckets: Landform[][];
}

const cache = new WeakMap<readonly Landform[], Index>();

function build(list: readonly Landform[], size: number): Index {
  const n = Math.max(1, Math.ceil(size / BUCKET));
  const buckets: Landform[][] = Array.from({ length: n * n }, () => []);
  const at = (v: number) => Math.max(0, Math.min(n - 1, Math.floor(v / BUCKET)));
  for (const l of list)
    for (let k = at(l.z - l.radius); k <= at(l.z + l.radius); k++)
      for (let i = at(l.x - l.radius); i <= at(l.x + l.radius); i++) buckets[k * n + i].push(l);
  return { n, buckets };
}

/** Landforms whose bounding square may cover (x, z), in placement order. */
export function landformsNear(g: GeologyMeta, x: number, z: number): readonly Landform[] {
  if (!g.landforms.length) return EMPTY;
  let idx = cache.get(g.landforms);
  if (!idx) {
    idx = build(g.landforms, g.grid.nx * g.grid.cell);
    cache.set(g.landforms, idx);
  }
  const i = Math.floor(x / BUCKET), k = Math.floor(z / BUCKET);
  if (i < 0 || k < 0 || i >= idx.n || k >= idx.n) return EMPTY;
  return idx.buckets[k * idx.n + i];
}
