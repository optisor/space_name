import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { GRANITE } from '../../src/geology/materials';
import { BlockCargo, Cargo } from '../../src/game/cargo';
import { TAB_NAME } from '../../src/game/equipmentScreen';
import type { ItemKind } from '../../src/game/mass';
import { Equipment, SLOT_IDS, move, startLocker, statsOf, type SlotId } from '../../src/game/equipment';
import {
  STORE_NAME, contextKey, dragTitle, fillBar, fitLoad, groundVerdict, fitText, itemAt, jumpButton, loadEnd, loadTiles, loadsOnly, moveLoadAt, previewLook, previewSlot,
  refindLoad, resolveSpot, slotPositions, statRows, storeTabs, storeTiles, tabVerdict,
  type EquipContext, type Px,
} from '../../src/game/equipView';

const ids = () => {
  let n = 0;
  return () => ++n;
};
const ctx = (o: Partial<EquipContext> = {}): EquipContext => {
  const p = ids();
  const me = Equipment.start(p);
  return { me, body: null, aboard: false, gravity: 1.6, stores: { backpack: me.backpack()! }, charge: () => 1, commodities: [], suitLimitKg: 187.5, ...o };
};

describe('equipment screen contents', () => {
  it('opens the locker aboard, the backpack when worn, the mule near and a body in reach', () => {
    expect(storeTabs(ctx())).toEqual(['backpack']);
    const p = ids();
    const c = ctx({ aboard: true, body: Equipment.start(p), stores: { locker: startLocker(p), mule: new Cargo(10000), backpack: new Cargo(Infinity) } });
    expect(storeTabs(c)).toEqual(['locker', 'backpack', 'mule', 'body']);
  });

  it('resolves spots by name, null when out of reach; storage but the locker takes hand items only', () => {
    const c = ctx();
    expect(resolveSpot({ kind: 'slot', owner: 'me', slot: 'suit' }, c)).toMatchObject({ kind: 'slot', slot: 'suit' });
    expect(resolveSpot({ kind: 'slot', owner: 'body', slot: 'right' }, c)).toBeNull();
    expect(resolveSpot({ kind: 'store', store: 'mule', stack: 0 }, c)).toBeNull();
    expect(resolveSpot({ kind: 'store', store: 'backpack', stack: 0 }, c)).toMatchObject({ handsOnly: true });
    const body = Equipment.dressed();
    expect(resolveSpot({ kind: 'store', store: 'body', stack: -1 }, ctx({ body }))).toMatchObject({ cargo: body.backpack(), handsOnly: true });
    const locker = startLocker(ids());
    expect(resolveSpot({ kind: 'store', store: 'locker', stack: 0 }, ctx({ stores: { locker } }))).toMatchObject({ handsOnly: false });
    expect(itemAt({ kind: 'slot', owner: 'me', slot: 'right' }, c)?.id).toBe('laser1');
  });

  it('previews a stored item on its own slot, hand items in the right hand', () => {
    expect(previewSlot({ id: 'jet3' })).toBe('jet');
    expect(previewSlot({ id: 'charge', count: 2 })).toBe('right');
    const look = Equipment.dressed().look();
    expect(previewLook(look, 'jet', 'jet3')).toMatchObject({ jet: 'jet3', suit: 'suit1' });
    expect(look.jet).toBe('jet1');
  });

  it('shows the stats with before → after where they change', () => {
    const me = Equipment.dressed().look();
    const rows = statRows(statsOf(me), statsOf({ ...me, suit: 'suit3', boots: undefined }), 1.6);
    const row = (label: string) => rows.find((r) => r.label === label)!;
    expect(row('Carry limit here')).toMatchObject({ before: '188 kg', after: '344 kg', change: 'up' });
    expect(row('Air')).toMatchObject({ before: null, after: '10 min', change: '' });
    expect(row('Step-up')).toMatchObject({ before: '0.55 m', after: `${T.equip.bare.stepUp} m`, change: 'down' });
    expect(row('Walk speed').after).toBe(`${(T.onFoot.walk * T.equip.bare.speed).toFixed(1)} m/s`);
    expect(row('Lamp').after).toBe('none');
    expect(statRows(statsOf(me), statsOf(me), 0)[0].after).toBe('no limit');
  });

  it('lists a body’s hands, belt and backpack, then what is in its backpack', () => {
    const body = Equipment.start(ids());
    body.backpack()!.add({ kind: 'item', id: 'laser2', pack: null }, 9);
    const t = storeTiles('body', ctx({ body }));
    expect(t.map((x) => x.view.id)).toEqual(['laser1', 'charge', 'pack', 'backpack1', 'laser2']);
    expect(t[0].ref).toEqual({ kind: 'slot', owner: 'body', slot: 'right' });
    expect(t[4].ref).toEqual({ kind: 'store', store: 'body', stack: 0 });
  });

  it('lists stored items with their counts, and blocks and ore apart', () => {
    const locker = startLocker(ids());
    const tiles = storeTiles('locker', ctx({ stores: { locker } }));
    expect(tiles.find((t) => t.view.id === 'charge')?.view.count).toBe(T.equip.start.lockerCharges);
    expect(tiles.find((t) => t.view.id === 'suit3')?.tier).toBe(3);
    const bag = new Cargo(Infinity);
    bag.add({ kind: 'block', material: GRANITE }, 2700);
    bag.add({ kind: 'item', id: 'pack', pack: 3 }, 4);
    expect(storeTiles('backpack', ctx({ stores: { backpack: bag } })).map((t) => t.view.id)).toEqual(['pack']);
  });

  it('places the slots of layout C beside the figures', () => {
    const at = (x: number, y: number) => Object.fromEntries(SLOT_IDS.map((s) => [s, [x, y] as Px])) as Record<SlotId, Px>;
    const front = { ...at(150, 300), helmet: [150, 90] as Px, belt1: [120, 280] as Px, belt4: [180, 280] as Px };
    const pos = slotPositions(front, at(150, 250));
    expect(pos.helmet[1]).toBeLessThan(pos.suit[1]);
    expect(pos.belt2[0] - pos.belt1[0]).toBe(82);
    expect(pos.belt4[0] - pos.belt3[0]).toBe(82);
    expect(pos.breath[0]).toBeGreaterThan(pos.suit[0] + 200);
  });

  it('keys the context so the screen redraws only on a change', () => {
    const c = ctx();
    const k = contextKey(c);
    expect(contextKey(c)).toBe(k);
    c.me.beltKey(0);
    expect(contextKey(c)).not.toBe(k);
  });

  it('leaves pack charge out of the key, so charging aboard does not rebuild under a hover or drag', () => {
    const c = ctx();
    expect(contextKey({ ...c, charge: () => 0.31 })).toBe(contextKey({ ...c, charge: () => 0.32 }));
  });
});

