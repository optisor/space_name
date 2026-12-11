import { TUNING as T } from '../data/tuning';
import { oreGrade, oreSlot } from '../geology/materials';
import { chunkKey, voxelIndex, type DigGrids } from './digGrid';
import { CHUNK, N, sampleIndex, type ChunkSamples } from './solidity';

const SLOTS = 8;
/** Mark kind per tool code: 0 none, 1 laser cups, 2 broad smooth curves (borer, vehicle), 3 shattered faces (charge). */
const MARK = [0, 1, 3, 2, 2];

export interface DigInput {
  removal: Uint8Array;
  tool: Uint8Array;
  any: boolean;
}

/** Removal and tool bytes of a chunk's samples, margin included, copied from its own and its neighbours' dig grids. */
export function digInput(digs: DigGrids, cx: number, cy: number, cz: number): DigInput {
  const removal = new Uint8Array(N ** 3), tool = new Uint8Array(N ** 3);
  let any = false;
  const range = (d: number): [number, number] => (d < 0 ? [-1, -1] : d > 0 ? [CHUNK, CHUNK] : [0, CHUNK - 1]);
  for (let dz = -1; dz <= 1; dz++)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const c = digs.chunk(chunkKey(cx + dx, cy + dy, cz + dz));
        if (!c) continue;
        const [x0, x1] = range(dx), [y0, y1] = range(dy), [z0, z1] = range(dz);
        for (let lz = z0; lz <= z1; lz++)
          for (let ly = y0; ly <= y1; ly++)
            for (let lx = x0; lx <= x1; lx++) {
              const v = voxelIndex(lx - dx * CHUNK, ly - dy * CHUNK, lz - dz * CHUNK);
              if (!c.removal[v]) continue;
              const i = sampleIndex(lx, ly, lz);
              removal[i] = c.removal[v];
              tool[i] = c.tool[v];
              any = true;
            }
      }
  return { removal, tool, any };
}

export interface GroundSample {
  mats: number[];
  weights: number[];
  /** Regolith tint: linear rgb and stain. */
  under: [number, number, number, number];
}

export const newGroundSample = (): GroundSample => ({ mats: [], weights: [], under: [0, 0, 0, 0] });

/** The undug ground look, the way the height-grid tiles draw it. */
export interface GroundLook {
  height(x: number, z: number): number;
  /** Slot materials and weights (summing to 1) and the regolith tint at a ground point. */
  at(x: number, z: number, out: GroundSample): void;
  /** Linear rgb of a material's look, for lending a slot to a material that has none. */
  colour(m: number): readonly [number, number, number];
}

export interface MeshInput {
  cx: number;
  cy: number;
  cz: number;
  samples: ChunkSamples;
  digs: DigInput;
  ground: GroundLook;
  /** Linear rgb of each commodity, by ore slot − 1. */
  glint: readonly (readonly [number, number, number])[];
}

export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  index: Uint32Array;
  weights0: Float32Array;
  weights1: Float32Array;
  under: Float32Array;
  /** fresh, cave, mark kind, 0 */
  cut: Float32Array;
  /** commodity rgb, density */
  glint: Float32Array;
  slots: number[];
}

