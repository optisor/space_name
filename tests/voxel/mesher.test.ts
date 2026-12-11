import { describe, expect, it } from 'vitest';
import { BASALT, BRECCIA, GRANITE, GRAVEL, LIMESTONE, REGOLITH, SALT, SANDSTONE, SHALE, SILTSTONE } from '../../src/geology/materials';
import { DigGrids } from '../../src/voxel/digGrid';
import { digInput, meshChunk, type GroundLook, type MeshData } from '../../src/voxel/mesher';
import { CHUNK, N, SolidityField, fillChunkSamples, newChunkSamples, sampleIndex } from '../../src/voxel/solidity';
import { applyCut, borerCut, chargeCut, laserCut, vehicleCut, type Cut } from '../../src/voxel/tools';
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

function build(cx: number, cy: number, cz: number, digs = new DigGrids(), look: GroundLook = realGround): MeshData | null {
  const samples = newChunkSamples();
  expect(fillChunkSamples(heights, vol, SEED, cx, cy, cz, samples)).toBe(true);
  return meshChunk({ cx, cy, cz, samples, digs: digInput(digs, cx, cy, cz), ground: look, glint: GLINT });
}

function cut(...cuts: Cut[]): DigGrids {
  const digs = new DigGrids();
  const field = new SolidityField(heights, vol, SEED, digs);
  for (const c of cuts) applyCut(c, field, digs, 2);
  return digs;
}

/** Each undirected edge with the number of triangles using it, welding vertices by exact position. */
function edgeUses(meshes: MeshData[]): Map<string, number> {
  const uses = new Map<string, number>();
  for (const m of meshes) {
    const id = (v: number) => `${m.positions[v * 3]},${m.positions[v * 3 + 1]},${m.positions[v * 3 + 2]}`;
    for (let t = 0; t < m.index.length; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = id(m.index[t + e]), b = id(m.index[t + ((e + 1) % 3)]);
        const k = a < b ? `${a}|${b}` : `${b}|${a}`;
        uses.set(k, (uses.get(k) ?? 0) + 1);
      }
  }
  return uses;
}

const verticesIn = (m: MeshData, lo: number, hi: number, axis = 0) => {
  const out: string[] = [];
  for (let v = 0; v < m.positions.length / 3; v++) {
    const x = m.positions[v * 3 + axis];
    if (x > lo && x < hi) out.push(`${m.positions[v * 3]},${m.positions[v * 3 + 1]},${m.positions[v * 3 + 2]}`);
  }
  return out.sort();
};

