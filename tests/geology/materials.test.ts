import { describe, expect, it } from 'vitest';
import { AIR, GAS, GRANITE, LIMESTONE, MATERIALS, SANDSTONE, SHALE, material, ORE_SLOTS, oreGrade, oreSlot, packOre } from '../../src/geology/materials';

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
});

describe('ore byte', () => {
  it('packs a commodity slot and a grade and unpacks them again', () => {
    expect(ORE_SLOTS).toBe(15);
    expect(packOre(0, 9)).toBe(0);
    for (let s = 1; s <= 15; s++)
      for (let g = 1; g <= 15; g++) {
        const b = packOre(s, g);
        expect(oreSlot(b)).toBe(s);
        expect(oreGrade(b)).toBe(g);
      }
    expect(oreGrade(packOre(3, 40))).toBe(15);
    expect(oreGrade(packOre(3, 0.2))).toBe(1);
  });
});

import {
  ALTERATION, BIF, CRYO_ICE, GOSSAN, INTRUSION, KIMBERLITE, LATERITE, METHANE_ICE, PALLASITE, PHYLLIC, POTASH, POTASSIC,
  PROPYLITIC, SKARN, STAINED_ICE, TALUS, material as materialOf,
} from '../../src/geology/materials';

describe('real geology materials', () => {
  it('adds eighteen rocks after talus, with the hardness the spec gives', () => {
    for (let id = TALUS + 1; id <= PALLASITE; id++) expect(materialOf(id).solid).toBe(true);
    expect(PALLASITE).toBe(51);
    expect(materialOf(POTASSIC).hardness).toBe(4);
    expect(materialOf(PHYLLIC).hardness).toBe(3);
    expect(materialOf(GOSSAN)).toMatchObject({ hardness: 2, porous: true });
    expect(materialOf(POTASH)).toMatchObject({ hardness: 1, soluble: true, cap: true });
    expect(materialOf(PALLASITE).hardness).toBe(5);
    expect(materialOf(CRYO_ICE).hardness).toBe(1);
  });
  it('renames intrusion rock and methane ice', () => {
    expect(materialOf(INTRUSION).name).toBe('Granodiorite porphyry');
    expect(materialOf(METHANE_ICE).name).toBe('Methane clathrate');
  });
  it('groups the halo rocks', () => {
    expect([...ALTERATION].sort((a, b) => a - b)).toEqual([POTASSIC, PHYLLIC, PROPYLITIC, GOSSAN, SKARN, LATERITE, STAINED_ICE]);
    expect(ALTERATION.has(BIF)).toBe(false);
    expect(ALTERATION.has(KIMBERLITE)).toBe(false);
  });
});
