import { describe, expect, it } from 'vitest';
import { AIR, GAS, GRANITE, LIMESTONE, MATERIALS, SANDSTONE, SHALE, material, oreGrade, oreTier, packOre } from '../../src/geology/materials';

describe('materials', () => {
  it('describes every code and rejects unknown ones', () => {
    expect(material(GRANITE).hardness).toBe(4);
    expect(material(AIR).solid).toBe(false);
    expect(material(GAS).fluid).toBe(true);
    expect(material(SANDSTONE).porous).toBe(true);
    expect(material(SHALE).cap).toBe(true);
    expect(material(LIMESTONE).soluble).toBe(true);
    expect(() => material(250)).toThrow('Unknown material: 250');
    for (const [id, m] of Object.entries(MATERIALS)) expect(m.id).toBe(Number(id));
  });
  it('packs ore tier and grade into one byte', () => {
    expect(packOre(0, 9)).toBe(0);
    const b = packOre(3, 11);
    expect(oreTier(b)).toBe(3);
    expect(oreGrade(b)).toBe(11);
    expect(oreGrade(packOre(2, 40))).toBe(15);
    expect(oreGrade(packOre(1, 0.2))).toBe(1);
    expect(b).toBeLessThan(256);
  });
});
