import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { MuleJets, coolingText, jetFlight, jetPath, jetSpots, jetTier, type JetPoint } from '../../src/game/muleJets';

const J = T.gear.muleJets;
const flatGround = { height: () => 0 };

describe('mule jets (mule jets design)', () => {
  it('has three tiers, a hop, a jump and a big jump; a basic mule none', () => {
    expect(jetTier(0)).toBeNull();
    expect(jetTier(1)).toEqual({ across: 5, up: 3, down: 6 });
    expect(jetTier(2)).toEqual({ across: 10, up: 5.5, down: 10 });
    expect(jetTier(3)).toEqual({ across: 15, up: 8, down: 15 });
    expect(jetTier(4)).toBeNull();
    expect(J.cooldown).toBe(60);
  });

  it('flies straight up to 1 m over the higher end, across turning to face the landing, and straight down', () => {
    const f = jetFlight(0, 0, 0, 0, 5, 2, 0);
    expect(f.h1).toBeCloseTo(-Math.PI / 2, 9);
    expect(f.top).toBeCloseTo(3, 9);
    expect(f.len).toBeCloseTo(9, 9);
    expect(f.dur).toBeCloseTo(J.time + 9 * J.perM, 9);
    const p: JetPoint = { x: 0, y: 0, z: 0, heading: 0 };
    jetPath(f, 0, p);
    expect([p.x, p.y, p.z, p.heading]).toEqual([0, 0, 0, 0]);
    jetPath(f, 3 / 9, p);
    expect(p.x).toBeCloseTo(0, 9);
    expect(p.y).toBeCloseTo(3, 9);
    jetPath(f, 0.5, p);
    expect(p.x).toBeCloseTo(1.5, 9);
    expect(p.y).toBeCloseTo(3, 9);
    expect(p.heading).toBeCloseTo(-0.15 * Math.PI, 9);
    jetPath(f, 1, p);
    expect(p.x).toBeCloseTo(5, 9);
    expect(p.y).toBeCloseTo(2, 9);
    expect(p.heading).toBeCloseTo(-Math.PI / 2, 9);
  });

  it('lists the spots shortest jump first, within reach and the ground the tier reaches', () => {
    const t1 = jetTier(1)!;
    const s = jetSpots(t1, 0, 0, 0, 12, 0, 0, flatGround);
    expect(s.slice(0, 2)).toEqual([2, 0]);
    for (let i = 0; i < s.length; i += 2) {
      const r = Math.hypot(s[i], s[i + 1]);
      expect(r).toBeGreaterThanOrEqual(J.min);
      expect(r).toBeLessThanOrEqual(t1.across + 1e-9);
    }
    expect(s.length / 2).toBeLessThanOrEqual(J.spots);
    // A 10 m wall from x = 3 on: out of a hop's reach up, so nothing past it.
    const wall = jetSpots(t1, 0, 0, 0, 12, 0, 0, { height: (x) => (x > 3 ? 10 : 0) });
    expect(wall.slice(0, 2)).toEqual([2, 0]);
    for (let i = 0; i < wall.length; i += 2) expect(wall[i]).toBeLessThanOrEqual(3);
    // Holes and walls the planner cannot see over are no spots.
    expect(jetSpots(t1, 0, 0, 0, 12, 0, 0, { height: () => Infinity })).toEqual([]);
  });

  it('keeps off the target, shortest hop first, ties toward it', () => {
    const s = jetSpots(jetTier(1)!, 0, 0, 0, 4, 0, 0, flatGround);
    expect(s.slice(0, 6)).toEqual([0, -2, 0, 2, -2, 0]);
    for (let i = 0; i < s.length; i += 2) {
      expect(Math.hypot(s[i] - 4, s[i + 1])).toBeGreaterThanOrEqual(J.keep);
      expect(Math.hypot(s[i], s[i + 1])).toBeGreaterThanOrEqual(J.min);
    }
    // Beside the target there are still spots, all off it.
    const near = jetSpots(jetTier(3)!, 0, 0, 0, 3, 0, 0, flatGround);
    expect(near.length).toBeGreaterThan(0);
    expect(near.length / 2).toBeLessThanOrEqual(J.spots);
    for (let i = 0; i < near.length; i += 2) expect(Math.hypot(near[i] - 3, near[i + 1])).toBeGreaterThanOrEqual(J.keep);
  });

  it('leaves out the spots the skip predicate rules out', () => {
    const t1 = jetTier(1)!;
    const all = jetSpots(t1, 0, 0, 0, 12, 0, 0, flatGround);
    const some = jetSpots(t1, 0, 0, 0, 12, 0, 0, flatGround, (px) => px >= 0);
    expect(some.length).toBeGreaterThan(0);
    expect(some.length).toBeLessThan(all.length);
    for (let i = 0; i < some.length; i += 2) expect(some[i]).toBeLessThan(0);
    expect(jetSpots(t1, 0, 0, 0, 12, 0, 0, flatGround, () => true)).toEqual([]);
  });

  it('rules spots out before the cap, so the cap keeps the shortest hops left', () => {
    const s = jetSpots(jetTier(3)!, 0, 0, 0, 30, 0, 0, flatGround, (px, pz) => Math.hypot(px, pz) < 8);
    expect(s.length).toBeGreaterThan(0);
    for (let i = 0; i < s.length; i += 2) expect(Math.hypot(s[i], s[i + 1])).toBeGreaterThanOrEqual(8);
  });

  it('cools down from take-off, flames up, lands, and tells the session once each', () => {
    const j = new MuleJets();
    j.tier = 1;
    j.look({ x: 12, y: 2, z: 0 }, false);
    expect(j.looking).toBe(true);
    expect([j.tx, j.ty, j.tz]).toEqual([12, 2, 0]);
    j.plan = jetFlight(0, 0, 0, 0, 5, 2, 0);
    j.fly();
    expect(j.looking).toBe(false);
    expect(j.plan).toBeNull();
    expect(j.flight).not.toBeNull();
    expect(j.wait).toBe(J.cooldown);
    expect(j.take()).toBe('jumped');
    expect(j.take()).toBeNull();
    expect(j.flame).toBe(0);
    const p: JetPoint = { x: 0, y: 0, z: 0, heading: 0 };
    expect(j.flyOn(J.flameIn / 2, p)).toBe(false);
    expect(j.flame).toBeCloseTo(0.5, 9);
    expect(j.flyOn(100, p)).toBe(true);
    expect([p.x, p.y, p.z]).toEqual([5, 2, 0]);
    expect(j.flight).toBeNull();
    expect(j.flame).toBe(0);
    expect(j.take()).toBe('landed');
    j.cool(25);
    expect(j.wait).toBe(J.cooldown - 25);
    expect(coolingText(34.2)).toBe('Mule jets cooling: 35 s');
  });

  it('finding nowhere: says so on command; by itself once, and waits `retry` before looking again', () => {
    const j = new MuleJets();
    j.tier = 2;
    j.look({ x: 0, y: 0, z: 0 }, false);
    j.nowhere();
    expect(j.looking).toBe(false);
    expect(j.take()).toBe('nowhere');
    expect(j.retry).toBe(0);
    j.look({ x: 0, y: 0, z: 0 }, true);
    j.nowhere();
    expect(j.take()).toBe('nowhere');
    expect(j.retry).toBe(J.retry);
    j.look({ x: 0, y: 0, z: 0 }, true);
    j.nowhere();
    expect(j.take()).toBeNull();
    j.told = false;
    j.look({ x: 0, y: 0, z: 0 }, true);
    j.nowhere();
    expect(j.take()).toBe('nowhere');
  });
});
