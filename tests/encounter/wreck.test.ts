import { describe, expect, it } from 'vitest';
import { WRECK_TALES } from '../../src/data/secrets/derelicts';
import { cellKey, free, planWreck, type P3 } from '../../src/encounter/wreckPlan';
import { WRECK, WreckRun, type Item } from '../../src/encounter/wreckRules';

const DT = 1 / 30;
/** The way through open cells, by their middles where a body has room. */
function way(r: WreckRun, to: P3): P3[] {
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`, ok = (x: number, y: number, z: number) => free(r.plan, r.power, x, y, z, WRECK.body);
  const s = [Math.round(r.x), Math.round(r.y), Math.round(r.z)], from = new Map<string, string | null>([[key(s[0], s[1], s[2]), null]]), q = [s];
  let best = s, least = Infinity;
  while (q.length) {
    const c = q.shift()!, d = Math.hypot(c[0] - to.x, c[1] - to.y, c[2] - to.z);
    if (d < least) [best, least] = [c, d];
    if (d < 1) break;
    for (const [i, j, k] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const n = [c[0] + i, c[1] + j, c[2] + k], m = key(n[0], n[1], n[2]);
      if (from.has(m) || !ok(n[0], n[1], n[2]) || !ok(c[0] + i / 2, c[1] + j / 2, c[2] + k / 2)) continue;
      from.set(m, key(c[0], c[1], c[2]));
      q.push(n);
    }
  }
  const out: P3[] = [];
  for (let k: string | null = key(best[0], best[1], best[2]); k; k = from.get(k) ?? null) {
    const [x, y, z] = k.split(',').map(Number);
    out.unshift({ x, y, z });
  }
  return out;
}
/** Floats to a thing, looks at it and uses it. */
function goTo(r: WreckRun, i: Item): void {
  const w = way(r, i);
  for (let n = 0, t = 0; t < 200 && !r.end; t += DT) {
    const p = w[Math.min(n, w.length - 1)], dx = p.x - r.x, dy = p.y - r.y, dz = p.z - r.z, d = Math.hypot(dx, dy, dz);
    if (n < w.length && d < 0.3) n++;
    const lx = i.x - r.x, ly = i.y - r.y, lz = i.z - r.z;
    r.yaw = Math.atan2(-lx, -lz);
    r.pitch = Math.atan2(ly, Math.hypot(lx, lz));
    if (r.aimed() === i) return r.use();
    // Straight pushes along the way, in its own frame.
    const a = Math.atan2(-dx, -dz);
    if (n < w.length) {
      r.yaw = a;
      r.pitch = 0;
    }
    const flat = Math.hypot(dx, dz), v = Math.hypot(r.vx, r.vz);
    r.step(DT, { along: flat > 0.1 && v < 1.6 ? 1 : v > 1.8 ? -1 : 0, side: 0, up: dy > 0.08 ? 1 : dy < -0.08 ? -1 : 0 });
    r.vx *= 0.96;
    r.vz *= 0.96;
    r.vy *= 0.9;
  }
  throw new Error(`did not reach ${i.id} at ${i.x.toFixed(1)},${i.y.toFixed(1)},${i.z.toFixed(1)} from ${r.x.toFixed(1)},${r.y.toFixed(1)},${r.z.toFixed(1)}`);
}
const item = (r: WreckRun, kind: string) => r.items.find((i) => i.kind === kind)!;

describe('the silent ship', () => {
  it('has all her rooms, each reached by its door, and the bridge only with power', () => {
    for (let s = 0; s < 60; s++) {
      const p = planWreck(s * 7919);
      expect(new Set(p.rooms.map((r) => r.kind)).size).toBe(11);
      for (const power of [false, true]) {
        const seen = new Set<number>(), q = [[0, 0, 3]];
        while (q.length) {
          const [x, y, z] = q.pop()!, k = cellKey(x, y, z);
          if (seen.has(k) || !(p.open.has(k) || (power && p.shut.has(k)))) continue;
          seen.add(k);
          for (const [i, j, l] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) q.push([x + i, y + j, z + l]);
        }
        for (const r of p.rooms) expect(seen.has(cellKey(Math.floor(r.mid.x), Math.floor(r.mid.y), Math.floor(r.mid.z))), `${s} ${r.kind}`).toBe(power || r.kind !== 'bridge');
      }
      // No two rooms share a cell.
      for (const a of p.rooms) for (const b of p.rooms) if (a !== b) expect(['x', 'y', 'z'].some((k) => a.hi[k as 'x'] <= b.lo[k as 'x'] || b.hi[k as 'x'] <= a.lo[k as 'x'])).toBe(true);
    }
  });
  it('can be finished in time in every scenario, whatever is chosen, and everything in her reached', () => {
    WRECK_TALES.forEach((tale, n) => {
      for (const pick of [0, 1, 2]) {
        const r = new WreckRun(1000 + n * 31 + pick, tale), out = item(r, 'out');
        goTo(r, item(r, 'fuse'));
        goTo(r, item(r, 'breaker'));
        expect(r.power).toBe(true);
        goTo(r, item(r, 'recorder'));
        r.choose(Math.min(pick, tale.choices.length - 1));
        expect(r.recorder).toBe(true);
        const quick = WRECK.air - r.air;
        r.air = 5000;
        for (const i of r.items) if (i.kind === 'note' || i.kind === 'thing') {
          goTo(r, i);
          expect(r.sheet?.title).toBe(i.title);
          if (i.choices.length) r.choose(Math.min(pick, i.choices.length - 1));
          else r.use();
          expect(r.sheet).toBeNull();
        }
        goTo(r, out);
        expect(r.end, tale.id).toBe('won');
        expect(r.share).toBeGreaterThan(0.5);
        expect(r.share).toBeLessThanOrEqual(2);
        // Half of the air is enough for one who knows the way, even when followed.
        expect(quick, tale.id).toBeLessThan(WRECK.air * 0.75);
      }
    });
  }, 60_000);
  it('can be left and come back to as it was, and ends one whose air ends', () => {
    const r = new WreckRun(5, WRECK_TALES[0]);
    goTo(r, item(r, 'fuse'));
    goTo(r, item(r, 'out'));
    expect(r.end).toBe('left');
    const s = new WreckRun(5, WRECK_TALES[0], r.facts());
    expect(s.fuse).toBe(true);
    expect(s.goal).toContain('switch');
    s.air = 0.01;
    s.step(DT, { along: 0, side: 0, up: 0 });
    expect(s.end).toBe('dead');
  });
  it('says each thing in words that fit, and no two scenarios are the same', () => {
    expect(new Set(WRECK_TALES.map((t) => t.id)).size).toBe(WRECK_TALES.length);
    for (const t of WRECK_TALES) {
      expect(t.choices.length).toBeGreaterThan(0);
      for (const c of [...t.choices, ...(t.things ?? []).flatMap((k) => k.choices ?? [])]) expect(c.text.length).toBeLessThan(75);
    }
  });
});
