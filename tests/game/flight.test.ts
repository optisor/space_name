import { describe, expect, it } from 'vitest';
import { PLANET_TYPE_IDS, PLANET_TYPES, type PlanetTypeId } from '../../src/data/planetTypes';
import { hullRadiusAt, NO_PARTS, SHIPS, shipSpec } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { enginePush, escaped, Flight, fuelToLeave, judge, NO_FLIGHT_INPUT, tankSeconds, type FlightInput, type FlightWorld, type Touch } from '../../src/game/flight';
import { TestPilot } from './testPilot';

const S = SHIPS.basic, DT = 1 / 60;
const flat = (g: number, h: (x: number, z: number) => number = () => 0, o: Partial<FlightWorld> = {}): FlightWorld => ({
  gravity: g, air: false, wind: { x: 0, z: 0 }, solid: (x, y, z) => h(x, z) - y, ground: h, ...o,
});
const world = (id: PlanetTypeId, gust = 0): FlightWorld => {
  const t = PLANET_TYPES[id];
  return flat(t.gravity, undefined, { air: id === 'storm' || id === 'giant', wind: { x: t.wind * t.windDir[0] * gust, z: t.wind * t.windDir[1] * gust } });
};
const drop = (o: { down?: number; side?: number; tilt?: number; slope?: number }): Touch => {
  const k = Math.tan(((o.slope ?? 0) * Math.PI) / 180), w = flat(1.6, (x) => x * k), f = new Flight(S);
  f.landed = false;
  f.y = 3;
  f.tiltF = ((o.tilt ?? 0) * Math.PI) / 180;
  // Only the last metre: gravity adds a little to the speed it comes down at.
  const h = 0.02 + 1.5 * Math.sin(f.tiltF) + 1.5 * k;
  f.y = h;
  f.vy = -(o.down ?? 1);
  f.vx = o.side ?? 0;
  for (let i = 0; i < 300; i++) {
    const t = f.step(0.002, NO_FLIGHT_INPUT, w, 0);
    if (t) return t;
  }
  throw new Error('never came down');
};

describe('the hull', () => {
  it('has a radius at each height, between the ends of its section', () => {
    // Where two sections meet at one width, and halfway up one that narrows.
    expect(hullRadiusAt(SHIPS.basic.shape, 3.6)).toBeCloseTo(1.15, 9);
    expect(hullRadiusAt(SHIPS.basic.shape, 2.95)).toBeCloseTo(1.275, 9);
    expect(hullRadiusAt(SHIPS.hauler.shape, SHIPS.hauler.height * 0.8)).toBeCloseTo(1.232, 3);
  });
});

describe('touching down', () => {
  const L = T.landing;
  it('keeps to the table on both sides of every limit', () => {
    expect(judge(L.maxDown, L.maxSide, L.maxTilt, L.maxSlope)).toBe('safe');
    for (const at of [[3.6, 0, 0], [0, 2.6, 0], [0, 0, 14.5], [6.5, 4.5, 25]]) expect(judge(at[0], at[1], at[2], 5)).toBe('hard');
    for (const at of [[6.6, 0, 0, 0], [0, 4.6, 0, 0], [0, 0, 25.5, 0], [1, 0, 0, 22.5]]) expect(judge(at[0], at[1], at[2], at[3])).toBe('wreck');
  });
  it('reads them from the ship as it comes down', () => {
    expect(drop({ down: 2 }).verdict).toBe('safe');
    expect(drop({ down: 5 }).verdict).toBe('hard');
    expect(drop({ down: 8 })).toMatchObject({ verdict: 'wreck', deadly: false });
    expect(drop({ down: 11 })).toMatchObject({ verdict: 'wreck', deadly: true });
    expect(drop({ side: 3.4 }).verdict).toBe('hard');
    expect(drop({ tilt: 20 }).verdict).toBe('hard');
    expect(drop({ slope: 15 }).verdict).toBe('safe');
    expect(drop({ slope: 26 }).verdict).toBe('wreck');
    expect(drop({ slope: 15 }).slope).toBeCloseTo(15, 3);
  });
  it('lies on the ground as it slopes', () => {
    const f = new Flight(S), out = { x: 0, y: 0, z: 0 };
    f.yaw = 0.7;
    f.slope(flat(1, (x, z) => 0.2 * x - 0.1 * z), out);
    f.tiltR = out.x;
    f.tiltF = out.z;
    // Its feet, leaning so, are all close to that ground.
    for (const [x, z] of [[1.41, 1.41], [-1.41, 1.41], [1.41, -1.41]]) {
      const p = f.toWorld(x, 0, z, { x: 0, y: 0, z: 0 });
      expect(p.y).toBeCloseTo(0.2 * p.x - 0.1 * p.z, 1);
    }
  });
  it('breaks on a wall, and only bumps it when slow', () => {
    const wall = (x: number, y: number) => (x > 5 ? 1 : -y);
    const run = (v: number) => {
      const f = new Flight(S);
      f.landed = false;
      f.y = 50;
      f.vx = v;
      for (let i = 0; i < 120; i++) {
        const t = f.step(DT, NO_FLIGHT_INPUT, flat(0.6, undefined, { solid: wall }), 0);
        if (t) return t.verdict;
      }
      return f.vx < 0 ? 'bumped' : 'missed';
    };
    expect(run(9)).toBe('wreck');
    expect(run(3)).toBe('bumped');
  });
});

