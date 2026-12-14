import { describe, expect, it } from 'vitest';
import { density } from '../../src/data/densities';
import { Cargo, fitCount } from '../../src/game/cargo';
import { loadFit, moveLoad, type LoadEnd, type LoadPlace } from '../../src/game/equipment';
import { formatMass, ofText, type ItemKind } from '../../src/game/mass';
import { formatMass as fromPickup } from '../../src/game/pickup';
import { BRICK, REGOLITH } from '../../src/geology/materials';

const blockKg = (m: number) => density(m) * 1000;
const block = (material: number): ItemKind => ({ kind: 'block', material });
const ore = (slot: number): ItemKind => ({ kind: 'ore', slot });
function fill(c: Cargo, item: ItemKind, n: number, kg: number): Cargo {
  for (let i = 0; i < n; i++) c.add(item, kg);
  return c;
}
const end = (place: LoadPlace, cargo: Cargo, o: Partial<LoadEnd> = {}): LoadEnd =>
  ({ place, cargo, capKg: cargo.limitKg, freeKg: cargo.free(), full: `${place} full`, ...o });
/** The hold with 8 regolith blocks of 1.5 t: 12 t. */
const hold = () => fill(new Cargo(40000), block(REGOLITH), 8, blockKg(REGOLITH));

describe('mass words', () => {
  it('says how full against a limit, in tonnes from a tonne up', () => {
    expect(ofText(9800, 10000)).toBe('9.8 of 10 t');
    expect(ofText(42.4, 60)).toBe('42 of 60 kg');
    expect(ofText(31500, 40000, ' / ')).toBe('31.5 / 40 t');
    expect(formatMass(1500)).toBe('1.5 t');
    expect(fromPickup(400)).toBe('400 kg');
  });
});

describe('how many fit', () => {
  it('counts whole items in the room left, at most the stack', () => {
    expect(fitCount(1500, 4600, 10)).toBe(3);
    expect(fitCount(1500, 4500, 10)).toBe(3);
    expect(fitCount(1500, 1499, 10)).toBe(0);
    expect(fitCount(12, Infinity, 7)).toBe(7);
    expect(fitCount(1500, -20, 4)).toBe(0);
  });
});

describe('moving some of a stack', () => {
  it('moves n items at their average mass, merging, until the store is full', () => {
    const h = fill(new Cargo(40000), block(BRICK), 6, blockKg(BRICK));
    const mule = new Cargo(10000);
    expect(h.moveSome(0, 4, mule)).toBe(4);
    expect(mule.stacks[0]).toEqual({ item: block(BRICK), count: 4, kg: 4 * 1800, keep: false });
    expect(h.stacks[0].count).toBe(2);
    expect(h.stacks[0].kg).toBeCloseTo(3600, 6);
    // 7.2 t + 1.8 t = 9 t; one more would make 10.8 t.
    expect(h.moveSome(0, 5, mule)).toBe(1);
    expect(h.stacks[0].count).toBe(1);
  });

  it('empties the stack when all go, leaves the keep mark behind, and moves ore at its average lump', () => {
    const bag = new Cargo(Infinity);
    bag.add(ore(2), 10);
    bag.add(ore(2), 20);
    bag.setKeep(0, true);
    const h = new Cargo(40000);
    expect(h.moveSome(0, 1, bag)).toBe(0); // no such stack
    expect(bag.moveSome(0, 1, h)).toBe(1);
    expect(h.stacks[0]).toEqual({ item: ore(2), count: 1, kg: 15, keep: false });
    expect(bag.stacks[0]).toMatchObject({ count: 1, kg: 15, keep: true });
    expect(bag.moveSome(0, 3, h)).toBe(1);
    expect(bag.empty()).toBe(true);
    expect(h.stacks[0]).toMatchObject({ count: 2, kg: 30 });
  });
});

