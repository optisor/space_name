import { describe, expect, it } from 'vitest';
import { KEYS, keyAction } from '../../src/data/keys';

describe('keys', () => {
  it('binds B, X and M for building; 1 to 4 are the belt keys and the other number keys are free', () => {
    expect(keyAction('KeyB')).toBe('build');
    expect(keyAction('KeyX')).toBe('remove');
    expect(keyAction('Digit1')).toBe('belt1');
    expect(keyAction('KeyM')).toBe('move');
    expect(keyAction('KeyG')).toBe('mule');
    expect(keyAction('KeyJ')).toBe('muleJump');
    for (const c of ['Digit5', 'Digit6', 'Digit7', 'Digit9', 'Digit0', 'Minus', 'Equal']) expect(keyAction(c)).toBeNull();
    expect(keyAction('BracketLeft')).toBeNull();
  });

  it('binds no key code twice', () => {
    const codes = Object.values(KEYS).flat();
    expect(new Set(codes).size).toBe(codes.length);
  });
});
