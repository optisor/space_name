import { describe, expect, it } from 'vitest';
import { NO_PARTS, SHIP_IDS, SHIPS, shipSpec, type Parts, type ShipId } from '../../src/data/ships';
import { Flight, NO_FLIGHT_INPUT, type FlightInput, type FlightWorld } from '../../src/game/flight';

const DT = 1 / 60, W: FlightWorld = { gravity: 1.62, air: false, wind: { x: 0, z: 0 }, solid: (_x, y) => -y, ground: () => 0 };
const up = (id: ShipId, parts: Partial<Parts> = {}) => {
  const f = new Flight(shipSpec(id, { ...NO_PARTS(), ...parts }));
  f.landed = false;
  f.y = 5000;
  return f;
};
const hold = (f: Flight, s: number, k: Partial<FlightInput>, kg = 0) => {
  for (let i = 0; i < s * 60; i++) f.step(DT, { ...NO_FLIGHT_INPUT, ...k }, W, kg);
};
/** s until the engine gives this much. */
const until = (f: Flight, engine: boolean, at: number) => {
  let s = 0;
  while (engine ? f.throttle < at - 1e-9 : f.throttle > at + 1e-9) {
    hold(f, DT, { engine });
    s += DT;
  }
  return s;
};

describe('how each shuttle flies (ship looks design)', () => {
  it('only the Pioneer has no habit, and the others say theirs in a line', () => {
    for (const id of SHIP_IDS) expect(SHIPS[id].habit.line === '', id).toBe(id === 'basic');
  });
  it('the Needle’s engine wakes slowly and burns on', () => {
    const f = up('needle');
    expect(until(f, true, 1)).toBeCloseTo(0.9, 1);
    const v = f.vy;
    expect(until(f, false, 0)).toBeCloseTo(1.6, 1);
    expect(f.vy).toBeGreaterThan(v + 3);
  });
  it('the Bulldog gives all or nothing, more than twice what holds her up, and leans slowly', () => {
    const f = up('bulldog');
    expect(until(f, true, 1)).toBeLessThan(0.06);
    hold(f, 1, { engine: true });
    const v = f.vy;
    hold(f, 1, { engine: true });
    expect(f.vy - v).toBeGreaterThan(W.gravity);
    const lean = (id: ShipId) => {
      const g = up(id);
      hold(g, 0.5, { right: 1 });
      return g.tiltR;
    };
    expect(lean('bulldog')).toBeLessThan(0.55 * lean('basic'));
    expect(SHIPS.bulldog.legs).toBe(2 * SHIPS.basic.legs);
  });
  it('the Scout goes on leaning until she is leaned back; with steering help she stops, later than others', () => {
    const f = up('scout');
    hold(f, 0.25, { forward: 1 });
    const at = f.tiltF;
    hold(f, 0.5, {});
    expect(f.tiltF).toBeGreaterThan(at + 0.2);
    hold(f, 0.25, { forward: -1 });
    const still = f.tiltF;
    hold(f, 0.5, {});
    expect(f.tiltF).toBeCloseTo(still, 1);
    const rights = (id: ShipId) => {
      const g = up(id, { steering: 1 });
      hold(g, 0.4, { forward: 1 });
      let s = 0;
      for (; Math.abs(g.tiltF) > 0.03 && s < 20; s += DT) hold(g, DT, {});
      return s;
    };
    expect(rights('scout')).toBeLessThan(12);
    expect(rights('scout')).toBeGreaterThan(rights('basic'));
  });
  it('the Crew ship rights herself and never leans over 17 degrees', () => {
    const f = up('crew');
    hold(f, 5, { forward: 1, right: 1 });
    expect((f.tilt() * 180) / Math.PI).toBeLessThan(17.3);
    expect((f.tilt() * 180) / Math.PI).toBeGreaterThan(15);
    hold(f, 4, {});
    expect(f.tilt()).toBeLessThan(0.02);
  });
  it('the Hauler’s load swings and pulls her, more the fuller she is, not at all when empty', () => {
    const swung = (share: number) => {
      const f = up('hauler'), kg = share * SHIPS.hauler.holdKg;
      hold(f, 0.6, { right: 1 }, kg);
      hold(f, 2, { engine: true }, kg);
      hold(f, 0.6, { right: -1 }, kg);
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < 300; i++) {
        hold(f, DT, {}, kg);
        lo = Math.min(lo, f.vx);
        hi = Math.max(hi, f.vx);
      }
      return hi - lo;
    };
    expect(swung(0)).toBeLessThan(0.02);
    expect(swung(0.5)).toBeGreaterThan(0.1);
    expect(swung(1)).toBeGreaterThan(swung(0.5) * 1.3);
  });
});
