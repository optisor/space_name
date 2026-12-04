import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { BASALT, BRECCIA, GRANITE, IRON_NICKEL, LIMESTONE, SALT, SANDSTONE, SHALE, SILTSTONE } from '../../src/geology/materials';
import { geologyParams } from '../../src/geology/params';
import { basementFor, buildStack, columnBoundaries, layerAt, thicknessAt } from '../../src/geology/stack';

const SEDIMENTS = [SALT, SILTSTONE, SANDSTONE, SHALE, LIMESTONE];

describe('buildStack', () => {
  it('lays down sedimentary rock only where there was water, with shale directly over sandstone', () => {
    const storm = buildStack(geologyParams(3, PLANET_TYPES.storm), 3);
    expect(storm.some((l, i) => l.material === SHALE && storm[i + 1]?.material === SANDSTONE)).toBe(true);
    const moon = buildStack(geologyParams(3, PLANET_TYPES.moon), 3);
    expect(moon.some((l) => SEDIMENTS.includes(l.material))).toBe(false);
    expect(moon.every((l) => l.material === BRECCIA || l.material === BASALT)).toBe(true);
    expect(buildStack(geologyParams(3, PLANET_TYPES.storm), 3)).toEqual(storm);
  });
  it('picks the basement from the composition', () => {
    expect(basementFor(geologyParams(1, PLANET_TYPES.moon))).toBe(GRANITE);
    expect(basementFor(geologyParams(1, PLANET_TYPES.asteroid))).toBe(IRON_NICKEL);
  });
});

describe('layer thickness and boundaries', () => {
  const stack = buildStack(geologyParams(8, PLANET_TYPES.storm), 8);
  it('varies thickness between 0 and 1.8 times nominal', () => {
    for (let i = 0; i < 300; i++) {
      const t = thicknessAt(stack[i % stack.length], i * 37, i * 53);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThanOrEqual(stack[i % stack.length].thickness * 1.8 + 1e-9);
    }
  });
  it('gives boundaries going down from the datum', () => {
    const b = new Float64Array(stack.length);
    columnBoundaries(stack, 100, 1234, 567, b);
    expect(b[0]).toBeLessThanOrEqual(100);
    for (let i = 1; i < b.length; i++) expect(b[i]).toBeLessThanOrEqual(b[i - 1]);
    expect(layerAt(b, stack.length, 101)).toBe(0);
    expect(layerAt(b, stack.length, b[b.length - 1] - 1)).toBe(-1);
    const mid = (b[1] + b[2]) / 2;
    if (b[1] > b[2]) expect(layerAt(b, stack.length, mid)).toBe(2);
  });
});
