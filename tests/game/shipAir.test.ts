import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Oxygen } from '../../src/game/oxygen';
import { ShipAir } from '../../src/game/shipAir';

const C = T.cockpit;
const FULL = C.o2Refills * T.onFoot.o2Seconds;

describe('ship air', () => {
  it('starts full: o2Refills suit tanks', () => {
    const a = ShipAir.full();
    expect(a.seconds).toBe(FULL);
    expect(a.share()).toBe(1);
  });

  it('refills a tank with only what it is missing', () => {
    const a = ShipAir.full();
    const tank = new Oxygen();
    tank.left = T.onFoot.o2Seconds - 100;
    expect(a.refill(tank)).toBe(100);
    expect(tank.left).toBe(T.onFoot.o2Seconds);
    expect(a.seconds).toBe(FULL - 100);
    expect(a.refill(tank)).toBe(0);
    expect(a.seconds).toBe(FULL - 100);
  });

  it('gives what is left when nearly empty, and ends suffocation when it gives anything', () => {
    const a = ShipAir.full();
    a.seconds = 40;
    const tank = new Oxygen();
    tank.left = 0;
    tank.suffocating = 12;
    expect(a.refill(tank)).toBe(40);
    expect(tank.left).toBe(40);
    expect(tank.suffocating).toBe(0);
    expect(a.seconds).toBe(0);
    const stuck = new Oxygen();
    stuck.left = 0;
    stuck.suffocating = 12;
    expect(a.refill(stuck)).toBe(0);
    expect(stuck.suffocating).toBe(12);
  });

  it('draws breath aboard and reports when empty', () => {
    const a = ShipAir.full();
    expect(a.breathe(10)).toBe(true);
    expect(a.seconds).toBe(FULL - 10);
    a.seconds = 5;
    expect(a.breathe(3)).toBe(true);
    expect(a.breathe(3)).toBe(false);
    expect(a.seconds).toBe(0);
    expect(a.breathe(1)).toBe(false);
  });

  it('warns once when crossing the warning level, and again after it rises above', () => {
    const a = ShipAir.full();
    expect(a.warned()).toBe(false);
    a.seconds = FULL * C.o2Warn + 1;
    expect(a.warned()).toBe(false);
    a.seconds = FULL * C.o2Warn - 1;
    expect(a.warned()).toBe(true);
    expect(a.warned()).toBe(false);
    a.seconds = 0;
    expect(a.warned()).toBe(false);
    a.seconds = FULL;
    expect(a.warned()).toBe(false);
    a.seconds = 1;
    expect(a.warned()).toBe(true);
  });

  it('round-trips through JSON and rejects corrupt input', () => {
    const a = ShipAir.full();
    a.breathe(1234);
    const b = ShipAir.fromJSON(JSON.parse(JSON.stringify(a.toJSON())));
    expect(b.seconds).toBe(a.seconds);
    for (const bad of [null, 5, {}, { seconds: -1 }, { seconds: FULL + 1 }, { seconds: NaN }, { seconds: '3' }, { seconds: 3, low: 'x' }]) {
      expect(() => ShipAir.fromJSON(bad)).toThrow();
    }
  });

  it("fills a bigger breathing pack's tank to its own capacity", () => {
    const a = ShipAir.full(), tank = new Oxygen();
    tank.setCapacity(2400);
    tank.left = 400;
    expect(a.refill(tank)).toBe(2000);
    expect(tank.left).toBe(2400);
  });
});
