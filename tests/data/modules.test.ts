import { describe, expect, it } from 'vitest';
import { METAL_ORES, MODULES, MODULE_KINDS, WATER_ORE, isModuleKind, waterShare } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { CRYO_ICE, GRANITE, ICE, ICE_CRUST, ICY_ROCK, METHANE_ICE, STAINED_ICE } from '../../src/geology/materials';

describe('modules', () => {
  it('lists the six modules in strip order, each under its own kind', () => {
    expect(MODULE_KINDS).toEqual(['habitat', 'airlock', 'corridor', 'solar', 'extractor', 'generator']);
    for (const k of MODULE_KINDS) expect(MODULES[k].kind).toBe(k);
    expect(isModuleKind('corridor')).toBe(true);
    expect(isModuleKind('greenhouse')).toBe(false);
    expect(isModuleKind(3)).toBe(false);
  });

  it('has the spec sizes', () => {
    expect([2 * MODULES.habitat.half.x, 2 * MODULES.habitat.half.z, MODULES.habitat.height]).toEqual([7, 7, 3.6]);
    expect([2 * MODULES.airlock.half.x, 2 * MODULES.airlock.half.z]).toEqual([2.4, 2.6]);
    expect([2 * MODULES.corridor.half.x, 2 * MODULES.corridor.half.z]).toEqual([2.2, 4]);
    expect([2 * MODULES.solar.half.x, 2 * MODULES.solar.half.z]).toEqual([4, 2.5]);
    expect(2 * MODULES.extractor.half.x).toBe(2.5);
    expect(2 * MODULES.generator.half.x).toBe(2);
  });

  it('has the spec costs and power', () => {
    expect(MODULES.habitat.cost).toEqual({ metal: 600, copper: 40, rock: 1500 });
    expect(MODULES.airlock.cost).toEqual({ metal: 250, copper: 20, rock: 0 });
    expect(MODULES.corridor.cost).toEqual({ metal: 150, copper: 0, rock: 400 });
    expect(MODULES.solar.cost).toEqual({ metal: 60, copper: 30, rock: 120 });
    expect(MODULES.extractor.cost).toEqual({ metal: 200, copper: 40, rock: 0 });
    expect(MODULES.generator.cost).toEqual({ metal: 180, copper: 60, rock: 0 });
    expect([MODULES.solar.kw, MODULES.extractor.kw, MODULES.generator.kw]).toEqual([2, 2, 3]);
  });

  it('gives the pressurised modules ports on their footprint edge, facing out', () => {
    expect(MODULE_KINDS.filter((k) => MODULES[k].pressurised)).toEqual(['habitat', 'airlock', 'corridor']);
    expect([MODULES.habitat.ports.length, MODULES.airlock.ports.length, MODULES.corridor.ports.length]).toEqual([2, 1, 2]);
    for (const k of MODULE_KINDS) {
      const d = MODULES[k];
      if (!d.pressurised) expect(d.ports).toHaveLength(0);
      for (const p of d.ports) {
        expect(Math.abs(p.z)).toBeCloseTo(d.half.z, 9);
        expect(p.x * p.nx + p.z * p.nz).toBeGreaterThan(0);
        expect(Math.hypot(p.nx, p.nz)).toBeCloseTo(1, 9);
      }
      expect(d.legs).toBeGreaterThan(0);
      expect(d.legs).toBeLessThanOrEqual(1);
    }
    // The airlock's one port is its inner end, at −z; its outer door is at +z.
    expect(MODULES.airlock.ports[0].nz).toBe(-1);
  });

  it('carries the water shares and the metal order', () => {
    expect([ICE, ICE_CRUST, STAINED_ICE, CRYO_ICE, METHANE_ICE, ICY_ROCK].map(waterShare)).toEqual([1, 0.9, 0.9, 0.85, 0.5, 0.4]);
    expect(waterShare(GRANITE)).toBe(0);
    expect(METAL_ORES).toEqual(['iron', 'nickel', 'aluminium', 'titanium']);
    expect(WATER_ORE).toBe('water');
  });

  it('has the base tuning', () => {
    expect([T.base.range, T.base.reach, T.base.turnStep, T.base.snap]).toEqual([150, 12, 15, 2]);
    expect([T.base.legMin, T.base.legMax, T.base.cycle, T.base.unfold]).toEqual([0.2, 1.6, 2, 1]);
    expect([T.base.waterMaxKg, T.base.oxygenMaxKg, T.base.timeScale]).toEqual([2000, 200, 48]);
  });
});
