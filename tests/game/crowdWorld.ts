import { SHIP_IDS } from '../../src/data/ships';
import { expect } from 'vitest';
import { planBay } from '../../src/game/bayPlan';
import { Crowd } from '../../src/game/crowd';
import { Fleet } from '../../src/game/fleet';
import { Market } from '../../src/game/market';
import { planStation, wrap, zoneAt, type StationPlan } from '../../src/game/stationPlan';

/** The station with the one shuttle of the beginning, and with one of each. */
export const plan = planStation(planBay(Fleet.start().list, 1));
export function full(): StationPlan {
  const f = Fleet.start(), m = new Market(0);
  m.money = 1e6;
  for (const id of SHIP_IDS) f.buy(id, 9, m);
  return planStation(planBay(f.list, 1));
}

/** Half an hour from noon or later: nobody may be stuck, in a wall or lost. The crowd's tests are in files of their own, for files run at once. */
export function halfHour(p: StationPlan, seed: number, from: number, more: (c: Crowd) => void = () => {}): void {
  const c = new Crowd(p, seed), dt = 0.1, was = new Map<number, { x: number; z: number; t: number }>();
  let longest = 0, arrived = 0, sum = 0, n = 0;
  more(c);
  c.settle(from);
  for (let t = 0; t < 1800; t += dt) {
    c.step(dt, from + t / 3600, null);
    if (Math.round(t / dt) % 20) continue;
    for (const q of c.people) {
      if (!q.out) {
        // At home, out of sight: they come out of the same door again.
        was.delete(q.n);
        continue;
      }
      const z = zoneAt(p, q), f = z.floor;
      if (!(q.x > f.x0 - 1 && q.x < f.x1 + 1 && q.z > f.z0 - 0.5 && q.z < f.z1 + 0.5)) expect.fail(`${q.n} at ${q.x}, ${q.z} in ${z.id}`);
      if (q.there) {
        if (was.delete(q.n)) arrived++;
        continue;
      }
      const w = was.get(q.n);
      if (!w || Math.hypot(wrap(q.x - w.x), q.z - w.z) > 0.5) was.set(q.n, { x: q.x, z: q.z, t });
      else longest = Math.max(longest, t - w.t);
    }
    sum += c.people.filter((q) => q.out && !q.there).length;
    n++;
  }
  expect(longest, 's in one place on the way').toBeLessThan(12);
  expect(arrived).toBeGreaterThan(100);
  expect(sum / n).toBeGreaterThan(15);
}
