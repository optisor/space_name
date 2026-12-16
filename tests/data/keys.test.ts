import { describe, expect, it } from 'vitest';
import { KEYS, keyAction } from '../../src/data/keys';

describe('keys', () => {
  it('binds B and X for building; 1 to 4 are the belt keys, 5 and 6 the fifth and sixth build kinds', () => {
    expect(keyAction('KeyB')).toBe('build');
    expect(keyAction('KeyX')).toBe('remove');
    expect(keyAction('Digit1')).toBe('belt1');
    expect(keyAction('Digit5')).toBe('build5');
    expect(keyAction('Digit6')).toBe('build6');
    expect(keyAction('Digit7')).toBeNull();
  });

  it('binds no key code twice', () => {
    const codes = Object.values(KEYS).flat();
    expect(new Set(codes).size).toBe(codes.length);
  });
});
