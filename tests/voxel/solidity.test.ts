import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { AIR, FLAG_FRACTURED, GRANITE, VOID } from '../../src/geology/materials';
import { BROKEN, BlockGrids, placedState } from '../../src/voxel/blocks';
import { tileOf } from '../../src/geology/volume';
import { blendCells, isOpen, oreShare, type CellLookup } from '../../src/voxel/detail';
import {
  CHUNK, CellBlock, MARGIN, N, SolidityField, fillChunkSamples, naturalSample, newChunkSamples, newSample, raycastSolid, sampleIndex,
} from '../../src/voxel/solidity';
import { FakeVolume, GRID, SEED, makeHeights, pickCell } from './fixtures';

const heights = makeHeights();
const vol = new FakeVolume(heights);

/** The cell a sample belongs to, with air below the surface filled from the cells under it. */
function ownCell(x: number, y: number, z: number): [number, number, number] {
  const ci = Math.floor(x / GRID.cell), ck = Math.floor(z / GRID.cell);
  let j = Math.floor((GRID.yTop - y) / GRID.cell);
  let c = pickCell(heights, ci, ck, j);
  for (let n = 0; c[0] === AIR && n < 2; n++) c = pickCell(heights, ci, ck, ++j);
  return c;
}

/** Where a line of samples first turns open, scanning from `from` towards `to` along x at height y. */
function crossing(from: number, to: number, y: number, z: number): number {
  // Integer steps, so float drift cannot stop the scan short of `to`.
  const s = newSample(), dir = Math.sign(to - from), n = Math.round(Math.abs(to - from) / 0.05);
  for (let i = 0; i <= n; i++) {
    const x = from + i * 0.05 * dir;
    naturalSample(heights, vol, SEED, x, y, z, s);
    if (s.solidity <= 0) return x;
  }
  return NaN;
}