describe('chunk mesher', () => {
  it('gives no mesh for a chunk of solid rock', () => {
    expect(build(1, 0, 1)).toBeNull();
  });

  it('closes the hole of a carve inside one chunk', () => {
    const m = build(1, 0, 1, cut(chargeCut({ x: 48, y: 16, z: 48 }, 8, 5)))!;
    expect(m.index.length).toBeGreaterThan(300);
    expect([...edgeUses([m]).values()].every((n) => n === 2)).toBe(true);
  });

  it('closes a carve across four chunks once they are put together', () => {
    const digs = cut(chargeCut({ x: 32, y: 16, z: 32 }, 8, 5));
    const meshes = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([cx, cz]) => build(cx, 0, cz, digs)!);
    for (const m of meshes) expect(m).not.toBeNull();
    const uses = edgeUses(meshes);
    expect(uses.size).toBeGreaterThan(300);
    expect([...uses.values()].every((n) => n === 2)).toBe(true);
  });

  it('shares boundary vertices exactly with its neighbour, before and after a cut', () => {
    for (const digs of [new DigGrids(), cut(laserCut({ x: 64, y: heights.height(64, 40), z: 40 }, 2))]) {
      const a = build(1, 1, 1, digs)!, b = build(2, 1, 1, digs)!;
      const va = verticesIn(a, 63.5, 64.5), vb = verticesIn(b, 63.5, 64.5);
      expect(va.length).toBeGreaterThan(20);
      expect(va).toEqual(vb);
    }
  });

  it('faces its triangles out of the rock', () => {
    const m = build(1, 0, 1, cut(chargeCut({ x: 48, y: 16, z: 48 }, 8, 5)))!;
    let out = 0;
    const p = (v: number, c: number) => m.positions[v * 3 + c];
    for (let t = 0; t < m.index.length; t += 3) {
      const [a, b, c] = [m.index[t], m.index[t + 1], m.index[t + 2]];
      const u = [p(b, 0) - p(a, 0), p(b, 1) - p(a, 1), p(b, 2) - p(a, 2)];
      const w = [p(c, 0) - p(a, 0), p(c, 1) - p(a, 1), p(c, 2) - p(a, 2)];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      let d = 0;
      for (const v of [a, b, c]) for (let k = 0; k < 3; k++) d += n[k] * m.normals[v * 3 + k];
      if (d > 0) out++;
    }
    expect(out / (m.index.length / 3)).toBeGreaterThan(0.99);
  });

  it('keeps 8 slots and lends the rarest materials the look of the most similar one', () => {
    const stripes = [REGOLITH, SANDSTONE, SHALE, LIMESTONE, BASALT, SILTSTONE, SALT, GRAVEL];
    const samples = newChunkSamples();
    for (let lz = -1; lz <= CHUNK; lz++)
      for (let ly = -1; ly <= CHUNK; ly++)
        for (let lx = -1; lx <= CHUNK; lx++) {
          const i = sampleIndex(lx, ly, lz);
          const s = Math.max(-1, Math.min(1, (16 - (ly + 0.5)) / 2));
          samples.natural[i] = s;
          if (s <= 0) continue;
          samples.material[i] = lx === 3 && lz === 5 ? GRANITE : lx === 20 && lz === 9 ? BRECCIA : stripes[Math.max(0, Math.min(7, Math.floor(lx / 4)))];
        }
    const none = { removal: new Uint8Array(N ** 3), tool: new Uint8Array(N ** 3), any: false };
    const m = meshChunk({ cx: 0, cy: 0, cz: 0, samples, digs: none, ground: ground(() => 1000), glint: GLINT })!;
    expect(m.slots).toHaveLength(8);
    expect(m.slots).not.toContain(GRANITE);
    expect(m.slots).not.toContain(BRECCIA);
    const count = m.positions.length / 3;
    for (let v = 0; v < count; v++) {
      let sum = 0;
      for (let c = 0; c < 4; c++) sum += m.weights0[v * 4 + c] + m.weights1[v * 4 + c];
      expect(sum).toBeCloseTo(1, 5);
    }
    const g = testColour(GRANITE);
    let lend = 0, best = Infinity;
    m.slots.forEach((s, i) => {
      const c = testColour(s), d = (c[0] - g[0]) ** 2 + (c[1] - g[1]) ** 2 + (c[2] - g[2]) ** 2;
      if (d < best) [best, lend] = [d, i];
    });
    let near = 0, nd = Infinity;
    for (let v = 0; v < count; v++) {
      const d = Math.hypot(m.positions[v * 3] - 3.5, m.positions[v * 3 + 2] - 5.5);
      if (d < nd) [nd, near] = [d, v];
    }
    expect((lend < 4 ? m.weights0 : m.weights1)[near * 4 + (lend % 4)]).toBeGreaterThan(0);
  });

  it('marks cut rock fresh, untinted and with the tool that cut it', () => {
    const m = build(1, 1, 1, cut(laserCut({ x: 50.5, y: heights.height(50.5, 50.5), z: 50.5 }, 2)))!;
    let fresh = 0, plain = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (m.cut[v * 4] > 0.5) {
        fresh++;
        // Laser cups are the rest of fresh: no curve or shatter weight.
        expect(m.cut[v * 4 + 2]).toBe(0);
        expect(m.cut[v * 4 + 3]).toBe(0);
        expect(m.under[v * 4 + 3]).toBeLessThanOrEqual(0.5 * (1 - m.cut[v * 4]) + 1e-6);
        if (m.cut[v * 4] === 1) expect(m.under[v * 4 + 3]).toBe(0);
      } else if (m.cut[v * 4] === 0 && m.cut[v * 4 + 1] === 0 && m.under[v * 4 + 3] > 0) {
        plain++;
        expect(m.under[v * 4 + 3]).toBe(0.5);
        expect(m.glint[v * 4 + 3]).toBe(0);
      }
    }
    expect(fresh).toBeGreaterThan(3);
    expect(plain).toBeGreaterThan(500);
    const c = build(1, 0, 1, cut(chargeCut({ x: 48, y: 16, z: 48 }, 8, 5)))!;
    for (let v = 0; v < c.positions.length / 3; v++)
      if (c.cut[v * 4] > 0) {
        expect(c.cut[v * 4 + 3]).toBe(c.cut[v * 4]);
        expect(c.cut[v * 4 + 2]).toBe(0);
      }
  });

  it('bases the fresh amount on how far digging lowered solidity, smoothly, with marks as weights', () => {
    const digs = cut(chargeCut({ x: 48, y: heights.height(48, 48), z: 48 }, 8, 5));
    const m = build(1, 1, 1, digs)!;
    let untouched = 0, partial = 0, full = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      const x = m.positions[v * 3], y = m.positions[v * 3 + 1], z = m.positions[v * 3 + 2];
      const [f, , sm, sh] = [m.cut[v * 4], m.cut[v * 4 + 1], m.cut[v * 4 + 2], m.cut[v * 4 + 3]];
      // The eight voxels whose centres surround the vertex: if none was dug, its solidity was not lowered.
      let dug = 0;
      const i = Math.floor(x - 0.5), j = Math.floor(y - 0.5), k = Math.floor(z - 0.5);
      for (let c = 0; c < 8; c++) dug += digs.removal(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1));
      if (!dug) {
        untouched++;
        expect(f).toBe(0);
      }
      if (f > 0 && f < 1) partial++;
      if (f === 1) full++;
      // Weights, not categories: each is 0 or the whole of fresh, and together never more than fresh.
      expect(sm + sh).toBeLessThanOrEqual(f + 1e-6);
      expect(sm === 0 || sm === f).toBe(true);
      expect(sh === 0 || sh === f).toBe(true);
    }
    expect(untouched).toBeGreaterThan(500);
    expect(full).toBeGreaterThan(20);
    // The fresh edge ramps over vertices rather than jumping from 0 to 1 between neighbours.
    expect(partial).toBeGreaterThan(10);
  });

  it('shows denser ore glints at higher grade, in the commodity colour', () => {
    const m = build(5, 1, 5, cut(chargeCut({ x: 164, y: 50, z: 162 }, 6, 2), chargeCut({ x: 178, y: 50, z: 162 }, 6, 2)))!;
    let rich = 0, poor = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      const d = m.glint[v * 4 + 3];
      if (d === 0) continue;
      const rgb = [m.glint[v * 4], m.glint[v * 4 + 1], m.glint[v * 4 + 2]];
      if (m.positions[v * 3] < 171) {
        rich += d;
        expect(rgb).toEqual(GLINT[0].map(Math.fround));
      } else {
        poor += d;
        expect(rgb).toEqual(GLINT[1].map(Math.fround));
      }
    }
    expect(poor).toBeGreaterThan(0);
    expect(rich).toBeGreaterThan(poor * 2);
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
  it('shares boundary vertices exactly across a y chunk plane and closes a carve through it', () => {
    const digs = cut(chargeCut({ x: 48, y: 32, z: 48 }, 8, 5));
    const lo = build(1, 0, 1, digs)!, hi = build(1, 1, 1, digs)!;
    const va = verticesIn(lo, 31.5, 32.5, 1), vb = verticesIn(hi, 31.5, 32.5, 1);
    expect(va.length).toBeGreaterThan(20);
    expect(va).toEqual(vb);
    const uses = edgeUses([lo, hi]);
    let inside = 0;
    for (const [k, n] of uses) {
      const ys = k.split('|').map((p) => Number(p.split(',')[1]));
      if (ys.some((y) => y > 40)) continue; // the open rim of the ground surface above
      inside++;
      expect(n).toBe(2);
    }
    expect(inside).toBeGreaterThan(300);
  });

  it('faces its triangles out of the solidity field, and undug ground faces up', () => {
    for (const [cy, digs] of [[0, cut(chargeCut({ x: 48, y: 16, z: 48 }, 8, 5))], [1, new DigGrids()]] as const) {
      const m = build(1, cy, 1, digs)!;
      const field = new SolidityField(heights, vol, SEED, digs);
      const p = (v: number, c: number) => m.positions[v * 3 + c];
      let out = 0;
      const tris = m.index.length / 3;
      for (let t = 0; t < m.index.length; t += 3) {
        const [a, b, c] = [m.index[t], m.index[t + 1], m.index[t + 2]];
        const u = [p(b, 0) - p(a, 0), p(b, 1) - p(a, 1), p(b, 2) - p(a, 2)];
        const w = [p(c, 0) - p(a, 0), p(c, 1) - p(a, 1), p(c, 2) - p(a, 2)];
        const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        const len = Math.hypot(n[0], n[1], n[2]);
        if (len === 0) continue;
        const ctr = [0, 1, 2].map((k) => (p(a, k) + p(b, k) + p(c, k)) / 3);
        const at = (d: number) => field.solidity(ctr[0] + (d * n[0]) / len, ctr[1] + (d * n[1]) / len, ctr[2] + (d * n[2]) / len);
        if (at(-0.4) > at(0.4)) out++;
      }
      expect(out / tris).toBeGreaterThan(0.99);
    }
    const g = build(1, 1, 1)!;
    let up = 0;
    for (let v = 0; v < g.positions.length / 3; v++) {
      if (g.positions[v * 3 + 1] < 50) continue;
      up++;
      expect(g.normals[v * 3 + 1]).toBeGreaterThan(0.5);
    }
    expect(up).toBeGreaterThan(500);
  });

  it('gives undug ground the ground look and cut rock its true materials', () => {
    const saltGround: GroundLook = {
      ...realGround,
      at: (x, z, out) => {
        realGround.at(x, z, out);
        out.mats[0] = SALT;
      },
    };
    const m = build(1, 1, 1, cut(laserCut({ x: 50.5, y: heights.height(50.5, 50.5), z: 50.5 }, 2)), saltGround)!;
    const slot = m.slots.indexOf(SALT);
    expect(slot).toBeGreaterThanOrEqual(0);
    const salt = (v: number) => (slot < 4 ? m.weights0 : m.weights1)[v * 4 + (slot % 4)];
    let plain = 0, fresh = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (m.cut[v * 4] > 0.5) {
        fresh++;
        // The ground look fades out as the rock look comes in.
        expect(salt(v)).toBeLessThanOrEqual(1 - m.cut[v * 4] + 1e-6);
        if (m.cut[v * 4] === 1) expect(salt(v)).toBe(0);
      } else if (m.cut[v * 4] === 0 && m.cut[v * 4 + 1] === 0 && m.under[v * 4 + 3] > 0) {
        plain++;
        expect(salt(v)).toBeCloseTo(1, 6);
      }
    }
    expect(fresh).toBeGreaterThan(3);
    expect(plain).toBeGreaterThan(500);
  });

  it('marks borer and vehicle cuts with broad smooth curves', () => {
    for (const c of [borerCut(52, 56, 64, 48, 2), vehicleCut({ x: 36, y: 58, z: 56 }, { x: 60, y: 58, z: 56 }, 2)]) {
      const m = build(1, 1, 1, cut(c))!;
      let fresh = 0;
      for (let v = 0; v < m.positions.length / 3; v++)
        if (m.cut[v * 4] > 0.5) {
          fresh++;
          expect(m.cut[v * 4 + 2]).toBe(m.cut[v * 4]);
          expect(m.cut[v * 4 + 3]).toBe(0);
        }
      expect(fresh).toBeGreaterThan(20);
    }
  });
});
