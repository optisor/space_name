import { describe, expect, it } from 'vitest';
import {
  BUILD_GROUPS, BUILD_KINDS, BUILD_NAMES, LEGACY_KINDS, MODULES, MODULE_KINDS, STARTER_KIT, isBuildKind, isMachineKind,
} from '../../src/data/modules';

describe('machines and the kit', () => {
  it('lists the three machines with the spec sizes and power', () => {
    expect(MODULE_KINDS).toEqual(['solar', 'extractor', 'generator', 'storage', 'battery']);
    for (const k of MODULE_KINDS) expect(MODULES[k].kind).toBe(k);
    expect([2 * MODULES.solar.half.x, 2 * MODULES.solar.half.z]).toEqual([4, 2.5]);
    expect(2 * MODULES.extractor.half.x).toBe(2.5);
    expect(2 * MODULES.generator.half.x).toBe(2);
    expect([MODULES.solar.kw, MODULES.extractor.kw, MODULES.generator.kw]).toEqual([2, 2, 3]);
    expect(MODULES.battery).toEqual({ kind: 'battery', name: 'Battery', half: { x: 0.6, z: 0.6 }, height: 1.3, kw: 0, legs: 0.85 });
    expect(isMachineKind('solar')).toBe(true);
    expect(isMachineKind('battery')).toBe(true);
    expect(isMachineKind('habitat')).toBe(false);
  });

  it('groups every build kind exactly once, in the bar order', () => {
    expect(BUILD_GROUPS.map((g) => g.name)).toEqual(['Power & light', 'Machines', 'Moving things', 'Rooms']);
    expect(BUILD_GROUPS.map((g) => g.kinds)).toEqual([['solar', 'battery', 'pole', 'lamp', 'polelamp'], ['extractor', 'generator', 'storage'], ['belt', 'upbelt', 'lift', 'biglift'], ['hatch']]);
    expect([...BUILD_GROUPS.flatMap((g) => g.kinds)].sort()).toEqual([...BUILD_KINDS].sort());
  });

  it('builds machines and hatches from a starter kit; base part 1 modules are only names now', () => {
    expect(BUILD_KINDS).toEqual(['solar', 'extractor', 'generator', 'hatch', 'storage', 'belt', 'pole', 'battery', 'lamp', 'polelamp', 'upbelt', 'lift', 'biglift']);
    expect(STARTER_KIT).toEqual({ solar: 1, extractor: 1, generator: 1, hatch: 2, storage: 2, belt: 100, pole: 20, battery: 2, lamp: 20, polelamp: 10, upbelt: 30, lift: 1, biglift: 1 });
    expect([BUILD_NAMES.pole, BUILD_NAMES.battery, BUILD_NAMES.lamp, BUILD_NAMES.polelamp, BUILD_NAMES.upbelt, BUILD_NAMES.lift, BUILD_NAMES.biglift])
      .toEqual(['Power pole', 'Battery', 'Wall lamp', 'Pole lamp', 'Upright belt', 'Lift', 'Big lift']);
    expect(BUILD_NAMES.hatch).toBe('Airlock hatch');
    expect(BUILD_NAMES.belt).toBe('Belt');
    expect(isBuildKind('belt')).toBe(true);
    expect(isBuildKind('hatch')).toBe(true);
    expect(isBuildKind('corridor')).toBe(false);
    expect(LEGACY_KINDS).toEqual(['habitat', 'corridor', 'airlock']);
  });
});
