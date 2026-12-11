import { TUNING as T } from '../data/tuning';
import { oreGrade, oreSlot } from '../geology/materials';
import { chunkKey, voxelIndex, type DigGrids } from './digGrid';
import { CHUNK, N, sampleIndex, type ChunkSamples } from './solidity';

const SLOTS = 8;
/** Mark kind per tool code: 0 none, 1 laser cups, 2 broad smooth curves (borer, vehicle), 3 shattered faces (charge). Never sent as a number: see vertexLook. */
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
  /**
   * The look of bare rock (cut or cave walls) at a point: materials and weights from the cells around a warped point,
   * so boundaries between 4 m cells are wavy and soft rather than planes. Look only: the true material stays the
   * sample's. False when no solid cell was found, and the vertex uses its corner samples' materials.
   */
  rock?(x: number, y: number, z: number, out: GroundSample): boolean;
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
  /** fresh, cave, smooth-curve marks and shattered-face marks (both premultiplied by fresh; laser cups are the rest) */
  cut: Float32Array;
  /** commodity rgb, density */
  glint: Float32Array;
  slots: number[];
}

/** Corner k of a cell is at offset (k & 1, k >> 1 & 1, k >> 2 & 1); the twelve cell edges join corners one bit apart. */
const EDGE_P = Int8Array.from([0, 2, 4, 6, 0, 1, 4, 5, 0, 1, 2, 3]);
const EDGE_Q = Int8Array.from([1, 3, 5, 7, 2, 3, 6, 7, 4, 5, 6, 7]);
/** Material ids and ore slots fit in a byte and a nibble. */
const MATERIAL_IDS = 256;
const ORE_SLOTS = 16;

/**
 * Local copies of the imported sizes and ore unpackers, read in the hot loops: under the test runner's module transform
 * an imported binding is a property getter on every read, which alone cost about 2 ms a chunk.
 */
const R = N, CH = CHUNK, gradeOf = oreGrade, slotIn = oreSlot;
const NN = R * R, TOTAL = NN * R, M = R - 1;
/**
 * Scratch reused by every call (meshing is synchronous, one chunk at a time), so a re-mesh allocates only its outputs.
 * Per-vertex lists are flat: vertex v's materials and weights are V_MAT/V_WT[V_START[v] .. V_START[v + 1]).
 */
const S = new Float32Array(TOTAL);
const SIGN = new Uint8Array(TOTAL);
const VERT = new Int32Array(M * M * M);
const CORNER = new Int32Array(8), CS = new Float64Array(8), CW = new Float64Array(8);
const TALLY = new Float64Array(MATERIAL_IDS);
const SLOT_OF = new Int16Array(MATERIAL_IDS);
const AMOUNT = new Float64Array(ORE_SLOTS);
const P: number[] = [], NR: number[] = [], CUT: number[] = [], GL: number[] = [], UN: number[] = [], INDEX: number[] = [];
const V_MAT: number[] = [], V_WT: number[] = [], V_START: number[] = [], SEEN: number[] = [];
const GS = newGroundSample();

/** Adds weight w of material m to the vertex whose list starts at v0, merging a material already listed. */
function addMat(v0: number, m: number, w: number): void {
  if (w <= 0) return;
  for (let i = v0; i < V_MAT.length; i++)
    if (V_MAT[i] === m) {
      V_WT[i] += w;
      return;
    }
  V_MAT.push(m);
  V_WT.push(w);
}

/**
 * Look of the vertex at (x, y, z), offset (ox, oy, oz) inside the cell whose corners are in CORNER: its materials and
 * weights, tint, cut and glint, appended to the scratch lists. Kept apart from the cell loop so the engine optimises it
 * on its own, after a few hundred vertices rather than a few dozen chunks.
 *
 * Nothing here switches from one vertex to the next. The fresh amount is how far digging lowered solidity at the
 * vertex, interpolated between its corners, so it is zero on ground a cut did not move and has no 1 m steps. The
 * ground look and the rock look are both pushed, weighted by 1 − f and f (f is fresh or the cave-depth ramp, whichever
 * is larger). The tool marks are weights premultiplied by fresh (smooth curves, shattered faces; the laser's cups are
 * the rest of fresh), so interpolating between two vertices never passes through a third tool's marks.
 */
