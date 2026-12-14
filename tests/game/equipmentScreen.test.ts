import { describe, expect, it } from 'vitest';
import { groundLabel, pickerChoices } from '../../src/game/equipmentScreen';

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
