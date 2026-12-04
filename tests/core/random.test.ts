import { describe, expect, it } from 'vitest';
import { hash3, mulberry32, randomSeed } from '../../src/core/random';

describe('hash3', () => {
  it('is deterministic and in [0, 1)', () => {
    for (let i = 0; i < 200; i++) {
      const a = hash3(i, i * 7 - 3, 42);
      expect(a).toBe(hash3(i, i * 7 - 3, 42));
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(1);
    }
  });
  it('changes with the seed', () => {
    expect(hash3(1, 2, 3)).not.toBe(hash3(1, 2, 4));
  });
});

describe('mulberry32', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = mulberry32(99), b = mulberry32(99);
    for (let i = 0; i < 50; i++) expect(a()).toBe(b());
  });
  it('gives values in [0, 1)', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('randomSeed', () => {
  it('returns a positive integer', () => {
    const s = randomSeed();
    expect(Number.isInteger(s)).toBe(true);
    expect(s).toBeGreaterThan(0);
  });
});