describe('natural solidity', () => {
  it('is air above the ground, rock below it, and crosses zero at the surface height', () => {
    const s = newSample();
    for (const [x, z] of [[17.5, 33.5], [100.5, 200.5], [233.5, 9.5]]) {
      const h = heights.height(x, z);
      expect(naturalSample(heights, vol, SEED, x, h + 3, z, s)).toBe(true);
      expect(s.solidity).toBe(-1);
      naturalSample(heights, vol, SEED, x, h - 3, z, s);
      expect(s.solidity).toBe(1);
      naturalSample(heights, vol, SEED, x, h - 0.5, z, s);
      expect(s.solidity).toBeCloseTo(0.25, 6);
    }
  });

  it('gives the same answer every time, from any instance', () => {
    const other = new FakeVolume(makeHeights());
    const a = newSample(), b = newSample(), r = mulberry32(3);
    for (let n = 0; n < 3000; n++) {
      const x = r() * 250, y = 20 + r() * 45, z = r() * 250;
      naturalSample(heights, vol, SEED, x, y, z, a);
      naturalSample(other.heights, other, SEED, x, y, z, b);
      expect(b).toEqual(a);
    }
  });

  it('never moves material from one 4 m cell to another', () => {
    const s = newSample(), r = mulberry32(7);
    let open = 0, solid = 0;
    for (let n = 0; n < 20000; n++) {
      const wide = n % 2 === 0;
      const x = wide ? 4 + r() * 248 : 74 + r() * 30;
      const z = wide ? 4 + r() * 248 : 74 + r() * 30;
      const y = wide ? 10 + r() * 55 : 28 + r() * 16;
      naturalSample(heights, vol, SEED, x, y, z, s);
      const c = ownCell(x, y, z);
      if (isOpen(c[0])) {
        expect(s.solidity).toBe(-1);
        expect(s.material).toBe(0);
        open++;
      } else if (s.solidity > 0) {
        expect(s.material).toBe(c[0]);
        expect(s.ore).toBe(c[1]);
        solid++;
      }
    }
    expect(open).toBeGreaterThan(500);
    expect(solid).toBeGreaterThan(5000);
  });

  it('keeps rock exactly solid where no open cell is near', () => {
    const s = newSample();
    for (const [x, y, z] of [[30.5, 30.5, 200.5], [210.5, 10.5, 60.5], [150.5, 45.5, 30.5]]) {
      expect(blendCells(vol, x, y, z)).toBe(1);
      naturalSample(heights, vol, SEED, x, y, z, s);
      expect(s.solidity).toBe(1);
    }
  });

  it('rounds and roughens walls beside a void, only on the rock side', () => {
    const plain: number[] = [];
    for (let z = 80.2; z < 96; z += 0.3) plain.push(crossing(74, 80, 35.5, z));
    expect(plain.every((x) => x >= 76 && x <= 80.001)).toBe(true);
    expect(Math.max(...plain) - Math.min(...plain)).toBeGreaterThan(0.3);
    // Most of the wall leaves the 4 m cell face, so caves are not boxes.
    expect(plain.filter((x) => x < 79.9).length).toBeGreaterThan(plain.length / 2);
  });

  it('gives fractured rock rougher walls', () => {
    // Small-scale roughness: the mean step between neighbouring crossings 0.3 m apart, which the slow wall wave
    // (about 11 m across) hardly moves.
    let plainStep = 0, brokenStep = 0, n = 0;
    const broken: number[] = [];
    for (const y of [33.5, 37.5]) {
      let lastPlain = NaN, lastBroken = NaN;
      for (let z = 80.2; z < 96; z += 0.3) {
        const p = 80 - crossing(74, 80, y, z);
        // x = 96 is still the granite cell, so the scan runs on into the void.
        const b = Math.max(0, crossing(102, 95.5, y, z) - 96);
        broken.push(b);
        if (!Number.isNaN(lastPlain)) {
          plainStep += Math.abs(p - lastPlain);
          brokenStep += Math.abs(b - lastBroken);
          n++;
        }
        lastPlain = p;
        lastBroken = b;
      }
    }
    expect(n).toBeGreaterThan(80);
    expect(broken.every((d) => d >= 0 && d <= 4)).toBe(true);
    expect(brokenStep).toBeGreaterThan(plainStep);
  });

  it('never empties a solid cell: a one-cell wall, a pillar and a lone cell stay solid at their centres', () => {
    const s = newSample(), y = (j: number) => GRID.yTop - (j + 0.5) * GRID.cell;
    const cells = (open: (ci: number, ck: number, j: number) => boolean, flags: number): CellLookup => ({
      grid: GRID,
      cell(ci, ck, j, out) {
        out[0] = open(ci, ck, j) ? VOID : GRANITE;
        out[1] = 0;
        out[2] = flags;
        return true;
      },
    });
    let checked = 0;
    for (const flags of [0, FLAG_FRACTURED])
      for (const seed of [1, 77, 4242])
        for (let n = 0; n < 50; n++) {
          const c0 = 15 + (n % 7) * 5, k0 = 12 + Math.floor(n / 7) * 6, j0 = 7 + (n % 3);
          const wall = cells((ci) => ci === c0 - 1 || ci === c0 + 1, flags);
          const pillar = cells((ci, ck) => Math.abs(ci - c0) <= 1 && Math.abs(ck - k0) <= 1 && !(ci === c0 && ck === k0), flags);
          const lone = cells(
            (ci, ck, j) => Math.abs(ci - c0) <= 1 && Math.abs(ck - k0) <= 1 && Math.abs(j - j0) <= 1 && !(ci === c0 && ck === k0 && j === j0),
            flags,
          );
          for (const c of [wall, pillar, lone]) {
            const x = (c0 + 0.5) * GRID.cell, z = (k0 + 0.5) * GRID.cell;
            naturalSample(heights, c, seed, x, y(j0), z, s);
            expect(s.solidity).toBeGreaterThan(0);
            // What the mesh and collision see: trilinear between voxel centres half a voxel off the middle.
            expect(new SolidityField(heights, c, seed).solidity(x, y(j0), z)).toBeGreaterThan(0);
            checked++;
          }
        }
    expect(checked).toBe(900);
  });

  it('keeps every solid cell solid at its centre among random caves', () => {
    const rnd = mulberry32(99), open = new Set<string>();
    for (let ck = 20; ck < 40; ck++) for (let ci = 20; ci < 40; ci++) for (let j = 6; j < 14; j++) if (rnd() < 0.5) open.add(`${ci},${ck},${j}`);
    const c: CellLookup = {
      grid: GRID,
      cell(ci, ck, j, out) {
        out[0] = open.has(`${ci},${ck},${j}`) ? VOID : GRANITE;
        out[1] = out[2] = 0;
        return true;
      },
    };
    const s = newSample();
    let solid = 0;
    for (let ck = 21; ck < 39; ck++)
      for (let ci = 21; ci < 39; ci++)
        for (let j = 7; j < 13; j++) {
          if (open.has(`${ci},${ck},${j}`)) continue;
          naturalSample(heights, c, SEED, (ci + 0.5) * GRID.cell, GRID.yTop - (j + 0.5) * GRID.cell, (ck + 0.5) * GRID.cell, s);
          expect(s.solidity).toBeGreaterThan(0);
          solid++;
        }
    expect(solid).toBeGreaterThan(800);
  });

  it('lets a long straight cave wall bulge and hollow, never past the cell face', () => {
    const c: CellLookup = {
      grid: GRID,
      cell(ci, _ck, j, out) {
        out[0] = ci < 20 && j >= 6 && j <= 9 ? VOID : GRANITE;
        out[1] = out[2] = 0;
        return true;
      },
    };
    const s = newSample(), xs: number[] = [];
    for (let z = 50; z <= 130; z += 1) {
      let x = 86;
      for (; x >= 78; x -= 0.05) {
        naturalSample(heights, c, SEED, x, 30, z, s);
        if (s.solidity <= 0) break;
      }
      xs.push(x);
    }
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(80 - 1e-9);
    // The 8 m moving average of the wall's position moves by most of a metre (it moved about 0.1 m with roughness alone).
    const avg: number[] = [];
    for (let i = 0; i + 8 <= xs.length; i++) avg.push(xs.slice(i, i + 8).reduce((a, b) => a + b, 0) / 8);
    expect(Math.max(...avg) - Math.min(...avg)).toBeGreaterThan(0.7);
  });

  it('puts ore only in ore cells, more and fuller at higher grade', () => {
    const s = newSample();
    const count = (x0: number, z0: number) => {
      let n = 0, sum = 0;
      for (let x = x0 + 0.5; x < x0 + 4; x++)
        for (let z = z0 + 0.5; z < z0 + 4; z++)
          for (let y = 48.5; y < 52; y++) {
            naturalSample(heights, vol, SEED, x, y, z, s);
            expect(s.ore).not.toBe(0);
            if (s.share > 0) n++;
            sum += s.share;
          }
      return { n, sum };
    };
    const rich = count(160, 160), poor = count(176, 160);
    expect(rich.n).toBeGreaterThan(poor.n);
    expect(rich.sum).toBeGreaterThan(poor.sum);
    for (const [x, y, z] of [[158.5, 50.5, 161.5], [165.5, 50.5, 168.5]]) {
      naturalSample(heights, vol, SEED, x, y, z, s);
      expect(s.ore).toBe(0);
      expect(s.share).toBe(0);
    }
    const r = mulberry32(9);
    for (let n = 0; n < 200; n++) {
      const x = r() * 200, y = r() * 60, z = r() * 200;
      expect(oreShare(x, y, z, SEED, 12)).toBeGreaterThanOrEqual(oreShare(x, y, z, SEED, 3));
    }
  });

  it('waits for tiles that are not loaded', () => {
    const v2 = new FakeVolume(heights);
    v2.unloaded.add(tileOf(GRID, 5, 5));
    const s = newSample();
    expect(naturalSample(heights, v2, SEED, 22.5, 40.5, 22.5, s)).toBe(false);
    expect(new SolidityField(heights, v2, SEED).solidity(22.5, 40.5, 22.5)).toBeNaN();
    expect(fillChunkSamples(heights, v2, SEED, 0, 1, 0, newChunkSamples())).toBe(false);
    expect(CellBlock.forChunk(v2, 0, 1, 0)).toBeNull();
    expect(naturalSample(heights, v2, SEED, 22.5, 80, 22.5, s)).toBe(true);
  });

  it('is solid in placed blocks, open in broken ones, and natural elsewhere, interpolated as the mesh does', () => {
    const blocks = new BlockGrids();
    blocks.set(30, 40, 30, BROKEN);
    blocks.set(30, 70, 30, placedState(GRANITE));
    const f = new SolidityField(heights, vol, SEED, blocks);
    expect(f.solidity(30.5, 40.5, 30.5)).toBe(-1);
    expect(f.solidity(30.01, 40.99, 30.99)).toBe(-1);
    expect(f.solidity(30.5, 70.5, 30.5)).toBe(1);
    expect(f.solidity(31.5, 70.5, 30.5)).toBeLessThan(0);
    const s = newSample();
    f.natural(31.5, 40.5, 30.5, s);
    expect(f.voxel(31, 40, 30)).toBe(s.solidity);
    expect(f.voxel(30, 40, 30)).toBeGreaterThan(0);
    expect(f.solidity(31.5, 40.5, 30.5)).toBe(f.voxel(31, 40, 30));
    expect(f.solidity(32, 40.5, 30.5)).toBeCloseTo((f.voxel(31, 40, 30) + f.voxel(32, 40, 30)) / 2, 9);
    expect(f.naturalAt(30.5, 40.5, 30.5)).toBe(f.voxel(30, 40, 30));
  });

  it('remembers each voxel it read: a scan down one column reads every voxel once, giving the same answers', () => {
    // A mule's ground scan reads a column of points 0.2 m apart and finds the surface by halving: each point blends the
    // eight voxels round it, and the points share them. Reading the cells for each again made a step cost about 10 µs a call.
    let reads = 0;
    const counted: CellLookup = { grid: vol.grid, cell: (ci, ck, j, out) => (reads++, vol.cell(ci, ck, j, out)) };
    const f = new SolidityField(heights, counted, SEED), fresh = new SolidityField(heights, vol, SEED);
    const x = 40.37, z = 61.81, h = heights.height(x, z), seen = new Set<string>();
    for (let y = h + 1; y > h - 1; y -= 0.05) {
      const before = reads;
      expect(f.solidity(x, y, z)).toBe(fresh.solidity(x, y, z));
      const i = Math.floor(x - 0.5), j = Math.floor(y - 0.5), k = Math.floor(z - 0.5);
      let fresh8 = 0;
      for (let c = 0; c < 8; c++) {
        const key = `${i + (c & 1)},${j + ((c >> 1) & 1)},${k + ((c >> 2) & 1)}`;
        if (!seen.has(key)) fresh8++;
        seen.add(key);
      }
      // No cells read for voxels read before.
      if (fresh8 === 0) expect(reads).toBe(before);
    }
    // 2 m of points span at most four voxels high, two across each way: 16 voxels for the 40 points, each read once.
    expect(seen.size).toBeLessThanOrEqual(16);
    expect(reads).toBeLessThanOrEqual(seen.size * 27 + 40 * 3);
    // A voxel whose tiles are not loaded is not remembered: it is read again once they are.
    const v2 = new FakeVolume(heights);
    v2.unloaded.add(tileOf(GRID, 5, 5));
    const g = new SolidityField(heights, v2, SEED);
    expect(g.solidity(22.5, 40.5, 22.5)).toBeNaN();
    v2.unloaded.clear();
    expect(g.solidity(22.5, 40.5, 22.5)).toBe(fresh.solidity(22.5, 40.5, 22.5));
  });

  it('fills chunk samples exactly as point samples', () => {
    const out = newChunkSamples();
    expect(fillChunkSamples(heights, vol, SEED, 2, 1, 2, out)).toBe(true);
    const s = newSample(), r = mulberry32(11);
    for (let n = 0; n < 400; n++) {
      const lx = Math.floor(r() * N) - MARGIN, ly = Math.floor(r() * N) - MARGIN, lz = Math.floor(r() * N) - MARGIN;
      naturalSample(heights, vol, SEED, 2 * CHUNK + lx + 0.5, CHUNK + ly + 0.5, 2 * CHUNK + lz + 0.5, s);
      const i = sampleIndex(lx, ly, lz);
      expect(out.natural[i]).toBe(Math.fround(s.solidity));
      expect(out.material[i]).toBe(s.material);
      expect(out.cell[i]).toBe(s.cell);
      expect(out.ore[i]).toBe(s.ore);
      expect(out.share[i]).toBe(Math.round(s.share * 255));
    }
  });

  it('finds the ground with a ray where the mesh puts it', () => {
    const f = new SolidityField(heights, vol, SEED);
    const hit = raycastSolid(f, { x: 50.5, y: 80, z: 70.5 }, { x: 0, y: -1, z: 0 }, 40);
    expect(hit).not.toBeNull();
    expect(hit!.y).toBeCloseTo(heights.height(50.5, 70.5), 2);
    expect(raycastSolid(f, { x: 50.5, y: 80, z: 70.5 }, { x: 0, y: 1, z: 0 }, 40)).toBeNull();
  });
});
