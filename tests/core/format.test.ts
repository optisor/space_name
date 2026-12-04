import { describe, expect, it } from 'vitest';
import { formatTonnes, formatVolume } from '../../src/core/format';

describe('formatTonnes', () => {
  it('uses t, kt and Mt with sensible precision', () => {
    expect(formatTonnes(0)).toBe('0 t');
    expect(formatTonnes(640.4)).toBe('640 t');
    expect(formatTonnes(12_345)).toBe('12.3 kt');
    expect(formatTonnes(4_560_000)).toBe('4.56 Mt');
    expect(formatTonnes(3_090_000_000)).toBe('3.09 Gt');
  });

  it('picks the unit after rounding at the boundaries', () => {
    expect(formatTonnes(999_999)).toBe('1.00 Mt');
    expect(formatTonnes(999_400)).toBe('999 kt');
    expect(formatTonnes(999_999_999)).toBe('1.00 Gt');
    expect(formatTonnes(9_999.6)).toBe('10.0 kt');
    expect(formatTonnes(9_999)).toBe('9,999 t');
  });
});

describe('formatVolume', () => {
  it('uses m³ and thousands of m³', () => {
    expect(formatVolume(0)).toBe('none');
    expect(formatVolume(640)).toBe('640 m³');
    expect(formatVolume(1_280_000)).toBe('1,280k m³');
  });
});
