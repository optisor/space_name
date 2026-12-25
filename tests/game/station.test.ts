import { describe, expect, it } from 'vitest';
import { HER_PARTS } from '../../src/data/prices';
import { PART_IDS } from '../../src/data/ships';
import { RING, ROOMS, STREET } from '../../src/data/station';
import { HALLWAY, homeAt, HOMES } from '../../src/data/homes';
import { HALL, lookedAt, markOn, planBay, type Target } from '../../src/game/bayPlan';
import { Fleet } from '../../src/game/fleet';
import { Market } from '../../src/game/market';
import { DOORWAYS, FAR, footOf, frameAt, inRoom, MID, NEAR, planStation, pushOut, ringFrame, ROUND, signAt, walkIn, wrap, zoneAt, type Flat, type StationPlan, type ZoneId } from '../../src/game/stationPlan';

const EYE = 1.65, R = 0.35, plan = planStation(planBay(Fleet.start().list, 1));
/** Every half metre you can walk to from a place, by steps you can really take. */
function reach(p: StationPlan, from: Flat, step = 0.5): Set<string> {
  const key = (x: number, z: number) => `${Math.round(x / step)},${Math.round(z / step)}`, seen = new Set<string>(), queue: Flat[] = [{ x: Math.round(from.x / step) * step, z: Math.round(from.z / step) * step }];
  seen.add(key(queue[0].x, queue[0].z));
  while (queue.length) {
    const at = queue.pop()!;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const to = { x: at.x + dx * step, z: at.z + dz * step }, k = key(to.x, to.z), me = { ...at };
      if (seen.has(k) || Math.abs(to.x) > ROUND / 2) continue;
      walkIn(p, me, dx * step, dz * step, R);
      if (Math.hypot(wrap(me.x - to.x), me.z - to.z) > 0.12) continue;
      seen.add(k);
      queue.push(to);
    }
  }
  return seen;
}
const free = (p: StationPlan, at: Flat) => {
  const me = { ...at };
  walkIn(p, me, 0, 0, R);
  return Math.hypot(me.x - at.x, me.z - at.z) < 0.01;
};
function seenFrom(targets: readonly Target[], t: Target, at: Flat): boolean {
  const m = markOn(t, at.x, at.z), v = [m[0] - at.x, m[1] - EYE, m[2] - at.z], l = Math.hypot(...v), hit = lookedAt(targets, [at.x, EYE, at.z], [v[0] / l, v[1] / l, v[2] / l]);
  return !!hit && JSON.stringify(hit.thing) === JSON.stringify(t.thing);
}