describe('the hold and loads on the equipment screen', () => {
  const granite: ItemKind = { kind: 'block', material: GRANITE };
  /** Aboard: the backpack worn, a hold of 4 granite blocks (10.8 t) and 2 copper lumps, an empty mule. */
  const aboard = () => {
    const c = ctx({ aboard: true, commodities: ['iron', 'copper'] });
    const hold = new Cargo(40000);
    for (let i = 0; i < 4; i++) hold.add(granite, 2700);
    hold.add({ kind: 'ore', slot: 2 }, 12);
    hold.add({ kind: 'ore', slot: 2 }, 12);
    c.stores.hold = hold;
    c.stores.mule = new Cargo(10000);
    return { c, hold, mule: c.stores.mule };
  };
  const fromHold = (stack: number) => ({ kind: 'store', store: 'hold', stack }) as const;

  it('puts the Hold tab after the locker, before the backpack and the mule', () => {
    const { c } = aboard();
    c.stores.locker = new Cargo(Infinity);
    expect(storeTabs(c)).toEqual(['locker', 'hold', 'backpack', 'mule']);
  });

  it('gives the backpack the room under its own limit and the suit’s, worded by whichever binds', () => {
    // Equipment.start carries 29.5 kg: the laser with its pack, five charges and a spare pack.
    expect(loadEnd('backpack', ctx())).toMatchObject({ place: 'backpack', capKg: 60, freeKg: 60, full: 'Backpack full (0 of 60 kg)' });
    expect(loadEnd('backpack', ctx({ suitLimitKg: 50 }))).toMatchObject({ capKg: 50, freeKg: 20.5, full: 'Suit at its limit (30 of 50 kg)' });
    expect(loadEnd('hold', aboard().c)).toMatchObject({ capKg: 40000, full: 'Hold full (10.8 of 40 t)' });
    expect(loadEnd('body', ctx())).toBeNull();
  });

  it('says how many fit, or why not, for a drag over a tab', () => {
    const { c } = aboard();
    expect(fitText(fitLoad(fromHold(0), 'mule', c), 'mule', c)).toBe('Mule: 0 of 10 t, 3 fit');
    expect(tabVerdict(fromHold(0), 'mule', c)).toEqual({ ok: true, text: 'Mule: 0 of 10 t, 3 fit' });
    expect(tabVerdict(fromHold(0), 'backpack', c)).toEqual({ ok: false, text: 'Too heavy for the backpack: one block is 2.7 t' });
    expect(tabVerdict(fromHold(1), 'backpack', c)).toEqual({ ok: true, text: 'Backpack: 0 of 60 kg, 2 fit' });
    expect(tabVerdict({ kind: 'slot', owner: 'me', slot: 'right' }, 'hold', c)).toEqual({ ok: false, text: 'Only blocks and ore go in the hold' });
    expect(tabVerdict({ kind: 'slot', owner: 'me', slot: 'right' }, 'locker', c)).toEqual({ ok: true, text: '' });
    expect(tabVerdict(fromHold(0), 'hold', c)).toBeNull();
    expect(fitLoad({ kind: 'store', store: 'body', stack: 0 }, 'hold', c)).toEqual({ ok: false, why: 'Out of reach' });
  });

  it('moves n of a stack by name, and finds a stack again after the store changed', () => {
    const { c, hold, mule } = aboard();
    expect(moveLoadAt(fromHold(0), 'mule', 3, c)).toEqual({ ok: true });
    expect(mule.stacks[0]).toMatchObject({ count: 3, kg: 8100 });
    expect(fillBar('mule', c)).toEqual({ text: 'Mule 8.1 / 10 t', share: 0.81, over: false });
    const copper: ItemKind = { kind: 'ore', slot: 2 };
    hold.takeAt(0, 1); // the last granite block goes (the builder unit took it)
    expect(refindLoad(fromHold(1), copper, c)).toEqual(fromHold(0));
    hold.takeAt(0, 2);
    expect(refindLoad(fromHold(0), copper, c)).toBeNull();
  });

  it('shows blocks and ore as tiles with their mass, and the backpack’s with what a click does', () => {
    const { c } = aboard();
    expect(loadTiles('hold', c)).toEqual([
      { ref: fromHold(0), item: granite, count: 4, kg: 10800, keep: false, commodity: null, title: 'Granite block × 4 · 10.8 t · right-click: throw it out' },
      { ref: fromHold(1), item: { kind: 'ore', slot: 2 }, count: 2, kg: 24, keep: false, commodity: 'copper', title: 'Copper ore × 2 · 24 kg · right-click: throw it out' },
    ]);
    const bag = new Cargo(Infinity);
    bag.add(granite, 2700);
    bag.add({ kind: 'item', id: 'pack', pack: 3 }, 4);
    expect(loadTiles('backpack', ctx({ stores: { backpack: bag } })).map((t) => t.title))
      .toEqual(['Granite block · 2.7 t · click to keep it when the lander unloads · right-click: throw it out']);
    bag.setKeep(0, true);
    expect(loadTiles('backpack', ctx({ stores: { backpack: bag } }))[0].title).toBe('Granite block · 2.7 t · kept when the lander unloads (click to unmark) · right-click: throw it out');
  });

  it('fills the hold’s bar, and the backpack’s turns red while the suit is over its limit', () => {
    const { c } = aboard();
    expect(fillBar('hold', c)).toEqual({ text: 'Hold 10.8 / 40 t', share: 10824 / 40000, over: false });
    expect(fillBar('backpack', ctx())).toEqual({ text: 'Backpack 0 / 60 kg', share: 0, over: false });
    expect(fillBar('backpack', ctx({ suitLimitKg: 20 }))).toEqual({ text: "Load 30 / 20 kg: over the suit's limit", share: 1, over: true });
    expect(fillBar('locker', ctx({ stores: { locker: new Cargo(Infinity) } }))).toBeNull();
  });

  it('words what is dragged for the Set down strip', () => {
    const { c } = aboard();
    expect(dragTitle(fromHold(0), c)).toBe('Granite block × 4 · 10.8 t');
    expect(dragTitle({ kind: 'slot', owner: 'me', slot: 'belt1' }, c)).toBe('Charge × 5 · 13 kg');
    expect(dragTitle({ kind: 'slot', owner: 'me', slot: 'left' }, c)).toBe('');
  });

  it('keys the hold into the context, so the screen redraws when it changes', () => {
    const { c, hold } = aboard();
    const k = contextKey(c);
    hold.add(granite, 2700);
    expect(contextKey(c)).not.toBe(k);
  });
});

