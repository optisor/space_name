import { describe, expect, it } from 'vitest';
import { resource } from '../../src/data/resources';
import { GRANITE, REGOLITH, SANDSTONE, material } from '../../src/geology/materials';
import { materialForKey, outlineColour, stockRows } from '../../src/viewer/blockUi';
import { Stock } from '../../src/voxel/stock';

describe('block UI', () => {
  it('lists blocks per material with their number keys, then ore per commodity', () => {
    const s = new Stock();
    s.addBlocks(GRANITE, 2);
    s.addBlocks(REGOLITH, 5);
    s.ore[1] = 0.4213;
    const rows = stockRows(s, ['iron', 'copper']);
    expect(rows).toEqual([
      { text: 'Regolith × 5', colour: material(REGOLITH).color, key: 1 },
      { text: 'Granite × 2', colour: material(GRANITE).color, key: 2 },
      { text: 'Copper ore 0.42 t', colour: resource('copper').color },
    ]);
  });

  it('chooses materials with keys 1 to 9, and nothing past the stock', () => {
    const s = new Stock();
    s.addBlocks(SANDSTONE, 1);
    s.addBlocks(REGOLITH, 1);
    expect(materialForKey(s, 1)).toBe(REGOLITH);
    expect(materialForKey(s, 2)).toBe(SANDSTONE);
    expect(materialForKey(s, 3)).toBe(0);
  });

  it('turns the outline red on a block too hard for the tier', () => {
    expect(outlineColour(true)).toBe(0xff4d4d);
    expect(outlineColour(false)).toBe(0xffffff);
  });
});