describe('flying', () => {
  const hold = (f: Flight, w: FlightWorld, input: Partial<FlightInput>, s: number, kg = 0) => {
    for (let t = 0; t < s; t += DT) f.step(DT, { ...NO_FLIGHT_INPUT, ...input }, w, kg);
  };
  it('stays on the ground for a touch of the engine, and lifts when it is held', () => {
    const f = new Flight(S), w = world('moon');
    hold(f, w, { engine: true }, 0.05);
    hold(f, w, {}, 1);
    expect(f.landed).toBe(true);
    hold(f, w, { engine: true }, 2);
    expect(f.landed).toBe(false);
    expect(f.y).toBeGreaterThan(3);
  });
  it('stays tilted as it was left: nothing steadies it', () => {
    const f = new Flight(S), w = world('moon');
    hold(f, w, { engine: true }, 4);
    hold(f, w, { engine: true, forward: 1 }, 0.4);
    hold(f, w, { engine: true }, 1);
    const a = f.tiltF;
    expect(a).toBeGreaterThan(0.2);
    hold(f, w, { engine: true }, 3);
    expect(f.tiltF).toBeCloseTo(a, 4);
    // Ahead at yaw 0 is −z.
    expect(f.vz).toBeLessThan(-2);
    expect(Math.abs(f.vx)).toBeLessThan(1e-9);
  });
  it('tilts right to the right, and turns left with yaw', () => {
    const f = new Flight(S), w = world('moon');
    hold(f, w, { engine: true }, 3);
    hold(f, w, { engine: true, right: 1 }, 0.5);
    expect(f.vx).toBeGreaterThan(0);
    const p = f.toWorld(0, 4, 0, { x: 0, y: 0, z: 0 });
    expect(p.x).toBeGreaterThan(f.x);
    hold(f, w, { engine: true, left: 1 }, 0.5);
    expect(f.yaw).toBeGreaterThan(0.2);
  });
  it('a full hold leaves the giant 1.4 of its gravity', () => {
    expect(enginePush(S, 7, 40_000) / 7).toBeCloseTo(1.4, 2);
    expect(enginePush(S, 0.6, 0)).toBe(5);
  });
  it('falls with no fuel', () => {
    const f = new Flight(S);
    f.fuel = 0;
    hold(f, world('moon'), { engine: true }, 2);
    expect(f.landed).toBe(true);
  });
  it('tells how much each spin is still changing, for the small jets', () => {
    const f = new Flight(shipSpec('basic', { ...NO_PARTS(), steering: 1 })), w = world('moon');
    f.landed = false;
    f.y = 500;
    hold(f, w, { engine: true }, 1);
    hold(f, w, { engine: true, forward: 1, left: 1 }, DT);
    expect(f.steer.f).toBeGreaterThan(0.5);
    expect(f.steer.y).toBeGreaterThan(0.5);
    expect(f.steer.r).toBeCloseTo(0, 6);
    hold(f, w, { engine: true, forward: 1, left: 1 }, 3);
    expect(f.steer.f).toBeCloseTo(0, 3);
    expect(f.steer.y).toBeCloseTo(0, 3);
    // Let go: the steering help brings the spin back.
    hold(f, w, { engine: true }, DT);
    expect(f.steer.f).toBeLessThan(-0.5);
    expect(f.steer.y).toBeLessThan(-0.5);
    for (const k of [f.steer.f, f.steer.r, f.steer.y]) expect(Math.abs(k)).toBeLessThanOrEqual(1);
  });
  it('steers nothing with no fuel, or on the ground', () => {
    const f = new Flight(S), w = world('moon'), none = { f: 0, r: 0, y: 0 };
    hold(f, w, { forward: 1, right: 1, left: 1 }, 0.5);
    expect(f.steer).toEqual(none);
    f.landed = false;
    f.y = 500;
    hold(f, w, { engine: true, forward: 1 }, DT);
    expect(f.steer.f).toBeGreaterThan(0);
    f.fuel = 0;
    hold(f, w, { engine: true, forward: 1, right: 1, left: 1 }, 0.5);
    expect(f.steer).toEqual(none);
    f.fuel = 1;
    hold(f, w, { engine: true, forward: 1 }, DT);
    f.rest({ x: 0, y: 0, z: 0 }, 0);
    expect(f.steer).toEqual(none);
  });
  it('steps the same at 60 and 20 pictures a second', () => {
    const go = (dt: number) => {
      const f = new Flight(S), w = world('storm', 0.5);
      for (let i = 0; i < Math.round(6 / dt); i++) f.step(dt, { engine: true, forward: (i + 0.5) * dt < 0.5 ? 1 : 0, right: 0, left: 0 }, w, 0);
      return f;
    };
    const a = go(1 / 60), b = go(1 / 20);
    expect(Math.abs(a.y - b.y)).toBeLessThan(1.5);
    expect(Math.abs(a.z - b.z)).toBeLessThan(2.5);
  });
});