describe('a storage unit’s column on the equipment screen', () => {
  const granite: ItemKind = { kind: 'block', material: GRANITE };
  /** At a unit: the backpack worn, a near mule holding 2 granite blocks, and the unit's store (empty unless filled). */
  const atUnit = () => {
    const c = ctx({ commodities: ['iron', 'copper'] });
    const mule = new Cargo(10000), store = new BlockCargo(T.base.storage.kg);
    mule.add(granite, 2700);
    mule.add(granite, 2700);
    c.stores.mule = mule;
    c.stores.storage = store;
    return { c, mule, store };
  };
  const fromMule = (stack: number) => ({ kind: 'store', store: 'mule', stack }) as const;

  it('lists the column after the hold, before the backpack, named Storage unit with its tonnes', () => {
    const { c, store } = atUnit();
    c.stores.hold = new Cargo(40000);
    expect(storeTabs(c)).toEqual(['hold', 'storage', 'backpack', 'mule']);
    expect(STORE_NAME.storage).toBe('Storage unit');
    expect(TAB_NAME.storage).toBe('Storage unit');
    store.add(granite, 2700);
    expect(fillBar('storage', c)).toEqual({ text: 'Storage unit 2.7 / 10 t', share: 0.27, over: false });
    expect(tabVerdict(fromMule(0), 'storage', c)).toEqual({ ok: true, text: 'Storage unit: 2.7 of 10 t, 2 fit' });
    const k = contextKey(c);
    store.add(granite, 2700);
    expect(contextKey(c)).not.toBe(k);
  });

  it('moves stacks in and out, to its 10 t', () => {
    const { c, mule, store } = atUnit();
    expect(moveLoadAt(fromMule(0), 'storage', 2, c)).toEqual({ ok: true });
    expect(store.stacks[0]).toMatchObject({ count: 2, kg: 5400 });
    expect(mule.empty()).toBe(true);
    expect(moveLoadAt({ kind: 'store', store: 'storage', stack: 0 }, 'mule', 1, c)).toEqual({ ok: true });
    expect(store.stacks[0]).toMatchObject({ count: 1, kg: 2700 });
    expect(loadTiles('storage', c).map((t) => t.title)).toEqual(['Granite block · 2.7 t · right-click: throw it out']);
  });

  it('refuses a block moved into a full column, changing nothing', () => {
    const { c, mule, store } = atUnit();
    for (let i = 0; i < 3; i++) store.add(granite, 2700);
    // 8.1 t in: no room for another 2.7 t block.
    expect(tabVerdict(fromMule(0), 'storage', c)).toEqual({ ok: false, text: 'Storage unit full (8.1 of 10 t)' });
    expect(moveLoadAt(fromMule(0), 'storage', 1, c)).toEqual({ ok: false, why: 'Storage unit full (8.1 of 10 t)' });
    expect(store.kg()).toBe(8100);
    expect(mule.stacks[0].count).toBe(2);
  });

  it('takes no tool, pack or charge', () => {
    const { c, store } = atUnit();
    const right = { kind: 'slot', owner: 'me', slot: 'right' } as const, belt = { kind: 'slot', owner: 'me', slot: 'belt1' } as const;
    expect(tabVerdict(right, 'storage', c)).toEqual({ ok: false, text: 'Only blocks and ore go in the storage unit' });
    expect(tabVerdict(belt, 'storage', c)).toEqual({ ok: false, text: 'Only blocks and ore go in the storage unit' });
    expect(loadsOnly('storage')).toBe('Only blocks and ore go in the storage unit');
    expect(loadsOnly('hold')).toBe('Only blocks and ore go in the hold');
    expect(loadsOnly('mule')).toBeNull();
    // Even past the screen's words, the store itself refuses: the move changes nothing.
    const r = move(resolveSpot(right, c)!, resolveSpot({ kind: 'store', store: 'storage', stack: -1 }, c)!, { me: c.me, aboard: false, suitLimitKg: c.suitLimitKg });
    expect(r.ok).toBe(false);
    expect(store.empty()).toBe(true);
    expect(c.me.slots.right?.id).toBe('laser1');
  });
});