function vertexLook(inp: MeshInput, x: number, y: number, z: number, ox: number, oy: number, oz: number): void {
  const { samples, digs, ground } = inp;
  const corner = CORNER, cw = CW, gs = GS, amount = AMOUNT, s = S, nat = samples.natural;
  const freshDrop = T.carvedLook.freshDrop, caveDepth = T.voxel.caveDepth;
  let maxRem = 0, tool = 0, dug = 0;
  for (let k = 0; k < 8; k++) {
    const w = (cw[k] = (k & 1 ? ox : 1 - ox) * ((k >> 1) & 1 ? oy : 1 - oy) * ((k >> 2) & 1 ? oz : 1 - oz));
    const c = corner[k], r = digs.removal[c];
    if (r > maxRem) {
      maxRem = r;
      tool = digs.tool[c];
    }
    dug += w * (nat[c] - s[c]);
  }
  const depth = ground.height(x, z) - y;
  const fresh = Math.max(0, Math.min(1, dug / freshDrop));
  const cave = Math.max(0, Math.min(1, depth - caveDepth));
  const f = Math.max(fresh, cave);
  const v0 = V_MAT.length;
  if (f < 1) {
    ground.at(x, z, gs);
    for (let i = 0; i < gs.mats.length; i++) addMat(v0, gs.mats[i], gs.weights[i] * (1 - f));
    UN.push(gs.under[0], gs.under[1], gs.under[2], gs.under[3] * (1 - f));
  } else UN.push(0, 0, 0, 0);
  if (f > 0) {
    if (ground.rock && ground.rock(x, y, z, gs)) {
      for (let i = 0; i < gs.mats.length; i++) addMat(v0, gs.mats[i], gs.weights[i] * f);
    } else {
      // Only without a rock look (or with no solid cell anywhere near, which a solid vertex cannot have): the corner
      // samples' materials.
      let sum = 0, t = 0;
      for (let k = 0; k < 8; k++) if (samples.material[corner[k]]) sum += cw[k];
      for (let k = 0; k < 8; k++) {
        const m = samples.material[corner[k]];
        if (m) t += sum > 0 ? cw[k] / sum : 1;
      }
      for (let k = 0; k < 8; k++) {
        const m = samples.material[corner[k]];
        if (m) addMat(v0, m, ((sum > 0 ? cw[k] / sum : 1) / t) * f);
      }
    }
  }
  // Weights sum to 1 even where a part found no material.
  let total = 0;
  for (let i = v0; i < V_MAT.length; i++) total += V_WT[i];
  if (total > 0 && Math.abs(total - 1) > 1e-9) for (let i = v0; i < V_MAT.length; i++) V_WT[i] /= total;
  for (let i = v0; i < V_MAT.length; i++) {
    const m = V_MAT[i];
    if (TALLY[m] === 0 && SEEN.indexOf(m) < 0) SEEN.push(m);
    TALLY[m] += V_WT[i];
  }
  V_START.push(V_MAT.length);
  const kind = maxRem > 0 ? (MARK[tool] ?? 0) : 0;
  CUT.push(fresh, cave, kind === 2 ? fresh : 0, kind === 3 ? fresh : 0);

  const bare = Math.max(fresh, cave);
  let density = 0, bestSlot = 0, bestAmount = 0;
  if (bare > 0) {
    amount.fill(0);
    for (let k = 0; k < 8; k++) {
      const ore = samples.ore[corner[k]];
      if (!ore || !samples.material[corner[k]]) continue;
      const d = ((gradeOf(ore) / 15) * (samples.share[corner[k]] / 255)) / 8;
      if (d <= 0) continue;
      density += d;
      const slot = slotIn(ore), t = amount[slot] + d;
      amount[slot] = t;
      if (t > bestAmount) {
        bestAmount = t;
        bestSlot = slot;
      }
    }
  }
  if (density > 0) {
    const col = inp.glint[bestSlot - 1];
    if (col) GL.push(col[0], col[1], col[2], density * bare);
    else GL.push(1, 1, 1, density * bare);
  } else GL.push(0, 0, 0, density * bare);
}

