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
  it('the Scout leans on for a moment after the key, and then stops; with steering help she rights herself, later than others', () => {
    const f = up('scout');
    hold(f, 0.25, { forward: 1 });
    const at = f.tiltF;
    hold(f, 2.5, {});
    const still = f.tiltF;
    expect(still).toBeGreaterThan(at * 1.5);
    hold(f, 2, {});
    expect(f.tiltF).toBeCloseTo(still, 2);
    // A tap leans her a little: she could not be flown when it went on for ever.
    const tap = (id: ShipId) => {
      const g = up(id);
      hold(g, 0.15, { forward: 1 });
      hold(g, 4, {});
      return g.tiltF;
    };
    expect(tap('scout')).toBeLessThan(2 * tap('basic'));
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
  it('a person who steers by the lean they see, a quarter of a second late, can fly the Scout to a point and stop', () => {
    for (const gravity of [1.62, 9]) for (let n = 0; n < 12; n++) {
      const f = up('scout'), w = { ...W, gravity }, goal = 200 + n * 10, past: number[] = [];
      let key = 0, next = n * 0.01, there = 0, most = 0;
      for (let t = 0; t < 70 && there < 2; t += DT) {
        const speed = -f.vz, wish = Math.max(-10, Math.min(10, (goal + f.z) * 0.1));
        past.push(Math.max(-0.35, Math.min(0.35, (wish - speed) * 0.09)) - f.tiltF);
        const off = past[Math.max(0, past.length - 16)], want = Math.abs(off) < 0.09 ? 0 : Math.sign(off);
        if (t >= next && want !== key) {
          key = want;
          next = t + 0.1;
        }
        f.step(DT, { ...NO_FLIGHT_INPUT, engine: f.vy < 0, forward: key }, w, 0);
        f.fuel = 1;
        most = Math.max(most, f.tilt());
        there = Math.abs(goal + f.z) < 15 && f.side() < 2 ? there + DT : 0;
      }
      expect(there, `gravity ${gravity}, ${goal} m`).toBeGreaterThanOrEqual(2);
      expect(most).toBeLessThan(0.8);
    }
  });
});
