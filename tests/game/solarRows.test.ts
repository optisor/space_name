import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { CABLE_PIECES, PITCH, besideOf, groundUnder, snapSlot, writeCable, solarRows, type RowPanel } from '../../src/game/solarRows';

const LEGS = [0.2, 0.2, 0.2, 0.2];
const panel = (id: number, x: number, z = 0, yaw = 0, y = 0.2): RowPanel => ({ id, x, y, z, yaw, legs: LEGS });
/** The panel `k` places along +x from a panel turned `yaw` at (x0, z0). */
const along = (id: number, x0: number, z0: number, yaw: number, k: number): RowPanel =>
  panel(id, x0 + k * PITCH * Math.cos(yaw), z0 - k * PITCH * Math.sin(yaw), yaw);

describe('solar rows', () => {
  it('finds a panel touching in line on either side, turned alike and level enough', () => {
    expect(PITCH).toBe(4);
    const a = panel(1, 0);
    expect(besideOf(a, panel(2, 4))).toBe(1);
    expect(besideOf(a, panel(2, -4))).toBe(-1);
    expect(besideOf(a, panel(2, 4.5))).toBe(0);                                    // a gap
    expect(besideOf(a, panel(2, 0, 2.5))).toBe(0);                                 // in front: not a row
    expect(besideOf(a, panel(2, 4, 0, 0.26))).toBe(0);                             // turned another way
    expect(besideOf(a, panel(2, 4, 0, 0, 0.2 + T.base.solarRow.step + 0.01))).toBe(0); // a step too far up
    expect(besideOf(along(1, 3, 5, 0.7, 0), along(2, 3, 5, 0.7, 1))).toBe(1);
  });

  it('chains neighbours into rows headed by their lowest id, in order along +x, one cable a pair', () => {
    const r = solarRows([panel(7, 4), panel(3, 0), panel(9, 8), panel(5, 30)]);
    expect(r.head.get(9)).toBe(3);
    expect(r.head.get(5)).toBe(5);
    expect(r.rows.get(3)).toEqual([3, 7, 9]);
    expect(r.rows.get(5)).toEqual([5]);
    expect(r.cables).toEqual([{ a: 3, b: 7 }, { a: 7, b: 9 }]);
  });

  it('splits a row where a panel is missing', () => {
    const r = solarRows([panel(1, 0), panel(3, 8), panel(4, 12)]);
    expect([...r.rows.values()]).toEqual([[1], [3, 4]]);
    expect(r.cables).toEqual([{ a: 3, b: 4 }]);
  });

  it('snaps an aim within 3 m of a slot past either end, turned as the row', () => {
    const ps = [panel(1, 0), panel(2, 4)], r = solarRows(ps);
    expect(snapSlot(ps, r, 9, 1)).toEqual({ x: 8, z: 0, yaw: 0, head: 1, next: 2 });
    expect(snapSlot(ps, r, -5, -2)).toEqual({ x: -4, z: 0, yaw: 0, head: 1, next: 1 });
    expect(snapSlot(ps, r, 11.1, 0)).toBeNull();   // 3.1 m from the slot
    expect(snapSlot(ps, r, 2, 3)).toBeNull();      // in front of the row, not at an end
  });

  it('takes the nearest slot of two rows, and fills a one-panel gap between two rows in line', () => {
    const two = [panel(1, 0), panel(2, 0, 10)], r2 = solarRows(two);
    expect(snapSlot(two, r2, 4.5, 8)!.head).toBe(2);
    expect(snapSlot(two, r2, 4.5, 2)!.head).toBe(1);
    const gap = [panel(1, 0), panel(5, 8)], r = solarRows(gap);
    expect(snapSlot(gap, r, 4.2, 0.5)).toEqual({ x: 4, z: 0, yaw: 0, head: 1, next: 1 });
    expect(solarRows([...gap, panel(9, 4)]).rows.get(1)).toEqual([1, 9, 5]);
  });

  it('works for a turned row', () => {
    const t = 1.1, ps = [along(1, 10, 10, t, 0)], want = along(0, 10, 10, t, 1);
    const s = snapSlot(ps, solarRows(ps), want.x + 1, want.z - 1)!;
    expect(s.x).toBeCloseTo(want.x, 9);
    expect(s.z).toBeCloseTo(want.z, 9);
    expect(s.yaw).toBe(t);
  });

  it('lays a cable from stand foot to stand foot, straight along the ground under them', () => {
    const lift = T.base.solarRow.cableLift;
    const a = { ...panel(1, 0), legs: [0.2, 0.4, 0.4, 0.2] }, b = { ...panel(2, 4), legs: [0.4, 0.6, 0.6, 0.4] };
    expect(groundUnder(a)).toBeCloseTo(-0.1, 9);
    expect(CABLE_PIECES * 2).toBeLessThanOrEqual(T.power.wireSegments * 2); // fits one wire's room in the wire lines
    const arr = new Float32Array(CABLE_PIECES * 6);
    expect(writeCable(arr, 0, a, b)).toBe(CABLE_PIECES * 6);
    const pts = [0, 1, 2, 3, 4, 5].map((i) => [arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]]);
    const want = [[0, 0.2, 0], [0, -0.1 + lift, 0], [0, -0.1 + lift, 0], [4, -0.3 + lift, 0], [4, -0.3 + lift, 0], [4, 0.2, 0]];
    pts.forEach((p, i) => p.forEach((c, j) => expect(c).toBeCloseTo(want[i][j], 5)));
  });
});
