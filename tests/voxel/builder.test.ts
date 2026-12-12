import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { TUNING as T } from '../../src/data/tuning';
import { GRANITE, REGOLITH, SANDSTONE } from '../../src/geology/materials';
import { tileOf } from '../../src/geology/volume';
import { MAX_SLOTS, buildChunkData } from '../../src/render/chunkGeometry';
import { SurfaceSampler } from '../../src/render/surfaceSampler';
import { ChunkBuilder, GroundGrid, tilesForChunk, type VoxelWorld } from '../../src/voxel/builder';
import { BROKEN, BlockGrids, placedState } from '../../src/voxel/blocks';
import { newGroundSample, type MeshData } from '../../src/voxel/mesher';
import { SolidityField, raycastSolid } from '../../src/voxel/solidity';
import { FakeVolume, GRID, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const top = (x: number, z: number) => Math.floor(heights.height(x + 0.5, z + 0.5));
const world = (vol = new FakeVolume(heights)): VoxelWorld => ({ heights, volume: vol, seed: SEED, typeId: 'moon', glint: [[1, 0.8, 0.2], [0.2, 0.6, 1]] });

describe('chunk builder', () => {
  it('names the tiles a chunk needs, margin included', () => {
    expect(tilesForChunk(GRID, 0, 1, 0)).toEqual([0]);
    expect(tilesForChunk(GRID, 1, 1, 0).sort()).toEqual([0, 1]);
  });

  it('waits for missing tiles, loads them, then meshes', async () => {
    const vol = new FakeVolume(heights);
    vol.unloaded.add(tileOf(GRID, 0, 0));
    const b = new ChunkBuilder(world(vol), new BlockGrids());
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
    const b = new ChunkBuilder(world(vol), new BlockGrids());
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
    const b = new ChunkBuilder(world(), new BlockGrids());
    expect(b.mesh('1,4,1')!.mesh).toBeNull();
    expect(b.mesh('1,0,1')!.mesh).toBeNull();
    expect(b.cached()).toBe(0);
  });

  describe('placed blocks above the surface span', () => {
    /** Area of placed-face triangles by outward normal ('+x', '-y', …), each square counted once. */
    const faces = (m: MeshData | null): Map<string, number> => {
      const out = new Map<string, number>();
      if (!m) return out;
      const p = m.positions, nr = m.normals;
      for (let t = 0; t < m.index.length; t += 3) {
        const [a, b, c] = [m.index[t], m.index[t + 1], m.index[t + 2]];
        if (m.cut[a * 4] !== 1) continue;
        const axis = [0, 1, 2].find((k) => Math.abs(nr[a * 3 + k]) > 0.9)!;
        const name = (nr[a * 3 + axis] > 0 ? '+' : '-') + 'xyz'[axis];
        const u = [0, 1, 2].map((k) => p[b * 3 + k] - p[a * 3 + k]), w = [0, 1, 2].map((k) => p[c * 3 + k] - p[a * 3 + k]);
        const area = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
        out.set(name, (out.get(name) ?? 0) + area);
      }
      return out;
    };
    const all = (keys: string[], b: ChunkBuilder) => {
      const out = new Map<string, number>();
      for (const k of keys) for (const [n, a] of faces(b.mesh(k)!.mesh)) out.set(n, (out.get(n) ?? 0) + a);
      return out;
    };
    const six = ['+x', '-x', '+y', '-y', '+z', '-z'];

    it('wants, keeps and meshes a chunk above the span that holds a placed block, with all six faces', () => {
      const blocks = new BlockGrids();
      const b = new ChunkBuilder(world(), blocks);
      // Column (1, 2) has its ground under 64 m: its span ends at chunk 1, and chunk (1, 2, 2) is air.
      expect(b.streamer.span(1, 2)!.hi).toBe(1);
      expect(b.streamer.kind(1, 2, 2)).toBe('air');
      blocks.set(40, 70, 80, placedState(GRANITE));
      const dug = blocks.columns(), dugChunks = blocks.meshKeys(), eye = { x: 40, y: 70, z: 60 };
      expect(b.streamer.kind(1, 2, 2, dugChunks)).toBe('surface');
      const w = b.streamer.wanted(eye, dug, dugChunks);
      expect(w.some((c) => c.key === '1,2,2' && c.kind === 'surface')).toBe(true);
      expect(b.streamer.keep(1, 2, 2, eye, dug, dugChunks)).toBe(true);
      // A neighbour column that only reads the grid does not build above its own span.
      expect(w.some((c) => c.key === '0,2,2')).toBe(false);
      for (const c of w) expect(b.streamer.keep(c.cx, c.cy, c.cz, eye, dug, dugChunks)).toBe(true);
      const f = faces(b.mesh('1,2,2')!.mesh);
      for (const n of six) expect(f.get(n), n).toBeCloseTo(1, 5);
    });

    it('builds the chunk above a block in the top row of the span, which owns its top face', async () => {
      const blocks = new BlockGrids();
      const b = new ChunkBuilder(world(), blocks);
      blocks.set(40, 63, 80, placedState(GRANITE));
      blocks.set(40, 62, 80, placedState(GRANITE));
      const dug = blocks.columns(), dugChunks = blocks.meshKeys();
      expect(b.streamer.wanted({ x: 40, y: 70, z: 60 }, dug, dugChunks).some((c) => c.key === '1,2,2')).toBe(true);
      expect((await b.build('1,2,2')).mesh).not.toBeNull();
      const f = all(['1,1,2', '1,2,2'], b);
      expect(f.get('+y')).toBeCloseTo(1, 5);
      expect(faces(b.mesh('1,2,2')!.mesh).get('+y')).toBeCloseTo(1, 5);
      // Air above the span beside a grid but with no block in reach stays empty, without sampling.
      expect(b.streamer.kind(0, 2, 2)).toBe('air');
      const cached = b.cached();
      expect(b.mesh('0,2,2')!.mesh).toBeNull();
      expect(b.cached()).toBe(cached);
    });
  });

  it('collides where it draws', () => {
    const blocks = new BlockGrids();
    const w = world();
    for (let x = 48; x <= 51; x++) for (let z = 48; z <= 51; z++) blocks.set(x, top(x, z), z, BROKEN);
    const field = new SolidityField(heights, w.volume, SEED, blocks);
    const m = new ChunkBuilder(w, blocks).mesh('1,1,1')!.mesh!;
    let agree = 0, smooth = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (m.cut[v * 4] === 1) continue;
      smooth++;
      const s = field.naturalAt(m.positions[v * 3], m.positions[v * 3 + 1], m.positions[v * 3 + 2]);
      if (Math.abs(s) < 0.1) agree++;
    }
    expect(agree / smooth).toBeGreaterThan(0.95);
    // Straight down into the broken square, the ray stops on the cut floor, a whole metre below the old surface.
    const hit = raycastSolid(field, { x: 49.5, y: 80, z: 49.5 }, { x: 0, y: -1, z: 0 }, 40)!;
    expect(hit.y).toBeCloseTo(top(49, 49), 3);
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

  it('gives the faces of a vehicle tunnel 1 to 5 m deep the materials of the blocks behind them', () => {
    const blocks = new BlockGrids();
    const w = world();
    // A tunnel 4 blocks wide and tall along x, its roof about 1 m under the ground.
    const y0 = Math.floor(heights.height(48, 56) - 2.5) - 2;
    for (let x = 37; x <= 60; x++) for (let y = y0; y < y0 + 4; y++) for (let z = 55; z <= 58; z++) blocks.set(x, y, z, BROKEN);
    const m = new ChunkBuilder(w, blocks).mesh('1,1,1')!.mesh!;
    const seen = new Set<number>();
    let faces = 0;
    for (let v = 0; v < m.positions.length / 3; v++) {
      if (m.cut[v * 4] !== 1) continue;
      faces++;
      // A face vertex carries one material at full weight.
      const w8 = [...m.weights0.slice(v * 4, v * 4 + 4), ...m.weights1.slice(v * 4, v * 4 + 4)];
      expect(w8.filter((x) => x === 1)).toHaveLength(1);
      seen.add(m.slots[w8.indexOf(1)]);
    }
    expect(faces).toBeGreaterThan(100);
    expect(seen.has(REGOLITH)).toBe(true);
    expect(seen.has(SANDSTONE)).toBe(true);
  });
});
