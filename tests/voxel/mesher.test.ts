import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BASALT, BRECCIA, GRANITE, GRAVEL, LIMESTONE, REGOLITH, SALT, SANDSTONE, SHALE, SILTSTONE } from '../../src/geology/materials';
import { BROKEN, BlockGrids, placedState } from '../../src/voxel/blocks';
import { blockInput, meshChunk, quadHeight, SB, type GroundLook, type MeshData } from '../../src/voxel/mesher';
import { CHUNK, MARGIN, SolidityField, fillChunkSamples, newChunkSamples, sampleIndex } from '../../src/voxel/solidity';
import { FakeVolume, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const vol = new FakeVolume(heights);

const testColour = (m: number): [number, number, number] => [((m * 37) % 251) / 251, ((m * 91) % 251) / 251, ((m * 53) % 251) / 251];

const ground = (height: (x: number, z: number) => number): GroundLook => ({
  height,
  at: (_x, _z, out) => {
    out.mats.length = out.weights.length = 0;
    out.mats.push(REGOLITH);
    out.weights.push(1);
    out.under[0] = 0.3;
    out.under[1] = 0.25;
    out.under[2] = 0.2;
    out.under[3] = 0.5;
  },
  colour: testColour,
});
const realGround = ground((x, z) => heights.height(x, z));
const GLINT: [number, number, number][] = [[1, 0.8, 0.2], [0.2, 0.6, 1]];

function build(cx: number, cy: number, cz: number, blocks = new BlockGrids()): MeshData | null {
  const samples = newChunkSamples();
  expect(fillChunkSamples(heights, vol, SEED, cx, cy, cz, samples)).toBe(true);
  return meshChunk({ cx, cy, cz, samples, blocks: blockInput(blocks, cx, cy, cz), ground: realGround, glint: GLINT });
}

/** Sets every block in the box [x0, x1] × [y0, y1] × [z0, z1] (inclusive) to `state`. */
function fill(b: BlockGrids, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, state = BROKEN): BlockGrids {
  for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) b.set(x, y, z, state);
  return b;
}

const posKey = (m: MeshData, v: number) => `${m.positions[v * 3]},${m.positions[v * 3 + 1]},${m.positions[v * 3 + 2]}`;

/**
 * Directed edges, welded by exact position, that have no partner running the other way: an empty list is a closed,
 * consistently wound mesh. `keep` limits the check to edges whose two ends it accepts.
 */
function openEdges(meshes: MeshData[], keep: (p: number[]) => boolean = () => true): string[] {
  const count = new Map<string, number>();
  for (const m of meshes)
    for (let t = 0; t < m.index.length; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = m.index[t + e], b = m.index[t + ((e + 1) % 3)];
        const pa = [0, 1, 2].map((c) => m.positions[a * 3 + c]), pb = [0, 1, 2].map((c) => m.positions[b * 3 + c]);
        if (!keep(pa) || !keep(pb)) continue;
        const ka = posKey(m, a), kb = posKey(m, b);
        if (ka === kb) continue;
        count.set(`${ka}|${kb}`, (count.get(`${ka}|${kb}`) ?? 0) + 1);
      }
  const open: string[] = [];
  for (const [k, n] of count) {
    const [a, b] = k.split('|');
    if ((count.get(`${b}|${a}`) ?? 0) !== n) open.push(k);
  }
  return open;
}

/** Twice the area of each triangle, summed, for triangles whose three vertices pass `pick`. */
function area(m: MeshData, pick: (v: number) => boolean): number {
  let s = 0;
  for (let t = 0; t < m.index.length; t += 3) {
    const [a, b, c] = [m.index[t], m.index[t + 1], m.index[t + 2]];
    if (!pick(a) || !pick(b) || !pick(c)) continue;
    const p = (v: number, k: number) => m.positions[v * 3 + k];
    const u = [0, 1, 2].map((k) => p(b, k) - p(a, k)), w = [0, 1, 2].map((k) => p(c, k) - p(a, k));
    s += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]);
  }
  return s / 2;
}

const isFace = (m: MeshData) => (v: number) => m.cut[v * 4] === 1;
const isSmooth = (m: MeshData) => (v: number) => m.cut[v * 4] === 0;
/** Keeps points at least `pad` metres inside the box [lo, hi) on x and z. */
const inside = (lo: number, hi: number, pad = 2) => (p: number[]) => p[0] > lo + pad && p[0] < hi - pad && p[2] > lo + pad && p[2] < hi - pad;

