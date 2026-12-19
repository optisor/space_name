import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { KIND } from '../../src/decor/kinds';
import { STRIDE } from '../../src/decor/shape';
import { VENT_BROKEN, decorPickups, groupHealth, groupYield, lumpSpots, yieldPickups } from '../../src/decor/yield';
import { BASALT, IRON_NICKEL, LIMESTONE, SANDSTONE } from '../../src/geology/materials';
import { health, tierDamage } from '../../src/voxel/damage';
import { chargeKeeps } from '../../src/voxel/tools';

/** x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy. */
const p = (kind: number, r: number, h: number, lift = 0) => [10, 0, 10, r, h, lift, 0, 0.5, 1, kind, 0, 0, 2 * r, 0];
const g = (...ps: number[][]) => Float32Array.from(ps.flat());

describe('breaking decor (surface decor design, 5)', () => {
  it('gives its volume in blocks of its material, rounded, at most maxBlocks', () => {
    // A dome of r 1.2, h 1: 3.02 m³.
    expect(groupYield(g(p(KIND.rock, 1.2, 1)), 'giant', []).blocks).toEqual([{ material: BASALT, n: 3 }]);
    expect(groupYield(g(p(KIND.rock, 3, 3)), 'giant', []).blocks).toEqual([{ material: BASALT, n: T.decor.maxBlocks }]);
  });

  it('gives a broken wreck 2 blocks of probe alloy, not its volume\'s', () => {
    const y = groupYield(g(p(KIND.wreck, 1.2, 1.2)), 'moon', []);
    expect(y.blocks.reduce((s, b) => s + b.n, 0)).toBe(2);
  });

  it('gives a meteorite iron-nickel and one nickel lump where the palette holds nickel', () => {
    const y = groupYield(g(p(KIND.meteorite, 1, 1)), 'moon', ['iron', 'nickel']);
    expect(y.blocks).toEqual([{ material: IRON_NICKEL, n: 2 }]);
    expect(y.ore).toEqual({ slot: 2, tonnes: expect.closeTo((2 / 3) * Math.PI * 0.6, 6) });
  });

  it('breaks a wind pillar as one: sandstone from its stem, limestone from its cap', () => {
    // A stem of r 0.8 and h 4 is 8.04 m³: its 8 blocks reach maxBlocks, so the cap adds none.
    expect(groupYield(g(p(KIND.pillar, 0.8, 4), p(KIND.pillarCap, 1.1, 0.6, 3.8)), 'storm', []).blocks)
      .toEqual([{ material: SANDSTONE, n: 8 }]);
    // A smaller stem leaves room for limestone from the cap.
    expect(groupYield(g(p(KIND.pillar, 0.5, 3), p(KIND.pillarCap, 1.1, 0.8, 2.8)), 'storm', []).blocks)
      .toEqual([{ material: SANDSTONE, n: 2 }, { material: LIMESTONE, n: 2 }]);
  });

  it('leaves one block of a small rock whose volume rounds to none', () => {
    const y = groupYield(g(p(KIND.rock, 0.2, 0.2)), 'giant', []);
    expect(y).toEqual({ blocks: [{ material: BASALT, n: 1 }], ore: null });
    expect(yieldPickups(y, g(p(KIND.rock, 0.2, 0.2)), 'giant')).toEqual([{ kind: 'block', material: BASALT, slot: 0, tonnes: 0 }]);
    // Every group leaves at least one block: a 0.45 m rock is 0.1 m³.
    expect(groupYield(g(p(KIND.rock, 0.45, 0.3)), 'ice', []).blocks.reduce((s, b) => s + b.n, 0)).toBe(1);
  });

  it('makes no ore lump under smallOre', () => {
    expect(groupYield(g(p(KIND.concretion, 0.1, 0.07)), 'storm', ['stormpearl']).ore).toBeNull();
    expect(groupYield(g(p(KIND.concretion, 0.3, 0.21)), 'storm', ['stormpearl']).ore?.slot).toBe(1);
  });

  it('takes as long as digging its blocks: their count times a block\'s health', () => {
    expect(groupHealth(g(p(KIND.rock, 1.2, 1)), 'giant')).toBeCloseTo(3 * health(3, false), 6);
    expect(groupHealth(g(p(KIND.rock, 0.2, 0.2)), 'giant')).toBeCloseTo(health(3, false), 6);
  });

  it('lets any laser cut a meteorite, slower at a lower tier (procedural decor design, 5)', () => {
    const met = g(p(KIND.meteorite, 1, 1)), hp = groupHealth(met, 'moon');
    expect(hp).toBeCloseTo(2 * health(5, false), 6);
    expect((hp / tierDamage(1)) / (hp / tierDamage(2))).toBeCloseTo(tierDamage(2) / tierDamage(1), 6);
    expect(tierDamage(2) / tierDamage(1)).toBeGreaterThan(1);
  });

  it('breaks a vent into the world\'s rock (procedural decor design, 6)', () => {
    // A dome of r 1.6, h 0.6: 3.22 m³.
    expect(groupYield(g(p(KIND.vent, 1.6, 0.6)), 'giant', []).blocks).toEqual([{ material: BASALT, n: 3 }]);
  });

  it('pops its lumps out where it stood: inside its footprint, from half its height (procedural decor design, 5)', () => {
    const m = g(p(KIND.rock, 1.2, 1)), spots = lumpSpots(m, 4);
    expect(spots).toHaveLength(4);
    for (const s of spots) {
      expect(Math.hypot(s.x - 10, s.z - 10)).toBeLessThanOrEqual(0.6 * 1.2 + 1e-6);
      expect(s.y).toBeCloseTo(0.5, 6);
    }
  });

  it('drops every lump for the laser, borer and vehicle, and loses half by the blast\'s hash for a charge', () => {
    const m = g(p(KIND.rock, 3, 3));
    for (const tool of ['laser', 'borer', 'vehicle'] as const) expect(decorPickups(tool, m, 'giant', [])).toHaveLength(T.decor.maxBlocks);
    const blast = decorPickups('charge', m, 'giant', []);
    expect(blast).toEqual(decorPickups('charge', m, 'giant', []));
    expect(blast).toHaveLength([...Array(T.decor.maxBlocks).keys()].filter((i) => chargeKeeps(10, i, 10)).length);
    expect(VENT_BROKEN).toBe('The vent is broken: its gas stops until it crusts over again, in about a day');
  });
});
