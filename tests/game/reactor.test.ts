import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Cargo } from '../../src/game/cargo';
import { ITEMS } from '../../src/data/items';
import { BaseShape, type ShapeModule } from '../../src/game/baseShape';
import type { Solidity } from '../../src/game/player';
import {
  FUEL, RADIATORS, isReactor, loadFuel, newReactor, offerKW, openShare, safeKW, shedKW, startRefusal, stepReactor, takeFuel, tankKg, trayLeft,
  type ReactorKind,
} from '../../src/game/reactor';

const R = T.reactor;
const H = (T.base.tick * T.base.timeScale) / 3600;
const OPEN: Solidity = (_x, y) => -y; // ground under y = 0, open sky over it

/** Steps a reactor `n` seconds giving `kw` (1 s steps, as the base's tick). */
function run(s: ReturnType<typeof newReactor>, rated: number, kw: number, n: number): boolean {
  let scram = false;
  for (let i = 0; i < n && !scram; i++) scram = stepReactor(s, rated, kw, true, 1, H);
  return scram;
}

describe('a reactor (reactors design)', () => {
  it('knows the two reactors and their tanks', () => {
    expect(isReactor('smr')).toBe(true);
    expect(isReactor('bigreactor')).toBe(true);
    expect(isReactor('solar')).toBe(false);
    expect([tankKg('smr'), tankKg('bigreactor')]).toEqual([30, 100]);
    expect(newReactor()).toEqual({ fuel: 0, heat: R.coldC, scram: false, open: 1 });
  });

  it('offers rated × its limit while set to run with fuel, and nothing otherwise', () => {
    const s = newReactor();
    expect(offerKW(100, s, true, 1)).toBe(0);
    s.fuel = 2;
    expect(offerKW(100, s, true, 1)).toBe(100);
    expect(offerKW(100, s, true, 0.25)).toBe(25);
    expect(offerKW(100, s, false, 1)).toBe(0);
    s.scram = true;
    expect(offerKW(100, s, true, 1)).toBe(0);
  });

  it('burns 1 kg for 2,400 kWh given: a day of the SMR at full power, ten times faster for the big one', () => {
    const s = newReactor();
    s.fuel = 10;
    stepReactor(s, 100, 100, true, 1, H);
    expect(s.fuel).toBeCloseTo(10 - (100 * H) / 2400, 12);
    const seconds = (24 * 3600) / T.base.timeScale; // a day at the machines' rate: 1,800 s
    const smr = newReactor(), big = newReactor();
    smr.fuel = big.fuel = 20;
    run(smr, 100, 100, seconds);
    run(big, 1000, 1000, seconds / 10);
    expect(smr.fuel).toBeCloseTo(19, 6);
    expect(big.fuel).toBeCloseTo(19, 6);
    // Giving nothing burns nothing.
    const idle = newReactor();
    idle.fuel = 5;
    run(idle, 100, 0, 100);
    expect(idle.fuel).toBe(5);
  });

  it('settles at its working heat at full power under open sky, and never SCRAMs there', () => {
    const s = newReactor();
    s.fuel = 30;
    expect(run(s, 100, 100, 600)).toBe(false);
    expect(s.heat).toBeCloseTo(R.workC, 0);
  });

  it('SCRAMs within seconds at full power with its radiators covered, and runs cool covered at a quarter', () => {
    expect(shedKW(100, 0)).toBeCloseTo(25, 9);
    expect(shedKW(100, 0.5)).toBeCloseTo(62.5, 9);
    expect(safeKW(1000, 0)).toBeCloseTo(250, 9);
    const hot = newReactor();
    hot.fuel = 30;
    hot.open = 0;
    let t = 0;
    while (!stepReactor(hot, 100, 100, true, 1, H)) t++;
    expect(t).toBeLessThan(15);
    expect(hot.scram).toBe(true);
    expect(hot.heat).toBeGreaterThanOrEqual(R.scramC);
    const cool = newReactor();
    cool.fuel = 30;
    cool.open = 0;
    expect(run(cool, 100, 25, 600)).toBe(false);
    expect(cool.heat).toBeCloseTo(R.workC, 0);
  });

  it('cools when not running, and refuses Start while over restartC', () => {
    const s = newReactor();
    s.heat = R.scramC;
    expect(startRefusal(s)).toBe(`Too hot to start: ${R.scramC} °C; it starts at ${R.restartC} °C or under`);
    let t = 0;
    while (s.heat > R.restartC) {
      stepReactor(s, 100, 0, false, 1, H);
      t++;
    }
    expect(t).toBeGreaterThan(3);
    expect(t).toBeLessThan(20);
    expect(startRefusal(s)).toBeNull();
  });

  it("looks up over its radiator points: open sky, a roof over half the bank, a mine's ceiling", () => {
    const m = { kind: 'smr' as const, x: 10, y: 0, z: 5, yaw: 0 };
    expect(openShare(m, OPEN)).toBe(1);
    // A slab 6 m up over z > 5: of the bank's 2 × 3 points (rows at z 4.1, 5 and 5.9), the +z row is under it.
    const half: Solidity = (_x, y, z) => (y < 0 || (y > 6 && y < 7 && z > 5) ? 1 : -1);
    expect(openShare(m, half)).toBeCloseTo(2 / 3, 9);
    const ceiling: Solidity = (_x, y) => (y < 0 || y > 10 ? 1 : -1);
    expect(openShare(m, ceiling)).toBe(0);
    // Something higher than `sky` over it does not count.
    const far: Solidity = (_x, y) => (y < 0 || y > RADIATORS.smr.top + R.sky + 2 ? 1 : -1);
    expect(openShare(m, far)).toBe(1);
    // Turned a half turn, its bank is on its −x side.
    const west: Solidity = (x, y) => (y < 0 || (y > 6 && y < 7 && x < 10) ? 1 : -1);
    expect(openShare({ ...m, yaw: Math.PI }, west)).toBe(0);
    expect(openShare(m, west)).toBe(1);
  });

  it('loads whole canisters from a backpack up to its tank, and takes whole kilograms from the tray', () => {
    const bag = new Cargo(Infinity), s = newReactor();
    for (let i = 0; i < 8; i++) bag.add(FUEL, 1);
    s.fuel = 25.5;
    expect(loadFuel(bag, s, 30)).toBe(4);
    expect(s.fuel).toBeCloseTo(29.5, 9);
    expect(bag.stacks[0].count).toBe(4);
    expect(loadFuel(new Cargo(Infinity), s, 30)).toBe(0);
    const into = new Cargo(Infinity);
    expect(takeFuel(3.7, into, 100)).toBe(3);
    expect(into.stacks[0]).toMatchObject({ item: { kind: 'item', id: 'fuel' }, count: 3, kg: 3 });
    expect(takeFuel(9, into, 2.5)).toBe(2);
  });

  it('takes no canister from nothing out of a tray a hair under whole kilograms, and never leaves it negative', () => {
    const tray = 2.9999999999997, into = new Cargo(Infinity);
    const n = takeFuel(tray, into, 100);
    expect(n === 2 || (n === 3 && tray > 3 * ITEMS.fuel.kg - 1e-9)).toBe(true);
    expect(n * ITEMS.fuel.kg).toBeLessThanOrEqual(tray + 1e-9);
    expect(trayLeft(tray, n)).toBeGreaterThanOrEqual(0);
    expect(trayLeft(tray, n)).toBeCloseTo(tray - n * ITEMS.fuel.kg, 9);
    expect(trayLeft(3.7, 3)).toBeCloseTo(0.7, 9);
    expect(takeFuel(0.9999, new Cargo(Infinity), 100)).toBe(0);
  });

  describe("its radiators against the base's real collision shapes", () => {
    const turns = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
    for (const kind of ['smr', 'bigreactor'] as ReactorKind[]) {
      for (const yaw of turns) {
        it(`${kind} turned ${yaw.toFixed(2)}: its own body leaves its bank open; a block over the fins covers it`, () => {
          const m = { kind, x: 20, y: 3, z: -7, yaw };
          const own = new BaseShape([m as ShapeModule]);
          const world = (x: number, y: number, z: number) => (own.solid(x, y, z) ? 1 : y < 3 ? 1 : -1);
          expect(openShare(m, world)).toBe(1);
          // A slab over the whole bank, 2 m over its fins.
          const r = RADIATORS[kind], c = Math.cos(yaw), s = Math.sin(yaw), y0 = m.y + r.top + 2;
          const roof = (x: number, y: number, z: number) => {
            if (world(x, y, z) > 0) return 1;
            const dx = x - m.x, dz = z - m.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
            return y >= y0 && y <= y0 + 1 && lx >= r.x0 && lx <= r.x1 && lz >= r.z0 && lz <= r.z1 ? 1 : -1;
          };
          expect(openShare(m, roof)).toBe(0);
        });
      }
    }
  });
});
