import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Crew } from '../../src/game/crew';
import { Oxygen } from '../../src/game/oxygen';
import { decodePlayer, encodePlayer, type PlayerRecord } from '../../src/game/save';
import { Inventory } from '../../src/voxel/inventory';

function record(): PlayerRecord {
  const pack = new Inventory(T.onFoot.pack.slots, T.onFoot.pack.stack);
  pack.add({ kind: 'block', material: 3, slot: 0, tonnes: 0 });
  pack.add({ kind: 'ore', material: 0, slot: 2, tonnes: 1.5 });
  const hold = new Inventory(T.onFoot.hold.slots, T.onFoot.hold.stack);
  hold.add({ kind: 'block', material: 5, slot: 0, tonnes: 0 });
  const oxygen = new Oxygen();
  oxygen.step(T.onFoot.o2Seconds * 0.85, false);
  const crew = new Crew(1);
  crew.die({ x: 1, y: 2, z: 3 }, pack);
  return {
    v: 1, pad: 1, x: 10.5, y: -20, z: 30, yaw: 1.2, pitch: -0.3, shoulder: true, aboard: false, jet: 0.4,
    pack: new Inventory(T.onFoot.pack.slots, T.onFoot.pack.stack), hold, oxygen, crew, tool: 'charge', tier: 2, chargeSize: 3,
  };
}

const bytes = (o: unknown) => new TextEncoder().encode(JSON.stringify(o));
const json = (r: PlayerRecord) => JSON.parse(new TextDecoder().decode(encodePlayer(r))) as Record<string, unknown>;

describe('player record', () => {
  it('round-trips with a pack, a hold, drained oxygen and a body', () => {
    const r = record();
    r.pack.add({ kind: 'block', material: 4, slot: 0, tonnes: 0 });
    const back = decodePlayer(encodePlayer(r));
    expect(JSON.stringify(back)).toBe(JSON.stringify(r));
    expect(back.crew.bodies).toHaveLength(1);
    expect(back.oxygen.left).toBeLessThan(T.onFoot.o2Seconds);
  });

  it('throws on a wrong version, a NaN position, a bad tool, a bad tier and a bad charge size', () => {
    const bad = 'Player record is corrupt';
    expect(() => decodePlayer(bytes({ ...json(record()), v: 2 }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), x: 'NaN' }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), tool: 'borer' }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), tier: 9 }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), chargeSize: T.blockDig.chargeMax + 1 }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), pad: -1 }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), aboard: 1 }))).toThrow(bad);
    expect(() => decodePlayer(bytes({ ...json(record()), oxygen: null }))).toThrow(bad);
  });

  it('throws on bytes that are not JSON', () => {
    expect(() => decodePlayer(new Uint8Array([123, 1, 2]))).toThrow('Player record is corrupt');
  });
});
