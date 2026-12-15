import { describe, expect, it } from 'vitest';
import { MATERIALS, REGOLITH } from '../../src/geology/materials';
import { PLANET_TYPES, PLANET_TYPE_IDS } from '../../src/data/planetTypes';
import { srgbToLinear, mulHex } from '../../src/render/colour';
import { ALTERATION } from '../../src/geology/materials';
import { MATERIAL_LOOKS, WORLD_LOOKS, lookOf } from '../../src/render/presets';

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
  it('tints regolith strongly over halos', () => {
    for (const id of ALTERATION) expect(MATERIAL_LOOKS[id].stain).toBeGreaterThanOrEqual(0.4);
  });
  it('has a look for every material', () => {
    for (const id of Object.keys(MATERIALS).map(Number)) expect(MATERIAL_LOOKS[id], `material ${id}`).toBeDefined();
  });
  it('applies the planet tint', () => {
    expect(lookOf(REGOLITH, 'moon').color).toBe(MATERIAL_LOOKS[REGOLITH].color);
    expect(lookOf(REGOLITH, 'storm').color).not.toBe(MATERIAL_LOOKS[REGOLITH].color);
  });
});

describe('world looks', () => {
  it('takes the wind direction from the planet type', () => {
    for (const id of PLANET_TYPE_IDS) expect(WORLD_LOOKS[id].wind).toEqual(PLANET_TYPES[id].windDir);
  });
  it('gives airless worlds stars and no haze, and worlds with air haze', () => {
    for (const id of ['moon', 'ice', 'asteroid'] as const) {
      expect(WORLD_LOOKS[id].atmosphere.stars).toBe(true);
      expect(WORLD_LOOKS[id].atmosphere.haze).toBe(0);
    }
    for (const id of ['storm', 'giant'] as const) expect(WORLD_LOOKS[id].atmosphere.haze).toBeGreaterThan(0);
  });
});
