import { describe, expect, it } from 'vitest';
import { waterShare } from '../../src/data/modules';
import { LIGHT_STONE, RECIPES, RECIPE_IDS, accepts, isRecipeId, lightStone } from '../../src/data/recipes';
import { TUNING as T } from '../../src/data/tuning';
import {
  BASALT, BRECCIA, BRICK, CARBONACEOUS, CUT_STONE, GLASS, GRANITE, GRAVEL, ICE, ICY_ROCK, IRON_NICKEL, KIMBERLITE,
  LIMESTONE, REGOLITH, SAND, SANDSTONE, SHALE, SILTSTONE, TALUS, material,
} from '../../src/geology/materials';

describe('recipes', () => {
  it('has the spec table', () => {
    expect(RECIPE_IDS).toEqual(['brick', 'glass', 'cutStone']);
    expect(RECIPES.brick).toMatchObject({ output: BRICK, count: 2, seconds: 8 });
    expect(RECIPES.glass).toMatchObject({ output: GLASS, count: 2, seconds: 12 });
    expect(RECIPES.cutStone).toMatchObject({ output: CUT_STONE, count: 1, seconds: 5 });
    expect(RECIPES.brick.takes).toEqual([REGOLITH, SAND, TALUS, GRAVEL]);
    expect(RECIPES.glass.takes).toEqual([SAND, REGOLITH, SANDSTONE]);
    expect(isRecipeId('glass')).toBe(true);
    expect(isRecipeId('steel')).toBe(false);
  });

  it('takes light stone: hardness 2, not porous, no water, not made, and siltstone by name', () => {
    expect(LIGHT_STONE).toEqual([SILTSTONE, SHALE, LIMESTONE, BRECCIA, CARBONACEOUS, KIMBERLITE]);
    expect(RECIPES.cutStone.takes).toEqual(LIGHT_STONE);
    for (const id of [SANDSTONE, ICY_ROCK, BASALT, GRANITE, BRICK, CUT_STONE, ICE]) expect(lightStone(id), material(id).name).toBe(false);
  });

  it('takes only regolith-class and light stone: hardness 1 to 2, no water, never metal', () => {
    for (const r of RECIPE_IDS) {
      for (const id of RECIPES[r].takes) {
        const m = material(id);
        expect(m.hardness, m.name).toBeGreaterThanOrEqual(1);
        expect(m.hardness, m.name).toBeLessThanOrEqual(2);
        expect(waterShare(id), m.name).toBe(0);
      }
    }
    expect(accepts('brick', SAND)).toBe(true);
    expect(accepts('brick', SANDSTONE)).toBe(false);
    expect(accepts('glass', SANDSTONE)).toBe(true);
    expect(accepts('cutStone', IRON_NICKEL)).toBe(false);
  });

  it('has the new base tuning', () => {
    expect(T.base.builder).toMatchObject({ reach: 3, fromLander: 6, maxSlope: 20, landerReach: 30 });
    expect(T.base.builder.size).toEqual([2, 1.6, 1.4]);
    expect(T.base.hatch).toMatchObject({ reach: 2, out: 1.5 });
    expect(T.base.room).toMatchObject({ maxCells: 1500, leakSteps: 24, sky: 40, o2PerM3: 0.3, fillM3PerS: 4, near: 24, leakShow: 20, refillReach: 2 });
  });
});
