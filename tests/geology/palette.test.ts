import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { COMMODITY_IDS, type CommodityId } from '../../src/data/resources';
import { ORE_SLOTS, packOre } from '../../src/geology/materials';
import { buildGeology, paletteOf } from '../../src/geology/model';
import { planDeposits, registerSystem } from '../../src/geology/systems';
import type { DepositDraft } from '../../src/geology/systems/types';
import { generateHeights } from '../../src/planetgen/terrain';

describe('the 15-commodity cap', () => {
  it('refuses an ore byte slot past 15 instead of clamping it', () => {
    expect(packOre(ORE_SLOTS, 7) >> 4).toBe(15);
    expect(() => packOre(ORE_SLOTS + 1, 7)).toThrow(/slot 16/);
    expect(packOre(0, 7)).toBe(0);
  });

  it('refuses a palette of more than 15 commodities', () => {
    expect(paletteOf(COMMODITY_IDS.slice(0, 15)).length).toBe(15);
    expect(() => paletteOf(COMMODITY_IDS.slice(0, 16))).toThrow(/16 commodities/);
  });

  it('skips, in planning order, any deposit that would push the palette past 15', () => {
    const type = PLANET_TYPES.moon;
    const heights = generateHeights(7, type, { size: 512, spacing: 8 });
    const g = buildGeology(7, type, heights, 60);
    // A composition no layered system accepts and no intrusions for the magmatic ones, so only the test module below places deposits.
    g.params = { ...g.params, composition: 'carbon' };
    g.intrusions = [];
    const ids = COMMODITY_IDS;
    const draft = (ores: readonly CommodityId[]): DepositDraft =>
      ({ kind: 'metal', x: 0, z: 0, reach: 0, host: -1, y: 0, size: 0, seed: 1, ores: [...ores], data: [] });
    const drafts = [
      draft(ids.slice(0, 10)), // 10
      draft(ids.slice(10, 16)), // 16: skipped
      draft(ids.slice(10, 14)), // 14
      draft([ids[0], ids[20], ids[21]]), // 16: skipped
      draft([ids[3], ids[20]]), // 15
      draft([ids[1], ids[2]]), // still 15: already in the palette
      draft([ids[22]]), // 16: skipped
    ];
    registerSystem({ kind: 'metal', name: 'Test', signs: '', pathfinders: '', zones: [], plan: () => drafts, cell() {} });
    planDeposits(g, { base: heights, size: heights.size, surfaceMin: 0, surfaceMax: 1 });
    expect(g.commodities.length).toBe(15);
    expect(g.deposits.map((d) => d.ores.length)).toEqual([10, 4, 2, 2]);
    expect(g.commodities).toEqual([...ids.slice(0, 14), ids[20]]);
    for (const d of g.deposits) d.ores.forEach((o, k) => expect(g.commodities[d.slots[k] - 1]).toBe(o));
  });
});
