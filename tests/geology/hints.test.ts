import { describe, expect, it } from 'vitest';
import { newCellInfo, type CellInfo } from '../../src/geology/column';
import { GRANITE, LEUCOGRANITE, GABBRO, ICE_CRUST, PHYLLIC, SALT, STAINED_ICE } from '../../src/geology/materials';
import type { GeologyMeta } from '../../src/geology/model';
import { HOST_HINTS, cellStory, compass, coreBearing } from '../../src/geology/hints';
import { systemModule } from '../../src/geology/systems';
import { cells, withGeo, world } from './systemHelpers';

describe('host rock hints', () => {
  it('teach the real rules, including that plain granite is mostly barren', () => {
    expect(HOST_HINTS[GRANITE]).toMatch(/mostly barren/i);
    expect(HOST_HINTS[LEUCOGRANITE]).toMatch(/tin/i);
    expect(HOST_HINTS[GABBRO]).toMatch(/nickel/i);
  });
  it('say where iron really comes from, and that pale granite is S-type', () => {
    expect(HOST_HINTS[GRANITE]).toMatch(/banded iron/i);
    expect(HOST_HINTS[LEUCOGRANITE]).toMatch(/S-type/);
  });
  it('name compass directions with north at −z', () => {
    expect(compass(0, -10)).toBe('north');
    expect(compass(10, 0)).toBe('east');
    expect(compass(10, 10)).toBe('south-east');
  });
});
/** Compass bearing from (x, z) to (tx, tz), degrees, 0 north, 90 east (+x east, −z north). */
const trueBearing = (x: number, z: number, tx: number, tz: number) => ((Math.atan2(tx - x, -(tz - z)) * 180) / Math.PI + 360) % 360;
const angleDiff = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

describe('cellStory in a porphyry halo', () => {
  const type = withGeo('giant', { age: [2, 2], volcanism: [0.9, 0.9], water: ['ancient'] });
  let found: ReturnType<typeof find> = null;
  function find() {
    for (let seed = 1; seed <= 30; seed++) {
      const { g, heights } = world('giant', seed, type, 4096, 16, 600);
      const d = g.deposits.find((k) => k.kind === 'porphyry');
      if (!d) continue;
      for (const { info, x, y, z } of cells(g, heights, 4, (px, pz) => Math.hypot(px - d.x, pz - d.z) < d.reach))
        if (info.deposit === d.id && info.zone === 3) return { g, d, info: { ...info }, x, y, z };
    }
    return null;
  }

  it('names the system, zone and a direction to the stock within 10 degrees', () => {
    found = find();
    expect(found).not.toBeNull();
    const { g, d, info, x, y, z } = found!;
    const story = cellStory(g, info, x, y, z);
    expect(story.system).toBe('Porphyry copper');
    expect(story.zone).toBe('phyllic (pyrite) halo');
    expect(story.meaning).toMatch(/pyrite/);
    expect(story.pathfinders).toBe(`Pathfinders: ${systemModule('porphyry').pathfinders}`);
    expect(story.direction).toMatch(/bearing \d+°/);
    const core = systemModule('porphyry').core!(d, g, x, y, z)!;
    const want = trueBearing(x, z, core[0], core[2]);
    expect(angleDiff(coreBearing(g, d, x, y, z)!, want)).toBeLessThan(10);
    const shown = Number(/bearing (\d+)°/.exec(story.direction!)![1]);
    expect(angleDiff(shown, want)).toBeLessThan(10);
    expect(story.host).not.toBeNull();
  });
}, 120_000);

