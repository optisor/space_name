import { describe, expect, it } from 'vitest';
import type { BuildKind } from '../../src/data/modules';
import {
  DEFAULTS, RANK, SETTING_ROWS, screenKind, settingsFromJSON, settingsJSON, takesItem, validSetting, withSetting, type ScreenKind,
} from '../../src/game/pieceSettings';

/** The screen kinds that are build kinds of their own. */
const KINDS: (ScreenKind & BuildKind)[] = ['battery', 'solar', 'extractor', 'generator', 'storage', 'lift', 'enricher'];

describe('piece settings', () => {
  it('maps build kinds to screen kinds', () => {
    for (const k of KINDS) expect(screenKind(k)).toBe(k);
    expect(screenKind('biglift')).toBe('lift');
    expect(screenKind('venttap')).toBe('extractor');
    for (const k of ['hatch', 'belt', 'upbelt', 'pole', 'lamp', 'polelamp'] as BuildKind[]) expect(screenKind(k)).toBeNull();
  });

  it('has the defaults of today', () => {
    expect(DEFAULTS.battery).toEqual({ kind: 'battery', mode: 'both', priority: 'normal' });
    expect(DEFAULTS.extractor.stopAt).toBe(1);
    expect(DEFAULTS.generator.keepAt).toBe(1);
    expect(DEFAULTS.storage).toEqual({ kind: 'storage', mode: 'both', takesIn: 'any', priority: 'normal' });
    expect(DEFAULTS.lift.waitsAt).toBe('stopped');
    expect(RANK).toEqual({ high: 0, normal: 1, low: 2 });
  });

  it('freezes each default and makes it the first choice of each row', () => {
    for (const k of [...KINDS, 'reactor'] as ScreenKind[]) {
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
    for (const k of ['block', 'ore'] as const) expect(takesItem('any', k)).toBe(true);
  });
  it('reads the switches of older saves in the words of now (material network)', () => {
    expect(settingsFromJSON('storage', { takesIn: 'none' })).toEqual({ kind: 'storage', mode: 'give', takesIn: 'any', priority: 'normal' });
    expect(settingsFromJSON('storage', { takesIn: 'ore', arm: 'resting' })).toEqual({ kind: 'storage', mode: 'off', takesIn: 'ore', priority: 'normal' });
    expect(settingsFromJSON('storage', { takesIn: 'none', arm: 'resting' }).kind).toBe('storage');
    expect(settingsFromJSON('storage', { arm: 'working' })).toEqual(DEFAULTS.storage);
    expect(settingsFromJSON('yard', { on: false })).toEqual({ kind: 'yard', mode: 'off', priority: 'normal' });
    expect(settingsFromJSON('yard', { on: true })).toEqual(DEFAULTS.yard);
    expect(() => settingsFromJSON('storage', { arm: 'asleep' })).toThrow('Bad settings');
  });
  it('has a reactor screen for both reactors and an enricher screen (reactors design)', () => {
    expect(screenKind('smr')).toBe('reactor');
    expect(screenKind('bigreactor')).toBe('reactor');
    expect(screenKind('enricher')).toBe('enricher');
    expect(DEFAULTS.reactor).toEqual({ kind: 'reactor', run: true, limit: 1 });
    expect(DEFAULTS.enricher).toEqual({ kind: 'enricher', on: true, priority: 'normal' });
    expect(SETTING_ROWS.reactor.map((r) => [r.label, r.choices.map((c) => c.label)])).toEqual([
      ['Run', ['Start', 'Shut down']], ['Most power', ['100%', '75%', '50%', '25%']],
    ]);
    expect(validSetting('reactor', 'limit', 0.25)).toBe(true);
    expect(validSetting('reactor', 'limit', 0.3)).toBe(false);
  });
});
