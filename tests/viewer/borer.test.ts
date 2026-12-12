import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { borerStep, type Borer } from '../../src/viewer/borer';

const borer = (over: Partial<Borer> = {}): Borer => ({ x: 10, z: 20, y: 50, floor: -100, retries: 0, ...over });

describe('borer step', () => {
  it('digs a loaded layer, whatever its rock', () => {
    expect(borerStep(borer(), true)).toBe('dig');
  });

  it('stops below its floor', () => {
    expect(borerStep(borer({ y: -101 }), true)).toBe('floor');
    expect(borerStep(borer({ y: -100 }), true)).toBe('dig');
  });

  it('waits for the layer to load, then gives up after the tuned number of tries', () => {
    const b = borer();
    for (let i = 1; i < T.tools.borer.retries; i++) expect(borerStep(b, false)).toBe('retry');
    expect(borerStep(b, false)).toBe('loading');
    const c = borer({ retries: 3 });
    borerStep(c, true);
    expect(c.retries).toBe(0);
  });
});
