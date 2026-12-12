import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { density } from '../../src/data/densities';
import { Cargo } from '../../src/game/cargo';
import { BASALT, GRANITE, SAND } from '../../src/geology/materials';
import { Crew } from '../../src/game/crew';
import { Gear } from '../../src/game/gear';
import { Lander } from '../../src/game/lander';
import { Mule } from '../../src/game/mule';
import { Oxygen } from '../../src/game/oxygen';
import { ShipAir } from '../../src/game/shipAir';
import { decodePlayer, encodePlayer, type PlayerRecord } from '../../src/game/save';

function record(): PlayerRecord {
  const pack = new Cargo(Infinity);
  pack.add({ kind: 'block', material: 3 }, 10);
  pack.add({ kind: 'ore', slot: 2 }, 1500);
  const hold = new Cargo(T.gear.holdKg);
  hold.add({ kind: 'block', material: 5 }, 10);
  const oxygen = new Oxygen();
  oxygen.step(T.onFoot.o2Seconds * 0.85, false);
  const crew = new Crew(1);
  crew.die({ x: 1, y: 2, z: 3 }, pack);
  const gear = Gear.start();
  gear.packs[0].charge = 0.4;
  const mule = new Mule(4, 5, 6);
  mule.mode = 'stay';
  mule.cargo.add({ kind: 'block', material: 4 }, 100);
  return {
    v: 2, pad: 1, x: 10.5, y: -20, z: 30, yaw: 1.2, pitch: -0.3, shoulder: true, aboard: false, jet: 0.4,
    gear, pack: new Cargo(Infinity), hold, mule, oxygen, crew, tool: 'charge', tier: 2, chargeSize: 3, shipAir: ShipAir.full(),
  };
}

const bytes = (o: unknown) => new TextEncoder().encode(JSON.stringify(o));
const json = (r: PlayerRecord) => JSON.parse(new TextDecoder().decode(encodePlayer(r))) as Record<string, unknown>;

/** A version 1 record as first released: slot inventories for the pack, the hold and each body's pack. */
function inventory(slots: ({ key: string; count: number; tonnes: number; keep: boolean } | null)[], size = slots.length) {
  return { v: 1, size, stack: 100, slots: [...slots, ...Array.from({ length: size - slots.length }, () => null)] };
}
function v1(pack: unknown, hold: unknown, bodyPack: unknown): Record<string, unknown> {
  const { gear: _g, mule: _m, ...rest } = json(record());
  return { ...rest, v: 1, pack, hold, crew: { left: 1, bodies: [{ x: 1, y: 2, z: 3, pack: bodyPack }] } };
}
const blockKg = (m: number) => density(m) * 1000;

