import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { TUNING as T } from '../../src/data/tuning';
import { ChunkBuilder, type VoxelWorld } from '../../src/voxel/builder';
import { BROKEN, BlockGrids } from '../../src/voxel/blocks';
import { FakeVolume, SEED, makeHeights } from '../voxel/fixtures';

// Timing budgets run on their own (npm test runs them after the main suite, one file at a time),
// so other test files competing for the CPU cannot push a chunk over its budget.
const heights = makeHeights();
const top = (x: number, z: number) => Math.floor(heights.height(x + 0.5, z + 0.5));
const world = (vol = new FakeVolume(heights)): VoxelWorld => ({ heights, volume: vol, seed: SEED, typeId: 'moon', glint: [[1, 0.8, 0.2], [0.2, 0.6, 1]] });

describe('re-mesh budget', () => {
  it('re-meshes one chunk after a broken block in under 5 ms (warm)', () => {
    const blocks = new BlockGrids();
    const b = new ChunkBuilder(world(), blocks);
    // The budget is for a long-running worker, which is warm: run every path (a few broken blocks) until the JIT settles.
    for (const [x, z] of [[40, 40], [50, 52], [44, 58]]) blocks.set(x, top(x, z), z, BROKEN);
    for (let n = 0; n < 40; n++) b.mesh('1,1,1');
    blocks.clear();
    const r = mulberry32(2), times: number[] = [];
    for (let n = 0; n < 15; n++) {
      const x = 36 + Math.floor(r() * 24), z = 36 + Math.floor(r() * 24);
      blocks.set(x, top(x, z), z, BROKEN);
      // Best of three, so a stray pause (garbage collection, the OS) does not count against the chunk.
      times.push(Math.min(b.mesh('1,1,1')!.ms, b.mesh('1,1,1')!.ms, b.mesh('1,1,1')!.ms));
    }
    times.sort((p, q) => p - q);
    expect(times[7]).toBeLessThan(T.voxel.remeshMs);
  });
});
