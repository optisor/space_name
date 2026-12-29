import { describe, expect, it } from 'vitest';
import { PLANET_TYPE_IDS, PLANET_TYPES, type PlanetTypeId } from '../../src/data/planetTypes';
import { isShipId, NO_PARTS, partCost, PARTS, rebuildCost, SHIP_IDS, SHIPS, shipSpec, shipWorth, type Parts, type ShipSpec } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { escaped, Flight, fuelToLand, fuelToLeave, judge, NO_FLIGHT_INPUT, type FlightWorld, type Touch } from '../../src/game/flight';
import { TestPilot } from './testPilot';

const DT = 1 / 60, ALL: Parts = { engine: 3, tank: 3, legs: 3, hold: 3, steering: 1, autopilot: 1 };
const world = (id: PlanetTypeId, gust: number): FlightWorld => {
  const t = PLANET_TYPES[id];
  return { gravity: t.gravity, air: id === 'storm' || id === 'giant', wind: { x: t.wind * t.windDir[0] * gust, z: t.wind * t.windDir[1] * gust }, solid: (_x, y) => -y, ground: () => 0 };
};
/** Down from the start of a descent and up again. */
function trip(S: ShipSpec, id: PlanetTypeId, kg: number, gust: number) {
  const w = world(id, gust), f = new Flight(S), D = T.flight.start, pilot = new TestPilot({ x: 0, z: 0 }, true, kg), share = (T.flight.wind * S.mass) / (S.mass + kg);
  f.landed = false;
  f.x = D.aside;
  f.y = D.up;
  f.vx = -D.side;
  f.vy = -D.down;
  let t = 0, touch: Touch | null = null;
  for (; !touch && t < 400; t += DT) touch = f.step(DT, pilot.down(f, w, f.y, share), w, kg);
  const down = 1 - f.fuel, off = Math.hypot(f.x, f.z), verdict = touch?.verdict;
  f.rest({ x: 0, y: 0, z: 0 }, 0);
  for (t = 0; t < 200 && !escaped(f.y, f.vy); t += DT) f.step(DT, pilot.up(f, w, f.y), w, kg);
  return { verdict, off, down, up: 1 - f.fuel - down, away: escaped(f.y, f.vy) };
}

describe('a careful pilot in every shuttle', () => {
  for (const ship of SHIP_IDS) for (const [how, parts] of [['as bought', NO_PARTS()], ['with every part', ALL]] as const) {
    if (ship === 'basic' && how === 'as bought') continue; // flight.test.ts flies that one
    it(`lands the ${SHIPS[ship].name} ${how} on every world, empty and full, and gets away`, () => {
      const S = shipSpec(ship, parts);
      for (const id of PLANET_TYPE_IDS) for (const kg of [0, S.holdKg]) for (const gust of [0, 0.7]) {
        const r = trip(S, id, kg, gust), at = `${ship} ${how} ${id} ${kg} ${gust} ${JSON.stringify(r)}`;
        expect(r.verdict, at).toBe('safe');
        // A swinging load takes it a little further off.
        expect(r.off, at).toBeLessThan(S.habit.sway ? 13 : 9);
        expect(r.away, at).toBe(true);
        expect(r.down, at).toBeLessThan(fuelToLand(S, PLANET_TYPES[id].gravity, kg));
        expect(r.up, at).toBeLessThan(fuelToLeave(S, PLANET_TYPES[id].gravity, kg));
      }
    });
  }
});

describe('the shuttles and their parts', () => {
  it('each is best at its own thing', () => {
    const { basic, scout, crew, hauler } = SHIPS;
    expect(scout.tank).toBeGreaterThan(basic.tank);
    expect(scout.tiltRate).toBeGreaterThan(basic.tiltRate);
    expect(crew.seats).toBe(4);
    expect(hauler.holdKg).toBe(basic.holdKg * 3);
    expect(hauler.tiltRate).toBeLessThan(basic.tiltRate);
    expect([isShipId('hauler'), isShipId('toString')]).toEqual([true, false]);
  });
  it('a step does what it says', () => {
    const p = NO_PARTS();
    Object.assign(p, { engine: 1, tank: 2, legs: 1, hold: 3, steering: 1 });
    const s = shipSpec('basic', p), b = SHIPS.basic;
    expect(s.engine.perG / b.engine.perG).toBeCloseTo(1.15);
    expect(s.tank / b.tank).toBeCloseTo(1.5);
    expect(s.holdKg).toBe(64_000);
    expect(s.steady).toBe(true);
    // Legs a step stronger take what bent the old ones.
    expect([judge(3.8, 0, 0, 0), judge(3.8, 0, 0, 0, s.legs)]).toEqual(['hard', 'safe']);
  });
  it('steering help rights the ship when the keys are let go', () => {
    const lean = (parts: Parts) => {
      const f = new Flight(shipSpec('basic', parts)), w = world('moon', 0);
      for (let i = 0; i < 180; i++) f.step(DT, { ...NO_FLIGHT_INPUT, engine: true }, w, 0);
      for (let i = 0; i < 30; i++) f.step(DT, { ...NO_FLIGHT_INPUT, engine: true, forward: 1 }, w, 0);
      const was = f.tiltF;
      for (let i = 0; i < 240; i++) f.step(DT, { ...NO_FLIGHT_INPUT, engine: true }, w, 0);
      return [was, f.tiltF];
    };
    expect(lean(NO_PARTS())[1]).toBeGreaterThan(0.25);
    const [was, now] = lean({ ...NO_PARTS(), steering: 1 });
    expect(was).toBeGreaterThan(0.2);
    expect(Math.abs(now)).toBeLessThan(0.02);
  });
  it('prices: every step costs more than the one before, a wreck a third of all of it', () => {
    for (const id of SHIP_IDS) for (const part of ['engine', 'tank', 'legs', 'hold'] as const) {
      const c = [0, 1, 2].map((l) => partCost(id, part, l)!);
      expect(c[0]).toBeLessThan(c[1]);
      expect(c[1]).toBeLessThan(c[2]);
      expect(partCost(id, part, 3)).toBeNull();
    }
    expect(PARTS.steering.cost).toHaveLength(1);
    expect(shipWorth('basic', { ...NO_PARTS(), engine: 2 })).toBe(SHIPS.basic.price + PARTS.engine.cost[0] + PARTS.engine.cost[1]);
    expect(rebuildCost('basic', NO_PARTS())).toBe(Math.round(SHIPS.basic.price / 3));
  });
});
