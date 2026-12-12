import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { GAS, GRANITE, REGOLITH, SANDSTONE } from '../../src/geology/materials';
import { BROKEN, BlockGrids, UNTOUCHED, blockKey, placedState } from '../../src/voxel/blocks';
import { naturalBlock } from '../../src/voxel/blockInfo';
import { BlockDamage, chargeDamage, health, tierDamage } from '../../src/voxel/damage';
import { SolidityField } from '../../src/voxel/solidity';
import {
  blockTonnes, borerLayer, chargeBlocks, chargeKeeps, damageBlocks, mergeReports, placeBlock, vehicleSlice,
  type BlockPos, type ToolId,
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
  /** Breaks every existing named block outright. */
  const smash = (tool: ToolId, tier: number, at: BlockPos[], f: SolidityField, grids: BlockGrids, n: number) =>
    damageBlocks(tool, tier, at, Infinity, f, grids, new BlockDamage(), n);

  it('breaks a surface block and reports it', () => {
    const grids = new BlockGrids(), y = top(30, 30);
    const { report, broken } = smash('laser', 1, [{ x: 30, y, z: 30 }, { x: 30, y: y + 4, z: 30 }], field, grids, 2);
    expect(grids.state(30, y, 30)).toBe(BROKEN);
    expect(report.removed).toEqual({ [REGOLITH]: 1 });
    expect(report.changed).toEqual(['0,1,0']);
    expect(report.remesh).toContain('0,1,0');
    expect(broken).toEqual([{ x: 30, y, z: 30, material: REGOLITH, ore: 0, tonnes: 0, drops: true }]);
  });

  /** A column whose surface block is partly air, with natural rock under it. */
  const surfaceColumn = () => {
    for (let x = 20; x < 120; x++) {
      const y = top(x, 40), s = naturalBlock(field, x, y, 40), under = naturalBlock(field, x, y - 1, 40);
      if (s?.exists && s.surface && under?.exists && !under.surface) return { x, y, z: 40 };
    }
    throw new Error('no surface column in the fixture');
  };

  it('takes the surface block above a broken block down with it', () => {
    const grids = new BlockGrids(), c = surfaceColumn();
    const { report, broken } = smash('laser', 5, [{ x: c.x, y: c.y - 1, z: c.z }], field, grids, 2);
    expect(grids.state(c.x, c.y - 1, c.z)).toBe(BROKEN);
    expect(grids.state(c.x, c.y, c.z)).toBe(BROKEN);
    expect(Object.values(report.removed).reduce((a, b) => a + b, 0)).toBe(2);
    expect(broken.map((b) => b.y)).toEqual([c.y - 1, c.y]);
  });

  it('leaves solid rock above a broken block standing', () => {
    const grids = new BlockGrids(), c = surfaceColumn();
    smash('laser', 5, [{ x: c.x, y: c.y - 3, z: c.z }], field, grids, 2);
    expect(grids.state(c.x, c.y - 3, c.z)).toBe(BROKEN);
    expect(grids.state(c.x, c.y - 2, c.z)).toBe(UNTOUCHED);
    expect(grids.state(c.x, c.y, c.z)).toBe(UNTOUCHED);
  });

  it('does not collapse a block that is only damaged', () => {
    const grids = new BlockGrids(), c = surfaceColumn();
    damageBlocks('laser', 1, [{ x: c.x, y: c.y - 1, z: c.z }], 1, field, grids, new BlockDamage(), 2);
    expect(grids.state(c.x, c.y, c.z)).toBe(UNTOUCHED);
  });

  it('counts the ore tonnes of ore blocks', () => {
    const grids = new BlockGrids();
    const at = [{ x: 162, y: 50, z: 162 }, { x: 163, y: 50, z: 162 }];
    const want = at.reduce((s, p) => s + blockTonnes(naturalBlock(field, p.x, p.y, p.z)!), 0);
    const { report, broken } = smash('laser', 2, at, field, grids, 2);
    expect(report.removed).toEqual({ [SANDSTONE]: 2 });
    expect(report.ore[0]).toBeCloseTo(want, 12);
    expect(broken.reduce((s, b) => s + b.tonnes, 0)).toBeCloseTo(want, 12);
    expect(want).toBeGreaterThan(0);
  });

  it('warns about breaking into gas', () => {
    const { report } = smash('laser', 5, [{ x: 122, y: 40, z: 122 }], field, new BlockGrids(), 2);
    expect(report.gas).toBe(true);
    expect(GAS).toBeGreaterThan(0);
  });

  it('marks a charge blast\'s lost drops', () => {
    const grids = new BlockGrids(), y = top(60, 60) - 2;
    const sphere = chargeBlocks({ x: 60, y, z: 60 }, 4);
    const { broken } = smash('charge', 5, sphere, field, grids, 2);
    // The 33 blocks of the sphere, and the surface blocks over it that come down with them.
    const inSphere = new Set(sphere.map(blockKey));
    const fell = broken.filter((b) => !inSphere.has(blockKey(b)));
    expect(broken.length - fell.length).toBe(33);
    expect(fell.length).toBeGreaterThan(0);
    for (const b of fell) expect(grids.state(b.x, b.y - 1, b.z)).toBe(BROKEN);
    expect(broken.filter((b) => b.drops).length).toBe(broken.filter((b) => chargeKeeps(b.x, b.y, b.z)).length);
  });

  it('returns a placed block to untouched where its cube has no ground, and to broken where it has', () => {
    const grids = new BlockGrids(), y = top(30, 30);
    grids.set(30, y + 3, 30, placedState(GRANITE));
    grids.set(30, y, 30, placedState(GRANITE));
    const { report, broken } = smash('laser', 4, [{ x: 30, y: y + 3, z: 30 }, { x: 30, y, z: 30 }], field, grids, 2);
    expect(grids.state(30, y + 3, 30)).toBe(UNTOUCHED);
    expect(grids.state(30, y, 30)).toBe(BROKEN);
    expect(report.removed).toEqual({ [GRANITE]: 2 });
    expect(broken.every((b) => b.ore === 0 && b.tonnes === 0)).toBe(true);
  });

  it('skips blocks whose tiles are not loaded, and blocks below the floor', () => {
    const v2 = new FakeVolume(heights);
    v2.unloaded.add(0);
    const f2 = new SolidityField(heights, v2, SEED);
    expect(smash('laser', 5, [{ x: 10, y: 50, z: 10 }], f2, new BlockGrids(), 2).report.incomplete).toBe(true);
    const r = smash('borer', 5, borerLayer(100, 100, GRID.yBottom - 1), field, new BlockGrids(), 2);
    expect(r.report.removed).toEqual({});
    expect(r.report.incomplete).toBe(false);
  });

  it('adds up running reports', () => {
    const grids = new BlockGrids();
    const a = smash('borer', 2, borerLayer(100, 100, top(100, 100)), field, grids, 2).report;
    const b = smash('borer', 2, borerLayer(100, 100, top(100, 100) - 1), field, grids, 2).report;
    const m = mergeReports(a, b);
    expect(Object.values(m.removed).reduce((s, v) => s + v, 0)).toBe(18);
  });
});

