import { describe, expect, it } from 'vitest';
import { MULE_KINDS, MULES, NO_MULES, type MuleKind } from '../../src/data/mules';
import { TUNING as T } from '../../src/data/tuning';
import { Mule } from '../../src/game/mule';
import { bestMule, swapMule, swapWhy } from '../../src/game/muleSwap';

const DT = 1 / 60;
type Solid = (x: number, y: number, z: number) => number;
const floor: Solid = (_x, y) => (y < 0 ? 1 : -1);
const slope = (deg: number): Solid => (x, y) => (y < x * Math.tan((deg * Math.PI) / 180) ? 1 : -1);
const heights = (s: Solid) => ({ height: (x: number, z: number) => { let lo = -200, hi = 200; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (s(x, m, z) > 0) lo = m; else hi = m; } return lo; }, rev: 0 });
/** m it covers in 3 s once under way, following far off along +x. */
function covers(kind: MuleKind, s: Solid, share: number, wind = 0): number {
  const m = new Mule(0, 0.01, 0, kind), to = { x: 90, y: 0, z: 0 };
  m.heading = -Math.PI / 2;
  if (share) m.cargo.add({ kind: 'ore', slot: 0 }, MULES[kind].kg * share);
  const ground = heights(s) as unknown as Parameters<Mule['step']>[3];
  const go = (secs: number) => {
    for (let t = 0; t < secs; t += DT) {
      m.wind.x = -wind;
      m.step(DT, to, s as unknown as Parameters<Mule['step']>[2], ground);
    }
  };
  go(6);
  const x = m.x;
  go(3);
  return m.x - x;
}

describe('the three mules', () => {
  it.each(MULE_KINDS)('%s drives at its own speed, empty and full', (kind) => {
    expect(covers(kind, floor, 0) / 3).toBeCloseTo(MULES[kind].speed, 0);
    expect(covers(kind, floor, 1) / 3).toBeCloseTo(MULES[kind].loaded, 0);
  });
  it('an expedition keeps its speed uphill and drives on in a storm; the others do not', () => {
    const steep = slope(25), along = Math.cos((25 * Math.PI) / 180), storm = T.weather.muleHold[0] + 0.5;
    expect(covers('expedition', steep, 0)).toBeGreaterThan(covers('machine', steep, 0) * 1.5 * along);
    expect(covers('expedition', floor, 0, storm) / 3).toBeCloseTo(MULES.expedition.speed, 0);
    for (const k of ['machine', 'pearl'] as const) expect(covers(k, floor, 0, storm)).toBeLessThan(0.1);
  });
  it.each(MULE_KINDS)('%s is saved as what it is', (kind) => {
    const m = new Mule(1, 2, 3, kind), b = Mule.fromJSON(JSON.parse(JSON.stringify(m.toJSON())));
    expect([b.kind, b.cargo.limitKg]).toEqual([kind, MULES[kind].kg]);
  });
  it('one from before there were others is a machine, and a wrong kind or limit is not read', () => {
    const j = new Mule(0, 0, 0).toJSON();
    expect('kind' in j).toBe(false);
    expect(Mule.fromJSON(j).kind).toBe('machine');
    for (const bad of [{ ...j, kind: 'tractor' }, { ...j, kind: 'pearl' }]) expect(() => Mule.fromJSON(bad)).toThrow('corrupt');
  });
});

describe('changing mules', () => {
  it('takes one from the ship and puts the other in, with the load, and none is lost or made', () => {
    const stock = { expedition: 1, pearl: 1 }, a = new Mule(5, 0, 6);
    a.cargo.add({ kind: 'ore', slot: 1 }, 9000);
    a.jets.tier = 2;
    a.mode = 'stay';
    const b = swapMule(stock, a, 'pearl');
    expect([b.kind, b.x, b.z, b.mode, b.jets.tier, b.cargo.kg()]).toEqual(['pearl', 5, 6, 'stay', 2, 9000]);
    expect(stock).toEqual({ expedition: 1, pearl: 0 });
    const c = swapMule(stock, b, 'expedition');
    expect(stock).toEqual({ expedition: 0, pearl: 1 });
    swapMule(stock, c, 'machine');
    expect(stock).toEqual({ expedition: 1, pearl: 1 });
  });
  it('says why not: none there, too much on it, on its side', () => {
    const stock = { expedition: 0, pearl: 1 }, m = new Mule(0, 0, 0, 'pearl');
    expect(swapWhy(stock, m, 'expedition', 0)).toBe('None in the ship');
    expect(swapWhy(stock, m, 'machine', 10_000)).toBeNull();
    expect(swapWhy(stock, m, 'machine', 12_000)).toContain('the Machine takes');
    m.tipped = 1;
    expect(swapWhy(stock, m, 'machine', 0)).toBe('Right the mule first');
  });
  it('the best that waits comes out at a new place', () => {
    expect([bestMule(NO_MULES()), bestMule({ expedition: 2, pearl: 0 }), bestMule({ expedition: 2, pearl: 1 })]).toEqual(['machine', 'expedition', 'pearl']);
  });
});