describe('fitting blocks and ore into a store', () => {
  it('says how many fit in the mule, and the mule’s fullness when none does', () => {
    const mule = fill(new Cargo(10000), block(BRICK), 1, 1800);
    expect(loadFit(hold(), 0, end('mule', mule))).toEqual({ ok: true, n: 5, count: 8, per: 1500 });
    const full = fill(new Cargo(10000), block(BRICK), 5, 1800); // 9 t: 1 t free
    expect(loadFit(hold(), 0, end('mule', full, { full: 'Mule full (9 of 10 t)' }))).toEqual({ ok: false, why: 'Mule full (9 of 10 t)' });
  });

  it('refuses a block heavier than the backpack could ever take, naming its mass', () => {
    expect(loadFit(hold(), 0, end('backpack', new Cargo(Infinity), { capKg: 60, freeKg: 60 })))
      .toEqual({ ok: false, why: 'Too heavy for the backpack: one block is 1.5 t' });
    const lumps = fill(new Cargo(40000), ore(1), 2, 80);
    expect(loadFit(lumps, 0, end('backpack', new Cargo(Infinity), { capKg: 60, freeKg: 60 })))
      .toEqual({ ok: false, why: 'Too heavy for the backpack: one lump is 80 kg' });
  });

  it('takes ore into the backpack up to the room left', () => {
    const src = fill(new Cargo(40000), ore(3), 2, 12);
    expect(loadFit(src, 0, end('backpack', new Cargo(Infinity), { capKg: 60, freeKg: 18 }))).toEqual({ ok: true, n: 1, count: 2, per: 12 });
    expect(loadFit(src, 0, end('backpack', new Cargo(Infinity), { capKg: 60, freeKg: 5, full: 'Backpack full (55 of 60 kg)' })))
      .toEqual({ ok: false, why: 'Backpack full (55 of 60 kg)' });
  });

  it('keeps blocks and ore out of the locker, tools out of the hold, and needs a stack elsewhere', () => {
    const h = hold();
    expect(loadFit(h, 0, end('locker', new Cargo(Infinity)))).toEqual({ ok: false, why: 'Blocks and ore go in the hold' });
    const locker = new Cargo(Infinity);
    locker.add({ kind: 'item', id: 'laser1', pack: null }, 9);
    expect(loadFit(locker, 0, end('hold', h))).toEqual({ ok: false, why: 'Only blocks and ore go in the hold' });
    expect(loadFit(h, 5, end('mule', new Cargo(10000)))).toEqual({ ok: false, why: 'Nothing to move' });
    expect(loadFit(h, 0, end('hold', h))).toEqual({ ok: false, why: 'Already there' });
  });
});

describe('moving blocks and ore', () => {
  it('moves the n asked when they fit, and refuses more than fit, changing nothing', () => {
    const h = hold(), mule = new Cargo(10000);
    expect(moveLoad(h, 0, end('mule', mule, { full: 'Mule full (0 of 10 t)' }), 7)).toEqual({ ok: false, why: 'Mule full (0 of 10 t)' });
    expect(h.stacks[0].count).toBe(8);
    expect(mule.empty()).toBe(true);
    expect(moveLoad(h, 0, end('mule', mule), 0)).toEqual({ ok: false, why: 'Nothing to move' });
    expect(moveLoad(h, 0, end('mule', mule), 6)).toEqual({ ok: true });
    expect(mule.stacks[0].count).toBe(6);
    expect(h.kg()).toBeCloseTo(3000, 6);
  });

  it('moves ore back into the hold', () => {
    const bag = fill(new Cargo(Infinity), ore(4), 3, 14), h = hold();
    expect(moveLoad(bag, 0, end('hold', h), 3)).toEqual({ ok: true });
    expect(bag.empty()).toBe(true);
    expect(h.stacks[1]).toEqual({ item: ore(4), count: 3, kg: 42, keep: false });
  });
});

describe('a partial move', () => {
  it('says so when the store took fewer than asked, and nothing is hidden', () => {
    const h = hold();
    // The end claims room for 5 but its cargo only takes 2 (its own limit is tighter than the end says).
    const tight = new Cargo(3200);
    expect(moveLoad(h, 0, end('mule', tight, { freeKg: 20000, capKg: 20000, full: 'Mule full (3.2 of 3.2 t)' }), 5))
      .toEqual({ ok: false, why: 'Mule full (3.2 of 3.2 t)' });
    expect(tight.stacks[0]?.count).toBe(2);
  });
});
