import { describe, expect, it } from 'vitest';
import { resource } from '../../src/data/resources';
import { GRANITE, REGOLITH, SANDSTONE, material } from '../../src/geology/materials';
import { materialForKey, placeFromStock, stockRows } from '../../src/viewer/blockUi';
import { BlockGrids, placedState } from '../../src/voxel/blocks';
import { BlockDamage } from '../../src/voxel/damage';
import { Inventory } from '../../src/voxel/inventory';
import { SolidityField } from '../../src/voxel/solidity';
import { Stock } from '../../src/voxel/stock';
import { FakeVolume, SEED, makeHeights } from '../voxel/fixtures';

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

  it('takes a block from the stock only when it went in', () => {
    const heights = makeHeights(), field = new SolidityField(heights, new FakeVolume(heights), SEED);
    const blocks = new BlockGrids(), s = new Stock(), d = new BlockDamage(), y = Math.floor(heights.height(30.5, 30.5)) + 2;
    const eye = { x: 0, y: 200, z: 0 };
    s.addBlocks(GRANITE, 1);
    // Into natural ground: refused, the stock keeps its block.
    expect(placeFromStock(field, blocks, { x: 30, y: y - 4, z: 30 }, GRANITE, eye, s, d)).toEqual({ ok: false, reason: 'occupied' });
    expect(s.count(GRANITE)).toBe(1);
    expect(placeFromStock(field, blocks, { x: 30, y, z: 30 }, GRANITE, eye, s, d).ok).toBe(true);
    expect(blocks.state(30, y, 30)).toBe(placedState(GRANITE));
    expect(s.count(GRANITE)).toBe(0);
    // None left: refused, nothing changes.
    expect(placeFromStock(field, blocks, { x: 31, y, z: 30 }, GRANITE, eye, s, d)).toEqual({ ok: false, reason: 'empty' });
    expect(blocks.state(31, y, 30)).toBe(0);
  });

  it('places from an inventory the same way, and it is empty after its last block', () => {
    const heights = makeHeights(), field = new SolidityField(heights, new FakeVolume(heights), SEED);
    const blocks = new BlockGrids(), inv = new Inventory(2, 50), d = new BlockDamage(), y = Math.floor(heights.height(30.5, 30.5)) + 2;
    inv.add({ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 });
    expect(placeFromStock(field, blocks, { x: 30, y, z: 30 }, GRANITE, { x: 0, y: 200, z: 0 }, inv, d).ok).toBe(true);
    expect(blocks.state(30, y, 30)).toBe(placedState(GRANITE));
    expect(inv.empty()).toBe(true);
  });
});
