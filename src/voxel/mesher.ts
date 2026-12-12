import { TUNING as T } from '../data/tuning';
import { REGOLITH, oreGrade, oreSlot } from '../geology/materials';
import { namingSample } from './blockInfo';
import { PLACED, STATE_MARGIN, UNTOUCHED, chunkKey, type BlockGrids } from './blocks';
import { CHUNK, MARGIN, N, sampleIndex, type ChunkSamples } from './solidity';

const SLOTS = 8;
/** Side of a chunk's block-state input: STATE_MARGIN blocks past its own on each side. */
export const SB = CHUNK + 2 * STATE_MARGIN;
/** Index of local block (lx, ly, lz), each −STATE_MARGIN to CHUNK + STATE_MARGIN − 1, in a BlockInput, x fastest. */
export const stateIndex = (lx: number, ly: number, lz: number): number =>
  ((lz + STATE_MARGIN) * SB + (ly + STATE_MARGIN)) * SB + (lx + STATE_MARGIN);

export interface BlockInput {
  /** States of the chunk's blocks and STATE_MARGIN blocks round it, in stateIndex order. */
  state: Uint8Array;
  /** Any state is not untouched. */
  any: boolean;
}

/** Indices (stateIndex) of the changed blocks in a block input. */
function changedIn(state: Uint8Array): number[] {
  const out: number[] = [];
  for (let i = 0; i < state.length; i++) if (state[i]) out.push(i);
  return out;
}

/** The block states a chunk's mesh reads, copied from its own and its neighbours' grids. */
export function blockInput(blocks: BlockGrids, cx: number, cy: number, cz: number): BlockInput {
  const state = new Uint8Array(SB ** 3);
  let any = false;
  const ch = CH, sm = SM, sb = SB;
  const range = (d: number): [number, number] => (d < 0 ? [-sm, -1] : d > 0 ? [ch, ch + sm - 1] : [0, ch - 1]);
  for (let dz = -1; dz <= 1; dz++)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const g = blocks.chunk(chunkKey(cx + dx, cy + dy, cz + dz));
        if (!g) continue;
        const [x0, x1] = range(dx), [y0, y1] = range(dy), [z0, z1] = range(dz);
        for (let lz = z0; lz <= z1; lz++)
          for (let ly = y0; ly <= y1; ly++) {
            const src = ((lz - dz * ch) * ch + (ly - dy * ch)) * ch - dx * ch, dst = ((lz + sm) * sb + (ly + sm)) * sb + sm;
            for (let lx = x0; lx <= x1; lx++) {
              const v = g[src + lx];
              if (!v) continue;
              state[dst + lx] = v;
              any = true;
            }
          }
      }
  return { state, any };
}

export interface GroundSample {
  mats: number[];
  weights: number[];
  /** Regolith tint: linear rgb and stain. */
  under: [number, number, number, number];
}

export const newGroundSample = (): GroundSample => ({ mats: [], weights: [], under: [0, 0, 0, 0] });

/** The untouched ground look, the way the height-grid tiles draw it. */
export interface GroundLook {
  height(x: number, z: number): number;
  /** Slot materials and weights (summing to 1) and the regolith tint at a ground point. */
  at(x: number, z: number, out: GroundSample): void;
  /** Linear rgb of a material's look, for lending a slot to a material that has none. */
  colour(m: number): readonly [number, number, number];
  /**
   * The look of bare rock (natural cave walls) at a point: materials and weights from the cells around a warped point,
   * so boundaries between 4 m cells are wavy and soft rather than planes. False when no solid cell was found, and the
   * vertex uses its corner samples' materials.
   */
  rock?(x: number, y: number, z: number, out: GroundSample): boolean;
}

export interface MeshInput {
  cx: number;
  cy: number;
  cz: number;
  samples: ChunkSamples;
  blocks: BlockInput;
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
  /** block face (1 on cut and placed faces, 0 on smooth ground), cave (0 to 1), 0, 0 */
  cut: Float32Array;
  /** commodity rgb, density */
  glint: Float32Array;
  slots: number[];
}

/** Corner k of a cell is at offset (k & 1, k >> 1 & 1, k >> 2 & 1); the twelve cell edges join corners one bit apart. */
const EDGE_P = Int8Array.from([0, 2, 4, 6, 0, 1, 4, 5, 0, 1, 2, 3]);
const EDGE_Q = Int8Array.from([1, 3, 5, 7, 2, 3, 6, 7, 4, 5, 6, 7]);
const MATERIAL_IDS = 256;
const ORE_SLOTS = 16;

/**
 * Local copies of the imported sizes and ore unpackers, read in the hot loops: under the test runner's module transform
 * an imported binding is a property getter on every read.
 */
const R = N, CH = CHUNK, MG = MARGIN, SM = STATE_MARGIN, gradeOf = oreGrade, slotIn = oreSlot;
const NN = R * R, TOTAL = NN * R, M = R - 1;
/** Scratch reused by every call (meshing is synchronous, one chunk at a time). */
const SIGN = new Uint8Array(TOTAL);
const VERT = new Int32Array(M * M * M);
const CORNER = new Int32Array(8), CS = new Float64Array(8), CW = new Float64Array(8);
const TALLY = new Float64Array(MATERIAL_IDS);
const SLOT_OF = new Int16Array(MATERIAL_IDS);
const AMOUNT = new Float64Array(ORE_SLOTS);
const NEAR = new Uint8Array(SB ** 3);
const P: number[] = [], NR: number[] = [], CUT: number[] = [], GL: number[] = [], UN: number[] = [], INDEX: number[] = [];
const V_MAT: number[] = [], V_WT: number[] = [], V_START: number[] = [], SEEN: number[] = [];
const GS = newGroundSample();

// ---------- the vertex pool: surface-nets vertices, then split points, in world coordinates ----------

const PX: number[] = [], PY: number[] = [], PZ: number[] = [], PN: number[] = [];
/** Square corners made so far, by whole-metre position (intKey). */
const CORNERS = new Map<number, number>();
/** A number naming whole-metre values (planet coordinates, −4096 to 4095) as one key. */
const intKey = (a: number, b: number, c: number, d = 0) => ((d * 8192 + a + 4096) * 8192 + b + 4096) * 8192 + c + 4096;
const coord = (id: number, axis: number) => (axis === 0 ? PX[id] : axis === 1 ? PY[id] : PZ[id]);

/** Of each pool point made on an edge: the edge's two points and how far along it lies; −1 for surface-nets points. */
const PA: number[] = [], PB: number[] = [], PT: number[] = [];

/** A point between pool points a and b, t of the way from a: it takes its look from them, as the triangle would have. */
function addBetween(x: number, y: number, z: number, a: number, b: number, t: number): number {
  const id = addRaw(x, y, z, PN[a * 3] + (PN[b * 3] - PN[a * 3]) * t, PN[a * 3 + 1] + (PN[b * 3 + 1] - PN[a * 3 + 1]) * t, PN[a * 3 + 2] + (PN[b * 3 + 2] - PN[a * 3 + 2]) * t);
  PA[id] = a;
  PB[id] = b;
  PT[id] = t;
  return id;
}

/** A surface-nets point (one per cell, so it needs no lookup), or a square corner. */
function addRaw(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
  const id = PX.length;
  PA[id] = -1;
  PX.push(x);
  PY.push(y);
  PZ.push(z);
  const l = Math.hypot(nx, ny, nz) || 1;
  PN.push(nx / l, ny / l, nz / l);
  return id;
}

