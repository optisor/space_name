import { describe, expect, it } from 'vitest';
import { itemKg } from '../../src/game/mass';
import { GRANITE } from '../../src/geology/materials';

describe('item mass', () => {
  it('weighs a block by its material density over one cubic metre', () => {
    expect(itemKg({ kind: 'block', material: GRANITE })).toBeCloseTo(2700, 6);
  });

  it('weighs an ore lump by its tonnes', () => {
    expect(itemKg({ kind: 'ore', slot: 3 }, 0.4)).toBeCloseTo(400, 6);
  });

  it('weighs gear by its fixed mass', () => {
    expect(itemKg({ kind: 'gear', gear: 'pack' })).toBe(4);
    expect(itemKg({ kind: 'gear', gear: 'laser' })).toBe(9);
    expect(itemKg({ kind: 'gear', gear: 'charge' })).toBe(2.5);
  });
});