describe('wording of refused loads and the Set down strip', () => {
  const granite: ItemKind = { kind: 'block', material: GRANITE };
  const holdWith = (c: EquipContext, kg: number) => {
    const hold = new Cargo(40000);
    hold.add(granite, kg);
    c.stores.hold = hold;
    return { kind: 'store', store: 'hold', stack: 0 } as const;
  };
  it('says a body keeps its load when a load is dragged onto the Body tab', () => {
    const c = ctx({ aboard: true, body: Equipment.start(ids()) });
    const from = holdWith(c, 100);
    expect(tabVerdict(from, 'body', c)).toEqual({ ok: false, text: "A body's load comes home with the body" });
    expect(moveLoadAt(from, 'body', 1, c)).toEqual({ ok: false, why: "A body's load comes home with the body" });
  });
  it('blames the suit, not the backpack, when the suit’s limit is what binds', () => {
    const c = ctx({ aboard: true, suitLimitKg: 50 });
    const from = holdWith(c, 2700);
    expect(tabVerdict(from, 'backpack', c)).toEqual({ ok: false, text: 'Suit at its limit (30 of 50 kg)' });
  });
  it('shows the Set down strip green for loads and own hand items, red with the reason for worn kit and a body’s things', () => {
    const c = ctx({ aboard: true, body: Equipment.start(ids()) });
    c.me.slots.right = { id: 'laser1', pack: null };
    const from = holdWith(c, 100);
    expect(groundVerdict(from, c)).toEqual({ ok: true, text: '' });
    expect(groundVerdict({ kind: 'slot', owner: 'me', slot: 'right' }, c)).toEqual({ ok: true, text: '' });
    expect(groundVerdict({ kind: 'slot', owner: 'me', slot: 'suit' }, c)).toEqual({ ok: false, text: 'Only tools, packs and charges can be set down' });
    expect(groundVerdict({ kind: 'slot', owner: 'body', slot: 'right' }, c)).toEqual({ ok: false, text: 'Take it from the body first' });
    expect(groundVerdict({ kind: 'store', store: 'body', stack: 0 }, c)).toEqual({ ok: false, text: 'Take it from the body first' });
  });
});

