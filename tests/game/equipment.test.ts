import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { ITEMS, ITEM_IDS } from '../../src/data/items';
import { GRANITE } from '../../src/geology/materials';
import { Cargo } from '../../src/game/cargo';
import { itemKg } from '../../src/game/mass';
import {
  ABOARD_ONLY, BELT, Equipment, HAND_SLOTS, SLOT_IDS, everyTier, fits, itemMass, move, packIdsIn, peek, put, startLocker,
  type MoveCtx, type SlotId, type Spot,
} from '../../src/game/equipment';

/** Battery packs with ids from 1, full, and their charge by id. */
const packs = () => {
  const charge = new Map<number, number>();
  return {
    charge,
    newPack: () => {
      const id = charge.size + 1;
      charge.set(id, 1);
      return id;
    },
    of: (id: number) => charge.get(id) ?? 0,
  };
};
const slot = (kit: Equipment, s: SlotId): Spot => ({ kind: 'slot', kit, slot: s });
const store = (cargo: Cargo, stack = -1, handsOnly = false): Spot => ({ kind: 'store', cargo, stack, handsOnly });
const ctx = (me: Equipment, aboard: boolean, suitLimitKg = 1000): MoveCtx => ({ me, aboard, suitLimitKg });
const stackOf = (c: Cargo, id: string) => c.stacks.findIndex((s) => s.item.kind === 'item' && s.item.id === id);

