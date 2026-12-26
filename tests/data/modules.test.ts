import { describe, expect, it } from 'vitest';
import {
  BUILD_GROUPS, BUILD_KINDS, BUILD_NAMES, LEGACY_KINDS, MODULES, MODULE_KINDS, STARTER_KIT, URANIUM_ORE, isBuildKind, isMachineKind,
} from '../../src/data/modules';

describe('machines and the kit', () => {
  it('lists the three machines with the spec sizes and power', () => {
    expect(MODULE_KINDS).toEqual(['solar', 'extractor', 'generator', 'storage', 'battery', 'smr', 'bigreactor', 'enricher', 'venttap', 'yardarm', 'fuelmaker', 'railcrane', 'launcher']);
    expect(MODULES.venttap).toEqual({ kind: 'venttap', name: 'Vent tap', half: { x: 0.9, z: 0.9 }, height: 2.2, kw: 1, legs: 0.85 });
    for (const k of MODULE_KINDS) expect(MODULES[k].kind).toBe(k);
    expect([2 * MODULES.solar.half.x, 2 * MODULES.solar.half.z]).toEqual([4, 2.5]);
    expect(2 * MODULES.extractor.half.x).toBe(2.5);
    expect(2 * MODULES.generator.half.x).toBe(2);
    expect([MODULES.solar.kw, MODULES.extractor.kw, MODULES.generator.kw]).toEqual([2, 2, 3]);
    expect(MODULES.battery).toEqual({ kind: 'battery', name: 'Battery', half: { x: 0.6, z: 0.6 }, height: 1.3, kw: 0, legs: 0.85 });
    expect(MODULES.smr).toEqual({ kind: 'smr', name: 'Small reactor', half: { x: 1.5, z: 1.5 }, height: 3.5, kw: 100, legs: 0.85 });
    expect(MODULES.bigreactor).toEqual({ kind: 'bigreactor', name: 'Reactor', half: { x: 8, z: 4 }, height: 8, kw: 1000, legs: 0.9 });
    expect(MODULES.enricher).toEqual({ kind: 'enricher', name: 'Enricher', half: { x: 1, z: 1 }, height: 2.6, kw: 5, legs: 0.85 });
    expect(URANIUM_ORE).toBe('uranium');
    expect(isMachineKind('solar')).toBe(true);
    expect(isMachineKind('bigreactor')).toBe(true);
    expect(isMachineKind('battery')).toBe(true);
    expect(isMachineKind('habitat')).toBe(false);
  });

  it('groups every build kind exactly once, in the bar order', () => {
    expect(BUILD_GROUPS.map((g) => g.name)).toEqual(['Power & light', 'Machines', 'Moving things', 'Rooms']);
    expect(BUILD_GROUPS.map((g) => g.kinds)).toEqual([['solar', 'battery', 'pole', 'lamp', 'polelamp', 'smr', 'bigreactor'], ['extractor', 'generator', 'storage', 'enricher', 'venttap', 'fuelmaker'], ['belt', 'upbelt', 'fork', 'lift', 'biglift', 'yardarm', 'railcrane', 'rail', 'launcher'], ['hatch']]);
    expect([...BUILD_GROUPS.flatMap((g) => g.kinds)].sort()).toEqual([...BUILD_KINDS].sort());
  });

  it('builds machines and hatches from a starter kit; base part 1 modules are only names now', () => {
    expect(BUILD_KINDS).toEqual(['solar', 'extractor', 'generator', 'hatch', 'storage', 'belt', 'pole', 'battery', 'lamp', 'polelamp', 'upbelt', 'lift', 'biglift', 'smr', 'bigreactor', 'enricher', 'venttap', 'yardarm', 'fork', 'fuelmaker', 'railcrane', 'rail', 'launcher']);
    expect(STARTER_KIT).toEqual({ solar: 1, extractor: 1, generator: 1, hatch: 2, storage: 2, belt: 100, pole: 20, battery: 2, lamp: 20, polelamp: 10, upbelt: 30, fork: 10, lift: 1, biglift: 1, smr: 1, bigreactor: 0, enricher: 1, venttap: 1, yardarm: 1, fuelmaker: 1, railcrane: 1, rail: 6, launcher: 0 });
    expect(BUILD_NAMES.venttap).toBe('Vent tap');
    expect([BUILD_NAMES.smr, BUILD_NAMES.bigreactor, BUILD_NAMES.enricher]).toEqual(['Small reactor', 'Reactor', 'Enricher']);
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
