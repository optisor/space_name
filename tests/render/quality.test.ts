import { describe, expect, it } from 'vitest';
import { loadQuality, saveQuality } from '../../src/render/quality';

describe('quality', () => {
  it('remembers the choice and defaults to high', () => {
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(loadQuality(store)).toBe('high');
    saveQuality('low', store);
    expect(loadQuality(store)).toBe('low');
    m.set('look.quality', 'weird');
    expect(loadQuality(store)).toBe('high');
  });
});
