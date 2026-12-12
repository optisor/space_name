import { describe, expect, it } from 'vitest';
import { DENSITY, density } from '../../src/data/densities';
import { AIR, GRANITE, ICE, IRON_NICKEL, MATERIALS, REGOLITH, WATER } from '../../src/geology/materials';

describe('densities', () => {
  it('gives every solid material a density', () => {
    for (const m of Object.values(MATERIALS)) {
      if (m.solid) expect(DENSITY[m.id], m.name).toBeGreaterThan(0);
    }
  });

  it('matches the design table', () => {
    expect(density(REGOLITH)).toBe(1.5);
    expect(density(GRANITE)).toBe(2.7);
    expect(density(IRON_NICKEL)).toBe(7.8);
    expect(density(ICE)).toBe(0.92);
  });

  it('throws for a material that is not solid', () => {
    expect(() => density(AIR)).toThrow();
    expect(() => density(WATER)).toThrow();
  });
});