/** A square corner (whole-metre x, y, z): the same corner always gives the same id, so the faces round it link by id. */
function addCorner(x: number, y: number, z: number): number {
  const key = intKey(x, y, z);
  const known = CORNERS.get(key);
  if (known !== undefined) return known;
  const id = addRaw(x, y, z, 0, 0, 0);
  CORNERS.set(key, id);
  return id;
}

/** True when point a sorts before point b (x, then y, then z): edges are always split from their first point. */
const before = (a: number, b: number) => PX[a] < PX[b] || (PX[a] === PX[b] && (PY[a] < PY[b] || (PY[a] === PY[b] && PZ[a] < PZ[b])));

/** Split points made so far, by edge (low id · 2^20 + high id): a flat list of axis, plane and point id. */
const SPLITS = new Map<number, number[]>();

/**
 * Where edge (a, b) crosses the plane `axis` = k, exactly on the plane. The edge's points are taken in sorted order,
 * and each crossing is made once per edge, so every polygon that holds the edge, either way round, gets the same point.
 */
function cross(a: number, b: number, axis: number, k: number): number {
  const key = edgeKey(a, b);
  let list = SPLITS.get(key);
  if (list) for (let i = 0; i < list.length; i += 3) if (list[i] === axis && list[i + 1] === k) return list[i + 2];
  const [p, q] = before(a, b) ? [a, b] : [b, a];
  const t = (k - coord(p, axis)) / (coord(q, axis) - coord(p, axis));
  const x = axis === 0 ? k : PX[p] + (PX[q] - PX[p]) * t;
  const y = axis === 1 ? k : PY[p] + (PY[q] - PY[p]) * t;
  const z = axis === 2 ? k : PZ[p] + (PZ[q] - PZ[p]) * t;
  const id = addBetween(x, y, z, p, q, t);
  if (!list) SPLITS.set(key, (list = []));
  list.push(axis, k, id);
  return id;
}

/** Splits convex polygons (point ids) by the plane `axis` = k; pieces keep their winding. */
function splitPolys(polys: number[][], axis: number, k: number): number[][] {
  const out: number[][] = [];
  for (const poly of polys) {
    let lo = false, hi = false;
    for (const v of poly) {
      const d = coord(v, axis) - k;
      if (d < 0) lo = true;
      else if (d > 0) hi = true;
    }
    if (!lo || !hi) {
      out.push(poly);
      continue;
    }
    const below: number[] = [], above: number[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const da = coord(a, axis) - k, db = coord(b, axis) - k;
      if (da <= 0) below.push(a);
      if (da >= 0) above.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        const c = cross(a, b, axis, k);
        below.push(c);
        above.push(c);
      }
    }
    if (below.length >= 3) out.push(below);
    if (above.length >= 3) out.push(above);
  }
  return out;
}

/** Splits a polygon at every whole-metre plane that crosses it, x planes first, then y, then z, each in rising order. */
function splitAtGrid(poly: number[]): number[][] {
  let polys = [poly];
  for (let axis = 0; axis < 3; axis++) {
    let lo = Infinity, hi = -Infinity;
    for (const v of poly) {
      const c = coord(v, axis);
      if (c < lo) lo = c;
      if (c > hi) hi = c;
    }
    for (let k = Math.floor(lo) + 1; k < hi; k++) polys = splitPolys(polys, axis, k);
  }
  return polys;
}

/** The points where edge (a, b) crosses whole-metre planes, from a to b, split in the same order as splitAtGrid. */
function edgePoints(a: number, b: number): number[] {
  let pts = [a, b];
  for (let axis = 0; axis < 3; axis++) {
    const lo = Math.min(coord(a, axis), coord(b, axis)), hi = Math.max(coord(a, axis), coord(b, axis));
    for (let k = Math.floor(lo) + 1; k < hi; k++) {
      const next: number[] = [pts[0]];
      for (let i = 0; i + 1 < pts.length; i++) {
        const p = pts[i], q = pts[i + 1], dp = coord(p, axis) - k, dq = coord(q, axis) - k;
        if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) next.push(cross(p, q, axis, k));
        next.push(q);
      }
      pts = next;
    }
  }
  return pts.slice(1, -1);
}

// ---------- looks ----------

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

function closeVertex(v0: number): void {
  let total = 0;
  for (let i = v0; i < V_MAT.length; i++) total += V_WT[i];
  if (total > 0 && Math.abs(total - 1) > 1e-9) for (let i = v0; i < V_MAT.length; i++) V_WT[i] /= total;
  for (let i = v0; i < V_MAT.length; i++) {
    const m = V_MAT[i];
    if (TALLY[m] === 0 && SEEN.indexOf(m) < 0) SEEN.push(m);
    TALLY[m] += V_WT[i];
  }
  V_START.push(V_MAT.length);
}

/**
 * Look of a smooth-ground vertex at (x, y, z): the ground look, fading into the rock look below the cave depth (a
 * natural cave wall). Its cell's corners are found from the position, so split points get their look the same way.
 */
