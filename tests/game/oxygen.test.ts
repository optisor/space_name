import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { MAX_AIR, Oxygen } from '../../src/game/oxygen';

const O = T.onFoot;
const drain = (o: Oxygen, seconds: number, inside = false) => {
  const events: string[] = [];
  for (let t = 0; t < seconds; t += 0.5) events.push(...o.step(0.5, inside));
  return events;
};

describe('oxygen', () => {
  it('drains outside, warns at 20% and 10% once each, then suffocates and dies', () => {
    const o = new Oxygen();
    const e = drain(o, O.o2Seconds + O.suffocateSeconds + 1);
    expect(e).toEqual(['warn20', 'warn10', 'empty', 'dead']);
    expect(o.left).toBe(0);
  });

  it('does not drain inside the lander, and refilling ends suffocation', () => {
    const o = new Oxygen();
    drain(o, 100, true);
    expect(o.left).toBe(O.o2Seconds);
    drain(o, O.o2Seconds + 5);
    expect(o.suffocating).toBeGreaterThan(0);
    o.refill();
    expect(o.left).toBe(O.o2Seconds);
    expect(o.suffocating).toBe(0);
    expect(drain(o, 10)).toEqual([]);
  });

  it('fills part of the tank, returns what it took, ends suffocation and re-arms the warnings', () => {
    const o = new Oxygen();
    drain(o, O.o2Seconds + 5);
    expect(o.suffocating).toBeGreaterThan(0);
    expect(o.fill(O.o2Seconds / 2)).toBe(O.o2Seconds / 2);
    expect(o.left).toBe(O.o2Seconds / 2);
    expect(o.suffocating).toBe(0);
    expect(drain(o, O.o2Seconds * 0.45)).toEqual(['warn20', 'warn10']);
    o.left = O.o2Seconds - 10;
    expect(o.fill(50)).toBe(10);
    expect(o.left).toBe(O.o2Seconds);
    expect(o.fill(5)).toBe(0);
    expect(drain(o, O.o2Seconds * 0.85)).toEqual(['warn20']);
  });

  it('warns again after a refill', () => {
    const o = new Oxygen();
    drain(o, O.o2Seconds * 0.85);
    o.refill();
    expect(drain(o, O.o2Seconds * 0.85)).toEqual(['warn20']);
  });

  it('round-trips through JSON', () => {
    const o = new Oxygen();
    drain(o, 123);
    const b = Oxygen.fromJSON(JSON.parse(JSON.stringify(o.toJSON())));
    expect(b.left).toBe(o.left);
    expect(() => Oxygen.fromJSON({ left: -1, suffocating: 0 })).toThrow();
  });

  it('holds the breathing pack’s air: warnings, share and refill follow its capacity', () => {
    const o = new Oxygen();
    o.setCapacity(2400);
    o.refill();
    expect(o.share()).toBe(1);
    expect(drain(o, 2400 * 0.85)).toEqual(['warn20']);
    expect(o.left).toBeCloseTo(2400 * 0.15, 6);
    o.setCapacity(600); // a smaller pack holds what it can
    expect(o.left).toBeCloseTo(360, 6);
    expect(o.share()).toBeCloseTo(0.6, 9);
    expect(o.fill(1000)).toBeCloseTo(240, 6);
    o.setCapacity(0);
    expect(o.share()).toBe(0);
    expect(MAX_AIR).toBe(2400);
  });

  it('saves its capacity, and reads a record without one as the first pack', () => {
    const o = new Oxygen();
    o.setCapacity(1200);
    o.refill();
    expect(Oxygen.fromJSON(JSON.parse(JSON.stringify(o.toJSON()))).capacity).toBe(1200);
    expect(Oxygen.fromJSON({ left: 100, suffocating: 0 }).capacity).toBe(T.onFoot.o2Seconds);
    expect(() => Oxygen.fromJSON({ capacity: 300, left: 400, suffocating: 0 })).toThrow();
    expect(() => Oxygen.fromJSON({ capacity: MAX_AIR + 1, left: 0, suffocating: 0 })).toThrow();
  });
});
