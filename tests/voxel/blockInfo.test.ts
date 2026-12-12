import { describe, expect, it } from 'vitest';
import { GAS, GRANITE, MATERIALS, REGOLITH, SANDSTONE, oreGrade, oreSlot } from '../../src/geology/materials';
import { BROKEN, BlockGrids, placedState } from '../../src/voxel/blocks';
import { NEIGHBOURS, blockInfo, cubeHasGround, namingSample, naturalBlock } from '../../src/voxel/blockInfo';
import { SolidityField } from '../../src/voxel/solidity';
import { FakeVolume, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const vol = new FakeVolume(heights);
const field = new SolidityField(heights, vol, SEED);
const top = (x: number, z: number) => Math.floor(heights.height(x + 0.5, z + 0.5));

describe('block info', () => {
  it('lists neighbours nearest first', () => {
    expect(NEIGHBOURS).toHaveLength(26);
    const d = NEIGHBOURS.map(([x, y, z]) => x * x + y * y + z * z);
    expect(d.slice(0, 6).every((v) => v === 1)).toBe(true);
    expect(d.slice(6, 18).every((v) => v === 2)).toBe(true);
    expect(d.slice(18).every((v) => v === 3)).toBe(true);
  });

  it('finds ground anywhere inside a cube from its 27 samples', () => {
    const s = new Array<number>(27).fill(-1);
    expect(cubeHasGround(s)).toBe(false);
    // Only a corner neighbour solid: the cube's corner is the mean of 8 samples, still not above zero.
    s[26] = 1;
    expect(cubeHasGround(s)).toBe(false);
    // A face neighbour at +0.5 with the centre at -0.4: the face centre is their mean, 0.05, above zero.
    s.fill(-1);
    s[14] = 0.5;
    s[13] = -0.4;
    expect(cubeHasGround(s)).toBe(true);
  });

  it('names a surface block, and the air above it is no block', () => {
    const x = 30, z = 30, y = top(x, z);
    const b = naturalBlock(field, x, y, z)!;
    expect(b.exists).toBe(true);
    expect(b.material).toBe(REGOLITH);
    expect(b.hardness).toBe(MATERIALS[REGOLITH].hardness);
    expect(naturalBlock(field, x, y + 3, z)!.exists).toBe(false);
  });

  it('names a cave wall block by its nearest solid sample, and marks fractured rock', () => {
    // The void cave spans x, z 80–96 and y 32–40; fractured granite lies at x 96–104 beside it.
    const wall = naturalBlock(field, 96, 36, 88)!;
    expect(wall.exists).toBe(true);
    expect(wall.material).toBe(GRANITE);
    expect(wall.fractured).toBe(true);
    expect(naturalBlock(field, 88, 36, 88)!.exists).toBe(false);
  });

  it('names an open-centre block by the first solid neighbour in NEIGHBOURS order', () => {
    const at = (dx: number, dy: number, dz: number) => (dz + 1) * 9 + (dy + 1) * 3 + (dx + 1);
    const solid = new Set([at(1, 1, 1), at(0, 1, 0), at(1, 0, 1)]);
    const k = namingSample((i) => (solid.has(i) ? 1 : -1), (i) => i + 100);
    expect(k).toBe(at(0, 1, 0));
    expect(namingSample(() => -1, () => 5)).toBe(-1);
    expect(namingSample((i) => (i === 13 ? 1 : -1), () => 5)).toBe(13);
  });

  it('carries an ore block\'s ore byte and share', () => {
    const b = naturalBlock(field, 162, 50, 162)!;
    expect(b.material).toBe(SANDSTONE);
    expect(oreSlot(b.ore)).toBe(1);
    expect(oreGrade(b.ore)).toBe(12);
    expect(b.share).toBeGreaterThanOrEqual(0);
    expect(b.share).toBeLessThanOrEqual(1);
  });

  it('marks a block beside a gas pocket as a hazard', () => {
    // Gas cells at x, z 120–128, y 36–40: the sandstone block just above them touches gas through its bottom face.
    expect(naturalBlock(field, 122, 40, 122)!.hazard).toBe(GAS);
    expect(naturalBlock(field, 122, 45, 122)!.hazard).toBe(0);
  });

  it('reads block states over the natural ground', () => {
    const blocks = new BlockGrids();
    const y = top(30, 30);
    blocks.set(30, y, 30, BROKEN);
    blocks.set(30, y + 3, 30, placedState(GRANITE));
    expect(blockInfo(field, blocks, 30, y, 30)!.exists).toBe(false);
    const placed = blockInfo(field, blocks, 30, y + 3, 30)!;
    expect(placed).toMatchObject({ exists: true, placed: true, material: GRANITE, ore: 0, hardness: MATERIALS[GRANITE].hardness });
    expect(blockInfo(field, blocks, 31, y, 30)!.material).toBe(REGOLITH);
  });

  it('waits for tiles that are not loaded', () => {
    const v2 = new FakeVolume(heights);
    v2.unloaded.add(0);
    expect(naturalBlock(new SolidityField(heights, v2, SEED), 10, 50, 10)).toBeNull();
  });
});
