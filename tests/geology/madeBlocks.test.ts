import { describe, expect, it } from 'vitest';
import { density } from '../../src/data/densities';
import {
  AIR, BASALT, BRICK, CUT_STONE, GLASS, GOSSAN, GRANITE, GRAVEL, ICE, LATERITE, LOOSE, MADE_BLOCKS, METHANE_ICE,
  REGOLITH, SAND, SANDSTONE, SHALE, TALUS, WATER, material, seals,
} from '../../src/geology/materials';
import { MATERIAL_LOOKS, PATTERN } from '../../src/render/presets';

describe('made blocks', () => {
  it('adds brick, glass and cut stone after gravel with the spec colours and hardness', () => {
    expect([BRICK, GLASS, CUT_STONE]).toEqual([53, 54, 55]);
    expect(material(BRICK)).toMatchObject({ name: 'Brick', color: 0xa4553a, hardness: 2, solid: true, porous: false, cap: true });
    expect(material(GLASS)).toMatchObject({ name: 'Glass', color: 0xcfe8f2, hardness: 2, solid: true, porous: false, cap: true });
    expect(material(CUT_STONE)).toMatchObject({ name: 'Cut stone', color: 0xd8d0bc, hardness: 2, solid: true, porous: false, cap: true });
    expect([...MADE_BLOCKS]).toEqual([BRICK, GLASS, CUT_STONE]);
  });

  it('weighs them as the spec says', () => {
    expect([density(BRICK), density(GLASS), density(CUT_STONE)]).toEqual([1.8, 2.5, 2.3]);
  });

  it('draws glass like ice and brick and cut stone with joints', () => {
    expect(MATERIAL_LOOKS[GLASS].pattern).toBe(PATTERN.ice);
    expect(MATERIAL_LOOKS[BRICK].pattern).toBe(PATTERN.polygons);
    expect(MATERIAL_LOOKS[CUT_STONE].pattern).toBe(PATTERN.polygons);
  });
});

describe('what seals', () => {
  it('seals solid blocks that are neither loose nor porous', () => {
    for (const id of [BRICK, GLASS, CUT_STONE, BASALT, GRANITE, SHALE, ICE]) expect(seals(id), material(id).name).toBe(true);
  });

  it('leaks through loose and porous blocks, and is never asked of air or water', () => {
    expect([...LOOSE]).toEqual([REGOLITH, SAND, TALUS, GRAVEL]);
    for (const id of [REGOLITH, SAND, TALUS, GRAVEL, SANDSTONE, METHANE_ICE, GOSSAN, LATERITE]) expect(seals(id), material(id).name).toBe(false);
    expect(seals(AIR)).toBe(false);
    expect(seals(WATER)).toBe(false);
    expect(seals(999)).toBe(false);
  });
});
