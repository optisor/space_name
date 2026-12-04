import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { geologyParams, type GeologyParams } from '../../src/geology/params';
import {
  faultCount, faultDrop, foldAt, gammaFor, makeFaults, nearestFault, newFaultColumn, prepareFaults, restoredY,
  segmentFrame, traceOffset, type FaultSegment,
} from '../../src/geology/structure';

const flat: GeologyParams = { ...geologyParams(1, PLANET_TYPES.asteroid), tectonics: 0, composition: 'rocky' };
const busy: GeologyParams = { ...flat, tectonics: 0.9 };

describe('folds', () => {
  it('are flat without tectonics and bounded with it', () => {
    expect(foldAt(flat, 1, 500, 700)).toBe(0);
    for (let i = 0; i < 200; i++) expect(Math.abs(foldAt({ ...flat, tectonics: 1 }, 1, i * 41, i * 17))).toBeLessThanOrEqual(90);
  });
});

describe('fault population', () => {
  it('has 1 + round(tectonics × 5) faults, the longest first order at tectonics 0.3 or more', () => {
    expect(faultCount(makeFaults(flat, 4, 4000, 0))).toBe(1);
    const list = makeFaults(busy, 4, 4000, 0);
    expect(faultCount(list)).toBe(6);
    expect(list.some((f) => f.order === 1)).toBe(true);
    expect(list.filter((f) => f.order === 1).every((f) => f.fault === 0 && f.length >= 3000)).toBe(true);
    expect(makeFaults(flat, 4, 4000, 0).every((f) => f.order === 2)).toBe(true);
  });

  it('keeps displacement between 0.5% and 3% of the fault length, and each tip-line ellipse 1.5 to 2.5 times as long as high', () => {
    for (const p of [flat, busy, { ...flat, tectonics: 0.5 }]) {
      const g = gammaFor(p);
      expect(g).toBeGreaterThanOrEqual(0.005);
      expect(g).toBeLessThanOrEqual(0.03);
      for (let seed = 1; seed < 6; seed++)
        for (const f of makeFaults(p, seed, 4000, 0)) {
          expect(f.length).toBeGreaterThanOrEqual(600);
          expect(f.length).toBeLessThanOrEqual(6000);
          expect(f.throw).toBeLessThanOrEqual(g * f.length + 1e-9);
          expect(f.throw).toBeGreaterThanOrEqual(0.2 * g * f.length - 1e-9);
          expect((2 * f.half) / (2 * f.halfHeight)).toBeGreaterThanOrEqual(1.5);
          expect((2 * f.half) / (2 * f.halfHeight)).toBeLessThanOrEqual(2.5);
          expect(f.dip).toBeGreaterThanOrEqual((55 * Math.PI) / 180 - 1e-9);
          expect(f.dip).toBeLessThanOrEqual((80 * Math.PI) / 180 + 1e-9);
        }
    }
  });

  it('splits long faults into en echelon segments that overlap 15 to 30% and step by a fifth to a half of the overlap', () => {
    let pairs = 0;
    for (let seed = 1; seed < 8; seed++) {
      const list = makeFaults(busy, seed, 4000, 0);
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1], b = list[i];
        if (a.fault !== b.fault) continue;
        pairs++;
        const [ub, vb] = segmentFrame(a, b.x, b.z);
        const overlap = 2 * a.half - ub;
        expect(overlap / (2 * a.half)).toBeGreaterThanOrEqual(0.15 - 1e-9);
        expect(overlap / (2 * a.half)).toBeLessThanOrEqual(0.3 + 1e-9);
        expect(Math.abs(vb)).toBeGreaterThanOrEqual(overlap / 5 - 1e-6);
        expect(Math.abs(vb)).toBeLessThanOrEqual(overlap / 2 + 1e-6);
      }
      // round(length / 800) segments, 1 to 6.
      for (let f = 0; f < faultCount(list); f++) {
        const segs = list.filter((s) => s.fault === f);
        expect(segs.length).toBe(Math.max(1, Math.min(6, Math.round(segs[0].length / 800))));
      }
    }
    expect(pairs).toBeGreaterThan(5);
  });

  it('bends: no trace is straight', () => {
    const dev: number[] = [];
    for (let seed = 1; seed < 6; seed++)
      for (const f of makeFaults(busy, seed, 4000, 0)) {
        const a = traceOffset(f, -f.half), b = traceOffset(f, f.half);
        let worst = 0;
        for (let u = -f.half; u <= f.half; u += 8) worst = Math.max(worst, Math.abs(traceOffset(f, u) - (a + ((b - a) * (u + f.half)) / (2 * f.half))));
        dev.push(worst / (2 * f.half));
      }
    dev.sort((p, q) => p - q);
    expect(dev[0]).toBeGreaterThanOrEqual(0.002);
    expect(dev[Math.floor(dev.length / 2)]).toBeGreaterThanOrEqual(0.005);
  });

  it('is deterministic', () => {
    expect(makeFaults(busy, 9, 4000, -20)).toEqual(makeFaults(busy, 9, 4000, -20));
  });
});