describe('a careful pilot', () => {
  /** Down from the start of a descent and up again; the fuel each way takes and the seconds. */
  const trip = (id: PlanetTypeId, kg: number, gust: number) => {
    const w = world(id, gust), f = new Flight(S), D = T.flight.start, pilot = new TestPilot({ x: 0, z: 0 });
    const share = (T.flight.wind * S.mass) / (S.mass + kg);
    f.landed = false;
    f.x = D.aside;
    f.y = D.up;
    f.vx = -D.side;
    f.vy = -D.down;
    let t = 0, touch: Touch | null = null;
    while (!touch && t < 400) {
      touch = f.step(DT, pilot.down(f, w, f.y, share), w, kg);
      t += DT;
    }
    const down = 1 - f.fuel, off = Math.hypot(f.x, f.z), seconds = t, verdict = touch?.verdict;
    f.rest({ x: 0, y: 0, z: 0 }, 0);
    for (t = 0; t < 200 && !escaped(f.y, f.vy); t += DT) f.step(DT, pilot.up(f, w, f.y), w, kg);
    return { verdict, off, seconds, down, up: 1 - f.fuel - down, away: escaped(f.y, f.vy) };
  };
  for (const id of PLANET_TYPE_IDS) {
    it(`lands and gets away on ${id}, empty and full, in still air and in wind`, () => {
      for (const kg of [0, 20_000, 40_000]) for (const gust of [0, 0.7]) {
        const r = trip(id, kg, gust);
        if (process.env.SHOW) console.log(id, kg, gust, JSON.stringify(r, (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v)), 'tank s', tankSeconds(S, PLANET_TYPES[id].gravity).toFixed(0), 'leave', fuelToLeave(S, PLANET_TYPES[id].gravity, kg).toFixed(2));
        expect(r.verdict).toBe('safe');
        expect(r.off).toBeLessThan(6);
        expect(r.away).toBe(true);
        expect(r.seconds).toBeGreaterThan(55);
        expect(r.seconds).toBeLessThan(130);
        if (kg === 20_000 && gust === 0) {
          expect(r.down + r.up).toBeGreaterThan(0.45);
          expect(r.down + r.up).toBeLessThan(0.7);
        }
        // What it keeps for leaving is enough.
        expect(r.up).toBeLessThan(fuelToLeave(S, PLANET_TYPES[id].gravity, kg));
      }
    });
  }
});
