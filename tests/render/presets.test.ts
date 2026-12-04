import { describe, expect, it } from 'vitest';
import { MATERIALS, REGOLITH, SAND, BASALT, SALT, SANDSTONE, ICE_CRUST, TALUS } from '../../src/geology/materials';
import { PLANET_TYPES, PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { srgbToLinear, mulHex } from '../../src/render/colour';
import { ALTERATION, BIF, GRANITE, POTASH, STAINED_ICE } from '../../src/geology/materials';
import { MATERIAL_LOOKS, PATTERN, WORLD_LOOKS, lookOf } from '../../src/render/presets';

describe('colour', () => {
  it('converts sRGB hex to linear', () => {
    expect(srgbToLinear(0xffffff)).toEqual([1, 1, 1]);
    expect(srgbToLinear(0x000000)).toEqual([0, 0, 0]);
    const [r] = srgbToLinear(0x808080);
    expect(r).toBeCloseTo(0.2159, 3);
  });
  it('multiplies colours channel by channel', () => {
    expect(mulHex(0xffffff, 0x804020)).toBe(0x804020);
    expect(mulHex(0x808080, 0x808080)).toBe(0x404040);
  });
});

describe('material looks', () => {
  it('tints regolith strongly over halos and lightly over plain rock', () => {
    for (const id of ALTERATION) expect(MATERIAL_LOOKS[id].stain).toBeGreaterThanOrEqual(0.4);
    expect(MATERIAL_LOOKS[GRANITE].stain).toBeCloseTo(0.18, 6);
    expect(MATERIAL_LOOKS[BIF].pattern).toBe(PATTERN.layered);
    expect(MATERIAL_LOOKS[POTASH].pattern).toBe(PATTERN.polygons);
    expect(MATERIAL_LOOKS[STAINED_ICE].pattern).toBe(PATTERN.ice);
  });
  it('draws talus with the gravel pattern', () => {
    expect(MATERIAL_LOOKS[TALUS].pattern).toBe(PATTERN.gravel);
  });
  it('has a look for every material', () => {
    for (const id of Object.keys(MATERIALS).map(Number)) expect(MATERIAL_LOOKS[id], `material ${id}`).toBeDefined();
  });
  it('uses the right pattern for the main surface materials', () => {
    expect(MATERIAL_LOOKS[REGOLITH].pattern).toBe(PATTERN.gravel);
    expect(MATERIAL_LOOKS[SAND].pattern).toBe(PATTERN.ripples);
    expect(MATERIAL_LOOKS[BASALT].pattern).toBe(PATTERN.lava);
    expect(MATERIAL_LOOKS[SALT].pattern).toBe(PATTERN.polygons);
    expect(MATERIAL_LOOKS[SANDSTONE].pattern).toBe(PATTERN.layered);
    expect(MATERIAL_LOOKS[ICE_CRUST].pattern).toBe(PATTERN.ice);
  });
  it('applies the planet tint', () => {
    expect(lookOf(REGOLITH, 'moon').color).toBe(MATERIAL_LOOKS[REGOLITH].color);
    expect(lookOf(REGOLITH, 'storm').color).not.toBe(MATERIAL_LOOKS[REGOLITH].color);
  });
});

describe('world looks', () => {
  it('sets scree boulders per type', () => {
    expect(['moon', 'storm', 'giant', 'ice', 'asteroid'].map((t) => WORLD_LOOKS[t as 'moon'].rocks.scree)).toEqual([40, 60, 60, 15, 0]);
  });
  it('takes the wind direction from the planet type', () => {
    for (const id of PLANET_TYPE_IDS) expect(WORLD_LOOKS[id].wind).toEqual(PLANET_TYPES[id].windDir);
    expect(WORLD_LOOKS.storm.wind).toEqual([0.6, -0.8]);
  });
  it('has a look for every planet type with the spec values', () => {
    for (const id of PLANET_TYPE_IDS) expect(WORLD_LOOKS[id]).toBeDefined();
    expect(WORLD_LOOKS.moon.tiny).toBe(1.0);
    expect(WORLD_LOOKS.asteroid.tiny).toBe(1.2);
    expect(WORLD_LOOKS.ice.tiny).toBe(0.3);
    expect(WORLD_LOOKS.storm.tiny).toBe(0);
    expect(WORLD_LOOKS.giant.tiny).toBe(0);
    expect([0.6, 22, 25, 0.3, 260]).toEqual(['moon', 'storm', 'giant', 'ice', 'asteroid'].map((t) => WORLD_LOOKS[t as 'moon'].rocks.plain));
  });
  it('gives airless worlds stars and no haze, and the storm world haze', () => {
    for (const id of ['moon', 'ice', 'asteroid'] as const) {
      expect(WORLD_LOOKS[id].atmosphere.stars).toBe(true);
      expect(WORLD_LOOKS[id].atmosphere.haze).toBe(0);
    }
    expect(WORLD_LOOKS.storm.atmosphere.haze).toBeCloseTo(0.0022);
    expect(WORLD_LOOKS.giant.atmosphere.haze).toBeCloseTo(0.0028);
    expect(WORLD_LOOKS.asteroid.atmosphere.curveRadius).toBe(900);
    expect(WORLD_LOOKS.moon.atmosphere.curveRadius).toBe(0);
  });
});
