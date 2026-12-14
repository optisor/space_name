import { describe, expect, it } from 'vitest';
import {
  BUILD_KINDS, BUILD_NAMES, LEGACY_KINDS, MODULES, MODULE_KINDS, STARTER_KIT, WATER_ORE, isBuildKind, isMachineKind, waterShare,
} from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { CRYO_ICE, GRANITE, ICE, ICE_CRUST, ICY_ROCK, METHANE_ICE, STAINED_ICE } from '../../src/geology/materials';

describe('machines and the kit', () => {
  it('lists the three machines with the spec sizes and power', () => {
    expect(MODULE_KINDS).toEqual(['solar', 'extractor', 'generator']);
    for (const k of MODULE_KINDS) expect(MODULES[k].kind).toBe(k);
    expect([2 * MODULES.solar.half.x, 2 * MODULES.solar.half.z]).toEqual([4, 2.5]);
    expect(2 * MODULES.extractor.half.x).toBe(2.5);
    expect(2 * MODULES.generator.half.x).toBe(2);
    expect([MODULES.solar.kw, MODULES.extractor.kw, MODULES.generator.kw]).toEqual([2, 2, 3]);
    expect(isMachineKind('solar')).toBe(true);
    expect(isMachineKind('habitat')).toBe(false);
  });

  it('builds machines and hatches from a starter kit; base part 1 modules are only names now', () => {
    expect(BUILD_KINDS).toEqual(['solar', 'extractor', 'generator', 'hatch']);
    expect(STARTER_KIT).toEqual({ solar: 1, extractor: 1, generator: 1, hatch: 2 });
    expect(BUILD_NAMES.hatch).toBe('Airlock hatch');
    expect(isBuildKind('hatch')).toBe(true);
    expect(isBuildKind('corridor')).toBe(false);
    expect(LEGACY_KINDS).toEqual(['habitat', 'corridor', 'airlock']);
  });

  it('carries the water shares', () => {
    expect([ICE, ICE_CRUST, STAINED_ICE, CRYO_ICE, METHANE_ICE, ICY_ROCK].map(waterShare)).toEqual([1, 0.9, 0.9, 0.85, 0.5, 0.4]);
    expect(waterShare(GRANITE)).toBe(0);
    expect(WATER_ORE).toBe('water');
  });

  it('has the base tuning', () => {
    expect([T.base.range, T.base.reach, T.base.turnStep]).toEqual([150, 12, 15]);
    expect([T.base.legMin, T.base.legMax, T.base.cycle, T.base.unfold]).toEqual([0.2, 1.6, 2, 1]);
    expect([T.base.waterMaxKg, T.base.oxygenMaxKg, T.base.timeScale]).toEqual([2000, 200, 48]);
  });
});