/** Corner k of a cell is at offset (k & 1, k >> 1 & 1, k >> 2 & 1); the twelve cell edges join corners one bit apart. */
const EDGES: [number, number][] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Naive surface nets over a chunk's samples after digging. Null when the chunk has no surface. */
export function meshChunk(inp: MeshInput): MeshData | null {
  const { samples, digs, ground } = inp;
  const NN = N * N, total = NN * N;
  const s = new Float32Array(total);
  let pos = false, neg = false;
  for (let i = 0; i < total; i++) {
    const v = digs.any ? Math.max(-1, samples.natural[i] - (2 * digs.removal[i]) / 255) : samples.natural[i];
    s[i] = v;
    if (v > 0) pos = true;
    else neg = true;
  }
  if (!pos || !neg) return null;

  const M = N - 1;
  const vert = new Int32Array(M * M * M).fill(-1);
  const P: number[] = [], NR: number[] = [], CUT: number[] = [], GL: number[] = [], UN: number[] = [];
  const vMats: number[][] = [], vWts: number[][] = [];
  const tally = new Map<number, number>();
  const corner = new Int32Array(8), cs = new Float64Array(8), cw = new Float64Array(8);
  const gs = newGroundSample();
  let count = 0;

  for (let c = 0; c < M; c++)
    for (let b = 0; b < M; b++)
      for (let a = 0; a < M; a++) {
        const base = (c * N + b) * N + a;
        let mask = 0;
        for (let k = 0; k < 8; k++) {
          const idx = base + (k & 1) + ((k >> 1) & 1) * N + ((k >> 2) & 1) * NN;
          corner[k] = idx;
          cs[k] = s[idx];
          if (cs[k] > 0) mask |= 1 << k;
        }
        if (mask === 0 || mask === 255) continue;
        let ox = 0, oy = 0, oz = 0, n = 0;
        for (const [p, q] of EDGES) {
          if (((mask >> p) & 1) === ((mask >> q) & 1)) continue;
          const t = cs[p] / (cs[p] - cs[q]);
          ox += (p & 1) + ((q & 1) - (p & 1)) * t;
          oy += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t;
          oz += ((p >> 2) & 1) + (((q >> 2) & 1) - ((p >> 2) & 1)) * t;
          n++;
        }
        ox /= n;
        oy /= n;
        oz /= n;
        // World position from integers first, so a neighbouring chunk computes the same bits.
        const x = inp.cx * CHUNK + a - 1 + 0.5 + ox;
        const y = inp.cy * CHUNK + b - 1 + 0.5 + oy;
        const z = inp.cz * CHUNK + c - 1 + 0.5 + oz;
        const gx = cs[1] + cs[3] + cs[5] + cs[7] - cs[0] - cs[2] - cs[4] - cs[6];
        const gy = cs[2] + cs[3] + cs[6] + cs[7] - cs[0] - cs[1] - cs[4] - cs[5];
        const gz = cs[4] + cs[5] + cs[6] + cs[7] - cs[0] - cs[1] - cs[2] - cs[3];
        const len = Math.hypot(gx, gy, gz) || 1;
        vert[(c * M + b) * M + a] = count++;
        P.push(x, y, z);
        NR.push(-gx / len, -gy / len, -gz / len);

        let maxRem = 0, tool = 0;
        for (let k = 0; k < 8; k++) {
          cw[k] = (k & 1 ? ox : 1 - ox) * ((k >> 1) & 1 ? oy : 1 - oy) * ((k >> 2) & 1 ? oz : 1 - oz);
          const r = digs.removal[corner[k]];
          if (r > maxRem) {
            maxRem = r;
            tool = digs.tool[corner[k]];
          }
        }
        const depth = ground.height(x, z) - y;
        const fresh = Math.min(1, maxRem / T.carvedLook.freshFull);
        const cave = maxRem > 0 ? 0 : Math.max(0, Math.min(1, depth - T.voxel.caveDepth));
        const mats: number[] = [], wts: number[] = [];
        if (maxRem === 0 && depth < T.voxel.caveDepth) {
          ground.at(x, z, gs);
          mats.push(...gs.mats);
          wts.push(...gs.weights);
          UN.push(gs.under[0], gs.under[1], gs.under[2], gs.under[3]);
        } else {
          let sum = 0;
          for (let k = 0; k < 8; k++) if (samples.material[corner[k]]) sum += cw[k];
          for (let k = 0; k < 8; k++) {
            const m = samples.material[corner[k]];
            if (!m) continue;
            const w = sum > 0 ? cw[k] / sum : 1;
            const at = mats.indexOf(m);
            if (at >= 0) wts[at] += w;
            else {
              mats.push(m);
              wts.push(w);
            }
          }
          if (sum <= 0) {
            const t = wts.reduce((p, q) => p + q, 0);
            for (let i = 0; i < wts.length; i++) wts[i] /= t;
          }
          UN.push(0, 0, 0, 0);
        }
        for (let i = 0; i < mats.length; i++) tally.set(mats[i], (tally.get(mats[i]) ?? 0) + wts[i]);
        vMats.push(mats);
        vWts.push(wts);
        CUT.push(fresh, cave, maxRem > 0 ? (MARK[tool] ?? 0) : 0, 0);

        const bare = Math.max(fresh, cave);
        let density = 0, bestSlot = 0, bestAmount = 0;
        if (bare > 0) {
          const amount = new Map<number, number>();
          for (let k = 0; k < 8; k++) {
            const ore = samples.ore[corner[k]];
            if (!ore || !samples.material[corner[k]]) continue;
            const d = ((oreGrade(ore) / 15) * (samples.share[corner[k]] / 255)) / 8;
            if (d <= 0) continue;
            density += d;
            const slot = oreSlot(ore), t = (amount.get(slot) ?? 0) + d;
            amount.set(slot, t);
            if (t > bestAmount) [bestAmount, bestSlot] = [t, slot];
          }
        }
        const col = density > 0 ? (inp.glint[bestSlot - 1] ?? [1, 1, 1]) : [0, 0, 0];
        GL.push(col[0], col[1], col[2], density * bare);
      }

  const index: number[] = [];
  const V = (a: number, b: number, c: number) => vert[(c * M + b) * M + a];
  const quad = (q0: number, q1: number, q2: number, q3: number, flip: boolean) => {
    if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) return;
    if (flip) index.push(q0, q2, q1, q0, q3, q2);
    else index.push(q0, q1, q2, q0, q2, q3);
  };
  // Owned lattice edges start at local sample 0 to 31 (array index 1 to 32). The four cells round each edge are
  // listed counter-clockwise seen from the edge's + end, so the quad faces + when the start sample is solid.
  for (let c = 1; c <= CHUNK; c++)
    for (let b = 1; b <= CHUNK; b++)
      for (let a = 1; a <= CHUNK; a++) {
        const i0 = (c * N + b) * N + a, s0 = s[i0] > 0;
        if (s[i0 + 1] > 0 !== s0) quad(V(a, b - 1, c - 1), V(a, b, c - 1), V(a, b, c), V(a, b - 1, c), !s0);
        if (s[i0 + N] > 0 !== s0) quad(V(a - 1, b, c - 1), V(a - 1, b, c), V(a, b, c), V(a, b, c - 1), !s0);
        if (s[i0 + NN] > 0 !== s0) quad(V(a - 1, b - 1, c), V(a, b - 1, c), V(a, b, c), V(a - 1, b, c), !s0);
      }
  if (index.length === 0) return null;

  // Slots: the eight most used materials; the rest borrow the slot of the nearest colour.
  const slots = [...tally.entries()].sort((p, q) => q[1] - p[1] || p[0] - q[0]).slice(0, SLOTS).map((e) => e[0]);
  const slotOf = new Map<number, number>(slots.map((m, i) => [m, i]));
  const slotFor = (m: number): number => {
    const known = slotOf.get(m);
    if (known !== undefined) return known;
    const c = ground.colour(m);
    let best = Infinity, slot = 0;
    slots.forEach((sm, i) => {
      const o = ground.colour(sm), d = (o[0] - c[0]) ** 2 + (o[1] - c[1]) ** 2 + (o[2] - c[2]) ** 2;
      if (d < best) [best, slot] = [d, i];
    });
    slotOf.set(m, slot);
    return slot;
  };
  const weights0 = new Float32Array(count * 4), weights1 = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) {
    const mats = vMats[v], wts = vWts[v];
    for (let i = 0; i < mats.length; i++) {
      const slot = slotFor(mats[i]);
      (slot < 4 ? weights0 : weights1)[v * 4 + (slot % 4)] += wts[i];
    }
  }
  return {
    positions: Float32Array.from(P), normals: Float32Array.from(NR), index: Uint32Array.from(index),
    weights0, weights1, under: Float32Array.from(UN), cut: Float32Array.from(CUT), glint: Float32Array.from(GL), slots,
  };
}
