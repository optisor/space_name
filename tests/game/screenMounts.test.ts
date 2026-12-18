import { describe, expect, it } from 'vitest';
import { MODULES } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { Base, turn, type Box } from '../../src/game/base';
import { ScreenPacer, liftScreenMount, machineMount, liftScreenSpot, screenBox, screenLooked, screenMount, screenPoint, worldScreenLayout } from '../../src/game/screenMounts';
import type { Vec3 } from '../../src/voxel/solidity';

const v = (): Vec3 => ({ x: 0, y: 0, z: 0 });
const box = (): Box => ({ min: v(), max: v() });
const battery = (b: Base, yaw = 0) => b.add({ kind: 'battery', x: 10, y: 0.2, z: 5, yaw, legs: [0, 0, 0, 0], fromKit: true }).id;
const PLUS_X = { x: 1, y: 0, z: 0 }, PLUS_Z = { x: 0, y: 0, z: 1 };

describe('screen mounts', () => {
  it("gives a battery's screen box on its −x face", () => {
    const b = new Base(), id = battery(b), out = screenBox(b, id, box())!;
    expect(out.min.x).toBeCloseTo(9.505, 3);
    expect(out.min.y).toBeCloseTo(0.54, 3);
    expect(out.min.z).toBeCloseTo(4.75, 3);
    expect(out.max.x).toBeCloseTo(9.525, 3);
    expect(out.max.y).toBeCloseTo(0.86, 3);
    expect(out.max.z).toBeCloseTo(5.25, 3);
  });

  it('turns the middle with the piece', () => {
    const b = new Base(), id = battery(b, Math.PI / 2), p = screenPoint(b, id, v())!;
    const m = screenMount('battery'), [dx, dz] = turn(m.x, m.z, Math.PI / 2);
    expect(p.x).toBeCloseTo(10 + dx, 6);
    expect(p.x).toBeCloseTo(10, 3);
    expect(p.y).toBeCloseTo(0.7, 3);
    expect(p.z).toBeCloseTo(5 + dz, 6);
    expect(p.z).toBeCloseTo(5.485, 3);
  });

  it("puts a lift's screen on its tower's −z face over the top stop", () => {
    const b = new Base(), small = b.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true }).id;
    const p = screenPoint(b, small, v())!;
    expect([p.x, p.y, p.z].map((n) => +n.toFixed(3))).toEqual([0.5, 2.75, -0.005]);
    const b2 = new Base(), big = b2.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true, size: 2 }).id;
    expect(screenMount('lift', 2)).toEqual({ x: 0, y: 2.75, z: -1.005, yaw: Math.PI });
    const q = screenPoint(b2, big, v())!;
    expect([q.x, q.y, q.z].map((n) => +n.toFixed(3))).toEqual([1, 2.75, -0.005]);
    expect(T.lift.tower.clear + 0.25).toBe(2.75);
  });

  it("puts a lift's screen at eye height beside its top stop's call button, on the opening's side", () => {
    const b = new Base(), id = b.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true }).id;
    b.setLiftOpening(id, { y: 0, x: 0, z: -1, dx: 0, dz: -1 });
    const p = screenPoint(b, id, v())!;
    expect([p.x, p.y, p.z].map((n) => +n.toFixed(3))).toEqual([0.99, T.lift.screenHeight, -0.27]);
    const box = screenBox(b, id, { min: v(), max: v() })!;
    // Flat against the opening cell's +x side (the button's corner), clear of the way out.
    expect(box.max.x).toBeLessThanOrEqual(1 + 1e-9);
    expect(box.min.x).toBeGreaterThan(0.95);
    expect(box.min.z).toBeCloseTo(-0.52, 2);
    expect(box.max.z).toBeCloseTo(-0.02, 2);
  });

  it("puts a big lift's screen beside its button's corner too", () => {
    const b = new Base(), id = b.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true, size: 2 }).id;
    b.setLiftOpening(id, { y: 0, x: 1, z: -1, dx: 0, dz: -1 });
    const p = screenPoint(b, id, v())!;
    expect([p.x, p.z].map((n) => +n.toFixed(3))).toEqual([1.99, -0.27]);
  });

  it('keeps the screen over the ring while no top-stop opening is known', () => {
    const b = new Base(), id = b.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true }).id;
    b.setLiftOpening(id, null);
    expect(screenPoint(b, id, v())!.y).toBeCloseTo(2.75, 6);
  });

  it("puts the solar array's screen inside its footprint, under the panel", () => {
    const m = screenMount('solar');
    expect(Math.abs(m.x)).toBeLessThanOrEqual(MODULES.solar.half.x);
    expect(Math.abs(m.z)).toBeLessThanOrEqual(MODULES.solar.half.z);
    expect(m.y + 0.16).toBeLessThan(T.base.solar.panelLow);
  });

  it('gives null for an id with no screen', () => {
    const b = new Base(), pole = b.addPole({ x: 1, y: 0, z: 1, bracket: false, fromKit: true }).id;
    expect(screenPoint(b, pole, v())).toBeNull();
    expect(screenBox(b, pole, box())).toBeNull();
    expect(screenPoint(b, 999, v())).toBeNull();
  });
});