describe('hint cores on the ice moon', () => {
  const ice = world('ice', 1005, undefined, 1024, 8, 160);

  it('points a salt-stained cell at the fault surface beside it, not the segment\'s straight centre line', () => {
    const { g, heights } = ice;
    const m = systemModule('brineBands');
    let n = 0, worst = 0;
    for (const { info, x, y, z } of cells(g, heights, 2)) {
      if (info.material !== STAINED_ICE || info.deposit < 0 || g.deposits[info.deposit].kind !== 'brineBands') continue;
      const d = g.deposits[info.deposit], f = g.faults[d.host];
      const c = m.core!(d, g, x, y, z)!;
      // The stain reaches at most 30 m from the surface, measured square to it; across it at the fault's dip.
      worst = Math.max(worst, Math.hypot(c[0] - x, c[2] - z) * Math.abs(Math.sin(f.dip)));
      n++;
    }
    console.info(`brine cores: ${n} stained cells, farthest core ${worst.toFixed(1)} m square to the fault`);
    expect(n).toBeGreaterThan(0);
    expect(worst).toBeLessThan(30);
  });

  it('points a cell beside a cryovolcanic dike at that dike, a few metres away', () => {
    const { g, heights } = ice;
    const m = systemModule('cryoDikes');
    let n = 0, worst = 0;
    for (const { info, x, y, z } of cells(g, heights, 2)) {
      if (info.deposit < 0 || g.deposits[info.deposit].kind !== 'cryoDikes' || info.intrusionDist === 0) continue;
      const it = g.intrusions[info.intrusion];
      if (it.kind !== 'dike') continue;
      const d = g.deposits[info.deposit];
      const c = m.core!(d, g, x, y, z)!;
      // Rind and opal cells lie within 15 m of the dike: the core is its middle plane, at most a few metres further.
      worst = Math.max(worst, Math.hypot(c[0] - x, c[1] - y, c[2] - z));
      n++;
    }
    console.info(`cryo cores: ${n} cells beside a dike, farthest core ${worst.toFixed(1)} m`);
    expect(n).toBeGreaterThan(0);
    expect(worst).toBeLessThan(30);
  });
});

describe('host lines that depend on the planet', () => {
  const dep = (kind: string, id: number, host = -1) => ({ kind, id, x: 0, z: 0, reach: 0, host, y: 0, size: 0, seed: 1, ores: [], slots: [], data: [] });
  const fault = { x: 0, z: 0, refY: 0, strike: 0, dip: 1.2, half: 100, halfHeight: 100, bend: 0, wave: 200, seed: 1 };
  const planet = (...deposits: ReturnType<typeof dep>[]) => ({ deposits, commodities: [], faults: [fault], intrusions: [] }) as unknown as GeologyMeta;
  const cell = (material: number, extra: Partial<CellInfo> = {}) => Object.assign(newCellInfo(), { material, deposit: -1, ...extra });

  it('promise potash in salt only where the planet has an evaporite deposit', () => {
    expect(cellStory(planet(dep('evaporite', 0)), cell(SALT), 0, 0, 0).host).toMatch(/potash/i);
    expect(cellStory(planet(), cell(SALT), 0, 0, 0).host).not.toMatch(/potash|perchlorate/i);
  });

  it('promise clean ice only in an ice crust layer that a clean-ice deposit holds', () => {
    const g = planet(dep('cleanIce', 0, 2));
    expect(cellStory(g, cell(ICE_CRUST, { layer: 2 }), 0, 0, 0).host).toMatch(/clean water ice/i);
    expect(cellStory(g, cell(ICE_CRUST, { layer: 4 }), 0, 0, 0).host).not.toMatch(/clean water ice/i);
  });

  it('call bleached rock in a vein deposit the wall rock of a vein, not a porphyry halo', () => {
    const g = planet(dep('orogenic', 0, 0), dep('porphyry', 1));
    expect(cellStory(g, cell(PHYLLIC, { deposit: 0, zone: 3 }), 0, 0, 0).host).toMatch(/wall rock of a vein/);
    expect(cellStory(g, cell(PHYLLIC, { deposit: 0, zone: 3 }), 0, 0, 0).host).not.toMatch(/porphyry/);
    expect(cellStory(g, cell(PHYLLIC, { deposit: 1, zone: 3 }), 0, 0, 0).host).toMatch(/porphyry/);
  });
});

describe('core depth in the direction line', () => {
  it('says how much deeper or shallower than the probe the core is, not a depth below some surface', () => {
    const d = { kind: 'porphyry', id: 0, x: 300, z: 0, reach: 2000, host: -1, y: -200, size: 100, seed: 1, ores: [], slots: [], data: [] };
    const g = { deposits: [d], commodities: [], faults: [], intrusions: [] } as unknown as GeologyMeta;
    const info = Object.assign(newCellInfo(), { material: GRANITE, deposit: 0, zone: 4, depth: 35 });
    expect(cellStory(g, info, 0, 0, 0).direction).toMatch(/, about 200 m deeper than here$/);
    expect(cellStory(g, info, 0, -400, 0).direction).toMatch(/, about 200 m shallower than here$/);
    expect(cellStory(g, info, 0, -205, 0).direction).not.toMatch(/deeper|shallower|surface/);
  });
});
