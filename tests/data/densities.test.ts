import { describe, expect, it } from 'vitest';
import { DENSITY, density } from '../../src/data/densities';
import { AIR, MATERIALS, WATER } from '../../src/geology/materials';

describe('densities', () => {
  it('gives every solid material a density', () => {
    for (const m of Object.values(MATERIALS)) {
      if (m.solid) expect(DENSITY[m.id], m.name).toBeGreaterThan(0);
    }
  });

  it('throws for a material that is not solid', () => {
    expect(() => density(AIR)).toThrow();
    expect(() => density(WATER)).toThrow();
  });
});