describe('liftScreenSpot', () => {
  const l = { x: 0, z: 0, size: 1, y1: 0 }, top = { y: 0, x: 0, z: -1, dx: 0, dz: -1 };
  // Ground at gy beside the tower (outside the footprint cells 0..0): open above gy, solid at and under gy - 1.
  const ground = (gy: number) => (x: number, y: number, z: number): boolean => (x === 0 && z === 0) || y >= gy;

  it('stands over the highest floor beside the tower: a pit 3 deep, the ground at the top', () => {
    const s = liftScreenSpot(l, top, ground(3))!;
    expect(s.y).toBe(3);
    const m = liftScreenMount(l, s, { x: 0, y: 0, z: 0, yaw: 0 });
    expect(m.y).toBeCloseTo(3 + T.lift.screenHeight, 9);
  });

  it('puts the screen up at the surface of a pit 4 deep, lowered to stay under the tower top', () => {
    const s = liftScreenSpot(l, top, ground(4))!;
    expect(s.y).toBe(4);
    const m = liftScreenMount(l, s, { x: 0, y: 0, z: 0, yaw: 0 });
    expect(m.y - 4).toBeGreaterThanOrEqual(0.5);
    expect(m.y - 4).toBeLessThan(T.lift.screenHeight);
    expect(m.y + T.base.hatch.screenSize[1] / 2).toBeLessThanOrEqual(T.lift.tower.height + 1e-9);
  });

  it('stays beside the top stop when it is at the surface', () => {
    expect(liftScreenSpot(l, top, ground(0))).toBe(top);
  });

  it('falls back to the top stop opening (or null) when nothing can be stood on', () => {
    expect(liftScreenSpot(l, top, () => false)).toBe(top);
    expect(liftScreenSpot(l, null, () => false)).toBeNull();
  });

  it('is found by screenLooked from the standing cell', () => {
    const b = new Base(), id = b.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true }).id;
    const s = liftScreenSpot(l, top, ground(3))!;
    b.setLiftScreenSpot(id, s);
    const p = screenPoint(b, id, v())!;
    expect(screenLooked(b, { x: p.x - 0.6, y: p.y, z: p.z }, { x: 1, y: 0, z: 0 }, 3, Infinity)).toBe(id);
  });
});

