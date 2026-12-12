import { describe, expect, it } from 'vitest';
import { Inventory } from '../../src/voxel/inventory';
import type { Pickup } from '../../src/voxel/drops';

const blockOf = (material: number): Pickup => ({ kind: 'block', material, slot: 0, tonnes: 0 });
const oreOf = (slot: number, tonnes: number): Pickup => ({ kind: 'ore', material: 5, slot, tonnes });

describe('inventory', () => {
  it('stacks one material per slot up to the stack size', () => {
    const inv = new Inventory(2, 3);
    for (let i = 0; i < 3; i++) expect(inv.add(blockOf(7))).toBe(true);
    expect(inv.add(blockOf(7))).toBe(true); // second slot
    expect(inv.slots.map((s) => s && [s.key, s.count])).toEqual([['b:7', 3], ['b:7', 1]]);
    expect(inv.count(7)).toBe(4);
  });

  it('refuses a pickup when no slot can take it', () => {
    const inv = new Inventory(1, 2);
    inv.add(blockOf(7));
    expect(inv.add(blockOf(8))).toBe(false);
    inv.add(blockOf(7));
    expect(inv.add(blockOf(7))).toBe(false);
    expect(inv.canTake(blockOf(7))).toBe(false);
  });

  it('keeps ore lumps by commodity, counting lumps and tonnes', () => {
    const inv = new Inventory(2, 50);
    inv.add(oreOf(3, 0.4));
    inv.add(oreOf(3, 0.6));
    expect(inv.slots[0]).toMatchObject({ key: 'o:3', count: 2, tonnes: 1 });
    expect(inv.materials()).toEqual([]);
  });

  it('gives blocks for placing and empties a slot when its last block goes', () => {
    const inv = new Inventory(3, 50);
    inv.add(blockOf(9));
    inv.add(blockOf(4));
    expect(inv.materials()).toEqual([9, 4]);
    expect(inv.take(9)).toBe(true);
    expect(inv.slots[0]).toBeNull();
    expect(inv.take(9)).toBe(false);
  });

  it('moves everything not marked keep into another inventory, leaving what does not fit', () => {
    const pack = new Inventory(3, 50), hold = new Inventory(1, 5);
    for (let i = 0; i < 4; i++) pack.add(blockOf(1));
    for (let i = 0; i < 3; i++) pack.add(blockOf(2));
    pack.add(oreOf(1, 0.5));
    pack.setKeep(1, true); // the material-2 slot stays
    const r = pack.moveInto(hold);
    expect(r).toEqual({ moved: 4, left: 1 });
    expect(hold.count(1)).toBe(4);
    expect(pack.count(2)).toBe(3);
    expect(pack.slots[2]).toMatchObject({ key: 'o:1', count: 1 });
  });

  it('moves ore tonnes in proportion to the lumps moved', () => {
    const a = new Inventory(1, 50), b = new Inventory(1, 2);
    for (let i = 0; i < 4; i++) a.add(oreOf(2, 0.5));
    a.moveInto(b);
    expect(b.slots[0]).toMatchObject({ count: 2, tonnes: 1 });
    expect(a.slots[0]).toMatchObject({ count: 2, tonnes: 1 });
  });

  it('round-trips through encode and decode, and rejects bad bytes', () => {
    const inv = new Inventory(3, 50);
    inv.add(blockOf(6));
    inv.add(oreOf(2, 0.25));
    inv.setKeep(0, true);
    const back = Inventory.decode(inv.encode());
    expect(back.slots).toEqual(inv.slots);
    expect(back.size).toBe(3);
    expect(() => Inventory.decode(new TextEncoder().encode('{"v":2}'))).toThrow();
    expect(() => Inventory.decode(new TextEncoder().encode('nope'))).toThrow();
  });

  it('is empty when no slot holds anything', () => {
    const inv = new Inventory(2, 5);
    expect(inv.empty()).toBe(true);
    inv.add(blockOf(1));
    expect(inv.empty()).toBe(false);
    expect(inv.total()).toBe(1);
  });
});
