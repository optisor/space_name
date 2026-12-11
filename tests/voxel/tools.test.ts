import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BRINE, GRANITE, MATERIALS, REGOLITH, SANDSTONE, oreGrade, oreSlot } from '../../src/geology/materials';
import { DigGrids } from '../../src/voxel/digGrid';
import { SolidityField, newSample } from '../../src/voxel/solidity';
import { applyCut, borerCut, chargeCut, coverage, laserCut, mergeReports, shapeBounds, vehicleCut } from '../../src/voxel/tools';
import { FakeVolume, SEED, makeHeights } from './fixtures';

const heights = makeHeights();
const vol = new FakeVolume(heights);
const fresh = () => {
  const digs = new DigGrids();
  return { digs, field: new SolidityField(heights, vol, SEED, digs) };
};
const at = (x: number, z: number) => ({ x, y: heights.height(x, z), z });
const total = (r: { removed: Record<number, number> }) => Object.values(r.removed).reduce((a, b) => a + b, 0);
const fill = (v: number) => Math.max(0, Math.min(1, (v + 1) / 2));

describe('cut shapes', () => {
  it('cover fully inside, half at the edge and not at all outside', () => {
    const s = laserCut({ x: 0, y: 0, z: 0 }, 1).shape;
    expect(coverage(s, 0, 0, 0)).toBe(1);
    // At the radius the edge noise moves coverage at most edgeNoise / edge either side of a half, and it does move it.
    const rim = Array.from({ length: 24 }, (_, i) => coverage(s, T.dig.radius * Math.cos(i / 3.82), T.dig.radius * Math.sin(i / 3.82), 0));
    for (const c of rim) expect(Math.abs(c - 0.5)).toBeLessThanOrEqual(T.tools.edgeNoise / T.tools.edge + 1e-9);
    expect(Math.max(...rim) - Math.min(...rim)).toBeGreaterThan(0.05);
    expect(coverage(s, 3, 0, 0)).toBe(0);
    const b = shapeBounds(vehicleCut({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, 1).shape);
    expect(b.min.x).toBeLessThanOrEqual(-T.tools.vehicle.radius);
    expect(b.max.x).toBeGreaterThanOrEqual(10 + T.tools.vehicle.radius);
    expect(chargeCut({ x: 0, y: 0, z: 0 }, 20, 5).shape).toMatchObject({ r: T.tools.charge.maxSize / 2 });
    expect(chargeCut({ x: 0, y: 0, z: 0 }, 1, 5).shape).toMatchObject({ r: T.tools.charge.minSize / 2 });
  });

  it('laser takes a bite at the hit point', () => {
    const { digs, field } = fresh();
    const hit = at(30.5, 30.5);
    const r = applyCut(laserCut(hit, 1), field, digs, 2);
    // Partly solid voxels near the ground count by their solidity fill, so the bite reads above its geometric volume.
    expect(total(r)).toBeGreaterThan(2);
    expect(total(r)).toBeLessThan(10);
    expect(Object.keys(r.removed).map(Number)).toEqual([REGOLITH]);
    expect(digs.removal(30, Math.floor(hit.y - 0.5), 30)).toBeGreaterThanOrEqual(204);
    expect(digs.removal(33, Math.floor(hit.y - 0.5), 30)).toBe(0);
    expect(r.tool).toBe('laser');
  });

  it('charge blows out a sphere', () => {
    const { digs, field } = fresh();
    const r = applyCut(chargeCut({ x: 48, y: 16, z: 48 }, 6, 5), field, digs, 2);
    const sphere = (4 / 3) * Math.PI * 27;
    expect(r.removed[GRANITE]).toBeGreaterThan(sphere * 0.9);
    expect(r.removed[GRANITE]).toBeLessThan(sphere * 1.1);
  });

  it('borer cuts a 3 m shaft down to rock its tier cannot cut', () => {
    const { digs, field } = fresh();
    const r = applyCut(borerCut(100, 150, 64, 40, 2), field, digs, 2);
    expect(r.removed[REGOLITH]).toBeGreaterThan(0);
    expect(r.removed[SANDSTONE]).toBeGreaterThan(0);
    expect(r.removed[GRANITE]).toBeUndefined();
    expect(r.blocked).toBeGreaterThan(0);
    expect(r.hardest).toBe(GRANITE);
    expect(digs.removal(100, 50, 150)).toBe(255);
    expect(digs.removal(103, 50, 150)).toBe(0);
  });

  it('vehicle sweeps a 4 m tunnel along its path', () => {
    const { digs, field } = fresh();
    const r = applyCut(vehicleCut({ x: 60, y: 30, z: 60 }, { x: 70, y: 30, z: 60 }, 5), field, digs, 2);
    const tunnel = Math.PI * 4 * 10 + (4 / 3) * Math.PI * 8;
    expect(r.removed[GRANITE]).toBeGreaterThan(tunnel * 0.88);
    expect(r.removed[GRANITE]).toBeLessThan(tunnel * 1.12);
    expect(digs.removal(65, 30, 60)).toBe(255);
  });

  it('stops at material its tier cannot cut', () => {
    const soft = fresh();
    const a = applyCut(laserCut(at(44, 44), 2), soft.field, soft.digs, 2);
    expect(a.removed[GRANITE]).toBeUndefined();
    expect(a.blocked).toBeGreaterThan(0);
    expect(a.hardest).toBe(GRANITE);
    expect(soft.digs.size).toBe(0);
    const hard = fresh();
    expect(applyCut(laserCut(at(44, 44), 4), hard.field, hard.digs, 2).removed[GRANITE]).toBeGreaterThan(1);
  });
});

describe('dig report', () => {
  it('pays ore by the grades and shares of the voxels removed', () => {
    const { digs, field } = fresh();
    const r = applyCut(chargeCut({ x: 162, y: 50, z: 162 }, 8, 2), field, digs, 2);
    const s = newSample();
    let expected = 0;
    for (let iz = 156; iz < 168; iz++)
      for (let iy = 44; iy < 56; iy++)
        for (let ix = 156; ix < 168; ix++) {
          field.natural(ix + 0.5, iy + 0.5, iz + 0.5, s);
          if (!s.ore || oreSlot(s.ore) !== 1) continue;
          const rem = digs.removal(ix, iy, iz);
          expected += (fill(s.solidity) - fill(Math.max(-1, s.solidity - (2 * rem) / 255))) * oreGrade(s.ore) * s.share * T.geology.tonnesPerGrade / T.geology.cell ** 3;
        }
    expect(expected).toBeGreaterThan(0);
    expect(r.ore[0]).toBeCloseTo(expected, 6);
    expect(r.ore[1]).toBe(0);
    const barren = fresh();
    expect(applyCut(chargeCut({ x: 100, y: 50, z: 150 }, 8, 2), barren.field, barren.digs, 2).ore).toEqual([0, 0]);
  });

  it('reports breaking into gas or water, and digging in fractured rock', () => {
    const g = fresh();
    const gas = applyCut(chargeCut({ x: 124, y: 42, z: 124 }, 6, 5), g.field, g.digs, 2);
    expect(gas.gas).toBe(true);
    expect(gas.water).toBe(false);
    const w = fresh();
    const water = applyCut(chargeCut({ x: 138, y: 42, z: 124 }, 6, 5), w.field, w.digs, 2);
    expect(water.water).toBe(true);
    expect(water.gas).toBe(false);
    const f = fresh();
    expect(applyCut(chargeCut({ x: 100, y: 36, z: 88 }, 4, 5), f.field, f.digs, 2).fractured).toBe(true);
    const p = fresh();
    expect(applyCut(chargeCut({ x: 48, y: 16, z: 48 }, 6, 5), p.field, p.digs, 2).fractured).toBe(false);
  });

  it('names the chunks to re-mesh, neighbours included', () => {
    const { digs, field } = fresh();
    const r = applyCut(laserCut(at(64, 40), 1), field, digs, 2);
    expect(r.remesh).toContain('1,1,1');
    expect(r.remesh).toContain('2,1,1');
    expect(r.changed.every((k) => digs.has(k))).toBe(true);
  });

  it('merges reports of a tool working over time', () => {
    const { digs, field } = fresh();
    const a = applyCut(borerCut(100, 150, 64, 55, 2), field, digs, 2);
    const b = applyCut(borerCut(100, 150, 57, 40, 2), field, digs, 2);
    const m = mergeReports(a, b);
    expect(m.removed[SANDSTONE]).toBeCloseTo((a.removed[SANDSTONE] ?? 0) + (b.removed[SANDSTONE] ?? 0), 9);
    expect(m.blocked).toBe(a.blocked + b.blocked);
    expect(m.hardest).toBe(GRANITE);
    expect(m.changed).toEqual([...new Set([...a.changed, ...b.changed])].sort());
  });
});

describe('dig report, edge cases', () => {
  it('does not count rock already cut as blocked on a later cut', () => {
    const { digs, field } = fresh();
    const open = applyCut(chargeCut({ x: 48, y: 16, z: 48 }, 6, 5), field, digs, 2);
    expect(open.blocked).toBe(0);
    const again = applyCut(chargeCut({ x: 48, y: 16, z: 48 }, 6, 2), field, digs, 2);
    expect(again.blocked).toBe(0);
    expect(again.hardest).toBe(0);
    const bore = fresh();
    const a = applyCut(borerCut(100, 150, 64, 40, 2), bore.field, bore.digs, 2);
    const b = applyCut(borerCut(100, 150, 64, 40, 2), bore.field, bore.digs, 2);
    expect(a.blocked).toBeGreaterThan(0);
    expect(b.blocked).toBe(a.blocked);
    // a re-cut that reaches no deeper adds nothing standing that was not already counted
    const c = applyCut(borerCut(100, 150, 48, 40, 2), bore.field, bore.digs, 2);
    expect(c.blocked).toBeLessThanOrEqual(a.blocked);
  });

  it('never cuts a voxel harder than the tier, and leaves edge voxels partly cut', () => {
    const { digs, field } = fresh();
    applyCut(borerCut(100, 150, 64, 40, 2), field, digs, 2);
    const s = newSample();
    let partial = 0;
    for (let iz = 145; iz <= 155; iz++)
      for (let iy = 38; iy <= 66; iy++)
        for (let ix = 95; ix <= 105; ix++) {
          const rem = digs.removal(ix, iy, iz);
          if (rem > 0 && rem < 255) partial++;
          if (!field.natural(ix + 0.5, iy + 0.5, iz + 0.5, s) || !s.material) continue;
          if (MATERIALS[s.material].hardness > 2) expect(rem).toBe(0);
        }
    expect(partial).toBeGreaterThan(0);
    const sph = fresh();
    applyCut(chargeCut({ x: 48, y: 16, z: 48 }, 6, 5), sph.field, sph.digs, 2);
    let mid = 0;
    for (let ix = 40; ix < 56; ix++) {
      const rem = sph.digs.removal(ix, 16, 48);
      if (rem > 0 && rem < 255) mid++;
    }
    expect(mid).toBeGreaterThan(0);
  });

  it('flags gas only where the shape body reaches, not its edge ramp', () => {
    const { digs, field } = fresh();
    const graze = applyCut(chargeCut({ x: 118.3, y: 38.5, z: 124.5 }, 4, 5), field, digs, 2);
    expect(graze.gas).toBe(false);
    const hit = applyCut(chargeCut({ x: 120.5, y: 38.5, z: 124.5 }, 4, 5), field, digs, 2);
    expect(hit.gas).toBe(true);
  });

  it('flags brine', () => {
    const digs = new DigGrids();
    const brine = {
      grid: vol.grid,
      cell(ci: number, ck: number, j: number, out: Uint8Array) {
        const ok = vol.cell(ci, ck, j, out);
        if (ci >= 30 && ci <= 31 && ck >= 30 && ck <= 31 && j === 6) out[0] = BRINE;
        return ok;
      },
    };
    const field = new SolidityField(heights, brine, SEED, digs);
    expect(applyCut(chargeCut({ x: 124, y: 42, z: 124 }, 6, 5), field, digs, 2).brine).toBe(true);
    expect(applyCut(chargeCut({ x: 124, y: 42, z: 124 }, 6, 5), fresh().field, fresh().digs, 2).brine).toBe(false);
  });
});
