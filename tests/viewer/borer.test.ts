import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { borerStep, type Borer } from '../../src/viewer/borer';

const borer = (over: Partial<Borer> = {}): Borer => ({ x: 10, z: 20, y: 50, floor: -100, elapsed: 0, retries: 0, ...over });

describe('borer step', () => {
  it('breaks a layer once its time is up, then starts the next', () => {
    const b = borer();
    expect(borerStep(b, 0.8, 0.5)).toBe('wait');
    expect(borerStep(b, 0.8, 0.5)).toBe('break');
    expect(b.elapsed).toBe(0);
    expect(borerStep(b, 0.8, 0.5)).toBe('wait');
  });

  it('goes straight through an empty layer', () => {
    expect(borerStep(borer(), 0, 1 / 60)).toBe('break');
  });

  it('stops at a layer with a block too hard for its tier', () => {
    expect(borerStep(borer(), Infinity, 1)).toBe('stuck');
  });

  it('stops below its floor', () => {
    expect(borerStep(borer({ y: -101 }), 0.3, 1)).toBe('floor');
    expect(borerStep(borer({ y: -100 }), 0.3, 1)).toBe('break');
  });

  it('waits for the layer to load, then gives up after the tuned number of tries', () => {
    const b = borer();
    for (let i = 1; i < T.tools.borer.retries; i++) expect(borerStep(b, null, 0.1)).toBe('retry');
    expect(borerStep(b, null, 0.1)).toBe('loading');
    const c = borer({ retries: 3 });
    borerStep(c, 0.3, 0.1);
    expect(c.retries).toBe(0);
  });
});
