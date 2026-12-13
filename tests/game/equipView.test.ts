import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { GRANITE } from '../../src/geology/materials';
import { Cargo } from '../../src/game/cargo';
import { Equipment, SLOT_IDS, startLocker, statsOf, type SlotId } from '../../src/game/equipment';
import {
  contextKey, itemAt, looseLines, previewLook, previewSlot, resolveSpot, slotPositions, statRows, storeTabs, storeTiles,
  type EquipContext, type Px,
} from '../../src/game/equipView';

const ids = () => {
  let n = 0;
  return () => ++n;
};
const ctx = (o: Partial<EquipContext> = {}): EquipContext => {
  const p = ids();
  const me = Equipment.start(p);
  return { me, body: null, aboard: false, gravity: 1.6, stores: { backpack: me.backpack()! }, charge: () => 1, commodities: [], ...o };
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
    expect(looseLines(bag, [])).toEqual([{ stack: 0, name: 'Granite block', colour: expect.any(Number), count: 1, kg: 2700, keep: false }]);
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
