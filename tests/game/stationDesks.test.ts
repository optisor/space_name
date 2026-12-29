import { describe, expect, it } from 'vitest';
import { ROOMS } from '../../src/data/station';
import { lookedAt, planBay, type Target, type Thing } from '../../src/game/bayPlan';
import { FAR, inRoom, NEAR, planStation, walkIn, type ZoneId } from '../../src/game/stationPlan';

const plan = planStation(planBay([])), kinds = (z: ZoneId) => plan.zones[z].targets.map((t) => t.thing.kind);
/** Whether you can walk in from the street to where a look finds the thing. */
function reached(id: ZoneId, t: Target): boolean {
  const r = ROOMS.find((k) => k.id === id)!, start = { x: r.s, z: r.side === 'near' ? NEAR + 1 : FAR - 1 }, seen = new Set(['0,0']), next = [{ i: 0, k: 0, at: start }], mid = t.lo.map((l, i) => (l + t.hi[i]) / 2), g = 0.4;
  while (next.length) {
    const { i, k, at } = next.pop()!, v = [mid[0] - at.x, mid[1] - 1.65, mid[2] - at.z], l = Math.hypot(...v);
    if (lookedAt(plan.zones[id].targets, [at.x, 1.65, at.z], [v[0] / l, v[1] / l, v[2] / l]) === t) return true;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const key = `${i + a},${k + b}`, to = { x: start.x + (i + a) * g, z: start.z + (k + b) * g }, p = { ...at };
      if (seen.has(key) || Math.abs(i + a) > 30 || Math.abs(k + b) > 40) continue;
      walkIn(plan, p, to.x - at.x, to.z - at.z);
      if (Math.hypot(p.x - to.x, p.z - to.z) > 0.05) continue;
      seen.add(key);
      next.push({ i: i + a, k: k + b, at: p });
    }
  }
  return false;
}

describe('the desks of the station', () => {
  it('has the work and the scales in the trading post, the surveys in the library, and none in the bay', () => {
    expect(kinds('bay').filter((k) => ['card', 'job', 'desk', 'survey'].includes(k))).toEqual([]);
    const n = (k: Thing['kind']) => kinds('trade').filter((q) => q === k).length;
    expect([n('card'), n('job'), n('desk'), n('counter'), n('special'), n('duty')]).toEqual([8, 3, 1, 1, 4, 2]);
    expect(kinds('library')).toContain('survey');
  });

  it('lets each be walked up to and found by looking at it', () => {
    for (const id of ['trade', 'library'] as const) for (const t of plan.zones[id].targets) expect(reached(id, t), JSON.stringify(t.thing)).toBe(true);
  });

  it('hangs every card on the wall, none over another', () => {
    const r = ROOMS.find((k) => k.id === 'trade')!, back = inRoom(r, 0, r.d).z, t = plan.zones.trade.targets.filter((k) => ['card', 'job', 'special', 'duty'].includes(k.thing.kind));
    for (const a of t) {
      expect(a.lo[1]).toBeGreaterThan(0.3);
      expect(a.hi[1]).toBeLessThan(r.h);
      // Those beside the door lie against the street's own wall, clear of the doorway.
      expect(a.lo[2]).toBeGreaterThanOrEqual(FAR + 0.4);
      if (a.thing.kind === 'special' || a.thing.kind === 'duty') expect(Math.min(Math.abs(a.lo[0] - r.s), Math.abs(a.hi[0] - r.s))).toBeGreaterThan(1.3);
      expect(a.hi[2]).toBeLessThan(back);
      for (const b of t) if (a !== b) expect(a.lo[0] < b.hi[0] && b.lo[0] < a.hi[0] && a.lo[2] < b.hi[2] && b.lo[2] < a.hi[2] && a.lo[1] < b.hi[1] && b.lo[1] < a.hi[1]).toBe(false);
    }
  });
});