/** Naive surface nets over a chunk's samples after digging. Null when the chunk has no surface. */
export function meshChunk(inp: MeshInput): MeshData | null {
  const { samples, digs, ground } = inp;
  const s = S, sg = SIGN;
  let pos = false, neg = false;
  for (let i = 0; i < TOTAL; i++) {
    const v = digs.any ? Math.max(-1, samples.natural[i] - (2 * digs.removal[i]) / 255) : samples.natural[i];
    s[i] = v;
    if (v > 0) {
      sg[i] = 1;
      pos = true;
    } else {
      sg[i] = 0;
      neg = true;
    }
  }
  if (!pos || !neg) return null;

  const vert = VERT.fill(-1);
  const corner = CORNER, cs = CS;
  P.length = NR.length = CUT.length = GL.length = UN.length = INDEX.length = 0;
  V_MAT.length = V_WT.length = SEEN.length = 0;
  V_START.length = 1;
  V_START[0] = 0;
  TALLY.fill(0);
  let count = 0;

  for (let c = 0; c < M; c++)
    for (let b = 0; b < M; b++)
      for (let a = 0; a < M; a++) {
        const base = (c * R + b) * R + a;
        // Most cells are all solid or all empty: skip them on the sign bytes before touching the floats.
        const s0 = sg[base];
        if (
          sg[base + 1] === s0 && sg[base + R] === s0 && sg[base + R + 1] === s0 &&
          sg[base + NN] === s0 && sg[base + NN + 1] === s0 && sg[base + NN + R] === s0 && sg[base + NN + R + 1] === s0
        )
          continue;
        let mask = 0;
        for (let k = 0; k < 8; k++) {
          const idx = base + (k & 1) + ((k >> 1) & 1) * R + ((k >> 2) & 1) * NN;
          corner[k] = idx;
          cs[k] = s[idx];
          if (cs[k] > 0) mask |= 1 << k;
        }
        let ox = 0, oy = 0, oz = 0, n = 0;
        for (let e = 0; e < 12; e++) {
          const p = EDGE_P[e], q = EDGE_Q[e];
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
        const x = inp.cx * CH + a - 1 + 0.5 + ox;
        const y = inp.cy * CH + b - 1 + 0.5 + oy;
        const z = inp.cz * CH + c - 1 + 0.5 + oz;
        const gx = cs[1] + cs[3] + cs[5] + cs[7] - cs[0] - cs[2] - cs[4] - cs[6];
        const gy = cs[2] + cs[3] + cs[6] + cs[7] - cs[0] - cs[1] - cs[4] - cs[5];
        const gz = cs[4] + cs[5] + cs[6] + cs[7] - cs[0] - cs[1] - cs[2] - cs[3];
        const len = Math.hypot(gx, gy, gz) || 1;
        vert[(c * M + b) * M + a] = count++;
        P.push(x, y, z);
        NR.push(-gx / len, -gy / len, -gz / len);

        vertexLook(inp, x, y, z, ox, oy, oz);
      }

  const index = INDEX;
  const V = (a: number, b: number, c: number) => vert[(c * M + b) * M + a];
  const quad = (q0: number, q1: number, q2: number, q3: number, flip: boolean) => {
    if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) return;
    if (flip) index.push(q0, q2, q1, q0, q3, q2);
    else index.push(q0, q1, q2, q0, q2, q3);
  };
  // Owned lattice edges start at local sample 0 to 31 (array index 1 to 32). The four cells round each edge are
  // listed counter-clockwise seen from the edge's + end, so the quad faces + when the start sample is solid.
  for (let c = 1; c <= CH; c++)
    for (let b = 1; b <= CH; b++)
      for (let a = 1; a <= CH; a++) {
        const i0 = (c * R + b) * R + a, s0 = sg[i0];
        if (sg[i0 + 1] !== s0) quad(V(a, b - 1, c - 1), V(a, b, c - 1), V(a, b, c), V(a, b - 1, c), !s0);
        if (sg[i0 + R] !== s0) quad(V(a - 1, b, c - 1), V(a - 1, b, c), V(a, b, c), V(a, b, c - 1), !s0);
        if (sg[i0 + NN] !== s0) quad(V(a - 1, b - 1, c), V(a, b - 1, c), V(a, b, c), V(a - 1, b, c), !s0);
      }
  if (index.length === 0) return null;

  // Slots: the eight most used materials; the rest borrow the slot of the nearest colour.
  const slots = SEEN.slice().sort((p, q) => TALLY[q] - TALLY[p] || p - q).slice(0, SLOTS);
  const slotOf = SLOT_OF.fill(-1);
  slots.forEach((m, i) => (slotOf[m] = i));
  const slotFor = (m: number): number => {
    const known = slotOf[m];
    if (known >= 0) return known;
    const c = ground.colour(m);
    let best = Infinity, slot = 0;
    slots.forEach((sm, i) => {
      const o = ground.colour(sm), d = (o[0] - c[0]) ** 2 + (o[1] - c[1]) ** 2 + (o[2] - c[2]) ** 2;
      if (d < best) [best, slot] = [d, i];
    });
    slotOf[m] = slot;
    return slot;
  };
  const weights0 = new Float32Array(count * 4), weights1 = new Float32Array(count * 4);
  for (let v = 0; v < count; v++)
    for (let i = V_START[v]; i < V_START[v + 1]; i++) {
      const slot = slotFor(V_MAT[i]);
      (slot < 4 ? weights0 : weights1)[v * 4 + (slot % 4)] += V_WT[i];
    }
  return {
    positions: Float32Array.from(P), normals: Float32Array.from(NR), index: Uint32Array.from(index),
    weights0, weights1, under: Float32Array.from(UN), cut: Float32Array.from(CUT), glint: Float32Array.from(GL), slots,
  };
}
