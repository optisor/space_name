import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { GAS, GRANITE, REGOLITH, SANDSTONE } from '../../src/geology/materials';
import { BROKEN, BlockGrids, UNTOUCHED, placedState } from '../../src/voxel/blocks';
import { naturalBlock } from '../../src/voxel/blockInfo';
import { breakTime } from '../../src/voxel/breaking';
import { SolidityField } from '../../src/voxel/solidity';
import {
  blockKey, blockTonnes, borerLayer, breakBlocks, chargeBlocks, chargeKeeps, mergeReports, patternTime, placeBlock, vehicleSlice,
} from '../../src/voxel/tools';
import { FakeVolume, GRID, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const vol = new FakeVolume(heights);
const field = new SolidityField(heights, vol, SEED);
const top = (x: number, z: number) => Math.floor(heights.height(x + 0.5, z + 0.5));
const keys = (ps: { x: number; y: number; z: number }[]) => ps.map(blockKey).sort();

describe('tool patterns', () => {
  it('charge breaks the blocks whose centres are in a sphere 2 to 4 blocks across', () => {
    const at = { x: 10, y: 20, z: 30 };
    expect(chargeBlocks(at, 2)).toHaveLength(7);
    expect(chargeBlocks(at, 3)).toHaveLength(19);
    expect(chargeBlocks(at, 4)).toHaveLength(33);
    expect(chargeBlocks(at, 9)).toHaveLength(33);
    expect(chargeBlocks(at, 1)).toHaveLength(7);
    expect(keys(chargeBlocks(at, 2))).toEqual(keys([at, { x: 9, y: 20, z: 30 }, { x: 11, y: 20, z: 30 }, { x: 10, y: 19, z: 30 }, { x: 10, y: 21, z: 30 }, { x: 10, y: 20, z: 29 }, { x: 10, y: 20, z: 31 }]));
  });

  it('borer breaks a 3 x 3 layer round its column', () => {
    const l = borerLayer(5, -2, 40);
    expect(l).toHaveLength(9);
    expect(new Set(l.map((p) => p.x))).toEqual(new Set([4, 5, 6]));
    expect(new Set(l.map((p) => p.z))).toEqual(new Set([-3, -2, -1]));
    expect(l.every((p) => p.y === 40)).toBe(true);
  });

  it('vehicle breaks a 4 x 4 slice ahead of the eye along the axis it faces', () => {
    const s = vehicleSlice({ x: 10.5, y: 61.3, z: 20.5 }, { x: 0.9, y: -0.1, z: 0.3 }, 1);
    expect(s).toHaveLength(16);
    expect(s.every((p) => p.x === 11)).toBe(true);
    expect(new Set(s.map((p) => p.y))).toEqual(new Set([59, 60, 61, 62]));
    expect(new Set(s.map((p) => p.z))).toEqual(new Set([19, 20, 21, 22]));
    const back = vehicleSlice({ x: 10.5, y: 61.3, z: 20.5 }, { x: 0.1, y: 0, z: -1 }, 2);
    expect(back.every((p) => p.z === 18)).toBe(true);
    expect(new Set(back.map((p) => p.x))).toEqual(new Set([9, 10, 11, 12]));
  });

  it('times a pattern by its hardest block, waits for tiles, and stops at rock too hard', () => {
    const soft = naturalBlock(field, 30, top(30, 30), 30)!;
    const hard = { ...soft, material: GRANITE, hardness: 4 };
    const air = { ...soft, exists: false, hardness: 0 };
    expect(patternTime([soft, air], 2)).toBeCloseTo(breakTime(1, 2, false), 12);
    expect(patternTime([soft, hard], 5)).toBeCloseTo(breakTime(4, 5, false), 12);
    expect(patternTime([soft, hard], 2)).toBe(Infinity);
    expect(patternTime([soft, hard], 2, true)).toBeCloseTo(breakTime(1, 2, false), 12);
    expect(patternTime([air], 2)).toBe(0);
    expect(patternTime([soft, null], 2)).toBeNull();
  });

  it('loses half of a charge blast\'s drops, the same ones every time', () => {
    let kept = 0;
    for (let x = 0; x < 40; x++) for (let z = 0; z < 50; z++) if (chargeKeeps(x, 7, z)) kept++;
    expect(kept / 2000).toBeGreaterThan(0.45);
    expect(kept / 2000).toBeLessThan(0.55);
    expect(chargeKeeps(3, 4, 5)).toBe(chargeKeeps(3, 4, 5));
    expect(T.blockDig.chargeDropShare).toBe(0.5);
  });
});

describe('breaking blocks', () => {
  it('breaks a surface block and reports it', () => {
    const grids = new BlockGrids(), y = top(30, 30);
    const { report, broken } = breakBlocks('laser', 1, [{ x: 30, y, z: 30 }, { x: 30, y: y + 4, z: 30 }], field, grids, 2);
    expect(grids.state(30, y, 30)).toBe(BROKEN);
    expect(report.removed).toEqual({ [REGOLITH]: 1 });
    expect(report.changed).toEqual(['0,1,0']);
    expect(report.remesh).toContain('0,1,0');
    expect(broken).toEqual([{ x: 30, y, z: 30, material: REGOLITH, ore: 0, tonnes: 0, drops: true }]);
  });

  it('leaves rock harder than the tier and names the hardest', () => {
    const grids = new BlockGrids();
    // The granite wall reaches the surface at x, z 40–48.
    const { report } = breakBlocks('borer', 2, borerLayer(44, 44, top(44, 44)), field, grids, 2);
    expect(report.blocked).toBe(9);
    expect(report.hardest).toBe(GRANITE);
    expect(report.removed).toEqual({});
    expect(grids.size).toBe(0);
  });

  it('counts the ore tonnes of ore blocks', () => {
    const grids = new BlockGrids();
    const at = [{ x: 162, y: 50, z: 162 }, { x: 163, y: 50, z: 162 }];
    const want = at.reduce((s, p) => s + blockTonnes(naturalBlock(field, p.x, p.y, p.z)!), 0);
    const { report, broken } = breakBlocks('laser', 2, at, field, grids, 2);
    expect(report.removed).toEqual({ [SANDSTONE]: 2 });
    expect(report.ore[0]).toBeCloseTo(want, 12);
    expect(broken.reduce((s, b) => s + b.tonnes, 0)).toBeCloseTo(want, 12);
    expect(want).toBeGreaterThan(0);
  });

  it('warns about breaking into gas', () => {
    const { report } = breakBlocks('laser', 5, [{ x: 122, y: 40, z: 122 }], field, new BlockGrids(), 2);
    expect(report.gas).toBe(true);
    expect(GAS).toBeGreaterThan(0);
  });

  it('marks a charge blast\'s lost drops', () => {
    const grids = new BlockGrids(), y = top(60, 60) - 2;
    const { broken } = breakBlocks('charge', 5, chargeBlocks({ x: 60, y, z: 60 }, 4), field, grids, 2);
    expect(broken.length).toBe(33);
    expect(broken.filter((b) => b.drops).length).toBe(broken.filter((b) => chargeKeeps(b.x, b.y, b.z)).length);
  });

  it('returns a placed block to untouched where its cube has no ground, and to broken where it has', () => {
    const grids = new BlockGrids(), y = top(30, 30);
    grids.set(30, y + 3, 30, placedState(GRANITE));
    grids.set(30, y, 30, placedState(GRANITE));
    const { report, broken } = breakBlocks('laser', 4, [{ x: 30, y: y + 3, z: 30 }, { x: 30, y, z: 30 }], field, grids, 2);
    expect(grids.state(30, y + 3, 30)).toBe(UNTOUCHED);
    expect(grids.state(30, y, 30)).toBe(BROKEN);
    expect(report.removed).toEqual({ [GRANITE]: 2 });
    expect(broken.every((b) => b.ore === 0 && b.tonnes === 0)).toBe(true);
  });

  it('skips blocks whose tiles are not loaded, and blocks below the floor', () => {
    const v2 = new FakeVolume(heights);
    v2.unloaded.add(0);
    const f2 = new SolidityField(heights, v2, SEED);
    expect(breakBlocks('laser', 5, [{ x: 10, y: 50, z: 10 }], f2, new BlockGrids(), 2).report.incomplete).toBe(true);
    const r = breakBlocks('borer', 5, borerLayer(100, 100, GRID.yBottom - 1), field, new BlockGrids(), 2);
    expect(r.report.removed).toEqual({});
    expect(r.report.incomplete).toBe(false);
  });

  it('adds up running reports', () => {
    const grids = new BlockGrids();
    const a = breakBlocks('borer', 2, borerLayer(100, 100, top(100, 100)), field, grids, 2).report;
    const b = breakBlocks('borer', 2, borerLayer(100, 100, top(100, 100) - 1), field, grids, 2).report;
    const m = mergeReports(a, b);
    expect(Object.values(m.removed).reduce((s, v) => s + v, 0)).toBe(18);
  });
});

describe('placing blocks', () => {
  it('places into air and into broken blocks only', () => {
    const grids = new BlockGrids(), y = top(30, 30), eye = { x: 0, y: 200, z: 0 };
    expect(placeBlock(field, grids, { x: 30, y: y + 2, z: 30 }, GRANITE, eye, true)).toMatchObject({ ok: true, changed: ['0,1,0'] });
    expect(grids.state(30, y + 2, 30)).toBe(placedState(GRANITE));
    expect(placeBlock(field, grids, { x: 30, y: y + 2, z: 30 }, GRANITE, eye, true)).toEqual({ ok: false, reason: 'occupied' });
    expect(placeBlock(field, grids, { x: 30, y, z: 30 }, GRANITE, eye, true)).toEqual({ ok: false, reason: 'occupied' });
    grids.set(30, y, 30, BROKEN);
    expect(placeBlock(field, grids, { x: 30, y, z: 30 }, GRANITE, eye, true).ok).toBe(true);
    // An open cave cube is air too.
    expect(placeBlock(field, grids, { x: 88, y: 35, z: 88 }, GRANITE, eye, true).ok).toBe(true);
  });

  it('needs a block in stock and keeps clear of the camera', () => {
    const grids = new BlockGrids(), y = top(30, 30) + 2;
    expect(placeBlock(field, grids, { x: 30, y, z: 30 }, GRANITE, { x: 0, y: 200, z: 0 }, false)).toEqual({ ok: false, reason: 'empty' });
    expect(placeBlock(field, grids, { x: 30, y, z: 30 }, GRANITE, { x: 31.3, y: y + 0.5, z: 30.5 }, true)).toEqual({ ok: false, reason: 'camera' });
    expect(placeBlock(field, grids, { x: 30, y, z: 30 }, GRANITE, { x: 31.5, y: y + 0.5, z: 30.5 }, true).ok).toBe(true);
  });
});
