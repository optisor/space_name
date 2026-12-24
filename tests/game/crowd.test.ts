import { describe, expect, it } from 'vitest';
import { NAMED, OTHERS, peopleOut, SPOTS } from '../../src/data/people';
import { Crowd, spotAt } from '../../src/game/crowd';
import { FAR, NEAR, pushOut, walkIn, wrap, zoneAt, type Flat } from '../../src/game/stationPlan';
import { full, plan } from './crowdWorld';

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

  it('whoever you talk with stays and turns to you, on the way or at their place', () => {
    const c = new Crowd(plan, 6);
    c.settle(13);
    for (const p of [c.people.find((q) => q.out && !q.there)!, c.people.find((q) => q.who?.id === 'mara')!]) {
      const you: Flat = { x: p.x + 1.2, z: p.z - 0.9 }, at = { x: p.x, z: p.z };
      c.with = p;
      for (let i = 0; i < 300; i++) c.step(0.1, 13, you);
      expect(Math.hypot(wrap(p.x - at.x), p.z - at.z)).toBeLessThan(0.6);
      const to = Math.atan2(-wrap(you.x - p.x), -(you.z - p.z));
      expect(Math.cos(p.yaw + p.head - to)).toBeGreaterThan(0.95);
    }
  });
});