function smoothLook(inp: MeshInput, x: number, y: number, z: number): void {
  const { samples, ground } = inp;
  const corner = CORNER, cw = CW, gs = GS, amount = AMOUNT;
  const fx = x - inp.cx * CH - 0.5 + MG, fy = y - inp.cy * CH - 0.5 + MG, fz = z - inp.cz * CH - 0.5 + MG;
  const a = Math.max(0, Math.min(M - 1, Math.floor(fx))), b = Math.max(0, Math.min(M - 1, Math.floor(fy))), c = Math.max(0, Math.min(M - 1, Math.floor(fz)));
  const ox = Math.max(0, Math.min(1, fx - a)), oy = Math.max(0, Math.min(1, fy - b)), oz = Math.max(0, Math.min(1, fz - c));
  for (let k = 0; k < 8; k++) {
    corner[k] = (c + ((k >> 2) & 1)) * NN + (b + ((k >> 1) & 1)) * R + a + (k & 1);
    cw[k] = (k & 1 ? ox : 1 - ox) * ((k >> 1) & 1 ? oy : 1 - oy) * ((k >> 2) & 1 ? oz : 1 - oz);
  }
  const cave = Math.max(0, Math.min(1, ground.height(x, z) - y - T.voxel.caveDepth));
  const v0 = V_MAT.length;
  if (cave < 1) {
    ground.at(x, z, gs);
    for (let i = 0; i < gs.mats.length; i++) addMat(v0, gs.mats[i], gs.weights[i] * (1 - cave));
    UN.push(gs.under[0], gs.under[1], gs.under[2], gs.under[3] * (1 - cave));
  } else UN.push(0, 0, 0, 0);
  if (cave > 0) {
    if (ground.rock && ground.rock(x, y, z, gs)) {
      for (let i = 0; i < gs.mats.length; i++) addMat(v0, gs.mats[i], gs.weights[i] * cave);
    } else {
      let sum = 0;
      for (let k = 0; k < 8; k++) if (samples.material[corner[k]]) sum += cw[k];
      for (let k = 0; k < 8; k++) {
        const m = samples.material[corner[k]];
        if (m && sum > 0) addMat(v0, m, (cw[k] / sum) * cave);
      }
      if (sum <= 0) addMat(v0, REGOLITH, cave);
    }
  }
  closeVertex(v0);
  CUT.push(0, cave, 0, 0);
  let density = 0, bestSlot = 0, bestAmount = 0;
  if (cave > 0) {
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
  const col = density > 0 ? inp.glint[bestSlot - 1] : undefined;
  GL.push(col ? col[0] : density > 0 ? 1 : 0, col ? col[1] : density > 0 ? 1 : 0, col ? col[2] : density > 0 ? 1 : 0, density * cave);
}

/** Look of a cut or placed face vertex: the block's own material, its ore glints, no dust. */
function faceLook(inp: MeshInput, material: number, ore: number, share: number): void {
  const v0 = V_MAT.length;
  addMat(v0, material, 1);
  closeVertex(v0);
  UN.push(0, 0, 0, 0);
  CUT.push(1, 0, 0, 0);
  const density = ore ? (gradeOf(ore) / 15) * (share / 255) : 0;
  const col = density > 0 ? inp.glint[slotIn(ore) - 1] : undefined;
  GL.push(col ? col[0] : density > 0 ? 1 : 0, col ? col[1] : density > 0 ? 1 : 0, col ? col[2] : density > 0 ? 1 : 0, density);
}

// ---------- faces ----------

/** One directed edge of a kept smooth piece lying on a face whose far block is broken or placed. */
interface FaceEdges {
  axis: number;
  /** The face's plane coordinate on `axis`. */
  k: number;
  /** Block coordinates of the face square on the two other axes ((axis + 1) % 3 and (axis + 2) % 3). */
  j: number;
  l: number;
  /** Piece edges, as [from, to] point ids, in the pieces' winding. */
  edges: number[];
}

const FACES = new Map<number, FaceEdges>();
/** Point ids on each 1 m block edge line, by line key (free axis, the two fixed coordinates, the line's start). */
const LINES = new Map<number, number[]>();
/** Points inserted into a face edge (keyed by its two ids, low first) so the rim follows the natural surface. */
const REFINED = new Map<number, number[]>();

const faceKey = (axis: number, k: number, j: number, l: number) => intKey(k, j, l, axis);
/** Key of edge (a, b), either way round. */
const edgeKey = (a: number, b: number) => (a < b ? a * 1048576 + b : b * 1048576 + a);
const lineKey = (free: number, a: number, b: number, start: number) => intKey(a, b, start, free);

function notePoint(id: number): void {
  const x = PX[id], y = PY[id], z = PZ[id];
  const wx = Number.isInteger(x), wy = Number.isInteger(y), wz = Number.isInteger(z);
  if (wx && wy && wz) return;
  // Free axis x: y and z whole; free axis y: z and x whole; free axis z: x and y whole.
  if (wy && wz && !wx) noteOn(0, y, z, Math.floor(x), id);
  if (wz && wx && !wy) noteOn(1, z, x, Math.floor(y), id);
  if (wx && wy && !wz) noteOn(2, x, y, Math.floor(z), id);
}

function noteOn(free: number, a: number, b: number, start: number, id: number): void {
  const key = lineKey(free, a, b, start);
  const list = LINES.get(key);
  if (!list) LINES.set(key, [id]);
  else if (list.indexOf(id) < 0) list.push(id);
}

/** Natural solidity at a world point from the chunk's samples, trilinear as the mesh sees it. */
function fieldAt(inp: MeshInput, x: number, y: number, z: number): number {
  const nat = inp.samples.natural;
  const fx = x - inp.cx * CH - 0.5 + MG, fy = y - inp.cy * CH - 0.5 + MG, fz = z - inp.cz * CH - 0.5 + MG;
  const a = Math.max(0, Math.min(M - 1, Math.floor(fx))), b = Math.max(0, Math.min(M - 1, Math.floor(fy))), c = Math.max(0, Math.min(M - 1, Math.floor(fz)));
  const ox = Math.max(0, Math.min(1, fx - a)), oy = Math.max(0, Math.min(1, fy - b)), oz = Math.max(0, Math.min(1, fz - c));
  let s = 0;
  for (let k = 0; k < 8; k++) {
    const w = (k & 1 ? ox : 1 - ox) * ((k >> 1) & 1 ? oy : 1 - oy) * ((k >> 2) & 1 ? oz : 1 - oz);
    if (w) s += w * nat[(c + ((k >> 2) & 1)) * NN + (b + ((k >> 1) & 1)) * R + a + (k & 1)];
  }
  return s;
}

/**
 * Splits a rim edge longer than TUNING.blockDig.faceStep into equal steps and moves each new point, within the face
 * plane and the face square, to where the natural solidity crosses zero (if it does within half a step), so the rim
 * follows the ground's curve between the mesh's own points. Both the smooth piece and the cut face use the points.
 * Known limits: a point clamped onto the square's edge is not noted in LINES, and an edge lying in two face planes keeps
 * the points of whichever face refined it first; neither opened a crack in the probes (every rim point is shared by id).
 */
/** Scratch for refine: the point on the edge (RB) and the point moved by s within the face plane (RT). */
const RB = new Float64Array(3), RT = new Float64Array(3);

function refinePoint(f: FaceEdges, u: number, v: number, wu: number, wv: number, s: number): void {
  RT[0] = RB[0];
  RT[1] = RB[1];
  RT[2] = RB[2];
  RT[u] = Math.max(f.j, Math.min(f.j + 1, RB[u] + wu * s));
  RT[v] = Math.max(f.l, Math.min(f.l + 1, RB[v] + wv * s));
}

function refineValue(inp: MeshInput, f: FaceEdges, u: number, v: number, wu: number, wv: number, s: number): number {
  refinePoint(f, u, v, wu, wv, s);
  return fieldAt(inp, RT[0], RT[1], RT[2]);
}

function refine(inp: MeshInput, f: FaceEdges, a: number, b: number): number[] {
  const key = edgeKey(a, b);
  const known = REFINED.get(key);
  if (known) return before(a, b) ? known : [...known].reverse();
  const fwd = before(a, b);
  const [p, q] = fwd ? [a, b] : [b, a];
  const step = T.blockDig.faceStep, len = Math.hypot(PX[q] - PX[p], PY[q] - PY[p], PZ[q] - PZ[p]);
  const out: number[] = [];
  const n = Math.ceil(len / step - 1e-9);
  if (n > 1) {
    const u = (f.axis + 1) % 3, v = (f.axis + 2) % 3;
    // In-plane direction across the edge.
    const du = coord(q, u) - coord(p, u), dv = coord(q, v) - coord(p, v), dl = Math.hypot(du, dv) || 1;
    const wu = -dv / dl, wv = du / dl, h = step / 2;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      RB[0] = PX[p] + (PX[q] - PX[p]) * t;
      RB[1] = PY[p] + (PY[q] - PY[p]) * t;
      RB[2] = PZ[p] + (PZ[q] - PZ[p]) * t;
      let lo = -h, hi = h, flo = refineValue(inp, f, u, v, wu, wv, lo);
      let s = 0;
      if (flo > 0 !== refineValue(inp, f, u, v, wu, wv, hi) > 0) {
        for (let it = 0; it < 8; it++) {
          const mid = (lo + hi) / 2, fm = refineValue(inp, f, u, v, wu, wv, mid);
          if (fm > 0 === flo > 0) {
            lo = mid;
            flo = fm;
          } else hi = mid;
        }
        s = (lo + hi) / 2;
      }
      refinePoint(f, u, v, wu, wv, s);
      out.push(addBetween(RT[0], RT[1], RT[2], p, q, t));
    }
  }
  REFINED.set(key, out);
  return fwd ? out : [...out].reverse();
}