/** The surface block row under (x, z): the block holding the ground height. */
const top = (x: number, z: number) => Math.floor(heights.height(x + 0.5, z + 0.5));

describe('block mesher', () => {
  it('gives no mesh for a chunk of solid rock with nothing broken', () => {
    expect(build(1, 0, 1)).toBeNull();
  });

  it('draws a box of broken blocks in solid rock as a closed box of cut faces on the grid', () => {
    const m = build(1, 0, 1, fill(new BlockGrids(), 40, 44, 10, 14, 40, 44))!;
    expect(openEdges([m])).toEqual([]);
    expect(area(m, isFace(m))).toBeCloseTo(6 * 25, 6);
    expect(area(m, isSmooth(m))).toBe(0);
    for (let v = 0; v < m.positions.length / 3; v++) {
      const n = [0, 1, 2].map((k) => m.normals[v * 3 + k]);
      const axis = n.findIndex((c) => Math.abs(c) === 1);
      expect(axis).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(m.positions[v * 3 + axis])).toBe(true);
      // Faces look into the hole: the normal points to the box's middle.
      const mid = [42.5, 12.5, 42.5][axis];
      expect(Math.sign(mid - m.positions[v * 3 + axis])).toBe(n[axis]);
    }
  });

  it('cuts a pit at the surface: closed, faces on the grid, no smooth ground inside a broken block', () => {
    const blocks = new BlockGrids();
    for (let z = 44; z <= 50; z++) for (let x = 44; x <= 50; x++) fill(blocks, x, x, top(x, z) - 3, top(x, z) + 1, z, z);
    const m = build(1, 1, 1, blocks)!;
    expect(openEdges([m], inside(32, 64))).toEqual([]);
    expect(area(m, isFace(m))).toBeGreaterThan(7 * 7);
    for (let t = 0; t < m.index.length; t += 3) {
      const vs = [m.index[t], m.index[t + 1], m.index[t + 2]];
      if (!vs.every(isSmooth(m))) continue;
      const c = [0, 1, 2].map((k) => vs.reduce((s, v) => s + m.positions[v * 3 + k], 0) / 3);
      expect(blocks.state(Math.floor(c[0]), Math.floor(c[1]), Math.floor(c[2]))).toBe(0);
    }
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (!isFace(m)(v)) continue;
      const axis = [0, 1, 2].find((k) => Math.abs(m.normals[v * 3 + k]) === 1)!;
      expect(Number.isInteger(m.positions[v * 3 + axis])).toBe(true);
    }
  });

  it('follows the natural surface along the rim of a cut to within faceStep', () => {
    const blocks = new BlockGrids();
    for (let z = 44; z <= 50; z++) for (let x = 44; x <= 50; x++) fill(blocks, x, x, top(x, z) - 3, top(x, z) + 1, z, z);
    const m = build(1, 1, 1, blocks)!;
    let rim = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (!isFace(m)(v)) continue;
      const [x, y, z] = [0, 1, 2].map((k) => m.positions[v * 3 + k]);
      // Rim points of side faces: not on a whole-metre height, so on the ground's curve.
      if (m.normals[v * 3 + 1] !== 0 || Number.isInteger(y)) continue;
      rim++;
      expect(Math.abs(y - heights.height(x, z))).toBeLessThan(T.blockDig.faceStep);
    }
    expect(rim).toBeGreaterThan(40);
    // Rim points come at least every faceStep along each side face.
    const xs = new Set<number>();
    for (let v = 0; v < m.positions.length / 3; v++)
      if (isFace(m)(v) && m.normals[v * 3 + 2] === 1 && m.positions[v * 3 + 2] === 51 && !Number.isInteger(m.positions[v * 3 + 1])) xs.add(m.positions[v * 3]);
    const sorted = [...xs].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeLessThanOrEqual(T.blockDig.faceStep + 1e-6);
  });

  it('closes a pit that crosses a chunk boundary once both chunks are put together', () => {
    const blocks = new BlockGrids();
    for (let z = 44; z <= 50; z++) for (let x = 60; x <= 67; x++) fill(blocks, x, x, top(x, z) - 3, top(x, z) + 1, z, z);
    const a = build(1, 1, 1, blocks)!, b = build(2, 1, 1, blocks)!;
    const near = (p: number[]) => p[0] > 56 && p[0] < 72 && p[2] > 40 && p[2] < 56;
    expect(openEdges([a], near).length).toBeGreaterThan(0);
    expect(openEdges([a, b], near)).toEqual([]);
  });

  it('draws a placed block in the air as a closed unit cube', () => {
    const y = top(40, 40) + 2;
    const m = build(1, 1, 1, fill(new BlockGrids(), 40, 40, y, y, 40, 40, placedState(GRANITE)))!;
    const cube = (v: number) => isFace(m)(v) && m.positions[v * 3 + 1] >= y;
    expect(area(m, cube)).toBeCloseTo(6, 6);
    expect(openEdges([m], (p) => p[1] >= y)).toEqual([]);
    expect(m.slots).toContain(GRANITE);
  });

  it('draws a placed block in a cave and on the ground without gaps', () => {
    const cave = build(2, 1, 2, fill(new BlockGrids(), 88, 88, 35, 35, 88, 88, placedState(SANDSTONE)))!;
    expect(area(cave, (v) => isFace(cave)(v) && cave.positions[v * 3] >= 88 && cave.positions[v * 3] <= 89 && cave.positions[v * 3 + 2] >= 88 && cave.positions[v * 3 + 2] <= 89)).toBeCloseTo(6, 6);
    const y = top(40, 40);
    const onGround = build(1, 1, 1, fill(new BlockGrids(), 40, 40, y, y + 1, 40, 40, placedState(GRANITE)))!;
    expect(openEdges([onGround], inside(32, 64))).toEqual([]);
  });

  it('draws the floor of a cave without holes where blocks are broken round a floor point the field puts just under zero', () => {
    // Block (91, 31, 91)'s floor square has solid corner samples but a trilinear centre below zero: no rim crosses it.
    const blocks = new BlockGrids();
    for (let z = 89; z <= 93; z++) for (let y = 31; y <= 34; y++) for (let x = 89; x <= 93; x++) blocks.set(x, y, z, BROKEN);
    const ms = [0, 1].flatMap((cy) => [2, 3].flatMap((cx) => [2, 3].map((cz) => build(cx, cy, cz, blocks)))).filter((m): m is MeshData => m !== null);
    expect(openEdges(ms, (p) => p[0] > 86 && p[0] < 96 && p[2] > 86 && p[2] < 96 && p[1] > 28 && p[1] < 38)).toEqual([]);
  });

  it('reads the height of a bent surface quad on the triangle that holds the point, not the average', () => {
    // The quad splits along B to D; A is far below the plane, B, C and D just above it, the centre is on C's side.
    const A = [-0.4, -0.4, -0.3], B = [0.6, -0.4, 0.09], C = [0.6, 0.6, 0.09], D = [-0.4, 0.6, 0.09];
    expect(quadHeight(B, D, A, C, 0.5, 0.5)).toBeCloseTo(0.09, 12);
    expect(quadHeight(B, D, A, C, -0.3, -0.3)).toBeLessThan(0);
    expect((A[2] + B[2] + C[2] + D[2]) / 4).toBeLessThan(0);
  });

  it('puts a placed block back into a broken row', () => {
    const blocks = fill(new BlockGrids(), 40, 44, 12, 12, 42, 42);
    blocks.set(42, 12, 42, placedState(BASALT));
    const m = build(1, 0, 1, blocks)!;
    expect(openEdges([m])).toEqual([]);
    // Two broken pockets of two blocks, each with 9 cut faces, and the placed block's face into each.
    expect(area(m, isFace(m))).toBeCloseTo(20, 6);
  });

  it('keeps 8 slots and lends the rarest materials the look of the most similar one', () => {
    const stripes = [REGOLITH, SANDSTONE, SHALE, LIMESTONE, BASALT, SILTSTONE, SALT, GRAVEL];
    const samples = newChunkSamples();
    for (let lz = -MARGIN; lz < CHUNK + MARGIN; lz++)
      for (let ly = -MARGIN; ly < CHUNK + MARGIN; ly++)
        for (let lx = -MARGIN; lx < CHUNK + MARGIN; lx++) {
          const i = sampleIndex(lx, ly, lz);
          const s = Math.max(-1, Math.min(1, (16 - (ly + 0.5)) / 2));
          samples.natural[i] = s;
          if (s <= 0) continue;
          samples.material[i] = lx === 3 && lz === 5 ? GRANITE : lx === 20 && lz === 9 ? BRECCIA : stripes[Math.max(0, Math.min(7, Math.floor(lx / 4)))];
        }
    const blocks = { state: new Uint8Array(SB ** 3), any: false };
    // Cave look everywhere (ground height far above), so each vertex takes its corner samples' materials.
    const m = meshChunk({ cx: 0, cy: 0, cz: 0, samples, blocks, ground: ground(() => 1000), glint: GLINT })!;
    expect(m.slots).toHaveLength(8);
    expect(m.slots).not.toContain(GRANITE);
    expect(m.slots).not.toContain(BRECCIA);
    for (let v = 0; v < m.positions.length / 3; v++) {
      let sum = 0;
      for (let c = 0; c < 4; c++) sum += m.weights0[v * 4 + c] + m.weights1[v * 4 + c];
      expect(sum).toBeCloseTo(1, 5);
    }
  });

  it('gives cut faces their block material and ore glints, and no dust', () => {
    // Ore cells (grade 12, slot 1) at x, z 160–168, y 48–52; break into them from the side. The faces at x = 160
    // belong to the chunk of the block on their + side, chunk (5, 1, 5).
    const blocks = fill(new BlockGrids(), 158, 159, 48, 51, 160, 167);
    const m = build(5, 1, 5, blocks)!;
    let faces = 0, glints = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (!isFace(m)(v)) continue;
      faces++;
      expect(m.under[v * 4 + 3]).toBe(0);
      if (m.glint[v * 4 + 3] > 0) {
        glints++;
        expect([m.glint[v * 4], m.glint[v * 4 + 1], m.glint[v * 4 + 2]]).toEqual(GLINT[0].map(Math.fround));
      }
    }
    expect(faces).toBeGreaterThan(20);
    expect(glints).toBeGreaterThan(0);
  });

  it('draws natural cave walls as plain rock without surface dust', () => {
    const m = build(2, 1, 2)!;
    let walls = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (m.positions[v * 3 + 1] > 42) continue;
      walls++;
      expect(m.cut[v * 4 + 1]).toBe(1);
      expect(m.cut[v * 4]).toBe(0);
      expect(m.under[v * 4 + 3]).toBe(0);
    }
    expect(walls).toBeGreaterThan(200);
  });

  it('shares boundary vertices exactly with its neighbour', () => {
    const verticesIn = (m: MeshData, lo: number, hi: number) => {
      const out: string[] = [];
      for (let v = 0; v < m.positions.length / 3; v++) if (m.positions[v * 3] > lo && m.positions[v * 3] < hi) out.push(posKey(m, v));
      return out.sort();
    };
    const a = build(1, 1, 1)!, b = build(2, 1, 1)!;
    const va = verticesIn(a, 63.5, 64.5), vb = verticesIn(b, 63.5, 64.5);
    expect(va.length).toBeGreaterThan(20);
    expect(va).toEqual(vb);
  });

  it('agrees with the collision query: just off each face into the hole is air', () => {
    const blocks = new BlockGrids();
    for (let z = 44; z <= 50; z++) for (let x = 44; x <= 50; x++) fill(blocks, x, x, top(x, z) - 3, top(x, z) + 1, z, z);
    const field = new SolidityField(heights, vol, SEED, blocks);
    const m = build(1, 1, 1, blocks)!;
    let checked = 0;
    for (let t = 0; t < m.index.length; t += 3) {
      const vs = [m.index[t], m.index[t + 1], m.index[t + 2]];
      if (!vs.every(isFace(m))) continue;
      // The centre of a face triangle, a centimetre along its normal.
      const p = [0, 1, 2].map((k) => vs.reduce((s, v) => s + m.positions[v * 3 + k] + m.normals[v * 3 + k] * 0.01, 0) / 3);
      expect(field.solidity(p[0], p[1], p[2])).toBeLessThanOrEqual(0);
      checked++;
    }
    expect(checked).toBeGreaterThan(100);
  });
});
