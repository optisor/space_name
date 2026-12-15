import { describe, expect, it } from 'vitest';
import { Inventory } from '../../src/voxel/inventory';

describe("an old save's slot backpack", () => {
  const slot = { key: 'b:16', count: 3, tonnes: 0, keep: false };

  it('reads its slots, and refuses one that is corrupt', () => {
    const inv = Inventory.fromJSON({ v: 1, size: 2, stack: 50, slots: [slot, null] });
    expect(inv.slots).toEqual([slot, null]);
    for (const bad of [
      null,
      { v: 2, size: 2, stack: 50, slots: [slot, null] },
      { v: 1, size: 3, stack: 50, slots: [slot, null] },
      { v: 1, size: 2, stack: 50, slots: [{ ...slot, key: 'x:16' }, null] },
      { v: 1, size: 2, stack: 2, slots: [slot, null] },
      { v: 1, size: 2, stack: 50, slots: [{ ...slot, tonnes: -1 }, null] },
    ]) expect(() => Inventory.fromJSON(bad)).toThrow('Inventory is corrupt');
  });
});
