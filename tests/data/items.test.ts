import { describe, expect, it } from 'vitest';
import { ITEMS, ITEM_IDS, isItemId } from '../../src/data/items';

describe('items', () => {
  it('has three tiers of every worn kind and of the laser; packs and charges are hand items', () => {
    for (const k of ['suit', 'helmet', 'breath', 'jet', 'backpack', 'boots'] as const) {
      expect(ITEM_IDS.filter((id) => ITEMS[id].slot === k).map((id) => ITEMS[id].tier)).toEqual([1, 2, 3]);
    }
    expect((['laser1', 'laser2', 'laser3', 'pack', 'charge'] as const).every((id) => ITEMS[id].slot === 'hand')).toBe(true);
  });

  it('has the 1 kg fuel canister, a hand item (reactors design)', () => {
    expect(ITEMS.fuel).toMatchObject({ id: 'fuel', slot: 'hand', tier: 1, name: 'Fuel canister', kg: 1 });
    expect(isItemId('fuel')).toBe(true);
  });

  it('knows its ids', () => {
    expect(isItemId('jet2')).toBe(true);
    expect(isItemId('jet4')).toBe(false);
    expect(isItemId('toString')).toBe(false);
    expect(isItemId(3)).toBe(false);
  });
});
