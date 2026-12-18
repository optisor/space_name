import { describe, expect, it } from 'vitest';
import type { BuildKind } from '../../src/data/modules';
import {
  DEFAULTS, RANK, SETTING_ROWS, screenKind, settingsFromJSON, settingsJSON, takesItem, validSetting, withSetting, type ScreenKind,
} from '../../src/game/pieceSettings';

const KINDS: ScreenKind[] = ['battery', 'solar', 'extractor', 'generator', 'storage', 'lift'];

describe('piece settings', () => {
  it('maps build kinds to screen kinds', () => {
    for (const k of KINDS) expect(screenKind(k)).toBe(k);
    expect(screenKind('biglift')).toBe('lift');
    for (const k of ['hatch', 'belt', 'upbelt', 'pole', 'lamp', 'polelamp'] as BuildKind[]) expect(screenKind(k)).toBeNull();
  });

  it('has the defaults of today', () => {
    expect(DEFAULTS.battery).toEqual({ kind: 'battery', mode: 'both', priority: 'normal' });
    expect(DEFAULTS.extractor.stopAt).toBe(1);
    expect(DEFAULTS.generator.keepAt).toBe(1);
    expect(DEFAULTS.storage).toEqual({ kind: 'storage', takesIn: 'any', arm: 'working' });
    expect(DEFAULTS.lift.waitsAt).toBe('stopped');
    expect(RANK).toEqual({ high: 0, normal: 1, low: 2 });
  });

  it('freezes each default and makes it the first choice of each row', () => {
    for (const k of KINDS) {
      expect(Object.isFrozen(DEFAULTS[k])).toBe(true);
      const d = DEFAULTS[k] as unknown as Record<string, unknown>;
      expect(d.kind).toBe(k);
      for (const row of SETTING_ROWS[k]) expect(d[row.key]).toBe(row.choices[0].value);
      expect(Object.keys(d).length).toBe(SETTING_ROWS[k].length + 1);
    }
  });

  it('checks a value against the row', () => {
    expect(validSetting('battery', 'mode', 'give')).toBe(true);
    expect(validSetting('battery', 'mode', 'off')).toBe(false);
    expect(validSetting('solar', 'priority', 'high')).toBe(false);
    expect(validSetting('extractor', 'stopAt', 0.9)).toBe(true);
    expect(validSetting('extractor', 'stopAt', 0.8)).toBe(false);
    expect(validSetting('generator', 'keepAt', 0.8)).toBe(true);
  });

  it('changes a copy', () => {
    expect(withSetting(DEFAULTS.solar, 'on', false)).toEqual({ kind: 'solar', on: false });
    expect(DEFAULTS.solar.on).toBe(true);
  });

  it('writes only what is not default', () => {
    expect(settingsJSON(DEFAULTS.battery)).toBeNull();
    expect(settingsJSON({ kind: 'battery', mode: 'charge', priority: 'normal' })).toEqual({ mode: 'charge' });
  });

  it('reads a save, defaulting what is missing and refusing what is wrong', () => {
    const b = settingsFromJSON('battery', { priority: 'low' });
    expect(b).toEqual({ kind: 'battery', mode: 'both', priority: 'low' });
    expect(() => settingsFromJSON('battery', { colour: 'red' })).toThrow('Bad settings');
    expect(() => settingsFromJSON('extractor', { stopAt: 0.7 })).toThrow('Bad settings');
    expect(() => settingsFromJSON('lift', null)).toThrow('Bad settings');
  });

  it('says what a storage unit takes in by kind', () => {
    expect([takesItem('ore', 'block'), takesItem('ore', 'ore')]).toEqual([false, true]);
    expect(takesItem('blocks', 'ore')).toBe(false);
    expect(takesItem('blocks', 'block')).toBe(true);
    for (const k of ['block', 'ore'] as const) expect([takesItem('none', k), takesItem('any', k)]).toEqual([false, true]);
  });
});