describe('player record', () => {
  it('round-trips version 2 with gear, a pack, a hold, the mule, drained oxygen and a body', () => {
    const r = record();
    r.pack.add({ kind: 'block', material: 4 }, 10);
    const back = decodePlayer(encodePlayer(r));
    expect(back.v).toBe(2);
    expect(JSON.stringify(back)).toBe(JSON.stringify(r));
    expect(back.crew.bodies).toHaveLength(1);
    expect(back.oxygen.left).toBeLessThan(T.onFoot.o2Seconds);
    expect(back.gear.packs[0].charge).toBe(0.4);
    expect(back.mule.mode).toBe('stay');
    expect(back.mule.cargo.kg()).toBe(100);
  });

  it('encodes and decodes a record whose every charge is spent', () => {
    const r = record();
    r.gear.setSpares(1, r.gear.charges);
    while (r.gear.useCharge());
    expect(r.gear.charges).toBe(0);
    const back = decodePlayer(encodePlayer(r));
    expect(back.gear.charges).toBe(0);
    expect(back.gear.slots).toContain('charge');
  });

  it('round-trips the lying drops, and reads a version 2 record without them', () => {
    const r = record();
    r.drops = [
      { kind: 'block', material: GRANITE, slot: 0, tonnes: 0, x: 1.5, y: 10.125, z: -3 },
      { kind: 'ore', material: BASALT, slot: 2, tonnes: 0.4, x: 2, y: 10.1, z: 4 },
    ];
    expect(decodePlayer(encodePlayer(r)).drops).toEqual(r.drops);
    const none = record();
    expect(json(none).drops).toBeUndefined();
    expect(decodePlayer(encodePlayer(none)).drops).toBeUndefined();
    const bad = { ...json(r), drops: [{ kind: 'gem', material: 1, slot: 0, tonnes: 0, x: 0, y: 0, z: 0 }] };
    expect(() => decodePlayer(bytes(bad))).toThrow('Player record is corrupt');
    const many = { ...json(r), drops: Array.from({ length: T.blockDig.maxDrops + 5 }, (_, i) => ({ ...r.drops![0], x: i })) };
    const kept = decodePlayer(bytes(many)).drops!;
    expect(kept).toHaveLength(T.blockDig.maxDrops);
    expect(kept[0].x).toBe(5);
  });

  it("round-trips the ship's air, and reads a version 2 record without it as full", () => {
    const r = record();
    r.shipAir!.breathe(5000);
    expect(decodePlayer(encodePlayer(r)).shipAir!.seconds).toBe(r.shipAir!.seconds);
    const { shipAir: _s, ...without } = json(r);
    expect(decodePlayer(bytes(without)).shipAir!.seconds).toBe(ShipAir.full().seconds);
    expect(() => decodePlayer(bytes({ ...json(r), shipAir: { seconds: -1 } }))).toThrow('Player record is corrupt');
  });

  it('throws on a wrong version, a NaN position, a bad tool, a bad tier and a bad charge size', () => {
    const bad = 'Player record is corrupt';
    expect(() => decodePlayer(bytes({ ...json(record()), v: 3 }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), x: 'NaN' }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), tool: 'borer' }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), tier: 9 }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), chargeSize: T.blockDig.chargeMax + 1 }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), pad: -1 }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), aboard: 1 }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), oxygen: null }))).toThrow(bad);
  });

  it('throws on a corrupt gear, mule, pack or hold in version 2', () => {
    const bad = 'Player record is corrupt';
    const j = json(record());
    expect(() => decodePlayer(bytes({ ...j, gear: null }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...j, gear: { ...(j.gear as object), lasers: -1 } }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...j, mule: { ...(j.mule as object), mode: 'sit' } }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...j, mule: undefined }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...j, pack: { v: 1 } }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...j, hold: inventory([]) }))).toThrow(bad);
  });

  it('throws on bytes that are not JSON', () => {
    expect(() => decodePlayer(new Uint8Array([123, 1, 2]))).toThrow('Player record is corrupt');
  });

  describe('version 1', () => {
    const landers = [{ x: 0, y: 0, z: 0 }, { x: 100, y: 7, z: -50 }];

    it('converts the original slot inventories with nothing lost', () => {
      const pack = inventory([{ key: `b:${GRANITE}`, count: 40, tonnes: 0, keep: true }, { key: 'o:2', count: 2, tonnes: 3.5, keep: false }], 24);
      const hold = inventory([{ key: `b:${GRANITE}`, count: 5, tonnes: 0, keep: false }, { key: `b:${SAND}`, count: 7, tonnes: 0, keep: false }], 60);
      const body = inventory([{ key: `b:${BASALT}`, count: 9, tonnes: 0, keep: false }, { key: 'o:2', count: 1, tonnes: 0.5, keep: false }], 24);
      const r = decodePlayer(bytes(v1(pack, hold, body)), landers);
      expect(r.v).toBe(2);
      expect(r.pack.empty()).toBe(true);
      const count = (c: Cargo, item: object) => c.stacks.find((s) => JSON.stringify(s.item) === JSON.stringify(item));
      expect(count(r.hold, { kind: 'block', material: GRANITE })).toMatchObject({ count: 45, kg: 45 * blockKg(GRANITE) });
      expect(count(r.hold, { kind: 'block', material: SAND })).toMatchObject({ count: 7, kg: 7 * blockKg(SAND) });
      expect(count(r.hold, { kind: 'ore', slot: 2 })).toMatchObject({ count: 2, kg: 3500 });
      expect(r.hold.kg()).toBeCloseTo(45 * blockKg(GRANITE) + 7 * blockKg(SAND) + 3500, 6);
      expect(r.hold.stacks.every((s) => !s.keep)).toBe(true);
      expect(r.crew.bodies).toHaveLength(1);
      const b = r.crew.bodies[0].pack;
      expect(count(b, { kind: 'block', material: BASALT })).toMatchObject({ count: 9, kg: 9 * blockKg(BASALT) });
      expect(count(b, { kind: 'ore', slot: 2 })).toMatchObject({ count: 1, kg: 500 });
      expect(JSON.stringify(r.gear)).toBe(JSON.stringify(Gear.start()));
      // Round-trips as a version 2 record.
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
      expect(r.hold.stacks.find((s) => s.item.kind === 'block')?.count).toBe(2);
      expect(r.crew.bodies[0].pack.kg()).toBeCloseTo(blockKg(BASALT), 6);
    });

    it('puts the mule 3 m beside the lander spawn point of the saved pad', () => {
      const r = decodePlayer(bytes(v1(inventory([]), inventory([]), inventory([]))), landers);
      const s = new Lander(landers[1]).spawnPoint();
      expect([r.mule.x, r.mule.y, r.mule.z]).toEqual([s.x + 3, s.y, s.z]);
      expect(r.mule.mode).toBe('follow');
    });

    it('without landers the mule goes beside the saved position', () => {
      const r = decodePlayer(bytes(v1(inventory([]), inventory([]), inventory([]))));
      expect([r.mule.x, r.mule.y, r.mule.z]).toEqual([13.5, -20, 30]);
    });

    it('raises the hold limit rather than drop items', () => {
      const big = inventory([{ key: 'o:1', count: 100, tonnes: 600, keep: false }], 24); // 600 t = 600000 kg
      const r = decodePlayer(bytes(v1(big, inventory([]), inventory([]))), landers);
      expect(r.hold.kg()).toBe(600000);
      expect(r.hold.limitKg).toBeGreaterThanOrEqual(600000);
      expect(decodePlayer(encodePlayer(r)).hold.kg()).toBe(600000);
    });

    it('throws when a version 1 pack is corrupt', () => {
      const bad = 'Player record is corrupt';
      expect(() => decodePlayer(bytes(v1(inventory([{ key: 'x:1', count: 1, tonnes: 0, keep: false }]), inventory([]), inventory([]))))).toThrow(bad);
      expect(() => decodePlayer(bytes(v1(inventory([]), null, inventory([]))))).toThrow(bad);
      expect(() => decodePlayer(bytes(v1(inventory([]), inventory([]), { v: 1 })))).toThrow(bad);
    });
  });
});