describe('the station on foot', () => {
  const walked = reach(plan, { x: 0, z: 10 });
  const been = (at: Flat) => walked.has(`${Math.round(at.x / 0.5)},${Math.round(at.z / 0.5)}`);

  it('lets you walk from the bay into every room and all along the street', () => {
    for (const r of ROOMS) expect([0.8, 1.5].some((v) => been(inRoom(r, 0, v))), r.id).toBe(true);
    for (let x = -144; x <= 144; x += 2) expect(been({ x, z: MID }), `street ${x}`).toBe(true);
    expect(been({ x: 20, z: 0 }) || been({ x: 20.5, z: 0 })).toBe(true);
  });

  it('keeps you out of the homes and out of what is behind the walls', () => {
    const friend = planStation(planBay(Fleet.start().list, 1), new Set(['mara'])), in2 = reach(friend, { x: 100, z: MID });
    for (const h of HOMES) {
      const { q, v } = homeAt(h), at = inRoom(ROOMS.find((r) => r.id === h.hall)!, q * (HALLWAY.half + 1.6), v), near = (s: Set<string>) => [-0.5, 0, 0.5].some((a) => s.has(`${Math.round(at.x / 0.5)},${Math.round((at.z + a) / 0.5)}`));
      expect(near(walked), `${h.who}`).toBe(false);
      if (h.hall === 'homes1') expect(near(in2), `${h.who} open`).toBe(h.who === 'mara');
    }
    for (const k of walked) {
      const [x, z] = k.split(',').map((n) => Number(n) / 2), q = zoneAt(plan, { x, z }), door = DOORWAYS.some((d) => Math.abs(x - d.s) < RING.door / 2 && (d.side === 'near' ? z > HALL.z1 - 1 && z < NEAR + 1 : z > FAR - 1 && z < FAR + RING.wall + 1));
      expect(door || (x >= q.floor.x0 && x <= q.floor.x1 && z >= q.floor.z0 && z <= q.floor.z1), k).toBe(true);
    }
  });

  it('closes on itself: a walk round comes back, and the picture has no step in it', () => {
    const at = { x: 0, z: MID };
    let m = 0;
    while (m < ROUND) {
      const d = Math.min(0.1, ROUND - m);
      walkIn(plan, at, d, 0, R);
      m += d;
    }
    expect(Math.abs(at.x)).toBeLessThan(1e-6);
    expect(at.z).toBeCloseTo(MID, 6);
    const a = ringFrame(-ROUND / 2, 0, 1), b = ringFrame(ROUND / 2, 0, 1);
    expect(a.x).toBeCloseTo(b.x, 6);
    expect(a.y).toBeCloseTo(2 * RING.r, 6);
    expect(ROUND / 4).toBeGreaterThan(60);
    expect(ROUND / 7).toBeLessThan(45);
  });

  it('bends without a jump through every doorway', () => {
    for (const d of DOORWAYS) for (const off of [-0.9, 0, 0.9]) {
      let was = frameAt(plan, { x: d.s + off, z: MID });
      const way = d.side === 'near' ? -1 : 1;
      for (let k = 0; k < 90; k++) {
        const now = frameAt(plan, { x: d.s + off, z: MID + way * k * 0.06 });
        expect(Math.hypot(now.x - was.x, now.y - was.y), `${d.zone} ${off} ${k}`).toBeLessThan(0.005);
        expect(Math.abs(now.a - was.a)).toBeLessThan(0.005);
        was = now;
      }
    }
  });

  it('has everything there is to use where you can stand and look at it', () => {
    for (const id of Object.keys(plan.zones) as ZoneId[]) {
      if (id === 'bay') continue;
      const z = plan.zones[id];
      for (const t of z.targets) {
        const c = { x: (t.lo[0] + t.hi[0]) / 2, z: (t.lo[2] + t.hi[2]) / 2 };
        let ok = false;
        for (let a = 0; a < 24 && !ok; a++) for (let d = 1; d <= t.reach && !ok; d += 0.4) {
          const at = { x: c.x + Math.cos((a * Math.PI) / 12) * d, z: c.z + Math.sin((a * Math.PI) / 12) * d };
          ok = zoneAt(plan, at) === z && free(plan, at) && seenFrom(z.targets, t, at);
        }
        expect(ok, `${id} ${JSON.stringify(t.thing)}`).toBe(true);
      }
    }
    const bay = plan.zones.bay, out = bay.targets.find((t) => t.thing.kind === 'aboard')!;
    expect(out).toBeTruthy();
    const from = { x: (out.lo[0] + out.hi[0]) / 2, z: out.hi[2] + 1.2 };
    expect(free(plan, from) && seenFrom(bay.targets, out, from)).toBe(true);
  });

  it('sets nothing into another thing, a wall, or the way of a door', () => {
    const boxes = (things: readonly (typeof ROOMS)[number]['things'][number][], at: (t: (typeof things)[number]) => Flat) => things.filter((t) => !t.y).map((t) => ({ t, f: footOf(t), p: at(t) })).filter((b) => b.f).map(({ t, f, p }) => ({ t, x: p.x, z: p.z, hx: 'r' in f! ? f!.r : f!.hx, hz: 'r' in f! ? f!.r : f!.hz }));
    for (const r of ROOMS) {
      const list = boxes(r.things, (t) => inRoom(r, t.u, t.v)), z = plan.zones[r.id].floor;
      list.forEach((a, i) => {
        expect(a.x - a.hx >= z.x0 - 0.01 && a.x + a.hx <= z.x1 + 0.01 && a.z - a.hz >= z.z0 - 0.01 && a.z + a.hz <= z.z1 + 0.01, `${r.id} ${JSON.stringify(a.t)}`).toBe(true);
        for (const b of list.slice(i + 1)) expect(Math.abs(a.x - b.x) + 0.02 > a.hx + b.hx || Math.abs(a.z - b.z) + 0.02 > a.hz + b.hz, `${r.id} ${JSON.stringify([a.t, b.t])}`).toBe(true);
      });
      for (const q of ROOMS) if (q !== r && q.side === r.side) expect(Math.abs(wrap(q.s - r.s))).toBeGreaterThan((q.w + r.w) / 2 + 0.4);
      if (r.side === 'near') expect(Math.abs(r.s) - r.w / 2).toBeGreaterThan(HALL.x + 0.4);
    }
    for (const t of STREET) for (const d of DOORWAYS) if (d.side === t.side) expect(Math.abs(wrap(d.s - t.u)), `${t.kind} ${t.u}`).toBeGreaterThan(RING.door / 2 + ('w' in t && t.w ? t.w / 2 : 0.3) + 0.3);
  });

  it('never leaves you inside something, whichever way you push', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, at = { x: 0, z: 10 };
    let a = 0;
    for (let i = 0; i < 40000; i++) {
      if (i % 40 === 0) a = rnd() * 7;
      walkIn(plan, at, Math.cos(a) * 0.12, Math.sin(a) * 0.12, R);
      const z = zoneAt(plan, at), me = { ...at };
      pushOut(me, R - 0.03, z.rects, z.posts);
      expect(Math.hypot(me.x - at.x, me.z - at.z), `${i} ${at.x} ${at.z}`).toBeLessThan(0.05);
    }
  });

  it('offers every part of a shuttle and every step of the mothership in the workshop, and a counter in the trader\'s', () => {
    const things = (id: ZoneId) => plan.zones[id].targets.map((t) => t.thing);
    expect(things('workshop').flatMap((t) => (t.kind === 'part' ? [t.part] : [])).sort()).toEqual([...PART_IDS].sort());
    expect(things('workshop').flatMap((t) => (t.kind === 'her' ? [t.part] : [])).sort()).toEqual(Object.keys(HER_PARTS).sort());
    expect(things('trade').some((t) => t.kind === 'counter')).toBe(true);
    expect(things('room').some((t) => t.kind === 'bed')).toBe(true);
  });

  it('puts the way out at the shuttle that flies', () => {
    const f = Fleet.start(), m = new Market(0);
    m.money = 1e6;
    f.buy('scout', 9, m);
    for (const s of f.list) {
      const p = planBay(f.list, s.n), ship = p.ships.find((k) => k.n === s.n)!;
      expect(p.out!.x).toBeCloseTo(ship.x);
      expect(p.out!.z).toBeGreaterThan(ship.z);
      const q = planStation(p), at = { x: p.out!.x + 0.9, z: p.out!.z + 1.5 };
      expect(free(q, at)).toBe(true);
    }
  });

  it('tells the way on its signs', () => {
    expect(signAt(9, 1)[0]).toEqual({ name: 'Trade', m: 7 });
    expect(signAt(9, -1).map((p) => p.name)).toEqual(['Bay', 'Workshop', 'Storehouse']);
  });
});