describe('cumulative damage', () => {
  /** A sandstone block (hardness 2, not fractured) 8 m under the ground at (100, 100). */
  const sand = { x: 100, y: top(100, 100) - 8, z: 100 };
  const hit = (tool: ToolId, tier: number, at: BlockPos[], amount: number, grids: BlockGrids, d: BlockDamage) =>
    damageBlocks(tool, tier, at, amount, field, grids, d, 2);
  /** Holds a tool on blocks at its tier's damage per second, in steps of dt, until none of them stands; the seconds taken. */
  const hold = (tool: ToolId, tier: number, at: BlockPos[], grids: BlockGrids, d: BlockDamage, dt = 1 / 120): number => {
    let t = 0;
    for (; t < 60; ) {
      const { report } = hit(tool, tier, at, tierDamage(tier) * dt, grids, d);
      t += dt;
      if (Object.values(report.damaged).reduce((s, v) => s + v, 0) === 0) return t;
    }
    return Infinity;
  };

  it('is a hardness 2 sandstone block, the test subject', () => {
    const b = naturalBlock(field, sand.x, sand.y, sand.z)!;
    expect(b.material).toBe(SANDSTONE);
    expect(b.hardness).toBe(2);
    expect(b.fractured).toBe(false);
  });

  it('breaks a block at its own tier in the old time, and with a tier 1 laser in health / 100 s', () => {
    expect(hold('laser', 2, [sand], new BlockGrids(), new BlockDamage())).toBeCloseTo(0.8, 1);
    expect(hold('laser', 1, [sand], new BlockGrids(), new BlockDamage())).toBeCloseTo(health(2, false) / 100, 1);
  });

  it('keeps damage when the laser is let go, and adds up damage from any tool', () => {
    const grids = new BlockGrids(), d = new BlockDamage();
    // 60 points of laser, let go, then 50 more: 110 of 114.3.
    for (let i = 0; i < 60; i++) hit('laser', 1, [sand], 1, grids, d);
    expect(d.get(sand)).toBeCloseTo(60, 9);
    for (let i = 0; i < 50; i++) hit('laser', 1, [sand], 1, grids, d);
    expect(grids.state(sand.x, sand.y, sand.z)).toBe(UNTOUCHED);
    const r = hit('laser', 1, [sand], 1, grids, d).report;
    expect(r.damaged).toEqual({ [SANDSTONE]: 1 });
    expect(r.worst).toBeCloseTo(111 / health(2, false), 9);
    // A tier 1 charge finishes it.
    const { report, broken } = hit('charge', 1, [sand], chargeDamage(1), grids, d);
    expect(report.removed).toEqual({ [SANDSTONE]: 1 });
    expect(report.damaged).toEqual({});
    expect(broken).toHaveLength(1);
    expect(grids.state(sand.x, sand.y, sand.z)).toBe(BROKEN);
    expect(d.get(sand)).toBe(0);
  });

  it('keeps the drops of a block a charge wore down and the laser finished', () => {
    const grids = new BlockGrids(), d = new BlockDamage();
    hit('charge', 1, [sand], chargeDamage(1), grids, d);
    const { broken } = hit('laser', 1, [sand], health(2, false), grids, d);
    expect(broken).toHaveLength(1);
    expect(broken[0].drops).toBe(true);
  });

  it('breaks a hardness 2 block with four tier 1 charges, not three', () => {
    const grids = new BlockGrids(), d = new BlockDamage();
    for (let i = 1; i <= 3; i++) {
      const { report } = hit('charge', 1, [sand], chargeDamage(1), grids, d);
      expect(report.removed).toEqual({});
      expect(report.damaged).toEqual({ [SANDSTONE]: 1 });
      expect(report.worst).toBeCloseTo((30 * i) / health(2, false), 9);
    }
    expect(grids.state(sand.x, sand.y, sand.z)).toBe(UNTOUCHED);
    expect(hit('charge', 1, [sand], chargeDamage(1), grids, d).report.removed).toEqual({ [SANDSTONE]: 1 });
  });

  it('wears down a whole blast sphere, and breaks the soft blocks in it', () => {
    const grids = new BlockGrids(), d = new BlockDamage(), y = top(60, 60) - 3;
    const at = chargeBlocks({ x: 60, y, z: 60 }, 4);
    const { report } = hit('charge', 1, at, chargeDamage(1), grids, d);
    const broken = Object.values(report.removed).reduce((s, v) => s + v, 0);
    const damaged = Object.values(report.damaged).reduce((s, v) => s + v, 0);
    expect(report.removed[REGOLITH]).toBe(broken);
    expect(broken).toBeGreaterThan(0);
    expect(damaged).toBeGreaterThan(0);
    expect(d.size).toBe(damaged);
  });

  it('clears a block\'s damage when a block is placed there', () => {
    const grids = new BlockGrids(), d = new BlockDamage(), y = top(30, 30) + 2, eye = { x: 0, y: 200, z: 0 };
    d.add({ x: 30, y, z: 30 }, 12);
    expect(placeBlock(field, grids, { x: 30, y, z: 30 }, GRANITE, eye, true, d).ok).toBe(true);
    expect(d.get({ x: 30, y, z: 30 })).toBe(0);
    // A placed granite block has granite's health.
    const r = hit('laser', 1, [{ x: 30, y, z: 30 }], 100, grids, d).report;
    expect(r.worst).toBeCloseTo(100 / health(4, false), 9);
  });

  it('takes a borer layer as long as its most remaining health', () => {
    const grids = new BlockGrids(), d = new BlockDamage(), y = top(100, 100) - 8;
    const layer = borerLayer(100, 100, y);
    // Pre-damage: one block half worn, one nearly gone; the rest whole, so the layer takes the full time.
    d.add(layer[0], health(2, false) / 2);
    d.add(layer[4], health(2, false) - 1);
    expect(hold('borer', 1, layer, grids, d)).toBeCloseTo(health(2, false) / tierDamage(1), 1);
    // A layer whose blocks are all worn down to a quarter takes a quarter of the time.
    const next = borerLayer(100, 100, y - 1);
    for (const p of next) d.add(p, (health(2, false) * 3) / 4);
    expect(hold('borer', 2, next, grids, d)).toBeCloseTo(health(2, false) / 4 / tierDamage(2), 1);
  });

  it('takes a vehicle slice as long as its most remaining health', () => {
    const grids = new BlockGrids(), d = new BlockDamage();
    const slice = vehicleSlice({ x: 100.5, y: top(100, 100) - 6, z: 120.5 }, { x: 1, y: 0, z: 0 }, 1);
    expect(hold('vehicle', 3, slice, grids, d)).toBeCloseTo(T.blockDig.breakTime[2] * 0.7, 1);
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