/** One test segment with no bends: dip 60°, 400 m long, throw 20 m, centred at the origin, hanging wall at +z. */
const seg: FaultSegment = {
  fault: 0, order: 2, length: 400, x: 0, z: 0, refY: 0, strike: 0, dip: Math.PI / 3, half: 200, halfHeight: 100,
  throw: 20, bend: 0, wave: 500, sense: 1, seed: 3,
};

function columnAt(x: number, z: number) {
  const fc = newFaultColumn(1);
  prepareFaults([seg], x, z, fc);
  return fc;
}

describe('fault segments in a column', () => {
  it('drop the hanging wall most at the centre and not at all on or beyond the tip line', () => {
    const sin = Math.sin(Math.PI / 3);
    const centre = columnAt(0, 1);
    expect(centre.count).toBe(1);
    // s = 1 × sin 60°, so the fade is 1 − s / 400.
    expect(faultDrop([seg], centre, 0)).toBeCloseTo(20 * (1 - sin / 400) ** 2, 3);
    expect(faultDrop([seg], centre, 120)).toBe(0);
    expect(faultDrop([seg], columnAt(0, -1), 0)).toBe(0);
    expect(columnAt(210, 1).count).toBe(0);
    expect(faultDrop([seg], columnAt(100, 1), 0)).toBeLessThan(faultDrop([seg], centre, 0));
    // Twice the half length away from the surface, the drop has faded out.
    expect(faultDrop([seg], columnAt(0, 401 / sin), 0)).toBe(0);
  });

  it('give the restored height and the nearest segment', () => {
    const fc = columnAt(0, 10);
    const drop = faultDrop([seg], fc, -5);
    expect(drop).toBeGreaterThan(0);
    expect(restoredY([seg], fc, 3, -5)).toBeCloseTo(-5 - 3 + drop, 9);
    const hit = nearestFault([seg], fc, 0, { dist: 0, index: -1 });
    expect(hit.index).toBe(0);
    expect(hit.dist).toBeCloseTo(10 * Math.sin(Math.PI / 3), 6);
    expect(nearestFault([seg], fc, 500, { dist: 0, index: 7 })).toEqual({ dist: Infinity, index: -1 });
  });

  it('let the drop change smoothly across a relay between overlapping segments', () => {
    const list = makeFaults(busy, 3, 4000, 0);
    const i = list.findIndex((f, k) => k > 0 && list[k - 1].fault === f.fault);
    expect(i).toBeGreaterThan(0);
    const a = list[i - 1], b = list[i];
    const fc = newFaultColumn(list.length);
    const [ub, vb] = segmentFrame(a, b.x, b.z);
    const c = Math.cos(a.strike), s = Math.sin(a.strike);
    // Walk the whole overlap along the midline between the two bent traces, at the segments' reference height.
    let last = NaN, worst = 0, samples = 0, most = 0;
    for (let u = ub - b.half; u <= a.half; u += 8) {
      const v = (traceOffset(a, u) + vb + traceOffset(b, u - ub)) / 2;
      prepareFaults(list, a.x + c * u - s * v, a.z + s * u + c * v, fc);
      const d = faultDrop(list, fc, a.refY);
      if (!Number.isNaN(last)) worst = Math.max(worst, Math.abs(d - last));
      last = d;
      most = Math.max(most, d);
      samples++;
    }
    expect(samples).toBeGreaterThanOrEqual(10);
    expect(most).toBeGreaterThan(0);
    expect(worst).toBeLessThan(0.1 * Math.max(a.throw, b.throw));
  });
});
