import { describe, expect, it } from 'vitest';
import { ITEM_PRICES } from '../../src/data/prices';
import { BUILD_KINDS } from '../../src/data/modules';
import { PART_IDS, SHIP_IDS } from '../../src/data/ships';
import { DOOR, HALL, lookedAt, markOn, planBay, RACK, stepIn, type Target } from '../../src/game/bayPlan';
import { Fleet } from '../../src/game/fleet';
import { Market } from '../../src/game/market';

const EYE = 1.65;
function fleetOfAll(): Fleet {
  const f = Fleet.start(), m = new Market(0);
  m.money = 1e6;
  for (const id of SHIP_IDS) f.buy(id, 9, m);
  return f;
}
/** Whether some place to stand in the hall lets you look at the thing, by looking at where its mark would be. */
function canSee(plan: ReturnType<typeof planBay>, t: Target): boolean {
  const c = [0, 1, 2].map((i) => (t.lo[i] + t.hi[i]) / 2);
  for (let a = 0; a < 24; a++) for (let d = 1; d <= t.reach; d += 0.5) {
    const at = { x: c[0] + Math.cos((a * Math.PI) / 12) * d, z: c[2] + Math.sin((a * Math.PI) / 12) * d };
    if (Math.abs(at.x) > HALL.x - 0.4 || at.z < HALL.z0 + 0.4 || at.z > HALL.z1 - 0.4) continue;
    const was = { ...at };
    stepIn(plan, at, 0, 0);
    if (Math.hypot(at.x - was.x, at.z - was.z) > 0.01) continue;
    const m = markOn(t, at.x, at.z), v = [m[0] - at.x, m[1] - EYE, m[2] - at.z], l = Math.hypot(...v);
    const hit = lookedAt(plan.targets, [at.x, EYE, at.z], [v[0] / l, v[1] / l, v[2] / l]);
    if (hit && JSON.stringify(hit.thing) === JSON.stringify(t.thing)) return true;
  }
  return false;
}

describe('the bay', () => {
  it('shows every ship, item and machine there is a price for', () => {
    const plan = planBay(fleetOfAll().list), kinds = (k: string) => plan.targets.filter((t) => t.thing.kind === k);
    expect(new Set(plan.ships.filter((s) => s.n === null).map((s) => s.id))).toEqual(new Set(SHIP_IDS));
    expect(plan.ships.filter((s) => s.n !== null)).toHaveLength(SHIP_IDS.length + 1);
    expect([...RACK.flat()].sort()).toEqual(Object.keys(ITEM_PRICES).sort());
    expect(kinds('machine')).toHaveLength(BUILD_KINDS.length);
    expect(kinds('her')).toHaveLength(5);
  });

  it('lets each thing be looked at from somewhere you can stand', () => {
    const plan = planBay(fleetOfAll().list), missed = new Set<string>(), seen = new Set<string>();
    for (const t of plan.targets) {
      const k = JSON.stringify(t.thing);
      if (seen.has(k)) continue;
      if (canSee(plan, t)) {
        seen.add(k);
        missed.delete(k);
      } else missed.add(k);
    }
    expect([...missed]).toEqual([]);
    for (const s of plan.ships) if (s.n !== null) for (const part of PART_IDS) expect(seen.has(JSON.stringify({ kind: 'mine', n: s.n, part }))).toBe(true);
  });

  it('has a wreck as one thing, after those that fly', () => {
    const f = fleetOfAll();
    f.list[0].wrecked = true;
    const plan = planBay(f.list), n = f.list[0].n;
    expect(plan.targets.filter((t) => t.thing.kind === 'mine' && t.thing.n === n)).toHaveLength(1);
    expect(plan.ships[plan.ships.length - 1].n).toBe(n);
  });

  it('keeps you in the hall and out of what stands there', () => {
    const plan = planBay(fleetOfAll().list);
    for (let a = 0; a < 48; a++) {
      const at = { x: DOOR.x as number, z: DOOR.z as number }, c = Math.cos((a * Math.PI) / 24), s = Math.sin((a * Math.PI) / 24);
      for (let i = 0; i < 600; i++) stepIn(plan, at, c * 0.12, s * 0.12);
      expect(Math.abs(at.x)).toBeLessThanOrEqual(HALL.x);
      expect(at.z).toBeGreaterThanOrEqual(HALL.z0);
      expect(at.z).toBeLessThanOrEqual(HALL.z1);
      for (const p of plan.posts) expect(Math.hypot(at.x - p.x, at.z - p.z)).toBeGreaterThan(p.r + 0.2);
      for (const r of plan.rects) expect(at.x > r.x0 && at.x < r.x1 && at.z > r.z0 && at.z < r.z1).toBe(false);
    }
  });

  it('looks no further than its reach', () => {
    const t: Target = { thing: { kind: 'desk' }, lo: [-1, 0, -6], hi: [1, 3, -5], reach: 4 };
    expect(lookedAt([t], [0, 1, 0], [0, 0, -1])).toBeNull();
    expect(lookedAt([t], [0, 1, -2], [0, 0, -1])).toBe(t);
    expect(lookedAt([t], [0, 1, -2], [0, 0, 1])).toBeNull();
  });
});

describe('the board of work', () => {
  it('has a place for every card, all on the wall, none over another or the door', () => {
    const t = planBay(fleetOfAll().list).targets.filter((k) => k.thing.kind === 'card' || k.thing.kind === 'job');
    expect(t).toHaveLength(11);
    for (const a of t) {
      expect(a.hi[2]).toBeLessThanOrEqual(HALL.z1);
      expect(a.lo[1]).toBeGreaterThan(0.3);
      expect(a.hi[0]).toBeLessThan(DOOR.x - 1.7);
      expect(a.lo[0]).toBeGreaterThan(-HALL.x);
      for (const b of t) if (a !== b) expect(a.lo[0] < b.hi[0] && b.lo[0] < a.hi[0] && a.lo[1] < b.hi[1] && b.lo[1] < a.hi[1]).toBe(false);
    }
  });
});
