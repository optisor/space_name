import { describe, expect, it } from 'vitest';
import { formatDistance, oxygenText, slotLabel, vignetteCss } from '../../src/game/hud';
import { material } from '../../src/geology/materials';
import { resource } from '../../src/data/resources';

describe('hud formatters', () => {
  it('formats distances in metres and kilometres', () => {
    expect(formatDistance(8)).toBe('8 m');
    expect(formatDistance(8.4)).toBe('8 m');
    expect(formatDistance(999)).toBe('999 m');
    expect(formatDistance(1200)).toBe('1.2 km');
    expect(formatDistance(15340)).toBe('15.3 km');
  });

  it('formats the oxygen share as a rounded percentage', () => {
    expect(oxygenText(0.63)).toBe('O₂ 63%');
    expect(oxygenText(1)).toBe('O₂ 100%');
    expect(oxygenText(0)).toBe('O₂ 0%');
    expect(oxygenText(-0.2)).toBe('O₂ 0%');
  });

  it('labels block slots by material and count, ore slots by commodity and tonnes', () => {
    const ids = ['iron', 'gold'];
    const m = material(1).name;
    expect(slotLabel({ key: 'b:1', count: 12, tonnes: 0, keep: false }, ids)).toBe(`${m} × 12`);
    expect(slotLabel({ key: 'o:2', count: 3, tonnes: 1.256, keep: false }, ids)).toBe(`${resource('gold').name} ore 1.26 t`);
    expect(slotLabel({ key: 'o:1', count: 1, tonnes: 0.5, keep: true }, ids)).toBe(`${resource('iron').name} ore 0.50 t`);
    expect(slotLabel({ key: 'o:9', count: 1, tonnes: 0.5, keep: false }, ids)).toBe('Ore 0.50 t');
  });

  it('computes the suffocation vignette: opacity follows suffocating, the clear radius narrows 60% to 20%', () => {
    const a = vignetteCss(0.5, 0);
    expect(a.opacity).toBe('0.000');
    expect(a.background).toContain('transparent 60.0%');
    const b = vignetteCss(0, 0.5);
    expect(b.opacity).toBe('0.500');
    expect(b.background).toContain('transparent 40.0%');
    const c = vignetteCss(0, 1);
    expect(c.opacity).toBe('1.000');
    expect(c.background).toContain('transparent 20.0%');
    expect(Number(vignetteCss(0.05, 0).opacity)).toBeGreaterThan(0);
  });
});
