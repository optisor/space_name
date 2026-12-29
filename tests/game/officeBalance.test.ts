import { describe, expect, it } from 'vitest';
import { HER_PART_IDS, HER_PARTS } from '../../src/data/prices';
import { RESOURCES } from '../../src/data/resources';
import { HULL_IDS, HULLS, SHIP_IDS, SHIPS } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { Market } from '../../src/game/market';
import { packRent } from '../../src/game/office';
import { STORE_ORES } from '../../src/game/oreNames';
import { bodyOf, makeBodies } from '../../src/space/system';
import { trip } from '../space/pilot';

const O = T.office, P = O.play, B = makeBodies(), S = bodyOf(B, 'station')!;
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const loadKg = (holdKg: number) => P.loads * holdKg;
const WORLDS = ['moon-1001', 'asteroid-1003', 'ice-1005'];

/** Her round trips to the near worlds, out empty and home with the loads: minutes and t of fuel of each. */
function rounds(): { min: number; fuel: number }[] {
  const out: { min: number; fuel: number }[] = [];
  for (const id of WORLDS) for (let i = 0; i < 4; i++) {
    const w = bodyOf(B, id)!, go = trip(B, S, w, 0, i * 2300, T.voyage.cruise[0]);
    const home = trip(B, w, S, loadKg(SHIPS.basic.holdKg) / 1000, i * 2300 + 1500, T.voyage.cruise[0], T.voyage.fuel - go.burnt);
    expect([go.why, home.why]).toEqual(['there', 'there']);
    out.push({ min: go.min + home.min, fuel: go.burnt + home.burnt });
  }
  return out;
}

/** cr `kg` of ore in the play's mix brings, sold at once: for each tier the median over its ores (no exotic one), the median over the months. */
function worth(kg: number): number {
  const tiers = [0, 1, 2].map((t) => STORE_ORES.flatMap((id, i) => (RESOURCES[id]?.tier === t && !RESOURCES[id].exotic ? [i + 1] : []))), out: number[] = [];
  for (let month = 0; month < 1; month += 0.05) {
    const m = Market.begin(month);
    out.push(tiers.reduce((sum, slots, t) => sum + median(slots.map((slot) => m.quote({ kind: 'ore', slot }, Math.round((kg * P.mix[t]) / 1000) * 1000, 0, STORE_ORES))), 0));
  }
  return median(out);
}

describe('the flight office’s prices against earnings per trip (flight office design, "Prices")', () => {
  const r = rounds(), f = { min: median(r.map((x) => x.min)), fuel: median(r.map((x) => x.fuel)) }, tripMin = f.min + P.loads * P.loadMinutes + P.stationMinutes;
  const earn = worth(loadKg(SHIPS.basic.holdKg)), costs = f.fuel * O.fuel + P.loads * P.tanksPerLoad * O.tank, left = earn - costs - packRent('start');
  console.log(`a trip: ${tripMin.toFixed(1)} min, ${f.fuel.toFixed(0)} t of fuel (shortest ${Math.min(...r.map((x) => x.fuel)).toFixed(0)} t); brings ${earn.toFixed(0)} cr, fuel and tanks ${costs.toFixed(0)} cr, the start ${packRent('start')} cr, left ${left.toFixed(0)} cr`);

  it('the start, her fuel and the tanks leave at least half of what a basic trip brings', () => {
    expect(left).toBeGreaterThanOrEqual(P.keep * earn);
  });
  it('a Pioneer bought outright takes a handful of trips', () => {
    const trips = SHIPS.basic.price / left;
    expect(trips).toBeGreaterThan(3);
    expect(trips).toBeLessThan(8);
  });
  it('the mothership is a long effort: forty trips and more', () => {
    expect(HULLS.standard.price).toBe(40_000);
    expect(HULLS.standard.price / left).toBeGreaterThan(40);
    expect(HULL_IDS.map((id) => HULLS[id].price)).toEqual([40_000, 60_000, 75_000, 90_000, 140_000]);
  });
  it('the landers keep their prices', () => {
    expect(SHIP_IDS.map((id) => SHIPS[id].price)).toEqual([2000, 3300, 4200, 5300, 6500, 8000]);
  });
  it('every rent scales with its craft’s price: the landers at one share, the motherships at another', () => {
    for (const id of SHIP_IDS) expect(SHIPS[id].rent, id).toBe(Math.round((SHIPS[id].price * 0.035) / 10) * 10);
    for (const id of HULL_IDS) expect(HULLS[id].rent, id).toBe(Math.round((HULLS[id].price * 0.00725) / 10) * 10);
  });
  it('her steps are as before leasing, rise within each kind, and no kind costs more than a mothership', () => {
    expect(Object.fromEntries(HER_PART_IDS.map((id) => [id, HER_PARTS[id].cost]))).toEqual({
      hold: [2500, 6000, 12000], tank: [2000, 5000, 10000], engine: [2000, 5000, 10000], bay: [1000, 2500, 5000], autopilot: [12000],
    });
    for (const id of HER_PART_IDS) {
      const c = HER_PARTS[id].cost;
      for (let i = 1; i < c.length; i++) expect(c[i], id).toBeGreaterThan(c[i - 1]);
      expect(c.reduce((s, x) => s + x, 0), id).toBeLessThanOrEqual(Math.min(...HULL_IDS.map((h) => HULLS[h].price)));
    }
  });
  it('a hauler rented beside the start pays for itself on half a haul', () => {
    expect(SHIPS.hauler.rent).toBeLessThan(worth(loadKg(SHIPS.hauler.holdKg / 2)) - earn);
  });
  it('the cheapest flight reckons with no more fuel than the shortest round trip takes', () => {
    expect(O.leastFuel).toBeLessThanOrEqual(Math.min(...r.map((x) => x.fuel)));
  });
});
