import { describe, expect, it, vi } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { density } from '../../src/data/densities';
import { Base } from '../../src/game/base';
import { DecorState } from '../../src/decor/state';
import { Cargo } from '../../src/game/cargo';
import { Crew } from '../../src/game/crew';
import { ITEM_IDS } from '../../src/data/items';
import { packIdsIn, put, startLocker } from '../../src/game/equipment';
import { Gear } from '../../src/game/gear';
import { Lander } from '../../src/game/lander';
import { Mule } from '../../src/game/mule';
import { MULE_JETS_FITTED } from '../../src/game/muleJets';
import { Oxygen } from '../../src/game/oxygen';
import { ShipAir } from '../../src/game/shipAir';
import { decodePlayer, encodePlayer, type PlayerRecord } from '../../src/game/save';
import { BASALT, GRANITE, SAND } from '../../src/geology/materials';

const BAD = 'Player record is corrupt';
const blockKg = (m: number) => density(m) * 1000;
const bytes = (o: unknown) => new TextEncoder().encode(JSON.stringify(o));
const json = (r: PlayerRecord) => JSON.parse(new TextDecoder().decode(encodePlayer(r))) as Record<string, unknown>;
const stack = (c: Cargo, item: object) => c.stacks.find((s) => JSON.stringify(s.item) === JSON.stringify(item));

function record(): PlayerRecord {
  const gear = new Gear();
  const crew = Crew.start(() => gear.newPack());
  crew.current()!.backpack()!.add({ kind: 'block', material: GRANITE }, blockKg(GRANITE));
  crew.die({ x: 1, y: 2, z: 3 });
  const locker = startLocker(() => gear.newPack());
  const hold = new Cargo(T.gear.holdKg);
  hold.add({ kind: 'block', material: SAND }, 10);
  const oxygen = new Oxygen();
  oxygen.step(T.onFoot.o2Seconds * 0.85, false);
  gear.packs[0].charge = 0.4;
  const mule = new Mule(4, 5, 6);
  mule.mode = 'stay';
  mule.cargo.add({ kind: 'block', material: BASALT }, 100);
  return {
    v: 4, pad: 1, x: 10.5, y: -20, z: 30, yaw: 1.2, pitch: -0.3, shoulder: true, aboard: false, jet: 0.4,
    // In the order decodePlayer builds a record, so the two print the same.
    gear, hold, locker, mule, crew, oxygen, chargeSize: 3, shipAir: ShipAir.full(),
  };
}

/** A version 2 record: two lasers, four packs (1 loaded, 2 and 3 carried), 10 charges (5 carried), a body. */
function v2(o: Record<string, unknown> = {}): Record<string, unknown> {
  const pack = new Cargo(Infinity);
  pack.add({ kind: 'block', material: GRANITE }, blockKg(GRANITE));
  const body = new Cargo(Infinity);
  body.add({ kind: 'block', material: BASALT }, blockKg(BASALT));
  return {
    v: 2, pad: 1, x: 10.5, y: -20, z: 30, yaw: 1.2, pitch: -0.3, shoulder: true, aboard: false, jet: 0.4,
    gear: {
      lasers: 2, charges: 10, packs: [{ id: 1, charge: 0.4 }, { id: 2, charge: 1 }, { id: 3, charge: 0.7 }, { id: 4, charge: 1 }],
      slots: ['laser', 'charge', null, null], carriedPacks: [2, 3], carriedCharges: 5, loaded: 1, reserveKWh: 42,
    },
    pack: pack.toJSON(), hold: new Cargo(T.gear.holdKg).toJSON(), mule: new Mule(4, 5, 6).toJSON(),
    oxygen: { left: 300, suffocating: 0, warned: 0 },
    crew: { left: 2, bodies: [{ x: 1, y: 2, z: 3, pack: body.toJSON() }] },
    tool: 'laser', tier: 2, chargeSize: 3, ...o,
  };
}

/** A version 1 record as first released: slot inventories for the pack, the hold and each body's pack. */
function inventory(slots: ({ key: string; count: number; tonnes: number; keep: boolean } | null)[], size = slots.length) {
  return { v: 1, size, stack: 100, slots: [...slots, ...Array.from({ length: size - slots.length }, () => null)] };
}
function v1(pack: unknown, hold: unknown, bodyPack: unknown): Record<string, unknown> {
  const { gear: _g, mule: _m, ...rest } = v2();
  return { ...rest, v: 1, pack, hold, crew: { left: 1, bodies: [{ x: 1, y: 2, z: 3, pack: bodyPack }] } };
}