/**
 * Height (third coordinate) of the surface-nets quad round a lattice edge, at (cu, cv). The quad is split along d0 to d1
 * exactly as lattice() splits it, e0 and e1 being its other two points; each point is [u, v, height].
 */
export function quadHeight(d0: number[], d1: number[], e0: number[], e1: number[], cu: number, cv: number): number {
  const side = (d1[0] - d0[0]) * (cv - d0[1]) - (d1[1] - d0[1]) * (cu - d0[0]);
  const e = side * ((d1[0] - d0[0]) * (e0[1] - d0[1]) - (d1[1] - d0[1]) * (e0[0] - d0[0])) >= 0 ? e0 : e1;
  const det = (d1[1] - e[1]) * (d0[0] - e[0]) + (e[0] - d1[0]) * (d0[1] - e[1]);
  if (det === 0) return (d0[2] + d1[2] + e0[2] + e1[2]) / 4;
  const w0 = ((d1[1] - e[1]) * (cu - e[0]) + (e[0] - d1[0]) * (cv - e[1])) / det;
  const w1 = ((e[1] - d0[1]) * (cu - e[0]) + (d0[0] - e[0]) * (cv - e[1])) / det;
  return w0 * d0[2] + w1 * d1[2] + (1 - w0 - w1) * e[2];
}

/** Twice the signed area of 2D triangle (a, b, c). */
const area2 = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

interface Pt2 {
  id: number;
  x: number;
  y: number;
}

