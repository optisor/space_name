import { describe, expect, it } from 'vitest';
import {
  AIR, BASALT, BRICK, CUT_STONE, GLASS, GOSSAN, GRANITE, GRAVEL, ICE, LATERITE, LOOSE, MADE_BLOCKS, METHANE_ICE,
  REGOLITH, SAND, SANDSTONE, SHALE, TALUS, WATER, material, seals,
} from '../../src/geology/materials';

describe('made blocks', () => {
  it('adds brick, glass and cut stone after gravel, under the ids saves keep', () => {
    // Saves and planet files store material ids: these must never move.
    expect([BRICK, GLASS, CUT_STONE]).toEqual([53, 54, 55]);
    expect([...MADE_BLOCKS]).toEqual([BRICK, GLASS, CUT_STONE]);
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