describe('player record', () => {
  it('round-trips version 4: kits, the locker, a body, the mule and the packs', () => {
    const r = record();
    const back = decodePlayer(encodePlayer(r));
    expect(back.v).toBe(4);
    expect(JSON.stringify(back)).toBe(JSON.stringify(r));
    expect(back.crew.bodies[0].kit.backpack()!.kg()).toBeCloseTo(blockKg(GRANITE), 6);
    expect(back.crew.current()!.slots.right).toEqual({ id: 'laser1', pack: 3 });
    expect(back.gear.packs[0].charge).toBe(0.4);
    expect(back.locker.stacks.length).toBe(r.locker.stacks.length);
    expect(back.mule.cargo.kg()).toBe(100);
  });

  it('round-trips the lying drops and the ship’s air', () => {
    const r = record();
    r.drops = [{ kind: 'block', material: GRANITE, slot: 0, tonnes: 0, x: 1.5, y: 10.125, z: -3 }];
    r.shipAir!.breathe(5000);
    const back = decodePlayer(encodePlayer(r));
    expect(back.drops).toEqual(r.drops);
    expect(back.shipAir!.seconds).toBe(r.shipAir!.seconds);
    const { shipAir: _s, ...without } = json(r);
    expect(decodePlayer(bytes(without)).shipAir!.seconds).toBe(ShipAir.full().seconds);
    expect(() => decodePlayer(bytes({ ...json(r), shipAir: { seconds: -1 } }))).toThrow(BAD);
  });

  it('rejects a drop of an unknown kind and keeps only the newest maxDrops drops', () => {
    const r = record();
    r.drops = [{ kind: 'block', material: GRANITE, slot: 0, tonnes: 0, x: 1.5, y: 10.125, z: -3 }];
    const bad = { ...json(r), drops: [{ kind: 'gem', material: 1, slot: 0, tonnes: 0, x: 0, y: 0, z: 0 }] };
    expect(() => decodePlayer(bytes(bad))).toThrow(BAD);
    const many = { ...json(r), drops: Array.from({ length: T.blockDig.maxDrops + 5 }, (_, i) => ({ ...r.drops![0], x: i })) };
    const kept = decodePlayer(bytes(many)).drops!;
    expect(kept).toHaveLength(T.blockDig.maxDrops);
    expect(kept[0].x).toBe(5);
    expect(decodePlayer(bytes(v2({ drops: many.drops }))).drops).toHaveLength(T.blockDig.maxDrops);
  });

  it('round-trips the tools, packs and charges lying on the ground; older records load with none', () => {
    const r = record();
    r.groundItems = [{ item: { id: 'laser2', pack: null }, x: 1, y: 10, z: 2 }, { item: { id: 'charge', count: 30 }, x: 1.6, y: 10, z: 2 }];
    r.groundItems[0].buried = 0.4;
    const back = decodePlayer(encodePlayer(r));
    expect(back.groundItems).toEqual(r.groundItems);
    // A bad depth in the dust is none; it never loses the item.
    const odd = json(r) as { groundItems: { buried?: unknown }[] };
    odd.groundItems[0].buried = 'deep';
    expect(decodePlayer(bytes(odd as never)).groundItems![0].buried).toBeUndefined();
    const { groundItems: _g, ...without } = json(r);
    expect(decodePlayer(bytes(without)).groundItems).toBeUndefined();
    // Version 3 never wrote them: a v3 record loads with none.
    expect(decodePlayer(bytes({ ...json(r), v: 3 })).groundItems).toBeUndefined();
  });

  it('keeps the decor changes of a planet, and loads an older record with none (surface decor design, 11)', () => {
    const r = record();
    r.decor = new DecorState();
    r.decor.gone.add(4096 * 3 + 1);
    const back = decodePlayer(encodePlayer(r));
    expect([...back.decor!.gone]).toEqual([4096 * 3 + 1]);
    delete r.decor;
    expect(decodePlayer(encodePlayer(r)).decor).toBeUndefined();
  });

  it('drops only a corrupt decor list, with a warning, and keeps the rest of the record', () => {
    const r = record();
    r.base = new Base();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const back = decodePlayer(bytes({ ...json(r), decor: { v: 1, gen: T.decor.gen, gone: [-5], searched: [], moved: [] } }));
    expect(back.decor).toBeUndefined();
    expect(back.base).toBeDefined();
    expect(back.pad).toBe(r.pad);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('rejects worn kit or a bad place on the ground, and counts a pack lying there as held', () => {
    const j = json(record());
    const at = { x: 0, y: 0, z: 0 };
    expect(() => decodePlayer(bytes({ ...j, groundItems: [{ item: { id: 'suit2' }, ...at }] }))).toThrow(BAD);
    expect(() => decodePlayer(bytes({ ...j, groundItems: [{ item: { id: 'laser1', pack: null }, ...at, x: 'a' }] }))).toThrow(BAD);
    expect(() => decodePlayer(bytes({ ...j, groundItems: {} }))).toThrow(BAD);
    // Pack 3 is in the living crew member's laser; pack 99 is not owned.
    expect(() => decodePlayer(bytes({ ...j, groundItems: [{ item: { id: 'pack', pack: 3 }, ...at }] }))).toThrow(BAD);
    expect(() => decodePlayer(bytes({ ...j, groundItems: [{ item: { id: 'pack', pack: 99 }, ...at }] }))).toThrow(BAD);
  });

  it('throws on a wrong version, a NaN position, a bad charge size and other bad fields', () => {
    const j = json(record());
    for (const bad of [{ v: 5 }, { x: 'NaN' }, { chargeSize: T.blockDig.chargeMax + 1 }, { pad: -1 }, { aboard: 1 }, { oxygen: null },
      { gear: null }, { locker: null }, { hold: inventory([]) }, { mule: { ...(j.mule as object), mode: 'sit' } }, { crew: { kits: 3 } }]) {
      expect(() => decodePlayer(bytes({ ...j, ...bad }))).toThrow(BAD);
    }
  });

  it('throws when a pack is held twice or is not owned', () => {
    const r = record();
    put(r.locker, { id: 'pack', pack: 3 }); // also in the living crew member's laser
    expect(() => decodePlayer(encodePlayer(r))).toThrow(BAD);
    const s = record();
    put(s.locker, { id: 'pack', pack: 99 });
    expect(() => decodePlayer(encodePlayer(s))).toThrow(BAD);
  });

  it('throws on bytes that are not JSON', () => {
    expect(() => decodePlayer(new Uint8Array([123, 1, 2]))).toThrow(BAD);
  });

  describe('version 2', () => {
    it('puts the laser in the right hand, charges on belt 1, a spare on belt 2, and the rest in the locker', () => {
      const r = decodePlayer(bytes(v2()));
      expect(r.v).toBe(4);
      const kit = r.crew.current()!;
      expect(kit.slots.right).toEqual({ id: 'laser1', pack: 1 });
      expect(kit.slots.belt1).toEqual({ id: 'charge', count: 5 });
      expect(kit.slots.belt2).toEqual({ id: 'pack', pack: 2 });
      expect(['suit', 'helmet', 'breath', 'jet', 'backpack', 'boots'].map((s) => kit.slots[s as 'suit']?.id))
        .toEqual(['suit1', 'helmet1', 'breath1', 'jet1', 'backpack1', 'boots1']);
      expect(kit.backpack()!.kg()).toBeCloseTo(blockKg(GRANITE), 6);
      expect(packIdsIn(r.locker).sort()).toEqual([3, 4]);
      expect(stack(r.locker, { kind: 'item', id: 'laser1', pack: null })?.count).toBe(2); // the second laser and the every-tier one
      expect(stack(r.locker, { kind: 'item', id: 'charge' })?.count).toBe(5);
      for (const id of ITEM_IDS) if (id !== 'fuel') expect(r.locker.stacks.some((s) => s.item.kind === 'item' && s.item.id === id)).toBe(true); // Old saves get no starter fuel (reactors design).
      expect(r.gear.reserveKWh).toBe(42);
      expect(r.gear.chargeOf(1)).toBe(0.4);
      expect(r.oxygen.capacity).toBe(T.onFoot.o2Seconds);
    });

    it('gives the crew still aboard kits of their own and the bodies their backpacks', () => {
      const r = decodePlayer(bytes(v2()));
      expect(r.crew.left).toBe(2);
      expect(r.crew.kits[1].slots.right?.id).toBe('laser1');
      expect(r.gear.packs).toHaveLength(6);
      expect(r.crew.bodies).toHaveLength(1);
      expect(r.crew.bodies[0].kit.slots.suit?.id).toBe('suit1');
      expect(r.crew.bodies[0].kit.backpack()!.kg()).toBeCloseTo(blockKg(BASALT), 6);
      expect(JSON.stringify(decodePlayer(encodePlayer(r)))).toBe(JSON.stringify(r));
    });

    it('keeps a lost crew’s hand items in the locker', () => {
      const r = decodePlayer(bytes(v2({ crew: { left: 0, bodies: [] } })));
      expect(r.crew.left).toBe(0);
      expect(packIdsIn(r.locker).sort()).toEqual([1, 2, 3, 4]);
    });

    it('keeps a lost crew’s kit and backpack: the contents in the hold, past its room in the locker', () => {
      const r = decodePlayer(bytes(v2({ crew: { left: 0, bodies: [] } })));
      expect(stack(r.hold, { kind: 'block', material: GRANITE })?.count).toBe(1);
      expect(stack(r.locker, { kind: 'item', id: 'suit1' })?.count).toBe(2); // the worn one and the every-tier one
      expect(stack(r.locker, { kind: 'item', id: 'backpack1' })?.count).toBe(2);
      const full = decodePlayer(bytes(v2({ crew: { left: 0, bodies: [] }, hold: new Cargo(1000).toJSON() })));
      expect(full.hold.empty()).toBe(true);
      expect(stack(full.locker, { kind: 'block', material: GRANITE })?.count).toBe(1);
      expect(JSON.stringify(decodePlayer(encodePlayer(full)))).toBe(JSON.stringify(full));
    });

    it('throws on a bad tool, tier or gear in an old record', () => {
      expect(() => decodePlayer(bytes(v2({ tool: 'borer' })))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v2({ tier: 9 })))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v2({ pack: { v: 1 } })))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v2({ hold: inventory([]) })))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v2({ mule: { ...(v2().mule as object), mode: 'sit' } })))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v2({ mule: undefined })))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v2({ crew: { left: -1, bodies: [] } })))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v2({ crew: { left: 1, bodies: [{ x: 'a', y: 0, z: 0, pack: new Cargo(Infinity).toJSON() }] } })))).toThrow(BAD);
      const g = v2().gear as Record<string, unknown>;
      for (const bad of [null, { ...g, loaded: 9 }, { ...g, lasers: -1 }, { ...g, charges: 1.5 }, { ...g, slots: ['borer', null, null, null] },
        { ...g, slots: 'laser' }, { ...g, packs: [{ id: 1, charge: 1.2 }] }, { ...g, packs: [...(g.packs as object[]), { id: 1, charge: 1 }] },
        { ...g, carriedPacks: [1] }, { ...g, carriedPacks: [7] }, { ...g, carriedPacks: [2, 2] }, { ...g, carriedCharges: 11 },
        { ...g, reserveKWh: T.gear.reserveKWh + 1 }, { ...g, reserveKWh: '42' }]) {
        expect(() => decodePlayer(bytes(v2({ gear: bad })))).toThrow(BAD);
      }
      // A laser with no pack loaded reads.
      expect(decodePlayer(bytes(v2({ gear: { ...g, loaded: null } }))).crew.current()!.slots.right).toEqual({ id: 'laser1', pack: null });
    });
  });

  describe('version 1', () => {
    const landers = [{ x: 0, y: 0, z: 0 }, { x: 100, y: 7, z: -50 }];

    it('converts the original slot inventories with nothing lost', () => {
      const pack = inventory([{ key: `b:${GRANITE}`, count: 40, tonnes: 0, keep: true }, { key: 'o:2', count: 2, tonnes: 3.5, keep: false }], 24);
      const hold = inventory([{ key: `b:${GRANITE}`, count: 5, tonnes: 0, keep: false }, { key: `b:${SAND}`, count: 7, tonnes: 0, keep: false }], 60);
      const body = inventory([{ key: `b:${BASALT}`, count: 9, tonnes: 0, keep: false }, { key: 'o:2', count: 1, tonnes: 0.5, keep: false }], 24);
      const r = decodePlayer(bytes(v1(pack, hold, body)), landers);
      expect(r.v).toBe(4);
      expect(r.crew.current()!.backpack()!.empty()).toBe(true);
      expect(stack(r.hold, { kind: 'block', material: GRANITE })).toMatchObject({ count: 45, kg: 45 * blockKg(GRANITE) });
      expect(stack(r.hold, { kind: 'block', material: SAND })).toMatchObject({ count: 7, kg: 7 * blockKg(SAND) });
      expect(stack(r.hold, { kind: 'ore', slot: 2 })).toMatchObject({ count: 2, kg: 3500 });
      expect(r.hold.stacks.every((s) => !s.keep)).toBe(true);
      const b = r.crew.bodies[0].kit.backpack()!;
      expect(stack(b, { kind: 'block', material: BASALT })).toMatchObject({ count: 9, kg: 9 * blockKg(BASALT) });
      expect(stack(b, { kind: 'ore', slot: 2 })).toMatchObject({ count: 1, kg: 500 });
      expect(r.crew.current()!.slots.right).toEqual({ id: 'laser1', pack: 1 });
      expect(JSON.stringify(decodePlayer(encodePlayer(r)))).toBe(JSON.stringify(r));
    });

    it('converts the interim cargo record the same way', () => {
      const pack = new Cargo(Infinity);
      pack.add({ kind: 'block', material: GRANITE }, blockKg(GRANITE));
      pack.add({ kind: 'ore', slot: 2 }, 1200);
      const hold = new Cargo(500000);
      hold.add({ kind: 'block', material: GRANITE }, blockKg(GRANITE));
      const body = new Cargo(Infinity);
      body.add({ kind: 'block', material: BASALT }, blockKg(BASALT));
      const r = decodePlayer(bytes(v1(pack.toJSON(), hold.toJSON(), body.toJSON())), landers);
      expect(r.hold.limitKg).toBe(T.gear.holdKg);
      expect(r.hold.kg()).toBeCloseTo(2 * blockKg(GRANITE) + 1200, 6);
      expect(stack(r.hold, { kind: 'block', material: GRANITE })?.count).toBe(2);
      expect(r.crew.bodies[0].kit.backpack()!.kg()).toBeCloseTo(blockKg(BASALT), 6);
      expect(r.crew.current()!.backpack()!.empty()).toBe(true);
    });

    it('puts the mule 3 m beside the lander spawn point of the saved pad, or beside the saved position', () => {
      const r = decodePlayer(bytes(v1(inventory([]), inventory([]), inventory([]))), landers);
      const s = new Lander(landers[1]).spawnPoint();
      expect([r.mule.x, r.mule.y, r.mule.z]).toEqual([s.x + 3, s.y, s.z]);
      const q = decodePlayer(bytes(v1(inventory([]), inventory([]), inventory([]))));
      expect([q.mule.x, q.mule.y, q.mule.z]).toEqual([13.5, -20, 30]);
    });

    it('fits the converted mule with the jets every mule has for now (mule jets design, 4)', () => {
      const r = decodePlayer(bytes(v1(inventory([]), inventory([]), inventory([]))), landers);
      expect(r.mule.jets.tier).toBe(MULE_JETS_FITTED);
    });

    it('raises the hold limit rather than drop items', () => {
      const big = inventory([{ key: 'o:1', count: 100, tonnes: 600, keep: false }], 24);
      const r = decodePlayer(bytes(v1(big, inventory([]), inventory([]))), landers);
      expect(r.hold.kg()).toBe(600000);
      expect(decodePlayer(encodePlayer(r)).hold.kg()).toBe(600000);
    });

    it('throws when a version 1 pack is corrupt', () => {
      expect(() => decodePlayer(bytes(v1(inventory([{ key: 'x:1', count: 1, tonnes: 0, keep: false }]), inventory([]), inventory([]))))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v1(inventory([]), null, inventory([]))))).toThrow(BAD);
      expect(() => decodePlayer(bytes(v1(inventory([]), inventory([]), { v: 1 })))).toThrow(BAD);
    });
  });
});

