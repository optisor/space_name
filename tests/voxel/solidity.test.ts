import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { AIR } from '../../src/geology/materials';
import { tileOf } from '../../src/geology/volume';
import { blendCells, isOpen, oreShare } from '../../src/voxel/detail';
import {
  CHUNK, CellBlock, N, SolidityField, fillChunkSamples, naturalSample, newChunkSamples, newSample, raycastSolid, sampleIndex,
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

const std = (v: number[]) => {
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length);
};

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
    const plain: number[] = [], broken: number[] = [];
    for (const y of [33.5, 37.5])
      for (let z = 80.2; z < 96; z += 0.3) {
        plain.push(80 - crossing(74, 80, y, z));
        // x = 96 is still the granite cell, so the scan runs on into the void.
        broken.push(Math.max(0, crossing(102, 95.5, y, z) - 96));
      }
    expect(broken.every((d) => d >= 0 && d <= 4)).toBe(true);
    expect(std(broken)).toBeGreaterThan(std(plain));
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

  it('subtracts digging and interpolates between voxel centres as the mesh does', () => {
    const digs = { removal: (ix: number, iy: number, iz: number) => (iy === 40 && iz === 30 ? (ix === 30 ? 255 : ix === 31 ? 128 : 0) : 0) };
    const f = new SolidityField(heights, vol, SEED, digs);
    expect(f.voxel(30, 40, 30)).toBe(-1);
    const s = newSample();
    f.natural(31.5, 40.5, 30.5, s);
    expect(f.voxel(31, 40, 30)).toBeCloseTo(Math.max(-1, s.solidity - 256 / 255), 9);
    expect(f.solidity(30.5, 40.5, 30.5)).toBe(f.voxel(30, 40, 30));
    expect(f.solidity(31, 40.5, 30.5)).toBeCloseTo((f.voxel(30, 40, 30) + f.voxel(31, 40, 30)) / 2, 9);
  });

  it('fills chunk samples exactly as point samples', () => {
    const out = newChunkSamples();
    expect(fillChunkSamples(heights, vol, SEED, 2, 1, 2, out)).toBe(true);
    const s = newSample(), r = mulberry32(11);
    for (let n = 0; n < 400; n++) {
      const lx = Math.floor(r() * N) - 1, ly = Math.floor(r() * N) - 1, lz = Math.floor(r() * N) - 1;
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
