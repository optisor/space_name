import { describe, expect, it } from 'vitest';
import type { ColumnContext } from '../../src/geology/column';
import { newCellInfo } from '../../src/geology/column';
import { BASALT, INTRUSION, SHALE } from '../../src/geology/materials';
import type { Pluton } from '../../src/geology/intrusions';
import { caldera, chaos, lavaFlow, volcano } from '../../src/landforms/volcanic';
import { pathDistance, type PathHit } from '../../src/landforms/shape';
import { checkContract, ctxFor } from './helpers';

const col = (base: number, surface: number) => ({ base, surface }) as ColumnContext;
const plutons = (ctx: ReturnType<typeof ctxFor>) => ctx.geology.intrusions.filter((i): i is Pluton => i.kind === 'pluton');

describe('volcanoes', () => {
  it('stand over plutons, with a summit crater and basalt fill', () => {
    const list = checkContract(volcano, () => ctxFor('giant', 7));
    expect(list.length).toBeGreaterThan(0);
    const ps = plutons(ctxFor('giant', 7));
    for (const l of list) {
      const p = ps.find((q) => Math.abs(q.x - l.x) < 0.01 && Math.abs(q.z - l.z) < 0.01)!;
      expect(p).toBeDefined();
      expect(l.data[0]).toBeCloseTo(p.y + p.ry, 1);
      const cr = l.data[1];
      expect(volcano.height(l, l.x, l.z, 0)).toBeLessThan(volcano.height(l, l.x + cr, l.z, 0));
      expect(volcano.height(l, l.x + cr * 2, l.z, 0)).toBeGreaterThan(l.size * 0.3);
      expect(volcano.fill!(l, l.x + l.radius * 0.5, l.z)).toBe(BASALT);
      expect(volcano.noPads!(l, l.x + l.radius * 0.5, l.z)).toBe(true);
    }
  });

  it('run a throat of intrusion rock from the summit down to the pluton', () => {
    const l = volcano.place(ctxFor('giant', 7))[0], top = l.data[0];
    const out = newCellInfo();
    out.material = SHALE;
    volcano.cell!(l, l.x + 2, top + 10, l.z, col(0, 100), out);
    expect(out.material).toBe(INTRUSION);
    out.material = SHALE;
    volcano.cell!(l, l.x + 2, top - 10, l.z, col(0, 100), out);
    expect(out.material).toBe(SHALE);
    volcano.cell!(l, l.x + 20, top + 10, l.z, col(0, 100), out);
    expect(out.material).toBe(SHALE);
  });

  it('are absent without plutons', () => {
    const ctx = ctxFor('giant', 7);
    ctx.geology.intrusions = ctx.geology.intrusions.filter((i) => i.kind !== 'pluton');
    expect(volcano.place(ctx)).toEqual([]);
  });
});

describe('calderas', () => {
  it('sink into the largest volcano and need one', () => {
    const volcanoes = volcano.place(ctxFor('giant', 7));
    const big = volcanoes.reduce((a, b) => (b.size > a.size ? b : a));
    const [l] = checkContract(caldera, () => ctxFor('giant', 7, { placed: volcanoes }));
    expect([l.x, l.z]).toEqual([big.x, big.z]);
    expect(caldera.height(l, l.x, l.z, 0)).toBeCloseTo(-l.size, 6);
    expect(caldera.place(ctxFor('giant', 7))).toEqual([]);
  });
});

describe('lava flows', () => {
  it('start on a volcano and run downhill as basalt', () => {
    const ctx = ctxFor('giant', 7);
    const volcanoes = volcano.place(ctx);
    const flows = checkContract(lavaFlow, () => ctxFor('giant', 7, { placed: volcanoes }));
    expect(flows.length).toBeGreaterThan(0);
    const ground = (x: number, z: number) => ctx.base.height(x, z) + volcanoes.reduce((s, v) => volcano.height(v, x, z, 0) + s, 0);
    for (const f of flows) {
      const n = f.data.length;
      expect(ground(f.data[n - 2], f.data[n - 1])).toBeLessThan(ground(f.data[2], f.data[3]));
      const hit: PathHit = { d: 0, along: 0 };
      const mid = 2 + 2 * Math.floor((n - 2) / 4);
      pathDistance(f.data, 2, f.data[mid], f.data[mid + 1], hit);
      expect(hit.d).toBeCloseTo(0, 6); // a point of the flow's own path
      expect(lavaFlow.fill!(f, f.data[mid], f.data[mid + 1])).toBe(BASALT);
      expect(lavaFlow.height(f, f.data[mid], f.data[mid + 1], 0)).toBeGreaterThan(0);
    }
  });
});

describe('chaos blocks', () => {
  it('jumble the ground over intrusions into tilted blocks', () => {
    const make = () => {
      const ctx = ctxFor('ice', 5);
      ctx.geology.intrusions = [{ kind: 'sill', x: 1000, z: 1000, radius: 200, layer: 0, half: 3, suite: 'mafic', seed: 1 }];
      return ctx;
    };
    const [l] = checkContract(chaos, make);
    expect(Math.hypot(l.x - 1000, l.z - 1000)).toBeLessThan(1);
    const seen = new Set<number>();
    for (let i = 0; i < 50; i++) seen.add(Math.round(chaos.uplift!(l, l.x + i * 4 - 100, l.z) * 4));
    expect(seen.size).toBeGreaterThan(8);
    const none = ctxFor('ice', 5);
    none.geology.intrusions = [];
    expect(chaos.place(none)).toEqual([]);
  });
});
