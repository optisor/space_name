import { describe, expect, it } from 'vitest';
import { Cargo } from '../../src/game/cargo';
import type { ItemKind } from '../../src/game/mass';

const block = (material: number): ItemKind => ({ kind: 'block', material });
const ore = (slot: number): ItemKind => ({ kind: 'ore', slot });
const laser = (): ItemKind => ({ kind: 'item', id: 'laser1', pack: null });

describe('cargo', () => {
  it('holds up to its limit in kg', () => {
    const c = new Cargo(100);
    expect(c.empty()).toBe(true);
    expect(c.add(block(1), 60)).toBe(true);
    expect(c.canAdd(block(1), 41)).toBe(false);
    expect(c.add(block(1), 41)).toBe(false);
    expect(c.add(block(2), 40)).toBe(true);
    expect(c.kg()).toBe(100);
    expect(c.free()).toBe(0);
    expect(c.empty()).toBe(false);
  });

  it('merges stacks of the same item', () => {
    const c = new Cargo(Infinity);
    c.add(block(1), 10); c.add(block(1), 10); c.add(block(2), 5); c.add(laser(), 9); c.add(laser(), 9);
    expect(c.stacks).toHaveLength(3);
    expect(c.stacks[0]).toEqual({ item: block(1), count: 2, kg: 20, keep: false });
    expect(c.count(1)).toBe(2);
    expect(c.materials()).toEqual([1, 2]);
  });

  it('keeps ore tonnes as the stack mass, and moves them in proportion', () => {
    const a = new Cargo(Infinity), b = new Cargo(Infinity);
    a.add(ore(3), 1000); a.add(ore(3), 3000);
    expect(a.stacks[0]).toMatchObject({ count: 2, kg: 4000 });
    expect(a.moveInto(b)).toEqual({ moved: 2, left: 0 });
    expect(a.empty()).toBe(true);
    expect(b.stacks[0]).toMatchObject({ count: 2, kg: 4000 });
    const c = new Cargo(2500);
    b.moveInto(c);
    expect(c.stacks[0]).toMatchObject({ count: 1, kg: 2000 });
    expect(b.stacks[0]).toMatchObject({ count: 1, kg: 2000 });
  });

  it('skips keep stacks unless all, and leaves what does not fit', () => {
    const a = new Cargo(Infinity), b = new Cargo(25);
    for (let i = 0; i < 3; i++) a.add(block(1), 10);
    a.add(block(9), 10);
    a.setKeep(1, true);
    expect(a.moveInto(b)).toEqual({ moved: 2, left: 1 });
    expect(a.count(1)).toBe(1);
    expect(a.count(9)).toBe(1);
    const d = new Cargo(Infinity);
    expect(a.moveInto(d, true)).toEqual({ moved: 2, left: 0 });
    expect(a.empty()).toBe(true);
  });

  it('take removes one block of a material for placing', () => {
    const c = new Cargo(Infinity);
    c.add(block(1), 10); c.add(block(1), 10);
    expect(c.take(1)).toBe(true);
    expect(c.kg()).toBe(10);
    expect(c.take(1)).toBe(true);
    expect(c.take(1)).toBe(false);
    expect(c.empty()).toBe(true);
  });

  it('round-trips through JSON, including an unlimited limit', () => {
    const c = new Cargo(Infinity);
    c.add(block(1), 10); c.add(ore(2), 1500); c.setKeep(1, true);
    const r = Cargo.fromJSON(JSON.parse(JSON.stringify(c)));
    expect(r.limitKg).toBe(Infinity);
    expect(r.stacks).toEqual(c.stacks);
    const l = Cargo.fromJSON(JSON.parse(JSON.stringify(new Cargo(40000))));
    expect(l.limitKg).toBe(40000);
  });

  it('rejects corrupt input', () => {
    const bad = [null, 5, {}, { v: 1, limitKg: 'x', stacks: [] }, { v: 1, limitKg: 10, stacks: [{ item: { kind: 'block', material: 1 }, count: 0, kg: 1, keep: false }] },
      { v: 1, limitKg: 10, stacks: [{ item: { kind: 'wat' }, count: 1, kg: 1, keep: false }] },
      { v: 1, limitKg: 10, stacks: [{ item: { kind: 'block', material: 1 }, count: 1, kg: 11, keep: false }] },
      { v: 1, limitKg: 10, stacks: [{ item: { kind: 'block', material: 1 }, count: 1, kg: 1, keep: 0 }] }];
    for (const j of bad) expect(() => Cargo.fromJSON(j)).toThrow('Cargo is corrupt');
  });
});

describe('cargo items', () => {
  it('merges equal items, keeps packs apart by id, and takes from a stack', () => {
    const c = new Cargo(Infinity);
    c.add({ kind: 'item', id: 'charge' }, 2.5);
    c.add({ kind: 'item', id: 'charge' }, 2.5);
    c.add({ kind: 'item', id: 'pack', pack: 1 }, 4);
    c.add({ kind: 'item', id: 'pack', pack: 2 }, 4);
    expect(c.stacks.map((s) => s.count)).toEqual([2, 1, 1]);
    expect(c.takeAt(0, 5)).toBe(5);
    expect(c.stacks).toHaveLength(2);
    expect(c.takeAt(7)).toBe(0);
    expect(Cargo.fromJSON(JSON.parse(JSON.stringify(c.toJSON()))).stacks).toEqual(c.stacks);
    const odd = { v: 1, limitKg: null, stacks: [{ item: { kind: 'item', id: 'hat' }, count: 1, kg: 1, keep: false }] };
    expect(() => Cargo.fromJSON(odd)).toThrow();
  });

  it('counts mass that is not a stack, and never saves it', () => {
    const c = new Cargo(1000);
    c.add({ kind: 'block', material: 1 }, 100);
    c.extraKg = 300;
    expect(c.kg()).toBe(400);
    expect(c.free()).toBe(600);
    expect(c.canAdd({ kind: 'block', material: 1 }, 650)).toBe(false);
    expect(Cargo.fromJSON(JSON.parse(JSON.stringify(c.toJSON()))).kg()).toBe(100);
  });
});