function signedArea(poly: Pt2[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2;
}

/** Ear clipping of a simple counter-clockwise polygon that may hold collinear points; no ear skips over a point. */
function earClip(poly: Pt2[], out: number[]): void {
  const v = poly.slice();
  const blocked = (a: Pt2, b: Pt2, c: Pt2) => {
    for (const p of v) {
      if (p === a || p === b || p === c || (p.x === a.x && p.y === a.y) || (p.x === b.x && p.y === b.y) || (p.x === c.x && p.y === c.y)) continue;
      if (area2(a.x, a.y, b.x, b.y, p.x, p.y) >= 0 && area2(b.x, b.y, c.x, c.y, p.x, p.y) >= 0 && area2(c.x, c.y, a.x, a.y, p.x, p.y) >= 0) return true;
    }
    return false;
  };
  while (v.length > 3) {
    let best = -1, bestArea = -Infinity;
    for (let i = 0; i < v.length; i++) {
      const a = v[(i + v.length - 1) % v.length], b = v[i], c = v[(i + 1) % v.length];
      const ar = area2(a.x, a.y, b.x, b.y, c.x, c.y);
      if (ar > 0 && !blocked(a, b, c)) {
        best = i;
        break;
      }
      // A collinear point is clipped as a flat triangle only when nothing better is left; that keeps its edges.
      if (ar === 0 && bestArea < 0 && !blocked(a, b, c)) [best, bestArea] = [i, 0];
    }
    if (best < 0) best = 0;
    const a = v[(best + v.length - 1) % v.length], b = v[best], c = v[(best + 1) % v.length];
    out.push(a.id, b.id, c.id);
    v.splice(best, 1);
  }
  if (v.length === 3) out.push(v[0].id, v[1].id, v[2].id);
}

/** Joins each hole (clockwise) into the outer polygon (counter-clockwise) by a doubled bridge edge. */
function bridge(outer: Pt2[], holes: Pt2[][]): Pt2[] {
  let poly = outer;
  for (const hole of [...holes].sort((p, q) => Math.max(...q.map((h) => h.x)) - Math.max(...p.map((h) => h.x)))) {
    let hi = 0;
    for (let i = 1; i < hole.length; i++) if (hole[i].x > hole[hi].x) hi = i;
    const h = hole[hi];
    const segs = (pts: Pt2[]) => pts.map((p, i) => [p, pts[(i + 1) % pts.length]] as const);
    const all = [...segs(poly), ...holes.flatMap(segs)];
    const crosses = (a: Pt2, b: Pt2) =>
      all.some(([c, d]) => {
        if (c === a || d === a || c === b || d === b) return false;
        const d1 = area2(a.x, a.y, b.x, b.y, c.x, c.y), d2 = area2(a.x, a.y, b.x, b.y, d.x, d.y);
        const d3 = area2(c.x, c.y, d.x, d.y, a.x, a.y), d4 = area2(c.x, c.y, d.x, d.y, b.x, b.y);
        return d1 * d2 < 0 && d3 * d4 < 0;
      });
    let oi = -1, od = Infinity;
    poly.forEach((o, i) => {
      const d = (o.x - h.x) ** 2 + (o.y - h.y) ** 2;
      if (d < od && !crosses(h, o)) [oi, od] = [i, d];
    });
    if (oi < 0) continue;
    const ring = [...hole.slice(hi), ...hole.slice(0, hi), h];
    poly = [...poly.slice(0, oi + 1), ...ring, poly[oi], ...poly.slice(oi + 1)];
  }
  return poly;
}

/**
 * Triangles of one face square: the part on the left of its chains (and of the square's edges between them), as point
 * ids in counter-clockwise order in the frame (U, V). `full` says whether the square counts as all inside when no
 * chain or loop crosses it.
 */
function faceTriangles(
  edges: number[], U: (id: number) => number, V: (id: number) => number, box: [number, number, number, number], boundary: number[], full: () => boolean,
): number[] {
  const [u0, v0, u1, v1] = box;
  const perim = (id: number): number => {
    const x = U(id), y = V(id);
    if (y === v0 && x >= u0 && x < u1) return x - u0;
    if (x === u1 && y >= v0 && y < v1) return 1 + (y - v0);
    if (y === v1 && x > u0 && x <= u1) return 2 + (u1 - x);
    if (x === u0 && y > v0 && y <= v1) return 3 + (v1 - y);
    return -1;
  };
  const pt = (id: number): Pt2 => ({ id, x: U(id), y: V(id) });
  const rim = boundary.map((id) => ({ id, t: perim(id) })).filter((b) => b.t >= 0).sort((a, b) => a.t - b.t);
  const next = new Map<number, number>();
  for (let i = 0; i < edges.length; i += 2) next.set(edges[i], edges[i + 1]);
  const used = new Set<number>();
  type Chain = { pts: number[]; t0: number; t1: number };
  const chains: Chain[] = [];
  for (let i = 0; i < edges.length; i += 2) {
    const s = edges[i];
    if (perim(s) < 0 || used.has(s)) continue;
    const pts = [s];
    let cur = s, ok = false;
    for (let n = 0; n < edges.length; n++) {
      used.add(cur);
      const nx = next.get(cur);
      if (nx === undefined) break;
      pts.push(nx);
      cur = nx;
      if (perim(nx) >= 0) {
        ok = true;
        break;
      }
    }
    if (ok) chains.push({ pts, t0: perim(s), t1: perim(cur) });
  }
  const loops: Pt2[][] = [];
  for (let i = 0; i < edges.length; i += 2) {
    const s = edges[i];
    if (used.has(s)) continue;
    const ids: number[] = [];
    let cur = s;
    for (let n = 0; n <= edges.length && !used.has(cur); n++) {
      used.add(cur);
      ids.push(cur);
      const nx = next.get(cur);
      if (nx === undefined) break;
      cur = nx;
    }
    if (cur === s && ids.length >= 3) loops.push(ids.map(pt));
  }
  const outers: Pt2[][] = [];
  const holes: Pt2[][] = [];
  for (const l of loops) (signedArea(l) > 0 ? outers : holes).push(l);
  if (chains.length) {
    const done = new Set<Chain>();
    for (const c0 of chains) {
      if (done.has(c0)) continue;
      const ids: number[] = [];
      let c = c0;
      for (let guard = 0; guard <= chains.length; guard++) {
        done.add(c);
        for (const id of c.pts) if (ids[ids.length - 1] !== id) ids.push(id);
        // Walk the square's edge counter-clockwise to the next chain that starts on it.
        let best: Chain | null = null, bd = Infinity;
        for (const o of chains) {
          if (done.has(o) && o !== c0) continue;
          const d = (o.t0 - c.t1 + 4) % 4;
          if (d < bd) [best, bd] = [o, d];
        }
        if (!best) break;
        const passed = rim.map((r) => ({ id: r.id, d: (r.t - c.t1 + 4) % 4 })).filter((r) => r.d > 0 && r.d < bd).sort((p, q) => p.d - q.d);
        for (const r of passed) if (ids[ids.length - 1] !== r.id) ids.push(r.id);
        if (best === c0) break;
        c = best;
      }
      if (ids[ids.length - 1] === ids[0]) ids.pop();
      if (ids.length >= 3) outers.push(ids.map(pt));
    }
  } else if (!holes.length && !outers.length) {
    // No rim crosses the square: all of it or none. A plain square is two triangles.
    if (!full()) return [];
    if (rim.length === 4) return [rim[0].id, rim[1].id, rim[2].id, rim[0].id, rim[2].id, rim[3].id];
    outers.push(rim.map((r) => pt(r.id)));
  } else if (holes.length) outers.push(rim.map((r) => pt(r.id)));
  const out: number[] = [];
  for (const o of outers) {
    const inside = holes.filter((h) => pointIn(h[0], o));
    earClip(inside.length ? bridge(o, inside) : o, out);
  }
  return out;
}

function pointIn(p: Pt2, poly: Pt2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Triangles as point ids, three per triangle, and whether this chunk owns each (ring triangles only shape faces). */
const TRIS: number[] = [], OWNED: number[] = [];
/** Output vertex of each pool point on the smooth surface; −1 until it is used. */
let OUT_OF = new Int32Array(0);
/** Per pool point: 1 when its block is within 2 blocks of a changed one. */
let POINT_NEAR = new Uint8Array(0);
let COUNT = 0;

/** Surface-nets points of every cell (local −MARGIN to CHUNK + MARGIN − 2), the ring included. */
function surfacePoints(nat: Float32Array, bx: number, by: number, bz: number): void {
  const sg = SIGN, vert = VERT, corner = CORNER, cs = CS;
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
          cs[k] = nat[idx];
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
        // World position from integers first, so a neighbouring chunk computes the same bits.
        const x = bx + a - MG + 0.5 + ox / n, y = by + b - MG + 0.5 + oy / n, z = bz + c - MG + 0.5 + oz / n;
        const gx = cs[1] + cs[3] + cs[5] + cs[7] - cs[0] - cs[2] - cs[4] - cs[6];
        const gy = cs[2] + cs[3] + cs[6] + cs[7] - cs[0] - cs[1] - cs[4] - cs[5];
        const gz = cs[4] + cs[5] + cs[6] + cs[7] - cs[0] - cs[1] - cs[2] - cs[3];
        vert[(c * M + b) * M + a] = addRaw(x, y, z, -gx, -gy, -gz);
      }
}

/**
 * Two triangles per lattice edge whose ends differ in sign. Owned lattice edges start at local samples 0 to 31; with
 * `ring` the edges starting at −1 and 32 are added too, so faces on the chunk's edge see every piece that borders them.
 * The four cells round each edge are listed counter-clockwise seen from the edge's + end, so the quad faces + when the
 * start sample is solid: every triangle faces out of the rock.
 */
function lattice(ring: number): void {
  const sg = SIGN, vert = VERT, tris = TRIS, owned = OWNED;
  const lo = MG - ring, hi = MG + CH - 1 + ring;
  for (let c = lo; c <= hi; c++)
    for (let b = lo; b <= hi; b++)
      for (let a = lo; a <= hi; a++) {
        const i0 = (c * R + b) * R + a, s0 = sg[i0];
        const dx = sg[i0 + 1] !== s0, dy = sg[i0 + R] !== s0, dz = sg[i0 + NN] !== s0;
        if (!dx && !dy && !dz) continue;
        const own = a >= MG && b >= MG && c >= MG && a < MG + CH && b < MG + CH && c < MG + CH ? 1 : 0;
        for (let axis = 0; axis < 3; axis++) {
          if (!(axis === 0 ? dx : axis === 1 ? dy : dz)) continue;
          let q0: number, q1: number, q2: number, q3: number;
          if (axis === 0) {
            q0 = vert[((c - 1) * M + b - 1) * M + a]; q1 = vert[((c - 1) * M + b) * M + a]; q2 = vert[(c * M + b) * M + a]; q3 = vert[(c * M + b - 1) * M + a];
          } else if (axis === 1) {
            q0 = vert[((c - 1) * M + b) * M + a - 1]; q1 = vert[(c * M + b) * M + a - 1]; q2 = vert[(c * M + b) * M + a]; q3 = vert[((c - 1) * M + b) * M + a];
          } else {
            q0 = vert[(c * M + b - 1) * M + a - 1]; q1 = vert[(c * M + b - 1) * M + a]; q2 = vert[(c * M + b) * M + a]; q3 = vert[(c * M + b) * M + a - 1];
          }
          if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) continue;
          if (!s0) tris.push(q0, q2, q1, q0, q3, q2);
          else tris.push(q0, q1, q2, q0, q2, q3);
          owned.push(own, own);
        }
      }
}

/**
 * Blends the looks of output vertices `from` (weights `w`, summing to 1) into a new vertex's look: materials, tint,
 * cave amount and glint, as the triangle between them would have interpolated them.
 */
function blendLook(from: number[], w: number[]): void {
  const v0 = V_MAT.length;
  let u0 = 0, u1 = 0, u2 = 0, u3 = 0, c0 = 0, c1 = 0, c2 = 0, c3 = 0, g0 = 0, g1 = 0, g2 = 0, g3 = 0;
  for (let k = 0; k < from.length; k++) {
    const o = from[k], wk = w[k], o4 = o * 4;
    for (let i = V_START[o]; i < V_START[o + 1]; i++) addMat(v0, V_MAT[i], V_WT[i] * wk);
    u0 += UN[o4] * wk;
    u1 += UN[o4 + 1] * wk;
    u2 += UN[o4 + 2] * wk;
    u3 += UN[o4 + 3] * wk;
    c0 += CUT[o4] * wk;
    c1 += CUT[o4 + 1] * wk;
    c2 += CUT[o4 + 2] * wk;
    c3 += CUT[o4 + 3] * wk;
    g0 += GL[o4] * wk;
    g1 += GL[o4 + 1] * wk;
    g2 += GL[o4 + 2] * wk;
    g3 += GL[o4 + 3] * wk;
  }
  closeVertex(v0);
  UN.push(u0, u1, u2, u3);
  CUT.push(c0, c1, c2, c3);
  GL.push(g0, g1, g2, g3);
}

