import { describe, expect, it } from 'vitest';
import { GRANITE } from '../../src/geology/materials';
import { aimBlock } from '../../src/voxel/aim';
import { BROKEN, BlockGrids, placedState } from '../../src/voxel/blocks';
import { SolidityField } from '../../src/voxel/solidity';
import { FakeVolume, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const vol = new FakeVolume(heights);
const top = (x: number, z: number) => Math.floor(heights.height(x + 0.5, z + 0.5));
const DOWN = { x: 0, y: -1, z: 0 };

describe('aim', () => {
  it('hits the ground block below and its top face', () => {
    const f = new SolidityField(heights, vol, SEED);
    const h = heights.height(30.5, 30.5);
    const a = aimBlock(f, { x: 30.5, y: h + 3, z: 30.5 }, DOWN)!;
    expect(a.block).toEqual({ x: 30, y: Math.floor(h), z: 30 });
    expect(a.normal).toEqual({ x: 0, y: 1, z: 0 });
    expect(a.place).toEqual({ x: 30, y: Math.floor(h) + 1, z: 30 });
    expect(a.dist).toBeCloseTo(3, 2);
  });

  it('reaches only blockDig.reach', () => {
    const f = new SolidityField(heights, vol, SEED);
    const h = heights.height(30.5, 30.5);
    expect(aimBlock(f, { x: 30.5, y: h + 8, z: 30.5 }, DOWN)).toBeNull();
    expect(aimBlock(f, { x: 30.5, y: h + 8, z: 30.5 }, DOWN, 9)).not.toBeNull();
  });

  it('hits a cut face side on, and the block behind it', () => {
    const blocks = new BlockGrids(), y = top(30, 30) - 1;
    for (let x = 28; x <= 31; x++) blocks.set(x, y, 30, BROKEN);
    const f = new SolidityField(heights, vol, SEED, blocks);
    const a = aimBlock(f, { x: 28.2, y: y + 0.5, z: 30.5 }, { x: 1, y: 0, z: 0 })!;
    expect(a.block).toEqual({ x: 32, y, z: 30 });
    expect(a.normal).toEqual({ x: -1, y: 0, z: 0 });
    expect(a.place).toEqual({ x: 31, y, z: 30 });
    expect(a.point.x).toBeCloseTo(32, 3);
  });

  it('hits a placed block in the air on the face it looks at', () => {
    const blocks = new BlockGrids(), y = top(30, 30) + 3;
    blocks.set(30, y, 30, placedState(GRANITE));
    const f = new SolidityField(heights, vol, SEED, blocks);
    const a = aimBlock(f, { x: 30.5, y: y + 0.5, z: 26 }, { x: 0, y: 0, z: 1 })!;
    expect(a.block).toEqual({ x: 30, y, z: 30 });
    expect(a.normal).toEqual({ x: 0, y: 0, z: -1 });
    expect(a.place).toEqual({ x: 30, y, z: 29 });
  });
});

describe('aim, grazing rays', () => {
  it('a shallow ray that skims the wall of a cut still stops on the wall it meets, not past it', () => {
    const blocks = new BlockGrids(), y = top(30, 30) - 1;
    for (let x = 28; x <= 31; x++) blocks.set(x, y, 30, BROKEN);
    const f = new SolidityField(heights, vol, SEED, blocks);
    const a = aimBlock(f, { x: 28.2, y: y + 0.5, z: 30.9 }, { x: 0.99875, y: 0, z: 0.05 })!;
    expect(a.block).toEqual({ x: 30, y, z: 31 });
    expect(a.normal).toEqual({ x: 0, y: 0, z: -1 });
    expect(a.place).toEqual({ x: 30, y, z: 30 });
  });
});