describe('the base in the record', () => {
  it('keeps a base, and a record without one loads with none', () => {
    const r = record();
    const base = new Base();
    base.add({ kind: 'solar', x: 30, y: 0.2, z: 40, yaw: 0.5, legs: [0.2, 0.3, 0.4, 0.5] });
    base.water = 12;
    r.base = base;
    const back = decodePlayer(encodePlayer(r));
    expect(back.base?.toJSON()).toEqual(base.toJSON());
    expect('base' in decodePlayer(encodePlayer(record()))).toBe(false);
  });

  it('rejects a broken base as a corrupt record', () => {
    const j = json(record());
    expect(() => decodePlayer(bytes({ ...j, base: { v: 1, nextId: 1, water: -1, oxygen: 0, hopper: 0, modules: [] } }))).toThrow(BAD);
  });
});

describe('the sky in the record', () => {
  it('keeps the sky clock, and loads a record without one', () => {
    const r = { ...record(), sky: { clock: 1234.5 } };
    expect(decodePlayer(encodePlayer(r)).sky).toEqual({ clock: 1234.5 });
    const { sky: _, ...old } = r;
    expect(decodePlayer(encodePlayer(old)).sky).toBeUndefined();
  });

  it('loads with the sky dropped when the clock is bad, with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const r = record();
    for (const sky of [{ clock: -1 }, 'noon', 5, null, { clock: 'x' }, { clock: Number.NaN }, { clock: Infinity }]) {
      const got = decodePlayer(encodePlayer({ ...r, sky } as unknown as typeof r));
      expect(got.sky).toBeUndefined();
      expect(got.x).toBe(r.x);
    }
    expect(warn).toHaveBeenCalledTimes(7);
    warn.mockRestore();
  });
});