/**
 * The output vertex of a smooth-surface point, made on first use: a surface-nets point takes the smooth look; a point
 * made on an edge blends its two points' looks.
 */
function smoothVertex(inp: MeshInput, id: number): number {
  if (id >= OUT_OF.length) {
    const grown = new Int32Array(id * 2).fill(-1);
    grown.set(OUT_OF);
    OUT_OF = grown;
  }
  let o = OUT_OF[id];
  if (o < 0) {
    if (PA[id] >= 0) {
      const a = smoothVertex(inp, PA[id]), b = smoothVertex(inp, PB[id]);
      blendLook([a, b], [1 - PT[id], PT[id]]);
    } else smoothLook(inp, PX[id], PY[id], PZ[id]);
    o = OUT_OF[id] = COUNT++;
    P.push(PX[id], PY[id], PZ[id]);
    NR.push(PN[id * 3], PN[id * 3 + 1], PN[id * 3 + 2]);
  }
  return o;
}

/**
 * A smooth polygon. A strictly convex one (a piece of a split triangle: no three points in a line) is fanned from its
 * first point; one with points inserted along its edges is fanned from a new centre point, so no point is skipped.
 */
function smoothPolygon(inp: MeshInput, poly: number[], convex: boolean): void {
  if (poly.length === 3 || convex) {
    const a = smoothVertex(inp, poly[0]);
    for (let i = 1; i + 1 < poly.length; i++) INDEX.push(a, smoothVertex(inp, poly[i]), smoothVertex(inp, poly[i + 1]));
    return;
  }
  let sx = 0, sy = 0, sz = 0, nx = 0, ny = 0, nz = 0;
  for (const v of poly) {
    sx += PX[v];
    sy += PY[v];
    sz += PZ[v];
    nx += PN[v * 3];
    ny += PN[v * 3 + 1];
    nz += PN[v * 3 + 2];
  }
  const k = poly.length, l = Math.hypot(nx, ny, nz) || 1;
  const outs = poly.map((v) => smoothVertex(inp, v));
  blendLook(outs, outs.map(() => 1 / k));
  const centre = COUNT++;
  P.push(sx / k, sy / k, sz / k);
  NR.push(nx / l, ny / l, nz / l);
  for (let i = 0; i < k; i++) INDEX.push(centre, outs[i], outs[(i + 1) % k]);
}

/** Marks every block within 2 blocks of a changed one, and each surface-nets point that lies in such a block. */
function markNear(changed: number[], bx: number, by: number, bz: number): void {
  const near = NEAR.fill(0);
  for (const i of changed) {
    const x = i % SB, y = Math.floor(i / SB) % SB, z = Math.floor(i / (SB * SB));
    for (let dz = Math.max(0, z - 2); dz <= Math.min(SB - 1, z + 2); dz++)
      for (let dy = Math.max(0, y - 2); dy <= Math.min(SB - 1, y + 2); dy++)
        for (let dx = Math.max(0, x - 2); dx <= Math.min(SB - 1, x + 2); dx++) near[(dz * SB + dy) * SB + dx] = 1;
  }
  const n = PX.length;
  if (POINT_NEAR.length < n) POINT_NEAR = new Uint8Array(n * 2);
  for (let id = 0; id < n; id++) {
    const lx = Math.floor(PX[id]) - bx, ly = Math.floor(PY[id]) - by, lz = Math.floor(PZ[id]) - bz;
    POINT_NEAR[id] = lx < -SM || ly < -SM || lz < -SM || lx >= CH + SM || ly >= CH + SM || lz >= CH + SM ? 0 : near[stateIndex(lx, ly, lz)];
  }
}

/** Scratch for clipNear: which triangles are split, and the edges of the split ones. */
let CLIP = new Uint8Array(0);
const SPLIT_EDGES = new Set<number>();

/**
 * The smooth surface where blocks changed. A triangle whose box reaches into a changed block is split at every
 * whole-metre plane that crosses it, and its pieces inside broken or placed blocks are dropped; kept pieces' edges on
 * the face of a changed block are gathered as that face's rim. Its neighbours take the split points of the edges they
 * share with it, so no crack opens between them. Only points near a changed block (within 2 blocks: a triangle spans
 * under 2 m on each axis) are checked. Owned polygons are emitted.
 */
