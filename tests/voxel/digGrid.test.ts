import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import {
  DigGrids, GRID_BYTES, TOOL_CODE, chunkKey, compressGrid, decodeChunk, decompressGrid, encodeChunk, meshesUsing, newDigChunk, parseChunkKey, voxelIndex,
} from '../../src/voxel/digGrid';
import { firstDiff } from '../helpers';

describe('dig grids', () => {
  it('names chunks by key, negative ones too', () => {
    expect(chunkKey(-1, 0, 3)).toBe('-1,0,3');
    expect(parseChunkKey('-1,0,3')).toEqual([-1, 0, 3]);
    expect(() => parseChunkKey('1,2')).toThrow(/chunk key/);
    for (const bad of ['1,,2', ' 1,2,3', '1.0,2,3', '1,2,3,4', '']) expect(() => parseChunkKey(bad)).toThrow(/chunk key/);
  });

  it('raises removal per voxel, across chunk edges', () => {
    const d = new DigGrids();
    expect(d.removal(-1, 5, 40)).toBe(0);
    expect(d.raise(-1, 5, 40, 200, TOOL_CODE.laser)).toBe(true);
    expect(d.raise(-1, 5, 40, 100, TOOL_CODE.charge)).toBe(false);
    expect(d.removal(-1, 5, 40)).toBe(200);
    expect(d.tool(-1, 5, 40)).toBe(TOOL_CODE.laser);
    expect(d.keys()).toEqual(['-1,0,1']);
    expect(d.chunk('-1,0,1')!.removal[voxelIndex(31, 5, 8)]).toBe(200);
    expect(d.removal(0, 5, 40)).toBe(0);
    expect([...d.columns()]).toEqual(['-1,1']);
    expect(() => d.put('0,0,0', { removal: new Uint8Array(3), tool: new Uint8Array(3) })).toThrow(/32768/);
  });

  it('compresses grids without loss', () => {
    const r = mulberry32(5);
    const sparse = new Uint8Array(GRID_BYTES);
    for (let i = 0; i < 2000; i++) sparse[Math.floor(r() * GRID_BYTES)] = 1 + Math.floor(r() * 255);
    for (const g of [new Uint8Array(GRID_BYTES), new Uint8Array(GRID_BYTES).fill(255), sparse]) expect(firstDiff(decompressGrid(compressGrid(g)), g)).toBe(-1);
    expect(compressGrid(new Uint8Array(GRID_BYTES)).length).toBeLessThanOrEqual(256);
    expect(() => decompressGrid(new Uint8Array([0, 255]))).toThrow(/corrupt/);
    expect(() => decompressGrid(new Uint8Array([0]))).toThrow(/corrupt/);
  });

  it('encodes a whole chunk, removal and tool marks', () => {
    const c = newDigChunk();
    c.removal[7] = 9;
    c.tool[7] = TOOL_CODE.charge;
    const back = decodeChunk(encodeChunk(c));
    expect(firstDiff(back.removal, c.removal)).toBe(-1);
    expect(firstDiff(back.tool, c.tool)).toBe(-1);
    expect(() => decodeChunk(new Uint8Array([9, 0, 0, 0, 0]))).toThrow(/format/);
  });

  it('lists every chunk mesh that reads a voxel', () => {
    const s = new Set<string>();
    meshesUsing(5, 40, 70, s);
    expect([...s]).toEqual(['0,1,2']);
    s.clear();
    meshesUsing(32, 40, 70, s);
    expect([...s].sort()).toEqual(['0,1,2', '1,1,2']);
    s.clear();
    meshesUsing(31, 63, 64, s);
    expect(s.size).toBe(8);
  });
});
