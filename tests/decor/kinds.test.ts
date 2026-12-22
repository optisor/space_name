import { describe, expect, it } from 'vitest';
import { DENSITY } from '../../src/data/densities';
import { TUNING as T } from '../../src/data/tuning';
import { lightStone } from '../../src/data/recipes';
import { BOX, COLUMN, CONE, DOME, KIND, KINDS, NONE, WORLD_ROCK, materialOf, oreOf } from '../../src/decor/kinds';
import { groupYield } from '../../src/decor/yield';
import {
  BASALT, BRECCIA, CARBONACEOUS, ICE, ICY_ROCK, IRON_NICKEL, MATERIALS, PROBE_ALLOY, SANDSTONE, seals,
} from '../../src/geology/materials';
import { MATERIAL_LOOKS } from '../../src/render/presets';

describe('decor kinds (surface decor design, 2)', () => {
  it('lists the sixteen kinds in KIND order with their solid shapes', () => {
    expect(KINDS.map((k) => k.id)).toEqual(Object.values(KIND));
    expect(KINDS[KIND.iceSpike].prim).toBe(CONE);
    expect([KINDS[KIND.pillar].prim, KINDS[KIND.basalt].prim]).toEqual([COLUMN, COLUMN]);
    expect(KINDS[KIND.wreck].prim).toBe(BOX);
    expect(KINDS[KIND.meteorite].prim).toBe(DOME);
  });

  it('rolls only rocks, ice boulders, impact glass, concretions, salt-stained ice and lava bombs', () => {
    expect(KINDS.filter((k) => k.rolls).map((k) => k.id).sort((a, b) => a - b))
      .toEqual([KIND.rock, KIND.iceBoulder, KIND.glass, KIND.concretion, KIND.stainedIce, KIND.bomb]);
  });

  it('adds crags and lava bombs for the mountains (mountain decor design, 4)', () => {
    expect(KINDS[KIND.crag]).toMatchObject({ name: 'Crag', big: 'A crag', prim: BOX, rockLook: false, rolls: false, colour: 0 });
    expect(KINDS[KIND.bomb]).toMatchObject({ name: 'Lava bomb', big: 'A lava bomb', prim: DOME, rockLook: true, rolls: true });
    expect(materialOf(KIND.crag, 'moon')).toBe(BRECCIA);
    expect(materialOf(KIND.bomb, 'moon')).toBe(BASALT);
    // x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy.
    const crag = Float32Array.from([0, 0, 0, 2, 3, 0, 0, 0.5, 1, KIND.crag, 0, 0, 4, 0]);
    expect(groupYield(crag, 'moon', []).blocks).toEqual([{ material: BRECCIA, n: T.decor.maxBlocks }]);
    const bomb = Float32Array.from([0, 0, 0, 0.4, 0.35, 0, 0, 0.5, 1, KIND.bomb, 0, 0, 0.9, 0.1]);
    expect(groupYield(bomb, 'giant', []).blocks).toEqual([{ material: BASALT, n: 1 }]);
  });

  it('breaks every kind, with no laser gate: a vent gives the world\'s rock and sulfur (procedural decor design, 5 and 6)', () => {
    expect(KINDS.every((k) => !('minTier' in k) && !('breaks' in k))).toBe(true);
    expect(materialOf(KIND.vent, 'giant')).toBe(BASALT);
    expect(oreOf(KIND.vent, ['iron', 'sulfur'])).toEqual({ slot: 2, perM3: 0.6 });
  });

  it('breaks rocks into the world rock and the rest into their own material', () => {
    expect(WORLD_ROCK).toEqual({ moon: BRECCIA, storm: SANDSTONE, giant: BASALT, ice: ICY_ROCK, asteroid: CARBONACEOUS });
    expect(materialOf(KIND.rock, 'giant')).toBe(BASALT);
    expect(materialOf(KIND.meteorite, 'moon')).toBe(IRON_NICKEL);
    expect(materialOf(KIND.iceSpike, 'ice')).toBe(ICE);
    expect(materialOf(KIND.concretion, 'storm')).toBe(NONE);
  });

  it('picks the first ore the palette holds, with its slot', () => {
    expect(oreOf(KIND.meteorite, ['iron', 'nickel'])).toEqual({ slot: 2, perM3: 0.6 });
    expect(oreOf(KIND.meteorite, ['water', 'iron'])).toEqual({ slot: 2, perM3: 0.6 });
    expect(oreOf(KIND.concretion, ['iron', 'stormpearl'])).toEqual({ slot: 2, perM3: 1.5 });
    expect(oreOf(KIND.sulfur, ['iron'])).toBeNull();
    expect(oreOf(KIND.rock, ['iron'])).toBeNull();
  });
});

describe('probe alloy (surface decor design, 5)', () => {
  it('is a light sealing block of hardness 3 that the builder never takes', () => {
    expect(MATERIALS[PROBE_ALLOY]).toMatchObject({ name: 'Probe alloy', hardness: 3, solid: true, porous: false });
    expect(DENSITY[PROBE_ALLOY]).toBe(0.8);
    expect(seals(PROBE_ALLOY)).toBe(true);
    expect(lightStone(PROBE_ALLOY)).toBe(false);
    expect(MATERIAL_LOOKS[PROBE_ALLOY]).toBeDefined();
  });
});

describe('decor tuning', () => {
  it('has the design numbers', () => {
    const D = T.decor;
    expect([D.square, D.cell, D.minSize, D.split, D.cap, D.step, D.knee]).toEqual([20, 5, 0.3, 0.6, 0.6, 0.25, 0.6]);
    expect(D.more.ice).toEqual({ plain: 30, rim: 25, talus: 20, scree: 20, lava: 1, chaos: 30 });
    expect([D.boulders.moon, D.boulders.asteroid, D.boulders.rough]).toEqual([50, 60, 3]);
    expect(D.gen).toBe(3);
    expect([D.game.player, D.game.mule]).toEqual([48, 44]);
    expect(D.vent.kgPerH).toBe(8);
  });
});