function clipNear(inp: MeshInput, bx: number, by: number, bz: number): void {
  const st = inp.blocks.state;
  const stateAt = (wx: number, wy: number, wz: number) => {
    const lx = wx - bx, ly = wy - by, lz = wz - bz;
    if (lx < -SM || ly < -SM || lz < -SM || lx >= CH + SM || ly >= CH + SM || lz >= CH + SM) return UNTOUCHED;
    return st[stateIndex(lx, ly, lz)];
  };
  const tris = TRIS, near = POINT_NEAR, kept: number[][] = [];
  // Pass 1: the triangles to split, and their edges.
  if (CLIP.length < tris.length / 3) CLIP = new Uint8Array(tris.length);
  const clip = CLIP.fill(0, 0, tris.length / 3);
  const splitEdges = SPLIT_EDGES;
  splitEdges.clear();
  for (let t = 0; t < tris.length; t += 3) {
    const t0 = tris[t], t1 = tris[t + 1], t2 = tris[t + 2];
    // A triangle that touches a changed block has all three points near one.
    if (!near[t0] || !near[t1] || !near[t2]) continue;
    // Every block the triangle's box reaches into or touches: a triangle lying against a changed block's face (ground
    // points sit on whole-metre x and z) is split too, so its edges on that face join the face's rim.
    const x0 = Math.ceil(Math.min(PX[t0], PX[t1], PX[t2])) - 1 - bx, x1 = Math.floor(Math.max(PX[t0], PX[t1], PX[t2])) - bx;
    const y0 = Math.ceil(Math.min(PY[t0], PY[t1], PY[t2])) - 1 - by, y1 = Math.floor(Math.max(PY[t0], PY[t1], PY[t2])) - by;
    const z0 = Math.ceil(Math.min(PZ[t0], PZ[t1], PZ[t2])) - 1 - bz, z1 = Math.floor(Math.max(PZ[t0], PZ[t1], PZ[t2])) - bz;
    let hit = false;
    if (x0 < -SM || y0 < -SM || z0 < -SM || x1 >= CH + SM || y1 >= CH + SM || z1 >= CH + SM) continue; // past the ring: never output
    for (let z = z0; z <= z1 && !hit; z++)
      for (let y = y0; y <= y1 && !hit; y++)
        for (let x = x0; x <= x1 && !hit; x++) if (st[((z + SM) * SB + (y + SM)) * SB + (x + SM)] !== UNTOUCHED) hit = true;
    if (!hit) continue;
    clip[t / 3] = 1;
    splitEdges.add(edgeKey(t0, t1)).add(edgeKey(t1, t2)).add(edgeKey(t2, t0));
  }
  // Pass 2: split triangles into pieces; neighbours take the split points on shared edges; the rest as they are.
  for (let t = 0; t < tris.length; t += 3) {
    const t0 = tris[t], t1 = tris[t + 1], t2 = tris[t + 2];
    const own = OWNED[t / 3] === 1;
    if (!clip[t / 3]) {
      if (!own) continue;
      // Only an edge with both ends near can belong to a split triangle.
      const n0 = near[t0] === 1, n1 = near[t1] === 1, n2 = near[t2] === 1;
      const s01 = n0 && n1 && splitEdges.has(edgeKey(t0, t1)), s12 = n1 && n2 && splitEdges.has(edgeKey(t1, t2)), s20 = n2 && n0 && splitEdges.has(edgeKey(t2, t0));
      if (!s01 && !s12 && !s20) {
        INDEX.push(smoothVertex(inp, t0), smoothVertex(inp, t1), smoothVertex(inp, t2));
        continue;
      }
      const poly = [t0];
      if (s01) poly.push(...edgePoints(t0, t1));
      poly.push(t1);
      if (s12) poly.push(...edgePoints(t1, t2));
      poly.push(t2);
      if (s20) poly.push(...edgePoints(t2, t0));
      smoothPolygon(inp, poly, poly.length === 3);
      continue;
    }
    for (const piece of splitAtGrid([t0, t1, t2])) {
      let sx = 0, sy = 0, sz = 0;
      for (const v of piece) {
        sx += PX[v];
        sy += PY[v];
        sz += PZ[v];
      }
      const ix = Math.floor(sx / piece.length), iy = Math.floor(sy / piece.length), iz = Math.floor(sz / piece.length);
      if (stateAt(ix, iy, iz) !== UNTOUCHED) continue;
      for (let i = 0; i < piece.length; i++) {
        const a = piece[i], b = piece[(i + 1) % piece.length];
        notePoint(a);
        for (let axis = 0; axis < 3; axis++) {
          const ca = coord(a, axis), lo = axis === 0 ? ix : axis === 1 ? iy : iz;
          if (ca !== coord(b, axis) || (ca !== lo && ca !== lo + 1)) continue;
          const step = ca === lo ? -1 : 1;
          if (stateAt(ix + (axis === 0 ? step : 0), iy + (axis === 1 ? step : 0), iz + (axis === 2 ? step : 0)) === UNTOUCHED) continue;
          // The face square's block coordinates on the two other axes, (axis + 1) % 3 and (axis + 2) % 3.
          const j = axis === 0 ? iy : axis === 1 ? iz : ix, l = axis === 0 ? iz : axis === 1 ? ix : iy;
          const key = faceKey(axis, ca, j, l);
          let f = FACES.get(key);
          if (!f) FACES.set(key, (f = { axis, k: ca, j, l, edges: [] }));
          f.edges.push(a, b);
        }
      }
      if (own) kept.push(piece);
    }
  }
  // Rim edges longer than faceStep get points on the natural surface, in the pieces and the faces alike.
  for (const f of FACES.values()) {
    const out: number[] = [];
    for (let i = 0; i < f.edges.length; i += 2) {
      const a = f.edges[i], b = f.edges[i + 1];
      let prev = a;
      for (const p of refine(inp, f, a, b)) {
        out.push(prev, p);
        prev = p;
      }
      out.push(prev, b);
    }
    f.edges = out;
  }
  for (const piece of kept) {
    const poly: number[] = [];
    let convex = true;
    for (let i = 0; i < piece.length; i++) {
      const a = piece[i], b = piece[(i + 1) % piece.length];
      poly.push(a);
      const extra = REFINED.size ? REFINED.get(edgeKey(a, b)) : undefined;
      if (extra?.length) {
        poly.push(...(before(a, b) ? extra : [...extra].reverse()));
        convex = false;
      }
    }
    smoothPolygon(inp, poly, convex);
  }
}

/** Faces owned by this chunk, each once: those whose + side block is one of the chunk's own. */
function emitFaces(inp: MeshInput, changed: number[], bx: number, by: number, bz: number): void {
  const seen = new Set<number>();
  for (const i of changed) {
    const l3 = [(i % SB) - SM, (Math.floor(i / SB) % SB) - SM, Math.floor(i / (SB * SB)) - SM];
    if (l3[0] < -1 || l3[1] < -1 || l3[2] < -1 || l3[0] >= CH || l3[1] >= CH || l3[2] >= CH) continue;
    for (let axis = 0; axis < 3; axis++)
      for (let side = 0; side <= 1; side++) {
        const plus = [l3[0], l3[1], l3[2]];
        plus[axis] += side;
        if (plus[0] < 0 || plus[1] < 0 || plus[2] < 0 || plus[0] >= CH || plus[1] >= CH || plus[2] >= CH) continue;
        const key = stateIndex(plus[0], plus[1], plus[2]) * 3 + axis;
        if (seen.has(key)) continue;
        seen.add(key);
        emitFace(inp, axis, plus, bx, by, bz);
      }
  }
}

/**
 * Surface nets over a chunk's natural samples, with the block states laid over it (block-digging design, section 7):
 * smooth triangles clipped against broken and placed cubes, cut faces where a broken block meets natural ground, and
 * the faces of placed blocks. Null when the chunk draws nothing.
 */
export function meshChunk(inp: MeshInput): MeshData | null {
  const { samples, blocks, ground } = inp;
  const nat = samples.natural, sg = SIGN, st = blocks.state;
  let pos = false, neg = false;
  for (let i = 0; i < TOTAL; i++) {
    if (nat[i] > 0) {
      sg[i] = 1;
      pos = true;
    } else {
      sg[i] = 0;
      neg = true;
    }
  }
  const surface = pos && neg;
  if (!surface && !blocks.any) return null;

  VERT.fill(-1);
  P.length = NR.length = CUT.length = GL.length = UN.length = INDEX.length = 0;
  V_MAT.length = V_WT.length = SEEN.length = 0;
  V_START.length = 1;
  V_START[0] = 0;
  TALLY.fill(0);
  PX.length = PY.length = PZ.length = PN.length = PA.length = PB.length = PT.length = 0;
  TRIS.length = OWNED.length = 0;
  CORNERS.clear();
  SPLITS.clear();
  FACES.clear();
  LINES.clear();
  REFINED.clear();
  COUNT = 0;
  const bx = inp.cx * CH, by = inp.cy * CH, bz = inp.cz * CH;
  if (surface) {
    surfacePoints(nat, bx, by, bz);
    lattice(blocks.any ? 1 : 0);
  }
  // Split points join the pool as they are made; smoothVertex grows OUT_OF to hold them.
  if (OUT_OF.length < PX.length * 2) OUT_OF = new Int32Array(PX.length * 2);
  OUT_OF.fill(-1);
  if (!blocks.any) {
    const tris = TRIS;
    for (let t = 0; t < tris.length; t += 3) INDEX.push(smoothVertex(inp, tris[t]), smoothVertex(inp, tris[t + 1]), smoothVertex(inp, tris[t + 2]));
  } else {
    const changed = changedIn(st);
    markNear(changed, bx, by, bz);
    clipNear(inp, bx, by, bz);
    emitFaces(inp, changed, bx, by, bz);
  }
  if (INDEX.length === 0) return null;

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
  const count = COUNT;
  const weights0 = new Float32Array(count * 4), weights1 = new Float32Array(count * 4);
  for (let v = 0; v < count; v++)
    for (let i = V_START[v]; i < V_START[v + 1]; i++) {
      const slot = slotFor(V_MAT[i]);
      (slot < 4 ? weights0 : weights1)[v * 4 + (slot % 4)] += V_WT[i];
    }
  return {
    positions: new Float32Array(P), normals: new Float32Array(NR), index: new Uint32Array(INDEX),
    weights0, weights1, under: new Float32Array(UN), cut: new Float32Array(CUT), glint: new Float32Array(GL), slots,
  };
}

