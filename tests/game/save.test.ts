import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Crew } from '../../src/game/crew';
import { Oxygen } from '../../src/game/oxygen';
import { decodePlayer, encodePlayer, type PlayerRecord } from '../../src/game/save';
import { Cargo } from '../../src/game/cargo';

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
  return {
    v: 1, pad: 1, x: 10.5, y: -20, z: 30, yaw: 1.2, pitch: -0.3, shoulder: true, aboard: false, jet: 0.4,
    pack: new Cargo(Infinity), hold, oxygen, crew, tool: 'charge', tier: 2, chargeSize: 3,
  };
}

const bytes = (o: unknown) => new TextEncoder().encode(JSON.stringify(o));
const json = (r: PlayerRecord) => JSON.parse(new TextDecoder().decode(encodePlayer(r))) as Record<string, unknown>;

describe('player record', () => {
  it('round-trips with a pack, a hold, drained oxygen and a body', () => {
    const r = record();
    r.pack.add({ kind: 'block', material: 4 }, 10);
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
