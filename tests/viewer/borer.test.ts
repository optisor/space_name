import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { SANDSTONE } from '../../src/geology/materials';
import { borerStep } from '../../src/viewer/borer';

const step = (over: { incomplete?: boolean; blocked?: number; removed?: Record<number, number> }, target = -10, floor = -100, retries = 0) =>
  borerStep({ incomplete: false, blocked: 0, removed: { [SANDSTONE]: 2 }, ...over }, target, floor, retries);

describe('borer step', () => {
  it('advances after a normal step', () => {
    expect(step({})).toBe('advance');
  });

  it('advances when only part of the step was too hard', () => {
    expect(step({ blocked: 5 })).toBe('advance');
  });

  it('stops at rock too hard for its tier', () => {
    expect(step({ blocked: 5, removed: {} })).toBe('stuck');
  });

  it('keeps going through open space (nothing removed, nothing blocked)', () => {
    expect(step({ removed: {} })).toBe('advance');
  });

  it('stops at the bottom of its range', () => {
    expect(step({}, -100, -100)).toBe('floor');
  });

  it('retries a step the underground was still loading for, without advancing', () => {
    expect(step({ incomplete: true })).toBe('retry');
    expect(step({ incomplete: true }, -100, -100)).toBe('retry');
    expect(step({ incomplete: true, blocked: 5, removed: {} })).toBe('retry');
  });

  it('gives up after the tuned number of incomplete steps in a row', () => {
    expect(step({ incomplete: true }, -10, -100, T.tools.borer.retries - 2)).toBe('retry');
    expect(step({ incomplete: true }, -10, -100, T.tools.borer.retries - 1)).toBe('loading');
  });
});