describe('screenLooked', () => {
  it("finds a solar row by its first panel's screen only", () => {
    const b = new Base();
    const [a, c] = [0, 4].map((x) => b.add({ kind: 'solar', x, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0], fromKit: true }).id);
    expect(screenLooked(b, { x: 0, y: 1.15, z: -3 }, PLUS_Z, 3, Infinity)).toBe(a);
    expect(screenLooked(b, { x: 4, y: 1.15, z: -3 }, PLUS_Z, 3, Infinity)).toBeNull();
    expect(screenPoint(b, a, v())).not.toBeNull();
    expect(screenPoint(b, c, v())).toBeNull();
    expect(screenBox(b, c, box())).toBeNull();
  });

  it('finds a battery in reach and in sight', () => {
    const b = new Base(), id = battery(b);
    expect(screenLooked(b, { x: 8, y: 0.7, z: 5 }, PLUS_X, 3, Infinity)).toBe(id);
    expect(screenLooked(b, { x: 6, y: 0.7, z: 5 }, PLUS_X, 3, Infinity)).toBeNull();
    expect(screenLooked(b, { x: 8, y: 0.7, z: 5 }, PLUS_X, 3, 1.0)).toBeNull();
  });

  it("finds a lift by its screen, not by its tower or run", () => {
    const b = new Base(), id = b.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true }).id;
    expect(screenLooked(b, { x: 0.5, y: 2.75, z: -2.5 }, PLUS_Z, 3, Infinity)).toBe(id);
    expect(screenLooked(b, { x: 0.9, y: 2.75, z: -2.5 }, PLUS_Z, 3, Infinity)).toBeNull();
    expect(screenLooked(b, { x: 0.5, y: -6.4, z: -2 }, PLUS_Z, 3, Infinity)).toBeNull();
    expect(screenLooked(b, { x: 0.5, y: 2.75, z: -2.5 }, PLUS_Z, 3, 1)).toBeNull();
  });

  it('finds a lift by its screen beside the top stop, looked at from the opening', () => {
    const b = new Base(), id = b.addLift({ x: 0, z: 0, y0: -10, y1: 0, fromKit: true }).id;
    b.setLiftOpening(id, { y: 0, x: 0, z: -1, dx: 0, dz: -1 });
    expect(screenLooked(b, { x: 0.4, y: 1.55, z: -0.27 }, { x: 1, y: 0, z: 0 }, 3, Infinity)).toBe(id);
  });

  it('gives null for a pole or a hatch', () => {
    const b = new Base();
    b.addPole({ x: 1, y: 0, z: 1, bracket: false, fromKit: true });
    b.addHatch({ x: 5, y: 0, z: 1, dir: 0, fromKit: true });
    expect(screenLooked(b, { x: -0.5, y: 1, z: 1.5 }, PLUS_X, 3, Infinity)).toBeNull();
    expect(screenLooked(b, { x: 3.5, y: 1, z: 1.5 }, PLUS_X, 3, Infinity)).toBeNull();
  });
});

describe('ScreenPacer', () => {
  it('fires at most hz times a second', () => {
    const p = new ScreenPacer(2);
    expect(p.step(0.3)).toBe(false);
    expect(p.step(0.3)).toBe(true);
    expect(p.step(0.4)).toBe(false);
    expect(p.step(0.1)).toBe(true);
  });
});

describe('worldScreenLayout', () => {
  it('fills the canvas with 4 rows: the title and 3 status rows, each about a quarter of its height', () => {
    const [w, h] = T.base.screenPx, L = worldScreenLayout(w, h, 4);
    expect(L.pad * 2 + L.row * 4).toBeCloseTo(h, 6);
    expect(L.row).toBeGreaterThan(h * 0.2);
    // Text far bigger than the hatch screens' (at most 12% of the height a row, 78% of it the font).
    expect(L.px).toBeGreaterThan(h * 0.12 * 0.78 * 1.4);
    expect(L.titlePx).toBeLessThan(L.px);
    expect(L.titlePx).toBeGreaterThan(L.px * 0.7);
    // A thin bar under its row's text, inside the row.
    expect(L.bar).toBeGreaterThan(0);
    expect(L.bar).toBeLessThan(L.row * 0.2);
    expect(L.px + L.bar + L.gap).toBeLessThanOrEqual(L.row);
    expect(L.width).toBe(w - 2 * L.pad);
  });

  it('shrinks text to fit the width', () => {
    const L = worldScreenLayout(512, 320, 4);
    expect(L.fit(L.px, L.width / 2)).toBe(L.px);
    expect(L.fit(L.px, L.width * 2)).toBe(Math.floor(L.px / 2));
  });
  it("puts each reactor's and the enricher's screen on its −z or −x face, and E finds them", () => {
    const b = new Base();
    for (const [kind, x] of [['smr', 0], ['bigreactor', 30], ['enricher', -20]] as const) {
      const m = b.add({ kind, x, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0] }), mt = machineMount(kind), d = MODULES[kind];
      expect(Math.abs(mt.x) <= d.half.x + 0.02 && Math.abs(mt.z) <= d.half.z + 0.02).toBe(true);
      expect(mt.y).toBeLessThan(d.height);
      const p = screenPoint(b, m.id, v())!;
      expect(p.x).toBeCloseTo(x + mt.x, 6);
      // Looking at it from 2 m in front of its face.
      const nx = Math.sin(mt.yaw), nz = Math.cos(mt.yaw), eye = { x: p.x + 2 * nx, y: p.y, z: p.z + 2 * nz };
      expect(screenLooked(b, eye, { x: -nx, y: 0, z: -nz }, 3, Infinity)).toBe(m.id);
    }
  });
});
