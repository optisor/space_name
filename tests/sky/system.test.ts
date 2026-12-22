import { describe, expect, it } from 'vitest';
import { makeSystem } from '../../src/sky/system';
import { TUNING as T } from '../../src/data/tuning';

const S = T.sky;

describe('makeSystem', () => {
  it('is the same for the same seed, type and pad', () => {
    expect(makeSystem(1234, 'moon', 0)).toEqual(makeSystem(1234, 'moon', 0));
    expect(makeSystem(1234, 'moon', 0)).not.toEqual(makeSystem(1235, 'moon', 0));
  });
  it('gives one sun about 60% of the time, two 30%, three 10%', () => {
    const n = [0, 0, 0, 0];
    for (let s = 1; s <= 2000; s++) n[makeSystem(s, 'storm').suns.length]++;
    expect(n[1] / 2000).toBeGreaterThan(0.54);
    expect(n[1] / 2000).toBeLessThan(0.66);
    expect(n[2] / 2000).toBeGreaterThan(0.25);
    expect(n[3] / 2000).toBeGreaterThan(0.06);
  });
  it('puts the brightest sun first', () => {
    for (let s = 1; s <= 300; s++) {
      const suns = makeSystem(s, 'giant').suns;
      for (const x of suns) expect(x.brightness).toBeLessThanOrEqual(suns[0].brightness);
      expect(suns[0].offset).toBe(0);
    }
  });
  it('gives moons a fixed parent planet, planets none', () => {
    for (let s = 1; s <= 200; s++) {
      for (const id of ['moon', 'ice'] as const) {
        const sys = makeSystem(s, id);
        expect(sys.isMoon).toBe(true);
        const parents = sys.bodies.filter((b) => b.fixed);
        expect(parents.length).toBe(1);
        expect(parents[0].radius).toBeGreaterThanOrEqual(S.parentRadius[0]);
        expect(parents[0].radius).toBeLessThanOrEqual(S.parentRadius[1]);
      }
      for (const id of ['storm', 'giant'] as const) {
        const sys = makeSystem(s, id);
        expect(sys.isMoon).toBe(false);
        expect(sys.bodies.every((b) => !b.fixed)).toBe(true);
        expect(sys.bodies.length).toBeLessThanOrEqual(4);
      }
      expect(makeSystem(s, 'asteroid').bodies).toEqual([]);
    }
  });
  it('keeps sizes, day length and landing hour in range', () => {
    for (let s = 1; s <= 300; s++) {
      const sys = makeSystem(s, 'moon');
      expect(sys.dayLength).toBeGreaterThanOrEqual(S.day[0]);
      expect(sys.dayLength).toBeLessThanOrEqual(S.day[1]);
      expect(sys.landHour).toBeGreaterThanOrEqual(S.landHour[0]);
      expect(sys.landHour).toBeLessThanOrEqual(S.landHour[1]);
      expect(Math.abs(sys.latitude)).toBeLessThanOrEqual(S.latitude);
      for (const b of sys.bodies.filter((x) => !x.fixed)) {
        expect(b.radius).toBeGreaterThanOrEqual(S.moonRadius[0]);
        expect(b.radius).toBeLessThanOrEqual(S.moonRadius[1]);
      }
    }
  });
  it('moves the fixed parent with the landing pad', () => {
    const a = makeSystem(77, 'moon', 0).bodies.find((b) => b.fixed)!.fixed!;
    const b = makeSystem(77, 'moon', 1).bodies.find((x) => x.fixed)!.fixed!;
    expect(a).not.toEqual(b);
  });
});