describe('equipment', () => {
  it('fits each item to its own kind of slot, hand items to the hands and the belt', () => {
    for (const s of SLOT_IDS) {
      for (const id of ITEM_IDS) {
        const kind = ITEMS[id].slot;
        const want = kind === 'hand' ? (HAND_SLOTS as readonly string[]).includes(s) : kind === s;
        expect(fits({ id }, s, true)).toBe(want);
      }
    }
    expect(fits(null, 'right', true)).toBe(false);
  });

  it('locks the suit, helmet, breathing pack, jetpack and boots outside, not the hands, belt or backpack', () => {
    expect([...ABOARD_ONLY].sort()).toEqual(['boots', 'breath', 'helmet', 'jet', 'suit']);
    expect(fits({ id: 'suit2' }, 'suit', false)).toBe(false);
    expect(fits({ id: 'backpack2' }, 'backpack', false)).toBe(true);
    expect(fits({ id: 'laser2', pack: null }, 'belt3', false)).toBe(true);
    const p = packs(), me = Equipment.start(p.newPack), locker = startLocker(p.newPack);
    expect(move(store(locker, stackOf(locker, 'suit3')), slot(me, 'suit'), ctx(me, false)))
      .toEqual({ ok: false, why: 'That changes only aboard' });
    expect(move(slot(me, 'helmet'), store(locker), ctx(me, false)).ok).toBe(false);
    expect(me.slots.suit?.id).toBe('suit1');
  });

  it('starts dressed in tier 1 with a laser, charges and a spare pack; the locker holds every tier', () => {
    const p = packs(), me = Equipment.start(p.newPack);
    expect((['suit', 'helmet', 'breath', 'jet', 'backpack', 'boots'] as const).map((s) => me.slots[s]?.id))
      .toEqual(['suit1', 'helmet1', 'breath1', 'jet1', 'backpack1', 'boots1']);
    expect(me.slots.right).toEqual({ id: 'laser1', pack: 1 });
    expect(me.slots.belt1).toEqual({ id: 'charge', count: T.equip.start.charges });
    expect(me.slots.belt2).toEqual({ id: 'pack', pack: 2 });
    const locker = startLocker(p.newPack);
    for (const id of ITEM_IDS) expect(stackOf(locker, id)).toBeGreaterThanOrEqual(0);
    expect(packIdsIn(locker)).toEqual([3, 4]);
    expect(locker.stacks[stackOf(locker, 'charge')].count).toBe(T.equip.start.lockerCharges);
    expect(locker.stacks[stackOf(locker, 'fuel')].count).toBe(T.reactor.startFuel);
    expect(locker.stacks[stackOf(locker, 'fuel')].kg).toBe(T.reactor.startFuel);
    expect(everyTier(new Cargo(Infinity)).stacks).toHaveLength(ITEM_IDS.length - 3);
  });

  it('takes its stats from the worn tiers', () => {
    const me = Equipment.dressed();
    expect(me.stats()).toMatchObject({ loadN: 300, lampRange: 0, survey: 0, airSeconds: 600, jetSeconds: 3, jetLift: 5,
      backpackKg: 60, stepUp: 0.55, speed: 1, toolTier: 0 });
    me.slots.suit = { id: 'suit3' };
    me.slots.helmet = { id: 'helmet3' };
    me.slots.breath = { id: 'breath2' };
    me.slots.jet = { id: 'jet3' };
    me.slots.backpack = { id: 'backpack2', contents: new Cargo(Infinity) };
    me.slots.boots = { id: 'boots2' };
    me.slots.right = { id: 'laser3', pack: null };
    expect(me.stats()).toMatchObject({ loadN: 550, lampRange: 30, survey: 3, airSeconds: 1200, jetSeconds: 8, jetLift: 8,
      backpackKg: 120, stepUp: 0.7, speed: 1.1, toolTier: 3 });
    me.slots.boots = null;
    me.slots.jet = null;
    me.slots.backpack = null;
    expect(me.stats()).toMatchObject({ stepUp: T.equip.bare.stepUp, speed: T.equip.bare.speed, jetSeconds: 0, backpackKg: 0 });
    expect(me.backpack()).toBeNull();
    expect(me.backpackFree()).toBe(0);
  });

  it('counts only the hands, the belt and the backpack contents as load', () => {
    const p = packs(), me = Equipment.start(p.newPack);
    // Laser 9 and its pack 4, five charges 12.5, a spare pack 4.
    expect(me.carriedKg()).toBeCloseTo(29.5, 9);
    me.backpack()!.add({ kind: 'block', material: GRANITE }, 27);
    expect(me.carriedKg()).toBeCloseTo(56.5, 9);
    me.slots.suit = { id: 'suit3' };
    me.slots.jet = { id: 'jet3' };
    expect(me.carriedKg()).toBeCloseTo(56.5, 9);
    const worn = ITEMS.suit3.kg + ITEMS.helmet1.kg + ITEMS.breath1.kg + ITEMS.jet3.kg + ITEMS.backpack1.kg + ITEMS.boots1.kg;
    expect(me.kitKg()).toBeCloseTo(56.5 + worn, 9);
    expect(itemMass({ id: 'charge', count: 4 })).toBe(10);
    expect(itemMass({ id: 'laser2', pack: null })).toBe(9);
    expect(itemMass({ id: 'laser1', pack: 3 })).toBe(itemKg({ kind: 'item', id: 'laser1', pack: 3 }));
    expect(itemMass({ id: 'pack', pack: 3 })).toBe(ITEMS.pack.kg);
    expect(itemMass(me.slots.backpack!)).toBeCloseTo(ITEMS.backpack1.kg + 27, 9);
  });

  it('keeps the backpack to its own limit, even under the suit limit', () => {
    const p = packs(), me = Equipment.start(p.newPack);
    me.backpack()!.add({ kind: 'block', material: GRANITE }, 58);
    expect(move(slot(me, 'belt2'), store(me.backpack()!, -1, true), ctx(me, false, 10000)))
      .toEqual({ ok: false, why: 'Backpack full (58 of 60 kg)' });
    expect(me.slots.belt2?.id).toBe('pack');
    expect(me.backpack()!.kg()).toBe(58);
    expect(me.backpackFree()).toBe(2);
  });

  it('refuses a move that takes the load past the suit limit, but not one that lowers it', () => {
    const p = packs(), me = Equipment.start(p.newPack), body = Equipment.start(p.newPack);
    expect(move(slot(body, 'right'), slot(me, 'left'), ctx(me, false, 35))).toEqual({ ok: false, why: 'Suit at its limit' });
    expect(body.slots.right?.id).toBe('laser1');
    expect(me.slots.left).toBeNull();
    // Already over: handing the charges to the body lowers the load, so it is allowed.
    expect(move(slot(me, 'belt1'), slot(body, 'left'), ctx(me, false, 10)).ok).toBe(true);
  });

  it('swaps: what was on the slot goes back where the new item came from', () => {
    const p = packs(), me = Equipment.start(p.newPack), locker = startLocker(p.newPack);
    expect(move(store(locker, stackOf(locker, 'suit2')), slot(me, 'suit'), ctx(me, true)).ok).toBe(true);
    expect(me.slots.suit?.id).toBe('suit2');
    expect(locker.stacks[stackOf(locker, 'suit1')].count).toBe(2); // the worn one back, beside the locker's own
    expect(stackOf(locker, 'suit2')).toBe(-1);
    expect(move(slot(me, 'belt1'), slot(me, 'right'), ctx(me, false)).ok).toBe(true);
    expect(me.slots.right?.id).toBe('charge');
    expect(me.slots.belt1?.id).toBe('laser1');
    // Taking an item off into a store; a stack of charges moves whole.
    expect(move(slot(me, 'right'), store(locker), ctx(me, true)).ok).toBe(true);
    expect(me.slots.right).toBeNull();
    const all = T.equip.start.lockerCharges + T.equip.start.charges;
    expect(locker.stacks[stackOf(locker, 'charge')].count).toBe(all);
    expect(move(store(locker, stackOf(locker, 'charge')), slot(me, 'belt4'), ctx(me, true)).ok).toBe(true);
    expect(me.slots.belt4?.count).toBe(all);
  });

  it('keeps body items out of the backpack and the mule, and full backpacks out of storage', () => {
    const p = packs(), me = Equipment.start(p.newPack), locker = startLocker(p.newPack), mule = new Cargo(10000);
    expect(move(slot(me, 'backpack'), store(mule, -1, true), ctx(me, true)))
      .toEqual({ ok: false, why: 'Backpack goes only in the locker' });
    me.backpack()!.add({ kind: 'block', material: GRANITE }, 10);
    expect(move(slot(me, 'backpack'), store(locker), ctx(me, true))).toEqual({ ok: false, why: 'Empty the backpack first' });
    expect(move(slot(me, 'right'), store(mule, -1, true), ctx(me, false)).ok).toBe(true);
    expect(peek(mule, 0)).toEqual({ id: 'laser1', pack: 1 });
  });

  it('moves the contents into a backpack taken from storage, if they fit', () => {
    const p = packs(), me = Equipment.start(p.newPack), locker = startLocker(p.newPack);
    me.backpack()!.add({ kind: 'block', material: GRANITE }, 50);
    expect(move(store(locker, stackOf(locker, 'backpack3')), slot(me, 'backpack'), ctx(me, false)).ok).toBe(true);
    expect(me.slots.backpack?.id).toBe('backpack3');
    expect(me.backpack()!.kg()).toBe(50);
    expect(locker.stacks[stackOf(locker, 'backpack1')].count).toBe(2);
    me.backpack()!.add({ kind: 'block', material: GRANITE }, 30);
    expect(move(store(locker, stackOf(locker, 'backpack1')), slot(me, 'backpack'), ctx(me, false)))
      .toEqual({ ok: false, why: 'Backpack full (80 of 60 kg)' });
    expect(me.slots.backpack?.id).toBe('backpack3');
  });

  it('trades whole backpacks with a body, each keeping its contents', () => {
    const p = packs(), me = Equipment.start(p.newPack), body = Equipment.start(p.newPack);
    body.slots.backpack = { id: 'backpack2', contents: new Cargo(Infinity) };
    body.backpack()!.add({ kind: 'block', material: GRANITE }, 40);
    expect(move(slot(body, 'backpack'), slot(me, 'backpack'), ctx(me, false)).ok).toBe(true);
    expect(me.slots.backpack?.id).toBe('backpack2');
    expect(me.backpack()!.kg()).toBe(40);
    expect(body.slots.backpack?.id).toBe('backpack1');
    expect(body.backpack()!.kg()).toBe(0);
  });

  it('refuses a full mule and leaves everything as it was', () => {
    const p = packs(), me = Equipment.start(p.newPack), mule = new Cargo(5);
    expect(move(slot(me, 'right'), store(mule, -1, true), ctx(me, false))).toEqual({ ok: false, why: 'No room there' });
    expect(me.slots.right).toEqual({ id: 'laser1', pack: 1 });
    expect(mule.empty()).toBe(true);
  });

  it('swaps the hands with Q and a belt slot with the right hand with keys 1 to 4', () => {
    const p = packs(), me = Equipment.start(p.newPack);
    me.swapHands();
    expect(me.slots.right).toBeNull();
    expect(me.slots.left?.id).toBe('laser1');
    me.swapHands();
    me.beltKey(0);
    expect(me.slots.right?.id).toBe('charge');
    expect(me.slots.belt1?.id).toBe('laser1');
    me.beltKey(0);
    expect(me.slots.right?.id).toBe('laser1');
    me.beltKey(3); // an empty belt slot empties the right hand
    expect(me.slots.right).toBeNull();
    expect(me.slots.belt4?.id).toBe('laser1');
    me.beltKey(9);
    expect(BELT.map((s) => me.slots[s]?.id ?? null)).toEqual(['charge', 'pack', null, 'laser1']);
  });

  it('R finds the fullest pack in the hands, the belt or the backpack and loads it into the laser', () => {
    const p = packs(), me = Equipment.start(p.newPack);
    const a = p.newPack(), b = p.newPack();
    me.slots.left = { id: 'pack', pack: a };
    put(me.backpack()!, { id: 'pack', pack: b });
    p.charge.set(1, 0.1); // loaded
    p.charge.set(2, 0.5); // belt 2
    p.charge.set(a, 0.3);
    p.charge.set(b, 0.9);
    expect(me.fullestPack(p.of)).toEqual({ slot: null, stack: 0, id: b });
    expect(me.swapPack(p.of)).toBe(b);
    expect(me.slots.right).toEqual({ id: 'laser1', pack: b });
    expect(packIdsIn(me.backpack()!)).toEqual([1]);
    expect(me.swapPack(p.of)).toBeNull(); // nothing holds more than 0.9
    p.charge.set(a, 1);
    expect(me.canSwapPack(p.of)).toBe(true);
    expect(me.swapPack(p.of)).toBe(a);
    expect(me.slots.left).toEqual({ id: 'pack', pack: b });
    expect(me.packIds().sort()).toEqual([1, 2, a, b].sort());
    me.slots.right = null;
    expect(me.canSwapPack(p.of)).toBe(false);
  });

  it('spends charges from the right hand, emptying it with the last', () => {
    const me = Equipment.dressed();
    me.slots.right = { id: 'charge', count: 2 };
    expect(me.useCharge()).toBe(true);
    expect(me.slots.right).toEqual({ id: 'charge', count: 1 });
    expect(me.useCharge()).toBe(true);
    expect(me.slots.right).toBeNull();
    expect(me.useCharge()).toBe(false);
  });

  it('round-trips through JSON and refuses corrupt input', () => {
    const p = packs(), me = Equipment.start(p.newPack);
    me.backpack()!.add({ kind: 'block', material: GRANITE }, 27);
    put(me.backpack()!, { id: 'laser2', pack: null });
    const back = Equipment.fromJSON(JSON.parse(JSON.stringify(me.toJSON())));
    expect(JSON.stringify(back.toJSON())).toBe(JSON.stringify(me.toJSON()));
    expect(back.carriedKg()).toBeCloseTo(me.carriedKg(), 9);
    const bad = 'Equipment is corrupt';
    expect(() => Equipment.fromJSON({ ...me.toJSON(), v: 2 })).toThrow(bad);
    expect(() => Equipment.fromJSON({ v: 1, slots: { hat: { id: 'helmet1' } } })).toThrow(bad);
    expect(() => Equipment.fromJSON({ v: 1, slots: { suit: { id: 'helmet1' } } })).toThrow(bad);
    expect(() => Equipment.fromJSON({ v: 1, slots: { right: { id: 'charge', count: 0 } } })).toThrow(bad);
    expect(() => Equipment.fromJSON({ v: 1, slots: { right: { id: 'pack' } } })).toThrow(bad);
    expect(() => Equipment.fromJSON({ v: 1, slots: { right: { id: 'laser9' } } })).toThrow(bad);
  });
});
