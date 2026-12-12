import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { GRANITE } from '../../src/geology/materials';
import {
  BLOCK_FORMAT, BROKEN, BlockGrids, GRID_BYTES, UNTOUCHED, blockIndex, chunkKey, compressGrid, decodeChunk, decompressGrid, encodeChunk, meshesUsing,
  parseChunkKey, placedMaterial, placedState,
} from '../../src/voxel/blocks';
import { firstDiff } from '../helpers';

describe('block-state grids', () => {
  it('names chunks by key, negative ones too', () => {
    expect(chunkKey(-1, 0, 3)).toBe('-1,0,3');
    expect(parseChunkKey('-1,0,3')).toEqual([-1, 0, 3]);
    for (const bad of ['1,2', '1,,2', ' 1,2,3', '1.0,2,3', '1,2,3,4', '']) expect(() => parseChunkKey(bad)).toThrow(/chunk key/);
  });

  it('sets and gets one state byte per block, across chunk edges', () => {
    const b = new BlockGrids();
    expect(b.state(-1, 5, 40)).toBe(UNTOUCHED);
    expect(b.set(-1, 5, 40, BROKEN)).toBe(true);
    expect(b.set(-1, 5, 40, BROKEN)).toBe(false);
    expect(b.state(-1, 5, 40)).toBe(BROKEN);
    expect(b.keys()).toEqual(['-1,0,1']);
    expect(b.chunk('-1,0,1')![blockIndex(31, 5, 8)]).toBe(BROKEN);
    expect(b.state(0, 5, 40)).toBe(UNTOUCHED);
    expect([...b.changedColumns()]).toEqual(['-1,1']);
    // Local x = 31: the +x neighbour column draws the block's +x face.
    expect([...b.columns()].sort()).toEqual(['-1,1', '0,1']);
    expect(b.meshKeys().size).toBe(27);
    expect(() => b.put('0,0,0', new Uint8Array(3))).toThrow(/32768/);
    expect(() => b.set(0, 0, 0, 256)).toThrow(/state/);
  });

  it('names the + side neighbour columns whose meshes draw a changed block\'s faces', () => {
    const cols = (...at: [number, number, number, number][]) => {
      const b = new BlockGrids();
      for (const [x, y, z, s] of at) b.set(x, y, z, s);
      const out = [...b.columns()].sort();
      // Every column named holds a chunk that reads the grids.
      const mesh = new Set([...b.meshKeys()].map((k) => { const [cx, , cz] = parseChunkKey(k); return `${cx},${cz}`; }));
      for (const c of out) expect(mesh.has(c)).toBe(true);
      return out;
    };
    expect(cols([40, 40, 40, BROKEN])).toEqual(['1,1']);
    // Broken at x = 62..63: the wall at x = 64 belongs to column 2.
    expect(cols([62, 40, 40, BROKEN], [63, 40, 40, BROKEN])).toEqual(['1,1', '2,1']);
    expect(cols([40, 40, 63, placedState(GRANITE)])).toEqual(['1,1', '1,2']);
    expect(cols([63, 40, 63, BROKEN])).toEqual(['1,1', '1,2', '2,1']);
    // Local 0 needs nothing more: its − side face is its own chunk's.
    expect(cols([32, 40, 32, BROKEN])).toEqual(['1,1']);
    expect(cols([-1, 3, -1, BROKEN])).toEqual(['-1,-1', '-1,0', '0,-1']);
  });

  it('keeps placed materials, and drops a grid that is all untouched again', () => {
    const b = new BlockGrids();
    b.set(3, 4, 5, placedState(GRANITE));
    expect(placedMaterial(b.state(3, 4, 5))).toBe(GRANITE);
    expect(placedMaterial(BROKEN)).toBe(0);
    b.set(3, 4, 5, UNTOUCHED);
    expect(b.size).toBe(0);
  });

  it('compresses grids without loss', () => {
    const r = mulberry32(5);
    const sparse = new Uint8Array(GRID_BYTES);
    for (let i = 0; i < 2000; i++) sparse[Math.floor(r() * GRID_BYTES)] = 1 + Math.floor(r() * 255);
    for (const g of [new Uint8Array(GRID_BYTES), new Uint8Array(GRID_BYTES).fill(1), sparse]) expect(firstDiff(decompressGrid(compressGrid(g)), g)).toBe(-1);
    expect(compressGrid(new Uint8Array(GRID_BYTES)).length).toBeLessThanOrEqual(256);
    expect(() => decompressGrid(new Uint8Array([0, 255]))).toThrow(/corrupt/);
    expect(() => decompressGrid(new Uint8Array([0]))).toThrow(/corrupt/);
  });

  it('encodes a grid with its format byte and refuses the smooth-carving format', () => {
    const g = new Uint8Array(GRID_BYTES);
    g[7] = BROKEN;
    g[9] = placedState(GRANITE);
    const bytes = encodeChunk(g);
    expect(bytes[0]).toBe(BLOCK_FORMAT);
    expect(firstDiff(decodeChunk(bytes), g)).toBe(-1);
    // Format 1 was a smooth-carving dig grid: removal and tool bytes.
    expect(() => decodeChunk(new Uint8Array([1, 0, 0, 0, 0]))).toThrow(/format/);
  });

  it('lists every chunk mesh that reads a block, four blocks into each neighbour', () => {
    const s = new Set<string>();
    meshesUsing(10, 40, 70, s);
    expect([...s]).toEqual(['0,1,2']);
    s.clear();
    meshesUsing(35, 40, 70, s);
    expect([...s].sort()).toEqual(['0,1,2', '1,1,2']);
    s.clear();
    meshesUsing(28, 40, 70, s);
    expect([...s].sort()).toEqual(['0,1,2', '1,1,2']);
    s.clear();
    meshesUsing(27, 36, 64, s);
    expect([...s].sort()).toEqual(['0,1,1', '0,1,2']);
  });
});
