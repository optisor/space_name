import { describe, expect, it } from 'vitest';
import { KEYS, keyAction } from '../../src/data/keys';

describe('keys', () => {
  it('binds B and X for building; 1 to 4 are the belt keys, 5 to 9, 0, minus and equals the fifth to twelfth build kinds', () => {
    expect(keyAction('KeyB')).toBe('build');
    expect(keyAction('KeyX')).toBe('remove');
    expect(keyAction('Digit1')).toBe('belt1');
    expect(keyAction('Digit5')).toBe('build5');
    expect(keyAction('Digit6')).toBe('build6');
    expect(keyAction('Digit7')).toBe('build7');
    expect(keyAction('Digit9')).toBe('build9');
    expect(keyAction('Digit0')).toBe('build10');
    expect(keyAction('Minus')).toBe('build11');
    expect(keyAction('Equal')).toBe('build12');
    expect(keyAction('BracketLeft')).toBeNull();
  });

  it('binds no key code twice', () => {
    const codes = Object.values(KEYS).flat();
    expect(new Set(codes).size).toBe(codes.length);
  });
});
