import { describe, expect, it } from 'vitest';
import { ITEM_PRICES } from '../../src/data/prices';
import { BUILD_KINDS } from '../../src/data/modules';
import { HULL_IDS, PART_IDS, SHIP_IDS } from '../../src/data/ships';
import { atHatch, DOOR, DOOR_WALL, GANGWAY, GATE_AT, HALL, lookedAt, markOn, OFFICE_AT, planBay, PLINTH_SCALE, RACK, stepIn, type Target } from '../../src/game/bayPlan';
import { noseOf } from '../../src/space/models';
import { BOOTH } from '../../src/game/officeCounter';
import { planStation, walkIn } from '../../src/game/stationPlan';
import { AT_OFFICE, priceLine, shuttleSign } from '../../src/game/bay';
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
  it('has the flight office at the window and the door to the ship in the window wall beside it, both clear of what stands there', () => {
    const plan = planBay(fleetOfAll().list), one = (kind: string) => {
      const ts = plan.targets.filter((t) => t.thing.kind === kind);
      expect(ts, kind).toHaveLength(1);
      return ts[0];
    };
    const office = one('office'), gate = one('gate');
    expect(OFFICE_AT.z).toBeLessThan(HALL.z0 + 3);
    expect(Math.abs(GATE_AT.z - HALL.z0)).toBeLessThan(DOOR_WALL.deep);
    // Side by side, not one in the other: the office's wall ends where the door's frame begins.
    const frame = GATE_AT.x - GANGWAY.half - DOOR_WALL.w;
    expect(OFFICE_AT.x + BOOTH.half).toBeLessThanOrEqual(frame + 0.1);
    expect(frame - (OFFICE_AT.x + BOOTH.half)).toBeLessThan(0.5);
    for (const t of plan.targets) {
      if (t.thing.kind !== 'her' && t.thing.kind !== 'hull') continue;
      expect(t.hi[0] <= OFFICE_AT.x - BOOTH.half || t.lo[0] >= GATE_AT.x + GANGWAY.half + DOOR_WALL.w, JSON.stringify(t.thing)).toBe(true);
    }
    for (const p of plan.posts) for (const t of [office, gate]) expect(Math.hypot(p.x - (t.lo[0] + t.hi[0]) / 2, p.z - (t.lo[2] + t.hi[2]) / 2)).toBeGreaterThan(p.r + 1.2);
  });

  it('keeps the door to the ship shut until the flight is paid, and then lets you walk the gangway to the hatch', () => {
    const plan = planBay(fleetOfAll().list), walk = (open: boolean, x: number = GATE_AT.x) => {
      const at = { x, z: GATE_AT.z + 3 }, s = planStation(plan, new Set(), open);
      let t = 0;
      for (; t < 20 && !atHatch(at); t += 1 / 60) walkIn(s, at, 0.4 / 60, -4 / 60);
      return { ...at, t };
    };
    const shut = walk(false);
    expect(shut.z).toBeGreaterThan(GATE_AT.z);
    const open = walk(true);
    expect(atHatch(open)).toBe(true);
    // About ten seconds, inside its walls all the way.
    expect(open.t).toBeGreaterThan(7);
    expect(open.t).toBeLessThan(12);
    expect(Math.abs(open.x - GATE_AT.x)).toBeLessThan(GANGWAY.half - 0.3);
    // Nobody gets out through the window beside it.
    expect(walk(true, GATE_AT.x + 6).z).toBeGreaterThan(HALL.z0);
  });

  it('lets nobody but the clerk behind the counter', () => {
    const s = planStation(planBay(fleetOfAll().list));
    for (const [dx, dz, x] of [[0, -1, 0], [1, -0.2, -3], [-1, -0.2, 2.6]]) {
      const at = { x: OFFICE_AT.x + x, z: OFFICE_AT.z + 1.5 };
      for (let i = 0; i < 400; i++) walkIn(s, at, dx * 0.05, dz * 0.05);
      expect(Math.abs(at.x - OFFICE_AT.x) < 1.6 && at.z < OFFICE_AT.z, `${dx}`).toBe(false);
    }
  });

  it('shows her hulls on plinths at the window, apart from her parts, the desk and the door', () => {
    const plan = planBay(fleetOfAll().list), hulls = plan.targets.filter((t) => t.thing.kind === 'hull');
    expect(new Set(hulls.map((t) => (t.thing as { id: string }).id))).toEqual(new Set(HULL_IDS));
    for (const t of hulls) for (const o of plan.targets) {
      if (o === t || !['hull', 'her', 'office', 'gate', 'jets', 'machine', 'aboard', 'sale', 'mine'].includes(o.thing.kind)) continue;
      expect([0, 1, 2].every((i) => t.lo[i] < o.hi[i] && o.lo[i] < t.hi[i]), `${JSON.stringify(t.thing)} into ${JSON.stringify(o.thing)}`).toBe(false);
    }
  });

  it('boxes each plinth to its hull’s size, and stops you at the whole of it', () => {
    const plan = planBay(fleetOfAll().list);
    for (const t of plan.targets) {
      if (t.thing.kind !== 'hull') continue;
      const long = -noseOf(t.thing.id) * PLINTH_SCALE, x = (t.lo[0] + t.hi[0]) / 2, z = (t.lo[2] + t.hi[2]) / 2;
      expect((t.hi[0] - t.lo[0]) / 2).toBeCloseTo(long + 0.1, 6);
      // A corner of it, which a round post would have let you into.
      expect(plan.rects.some((r) => t.lo[0] + 0.05 > r.x0 && t.lo[0] + 0.05 < r.x1 && z + 0.75 > r.z0 && z + 0.75 < r.z1)).toBe(true);
      expect(plan.posts.some((p) => Math.hypot(p.x - x, p.z - z) < 0.1)).toBe(false);
    }
  });

  it('shows every ship, item and machine there is a price for', () => {
    const plan = planBay(fleetOfAll().list), kinds = (k: string) => plan.targets.filter((t) => t.thing.kind === k);
    expect(new Set(plan.ships.filter((s) => s.n === null).map((s) => s.id))).toEqual(new Set(SHIP_IDS));
    expect(plan.ships.filter((s) => s.n !== null)).toHaveLength(SHIP_IDS.length + 1);
    expect([...RACK.flat()].sort()).toEqual(Object.keys(ITEM_PRICES).sort());
    expect(kinds('machine')).toHaveLength(BUILD_KINDS.length);
    expect(kinds('her')).toHaveLength(5);
    expect(kinds('arm')).toHaveLength(14);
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
    const t: Target = { thing: { kind: 'jets' }, lo: [-1, 0, -6], hi: [1, 3, -5], reach: 4 };
    expect(lookedAt([t], [0, 1, 0], [0, 0, -1])).toBeNull();
    expect(lookedAt([t], [0, 1, -2], [0, 0, -1])).toBe(t);
    expect(lookedAt([t], [0, 1, -2], [0, 0, 1])).toBeNull();
  });
});

describe('the sign over a shuttle', () => {
  it('says that it flies next and how it is held, both', () => {
    expect(shuttleSign(false, true, true)).toBe('Flies next · Rented');
    expect(shuttleSign(false, true, false)).toBe('Flies next');
    expect(shuttleSign(false, false, true)).toBe('Rented');
    expect(shuttleSign(false, false, false)).toBe('Yours');
    expect(shuttleSign(true, true, true)).toBe('Wrecked');
    expect(AT_OFFICE).toBe('Rent or buy it at the flight office, by the door to the ship');
    expect(priceLine(70, 2000)).toBe('Rent 70 cr a trip · buy 2,000 cr');
  });
});
