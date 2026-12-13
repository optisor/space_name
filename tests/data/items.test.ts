import { describe, expect, it } from 'vitest';
import { ITEMS, ITEM_IDS, isItemId } from '../../src/data/items';

describe('items', () => {
  it('has three tiers of every worn kind and of the laser; packs and charges are hand items', () => {
    for (const k of ['suit', 'helmet', 'breath', 'jet', 'backpack', 'boots'] as const) {
      expect(ITEM_IDS.filter((id) => ITEMS[id].slot === k).map((id) => ITEMS[id].tier)).toEqual([1, 2, 3]);
    }
    expect((['laser1', 'laser2', 'laser3', 'pack', 'charge'] as const).every((id) => ITEMS[id].slot === 'hand')).toBe(true);
  });

  it('carries the spec table', () => {
    expect([ITEMS.suit1.stats.loadN, ITEMS.suit2.stats.loadN, ITEMS.suit3.stats.loadN]).toEqual([300, 400, 550]);
    expect([ITEMS.helmet1.stats.lampRange, ITEMS.helmet2.stats.lampRange, ITEMS.helmet3.stats.lampRange]).toEqual([0, 15, 30]);
    expect(ITEMS.helmet3.stats.survey).toBe(3);
    expect([ITEMS.breath1.stats.airSeconds, ITEMS.breath2.stats.airSeconds, ITEMS.breath3.stats.airSeconds]).toEqual([600, 1200, 2400]);
    expect([ITEMS.jet1.stats.jetSeconds, ITEMS.jet2.stats.jetSeconds, ITEMS.jet3.stats.jetSeconds]).toEqual([3, 5, 8]);
    expect([ITEMS.jet1.stats.jetLift, ITEMS.jet2.stats.jetLift, ITEMS.jet3.stats.jetLift]).toEqual([5, 6, 8]);
    expect([ITEMS.backpack1.stats.backpackKg, ITEMS.backpack2.stats.backpackKg, ITEMS.backpack3.stats.backpackKg]).toEqual([60, 120, 200]);
    expect([ITEMS.boots1.stats.stepUp, ITEMS.boots2.stats.stepUp, ITEMS.boots3.stats.stepUp]).toEqual([0.55, 0.7, 0.85]);
    expect([ITEMS.boots1.stats.speed, ITEMS.boots2.stats.speed, ITEMS.boots3.stats.speed]).toEqual([1, 1.1, 1.2]);
    expect([ITEMS.laser1.stats.toolTier, ITEMS.laser2.stats.toolTier, ITEMS.laser3.stats.toolTier]).toEqual([1, 2, 3]);
  });

  it('carries the spec masses', () => {
    expect([ITEMS.helmet1.kg, ITEMS.helmet2.kg, ITEMS.helmet3.kg]).toEqual([3, 4, 5]);
    expect([ITEMS.breath1.kg, ITEMS.breath2.kg, ITEMS.breath3.kg]).toEqual([12, 16, 22]);
    expect([ITEMS.jet1.kg, ITEMS.jet2.kg, ITEMS.jet3.kg]).toEqual([15, 20, 26]);
    expect([ITEMS.backpack1.kg, ITEMS.backpack2.kg, ITEMS.backpack3.kg]).toEqual([3, 4, 6]);
    expect([ITEMS.boots1.kg, ITEMS.boots2.kg, ITEMS.boots3.kg]).toEqual([3, 4, 5]);
    expect([ITEMS.laser1.kg, ITEMS.pack.kg, ITEMS.charge.kg]).toEqual([9, 4, 2.5]);
  });

  it('knows its ids', () => {
    expect(isItemId('jet2')).toBe(true);
    expect(isItemId('jet4')).toBe(false);
    expect(isItemId('toString')).toBe(false);
    expect(isItemId(3)).toBe(false);
  });
});
