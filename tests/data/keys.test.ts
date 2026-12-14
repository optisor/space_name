import { describe, expect, it } from 'vitest';
import { KEYS, keyAction } from '../../src/data/keys';

describe('keys', () => {
  it('binds B, X, 5 and 6 for building', () => {
    expect(keyAction('KeyB')).toBe('build');
    expect(keyAction('KeyX')).toBe('remove');
    expect(keyAction('Digit5')).toBe('module5');
    expect(keyAction('Digit6')).toBe('module6');
    expect(keyAction('Digit1')).toBe('belt1');
  });

  it('binds no key code twice', () => {
    const codes = Object.values(KEYS).flat();
    expect(new Set(codes).size).toBe(codes.length);
  });
});