describe('the mule tab Jump button (mule jets design, 7)', () => {
  it('says what the jets can do now', () => {
    expect(jumpButton({ tier: 3, wait: 0, busy: false })).toEqual({ text: 'Jump · Jets 3', ok: true });
    expect(jumpButton({ tier: 3, wait: 41.2, busy: false })).toEqual({ text: 'Jets 3 cooling · 42 s', ok: false });
    expect(jumpButton({ tier: 2, wait: 0, busy: true })).toEqual({ text: 'Jumping…', ok: false });
    expect(jumpButton({ tier: 0, wait: 0, busy: false })).toEqual({ text: 'No jets: a basic mule', ok: false });
  });

  it('redraws the screen as the cooldown passes a whole second, not within one', () => {
    const c = ctx({ muleJets: { tier: 3, wait: 41.6, busy: false } });
    const k = contextKey(c);
    expect(contextKey({ ...c, muleJets: { tier: 3, wait: 41.2, busy: false } })).toBe(k);
    expect(contextKey({ ...c, muleJets: { tier: 3, wait: 40.9, busy: false } })).not.toBe(k);
    expect(contextKey({ ...c, muleJets: { tier: 3, wait: 41.6, busy: true } })).not.toBe(k);
    expect(contextKey({ ...c, muleJets: null })).not.toBe(k);
  });
});