/** The material, ore byte and ore share (0 to 255) of local block (lx, ly, lz), named as blockInfo names it. */
function blockLook(inp: MeshInput, lx: number, ly: number, lz: number): [number, number, number] {
  const s = inp.samples;
  const idx = (i: number) => sampleIndex(lx + (i % 3) - 1, ly + (Math.floor(i / 3) % 3) - 1, lz + Math.floor(i / 9) - 1);
  const k = namingSample((i) => s.natural[idx(i)], (i) => s.material[idx(i)]);
  if (k < 0) return [s.material[idx(13)] || REGOLITH, 0, 0];
  const i = idx(k);
  return [s.material[i], s.ore[i], s.share[i]];
}

/**
 * One face square of this chunk, between local blocks `plus` and the one below it on `axis`: a cut face (a broken
 * block against natural ground, the ground's part of the square), or a placed block's face (against air, a broken
 * block, or the air part of natural ground). Faces lie exactly on the 1 m grid; their rims are the smooth pieces' edges.
 */
function emitFace(
  inp: MeshInput, axis: number, plus: number[], bx: number, by: number, bz: number,
): void {
  const st = inp.blocks.state;
  const minus = [...plus];
  minus[axis] -= 1;
  const sPlus = st[stateIndex(plus[0], plus[1], plus[2])], sMinus = st[stateIndex(minus[0], minus[1], minus[2])];
  const u = (axis + 1) % 3, v = (axis + 2) % 3;
  const base = [bx, by, bz];
  const k = base[axis] + plus[axis], j = base[u] + plus[u], l = base[v] + plus[v];
  let material: number, ore = 0, share = 0, normalSign: number, region: 'ground' | 'air' | 'full';
  let natural: number[] | null = null;
  if (sPlus && sMinus) {
    // Two changed blocks: only a placed block against a broken one shows a face, drawn by the placed block.
    const placedPlus = sPlus >= PLACED, placedMinus = sMinus >= PLACED;
    if (placedPlus === placedMinus) return;
    material = (placedPlus ? sPlus : sMinus) - PLACED;
    normalSign = placedPlus ? -1 : 1;
    region = 'full';
  } else {
    const changedPlus = sPlus !== UNTOUCHED;
    const changed = changedPlus ? sPlus : sMinus;
    natural = changedPlus ? minus : plus;
    if (changed >= PLACED) {
      material = changed - PLACED;
      normalSign = changedPlus ? -1 : 1;
      region = 'air';
    } else {
      [material, ore, share] = blockLook(inp, natural[0], natural[1], natural[2]);
      normalSign = changedPlus ? 1 : -1;
      region = 'ground';
    }
  }
  // Points of the square's corners and the smooth surface's crossings of its four edges.
  const corner = (du: number, dv: number) => {
    const c = [0, 0, 0];
    c[axis] = k;
    c[u] = j + du;
    c[v] = l + dv;
    return addCorner(c[0], c[1], c[2]);
  };
  const boundary = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
  for (const [free, fixedFree, fixedOther, start] of [
    [u, v, l, j], [u, v, l + 1, j], [v, u, j, l], [v, u, j + 1, l],
  ] as const) {
    // A line is keyed by its free axis f and the coordinates on (f + 1) % 3 and (f + 2) % 3.
    const fa = (free + 1) % 3, fb = (free + 2) % 3;
    const c = [0, 0, 0];
    c[axis] = k;
    c[fixedFree] = fixedOther;
    const list = LINES.get(lineKey(free, c[fa], c[fb], start));
    if (list) boundary.push(...list);
  }
  // The frame (U, V) has the region on the left of the rim: the natural block's side decides the mirror.
  const naturalPlus = natural !== null && natural[axis] === plus[axis];
  const flip = naturalPlus;
  const U = (id: number) => coord(id, u);
  const Vf = (id: number) => (flip ? -coord(id, v) : coord(id, v));
  const box: [number, number, number, number] = flip ? [j, -l - 1, j + 1, -l] : [j, l, j + 1, l + 1];
  const f = FACES.get(faceKey(axis, k, j, l));
  let edges: number[] = [];
  if (f && region !== 'full') {
    // Rim edges with the ground on their left: the pieces' edges reversed. The air part uses them as they are.
    edges = f.edges.slice();
    if (region === 'ground') for (let i = 0; i < edges.length; i += 2) [edges[i], edges[i + 1]] = [edges[i + 1], edges[i]];
  }
  const nat = inp.samples.natural;
  // A square no rim crosses is all ground or all air, as the smooth surface has it: the lattice edge through the square's
  // centre joins the samples of its two blocks. Equal signs give that sign; differing signs mean the surface crosses the
  // edge, and the square lies on the side of the plane away from the surface's four points round the edge.
  const groundAtCentre = () => {
    const pi = sampleIndex(plus[0], plus[1], plus[2]), mi = sampleIndex(minus[0], minus[1], minus[2]);
    const sp = nat[pi] > 0, sm = nat[mi] > 0;
    if (sp === sm) return sp;
    const at = [plus[0] + MG, plus[1] + MG, plus[2] + MG];
    // The four points round the edge, as [u, v, along axis]: q bit 0 steps back on u, bit 1 on v (q 0 is the (0, 0) cell).
    const pts: number[][] = [];
    for (let q = 0; q < 4; q++) {
      const c = [at[0], at[1], at[2]];
      c[axis] = at[axis] - 1;
      c[u] = at[u] - (q & 1);
      c[v] = at[v] - ((q >> 1) & 1);
      const id = VERT[(c[2] * M + c[1]) * M + c[0]];
      pts.push([coord(id, u), coord(id, v), coord(id, axis)]);
    }
    // The surface lies on the plus side of the plane: the plane's point is on the minus block's side, and the reverse.
    return quadHeight(pts[3], pts[0], pts[1], pts[2], j + 0.5, l + 0.5) > k ? sm : sp;
  };
  const full = region === 'full' ? () => true : region === 'ground' ? groundAtCentre : () => !groundAtCentre();
  const tris = faceTriangles(edges, U, Vf, box, boundary, full);
  if (!tris.length) return;
  // Counter-clockwise in the frame is +axis unmirrored; turn the triangles to face along normalSign.
  const reverse = (flip ? -1 : 1) !== normalSign;
  const n = [0, 0, 0];
  n[axis] = normalSign;
  const local = new Map<number, number>();
  const out = (id: number) => {
    let o = local.get(id);
    if (o === undefined) {
      o = COUNT++;
      local.set(id, o);
      P.push(PX[id], PY[id], PZ[id]);
      NR.push(n[0], n[1], n[2]);
      faceLook(inp, material, ore, share);
    }
    return o;
  };
  for (let i = 0; i < tris.length; i += 3) {
    const a = out(tris[i]), b = out(tris[i + 1]), c = out(tris[i + 2]);
    if (reverse) INDEX.push(a, c, b);
    else INDEX.push(a, b, c);
  }
}
