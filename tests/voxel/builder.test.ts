import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { TUNING as T } from '../../src/data/tuning';
import { GRANITE, REGOLITH, SANDSTONE } from '../../src/geology/materials';
import { tileOf } from '../../src/geology/volume';
import { MAX_SLOTS, buildChunkData } from '../../src/render/chunkGeometry';
import { SurfaceSampler } from '../../src/render/surfaceSampler';
import { ChunkBuilder, GroundGrid, tilesForChunk, type VoxelWorld } from '../../src/voxel/builder';
import { DigGrids } from '../../src/voxel/digGrid';
import { newGroundSample } from '../../src/voxel/mesher';
import { SolidityField, raycastSolid } from '../../src/voxel/solidity';
import { applyCut, laserCut, vehicleCut } from '../../src/voxel/tools';
import { FakeVolume, GRID, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const world = (vol = new FakeVolume(heights)): VoxelWorld => ({ heights, volume: vol, seed: SEED, typeId: 'moon', glint: [[1, 0.8, 0.2], [0.2, 0.6, 1]] });

describe('chunk builder', () => {
  it('names the tiles a chunk needs, margin included', () => {
    expect(tilesForChunk(GRID, 0, 1, 0)).toEqual([0]);
    expect(tilesForChunk(GRID, 1, 1, 0).sort()).toEqual([0, 1]);
  });

  it('waits for missing tiles, loads them, then meshes', async () => {
    const vol = new FakeVolume(heights);
    vol.unloaded.add(tileOf(GRID, 0, 0));
    const b = new ChunkBuilder(world(vol), new DigGrids());
    expect(b.mesh('0,1,0')).toBeUndefined();
    const built = await b.build('0,1,0');
    expect(vol.loads).toEqual([[0]]);
    expect(built.mesh).not.toBeNull();
    expect(b.cached()).toBe(1);
    b.drop('0,1,0');
    expect(b.cached()).toBe(0);
  });

  it('loads every tile a chunk needs, so loading one cannot push out another, and waits when one is gone', async () => {
    // A reader that keeps only 4 tiles, dropping the one loaded longest ago, as VolumeReader does.
    class EvictingVolume extends FakeVolume {
      private order: number[] = [];
      constructor() {
        super(heights);
        for (let t = 0; t < 16; t++) this.unloaded.add(t);
      }
      override async load(tiles: number[]): Promise<void> {
        await super.load(tiles);
        for (const t of tiles) this.order = [...this.order.filter((o) => o !== t), t];
        while (this.order.length > 4) this.unloaded.add(this.order.shift()!);
      }
    }
    const vol = new EvictingVolume();
    const b = new ChunkBuilder(world(vol), new DigGrids());
    const need = tilesForChunk(GRID, 1, 1, 1).sort();
    expect(need).toEqual([0, 1, 4, 5]);
    expect((await b.build('1,1,1')).mesh).not.toBeNull();
    expect(b.cached()).toBe(1);
    // Another chunk's tile pushes out the oldest of these: the cached chunk waits rather than meshing.
    await vol.load([10]);
    expect(b.mesh('1,1,1')).toBeUndefined();
    // Building loads all four again, so loading the missing one does not push out another.
    expect((await b.build('1,1,1')).mesh).not.toBeNull();
    expect(need.every((t) => vol.isLoaded(t))).toBe(true);
  });

  it('returns no mesh for air and buried rock without sampling', () => {
    const b = new ChunkBuilder(world(), new DigGrids());
    expect(b.mesh('1,4,1')!.mesh).toBeNull();
    expect(b.mesh('1,0,1')!.mesh).toBeNull();
    expect(b.cached()).toBe(0);
  });

  it('collides where it draws', () => {
    const digs = new DigGrids();
    const w = world();
    const field = new SolidityField(heights, w.volume, SEED, digs);
    applyCut(laserCut({ x: 50, y: heights.height(50, 50), z: 50 }, 2), field, digs, 2);
    const m = new ChunkBuilder(w, digs).mesh('1,1,1')!.mesh!;
    let agree = 0;
    const count = m.positions.length / 3;
    for (let v = 0; v < count; v++) {
      const s = field.solidity(m.positions[v * 3], m.positions[v * 3 + 1], m.positions[v * 3 + 2]);
      if (Math.abs(s) < 0.1) agree++;
    }
    expect(agree / count).toBeGreaterThan(0.95);
    const hit = raycastSolid(field, { x: 40.5, y: 80, z: 40.5 }, { x: 0, y: -1, z: 0 }, 40)!;
    expect(Math.abs(field.solidity(hit.x, hit.y, hit.z))).toBeLessThan(0.02);
  });

  it('re-meshes one chunk after a carve in under 5 ms (warm)', () => {
    const digs = new DigGrids();
    const w = world();
    const b = new ChunkBuilder(w, digs);
    // The budget is for a long-running worker, which is warm: let the JIT settle first.
    for (let n = 0; n < 20; n++) b.mesh('1,1,1');
    const field = new SolidityField(heights, w.volume, SEED, digs);
    const r = mulberry32(2), times: number[] = [];
    for (let n = 0; n < 15; n++) {
      const x = 36 + r() * 24, z = 36 + r() * 24;
      applyCut(laserCut({ x, y: heights.height(x, z), z }, 2), field, digs, 2);
      times.push(b.mesh('1,1,1')!.ms);
    }
    times.sort((p, q) => p - q);
    expect(times[7]).toBeLessThan(T.voxel.remeshMs);
  });
});

describe('undug ground look', () => {
  it('matches the height-grid tiles at their vertices', () => {
    const vol = new FakeVolume(heights);
    const data = buildChunkData(heights, new SurfaceSampler(vol), 'moon', 0, 0, 1, 100);
    const g = new GroundGrid(heights, vol, 'moon');
    const gs = newGroundSample();
    const per = 101;
    // Edge vertices of a height chunk sit exactly on height nodes (interior ones are jittered).
    for (const v of [0, 1, 37, 100, per * 50, per * 100 + 3]) {
      const x = data.positions[v * 3], z = data.positions[v * 3 + 2];
      g.at(x, z, gs);
      const bySlot = new Array<number>(MAX_SLOTS).fill(0);
      gs.mats.forEach((m, i) => {
        const slot = data.slots.indexOf(m);
        expect(slot).toBeGreaterThanOrEqual(0);
        bySlot[slot] += gs.weights[i];
      });
      for (let s = 0; s < MAX_SLOTS; s++) expect(bySlot[s]).toBeCloseTo((s < 4 ? data.weights0 : data.weights1)[v * 4 + (s % 4)], 5);
      for (let c = 0; c < 4; c++) expect(gs.under[c]).toBeCloseTo(data.under[v * 4 + c], 5);
    }
  });
});

describe('bare rock look', () => {
  it('draws the boundary between two cells as a wavy, soft line, not the cell plane', () => {
    const g = new GroundGrid(heights, new FakeVolume(heights), 'moon');
    const gs = newGroundSample();
    const switches: number[] = [];
    // Sandstone over granite: the cells change 16 m under each column's ground, on 4 m cell planes.
    for (let x = 180.5; x < 250; x += 3.1) {
      const z = 200.5, top = heights.height(x, z) - 12; // below the reach of the regolith cells (4 m deep) through the blend and the warp
      let y = top;
      for (; y > top - 24; y -= 0.1) {
        expect(g.rock(x, y, z, gs)).toBe(true);
        for (const m of gs.mats) expect([SANDSTONE, GRANITE]).toContain(m);
        const granite = gs.mats.indexOf(GRANITE);
        if (granite >= 0 && gs.weights[granite] > 0.5) break;
      }
      switches.push(y);
    }
    expect(Math.max(...switches) - Math.min(...switches)).toBeGreaterThan(1.5);
    // Soft: somewhere between the two the look is a mix, not a jump.
    const z = 200.5, x = 200.5;
    let mixed = 0;
    for (let y = heights.height(x, z) - 30; y < heights.height(x, z) - 8; y += 0.25) {
      g.rock(x, y, z, gs);
      if (gs.mats.length > 1) mixed++;
    }
    expect(mixed).toBeGreaterThan(4);
  });
});

describe('bare rock look honesty', () => {
  it('shows only the rock that is near: a cell look reaches at most about rockWarp + 1 m past it', () => {
    const vol = new FakeVolume(heights);
    const g = new GroundGrid(heights, vol, 'moon');
    const gs = newGroundSample();
    const cell = new Uint8Array(3);
    // Distance from a point to the nearest cell (within two cells) whose material is not sandstone.
    const toOther = (x: number, y: number, z: number): number => {
      const c = GRID.cell, ci = Math.floor(x / c), ck = Math.floor(z / c), j = Math.floor((GRID.yTop - y) / c);
      let best = Infinity;
      for (let dk = -2; dk <= 2; dk++)
        for (let di = -2; di <= 2; di++)
          for (let dj = -3; dj <= 3; dj++) {
            vol.cell(ci + di, ck + dk, j + dj, cell);
            if (cell[0] === SANDSTONE) continue;
            const x0 = (ci + di) * c, z0 = (ck + dk) * c, y1 = GRID.yTop - (j + dj) * c;
            const d = Math.hypot(Math.max(x0 - x, 0, x - x0 - c), Math.max(y1 - c - y, 0, y - y1), Math.max(z0 - z, 0, z - z0 - c));
            best = Math.min(best, d);
          }
      return best;
    };
    let near = 0;
    for (let x = 140.3; x < 250; x += 0.7)
      for (const depth of [7, 8, 9, 10, 11, 12]) {
        const z = 30.7 + x * 0.21, y = heights.height(x, z) - depth, d = toOther(x, y, z);
        if (d < 2.7 || d === Infinity) continue; // rockWarp 1.5 + 0.8 sharpened reach, with a margin
        if (d < 5) near++;
        expect(g.rock(x, y, z, gs)).toBe(true);
        expect(gs.mats).toEqual([SANDSTONE]);
      }
    expect(near).toBeGreaterThan(50);
  });
});

describe('bare rock look near the surface', () => {
  it('finds rock at every point below the ground, in cells labelled air as naturalSample does', () => {
    const g = new GroundGrid(heights, new FakeVolume(heights), 'moon');
    const gs = newGroundSample();
    for (let x = 20.3; x < 240; x += 1.7)
      for (const d of [0.05, 0.3, 0.8, 1.5, 2.5, 3.5]) {
        const z = 100.7 + x * 0.37, y = heights.height(x, z) - d;
        expect(g.rock(x, y, z, gs)).toBe(true);
        expect(gs.mats.every((m) => m !== 0)).toBe(true);
      }
  });

  it('gives every vertex of a vehicle tunnel 1 to 5 m deep a warped rock look over two materials, never the corner fallback', () => {
    const digs = new DigGrids();
    const w = world();
    const field = new SolidityField(heights, w.volume, SEED, digs);
    const y = heights.height(48, 56) - 3;
    applyCut(vehicleCut({ x: 36, y, z: 56 }, { x: 60, y, z: 56 }, 5), field, digs, 2);
    const m = new ChunkBuilder(w, digs).mesh('1,1,1')!.mesh!;
    const g = new GroundGrid(heights, new FakeVolume(heights), 'moon');
    const gs = newGroundSample();
    let checked = 0;
    const seen = new Set<number>();
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (m.cut[v * 4] <= 0 && m.cut[v * 4 + 1] <= 0) continue;
      checked++;
      // The mesher takes the corner fallback exactly when rock() finds nothing.
      expect(g.rock(m.positions[v * 3], m.positions[v * 3 + 1], m.positions[v * 3 + 2], gs)).toBe(true);
      for (const mat of gs.mats) seen.add(mat);
    }
    expect(checked).toBeGreaterThan(100);
    expect(seen.has(REGOLITH)).toBe(true);
    expect(seen.has(SANDSTONE)).toBe(true);
  });
});
