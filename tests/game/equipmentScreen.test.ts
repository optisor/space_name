import { describe, expect, it } from 'vitest';
import { groundLabel, pickerAt, pickerChoices } from '../../src/game/equipmentScreen';

describe('the picker', () => {
  it('offers 1, half rounded up and all that fit, the last marked', () => {
    expect(pickerChoices(8, 5)).toEqual([
      { n: 1, label: '1', max: false, ok: true },
      { n: 4, label: '½', max: false, ok: true },
      { n: 5, label: 'All that fit (5)', max: true, ok: true },
    ]);
    expect(pickerChoices(3, 3)[1]).toEqual({ n: 2, label: '½', max: false, ok: true });
  });

  it('greys a choice of more than fit', () => {
    expect(pickerChoices(8, 3).map((c) => c.ok)).toEqual([true, false, true]);
    expect(pickerChoices(8, 3)[2].label).toBe('All that fit (3)');
  });
});

describe('the Set down strip', () => {
  it('says outside aboard and here outside, with what is dragged over it', () => {
    expect(groundLabel(true)).toBe('Set down outside');
    expect(groundLabel(false)).toBe('Set down here');
    expect(groundLabel(true, 'Sand block × 3 · 4.8 t')).toBe('Set down outside: Sand block × 3 · 4.8 t');
  });
});

describe('keeping the picker on screen', () => {
  it('holds it inside the right and bottom edges, and never left of the screen', () => {
    expect(pickerAt(900, 1254, 300)).toBe(900);
    expect(pickerAt(1100, 1254, 300)).toBe(946);
    expect(pickerAt(10, 200, 400)).toBe(0);
  });
});
