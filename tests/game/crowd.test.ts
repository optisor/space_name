import { describe, expect, it } from 'vitest';
import { NAMED, OTHERS, peopleOut, SPOTS } from '../../src/data/people';
import { SHIP_IDS } from '../../src/data/ships';
import { planBay } from '../../src/game/bayPlan';
import { Crowd, spotAt } from '../../src/game/crowd';
import { Fleet } from '../../src/game/fleet';
import { Market } from '../../src/game/market';
import { FAR, NEAR, planStation, pushOut, walkIn, wrap, zoneAt, type Flat } from '../../src/game/stationPlan';

const fleet = Fleet.start(), plan = planStation(planBay(fleet.list, 1));
function full() {
  const f = Fleet.start(), m = new Market(0);
  m.money = 1e6;
  for (const id of SHIP_IDS) f.buy(id, 9, m);
  return planStation(planBay(f.list, 1));
}

describe('the crowd', () => {
  it('is about eighty people, fifteen of them named, fewer at night', () => {
    expect(NAMED).toHaveLength(15);
    expect(NAMED.length + OTHERS).toBe(80);
    expect(peopleOut(13)).toBe(80);
    expect(peopleOut(2)).toBeLessThan(35);
    for (let h = 0; h < 24; h += 0.25) expect(Math.abs(peopleOut(h) - peopleOut((h + 0.25) % 24))).toBeLessThan(9);
  });

  it('gives the named places of their own that exist, never two at one hour', () => {
    expect(new Set(SPOTS.map((s) => s.id)).size).toBe(SPOTS.length);
    for (const w of NAMED) for (const [, id] of w.day) if (id !== 'home') expect(SPOTS.find((s) => s.id === id), `${w.id} ${id}`).toBeTruthy();
    for (let h = 0; h < 24; h += 0.5) {
      const at = NAMED.map((w) => Crowd.placeOf(w, h)?.id).filter(Boolean);
      expect(new Set(at).size, `${h}`).toBe(at.length);
    }
  });

  it('has room to stand at every spot that is not a seat, with any fleet in the bay', () => {
    for (const p of [plan, full()]) for (const s of SPOTS) {
      const at = spotAt(s), z = zoneAt(p, at);
      expect(z.id, s.id).toBe(s.zone);
      if (s.doing !== 'sit' && !s.via) expect(pushOut({ ...at }, 0.2, z.rects, z.posts), s.id).toBe(false);
    }
  });

  it('puts everyone where their hour says', () => {
    const c = new Crowd(plan, 3);
    c.settle(10);
    expect(c.isAt('mara', 'trade-counter')).toBe(true);
    expect(c.isAt('tomas', 'shop-counter')).toBe(true);
    expect(c.people.filter((p) => p.out).length).toBeGreaterThan(74);
    c.settle(3);
    expect(c.isAt('mara', 'trade-counter')).toBe(false);
    expect(c.people.filter((p) => p.out).length).toBeLessThan(35);
  });

  it('leaves nobody stuck, in a wall or lost, over an hour, with any fleet', () => {
    for (const [seed, p] of [[1, plan], [2, full()]] as const) {
      const c = new Crowd(p, seed), dt = 0.1, was = new Map<number, { x: number; z: number; t: number }>();
      let longest = 0, arrived = 0, sum = 0, n = 0;
      c.settle(12);
      for (let t = 0; t < 3600; t += dt) {
        c.step(dt, 12 + t / 3600, null);
        if (Math.round(t / dt) % 20) continue;
        for (const q of c.people) {
          if (!q.out) continue;
          const z = zoneAt(p, q);
          expect(Number.isFinite(q.x + q.z)).toBe(true);
          expect(q.x > z.floor.x0 - 1 && q.x < z.floor.x1 + 1 && q.z > z.floor.z0 - 0.5 && q.z < z.floor.z1 + 0.5, `${q.n} ${q.x} ${q.z} ${z.id}`).toBe(true);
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
      expect(arrived).toBeGreaterThan(200);
      expect(sum / n).toBeGreaterThan(15);
    }
  }, 60000);

  it('goes home for the night and comes out in the morning', () => {
    const c = new Crowd(plan, 4);
    c.settle(20.5);
    for (let t = 0; t < 3.6 * 3600; t += 0.4) c.step(0.4, (20.5 + t / 3600) % 24, null);
    expect(c.people.filter((p) => p.out).length).toBeLessThan(45);
    for (let t = 0; t < 9 * 3600; t += 0.4) c.step(0.4, (0.1 + t / 3600) % 24, null);
    expect(c.people.filter((p) => p.out).length).toBeGreaterThan(70);
    expect(c.isAt('mara', 'trade-counter')).toBe(true);
  }, 60000);

  it('steps out of your way, and never shuts you in', () => {
    const c = new Crowd(plan, 5), dt = 1 / 30;
    c.settle(13);
    // You run twice round against the stream, then through every room's door.
    const at: Flat = { x: 0, z: (NEAR + FAR) / 2 };
    let held = 0, worst = 0, near = Infinity;
    for (let i = 0; i < 30 * 90; i++) {
      const x = at.x;
      c.step(dt, 13, at);
      walkIn(plan, at, 7 * dt, 0, 0.35, true, c.inWay(at, dt, []));
      held = wrap(at.x - x) < 0.05 ? held + dt : 0;
      worst = Math.max(worst, held);
      near = Math.min(near, ...c.people.filter((p) => p.out && p.sat < 0.5).map((p) => Math.hypot(wrap(p.x - at.x), p.z - at.z)));
    }
    expect(worst).toBeLessThan(1.5);
    // Somebody standing about steps aside and comes back.
    const p = c.people.find((q) => q.there && q.spot?.doing === 'stand' && q.spot.zone === 'street' && !q.who)!, spot = spotAt(p.spot!), you = { x: spot.x + 0.5, z: spot.z };
    p.wait = 1e9;
    for (let i = 0; i < 60; i++) c.step(dt, 13, you);
    expect(Math.hypot(wrap(p.x - you.x), p.z - you.z)).toBeGreaterThan(0.8);
    for (let i = 0; i < 240; i++) c.step(dt, 13, null);
    expect(Math.hypot(wrap(p.x - spot.x), p.z - spot.z)).toBeLessThan(0.1);
  }, 30000);
});
