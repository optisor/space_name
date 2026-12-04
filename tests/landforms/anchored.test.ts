import { describe, expect, it } from 'vitest';
import type { ColumnContext } from '../../src/geology/column';
import { ORE_SOURCE, newCellInfo } from '../../src/geology/column';
import { ALTERED, BASALT, LIMESTONE, SALT, SHALE, VOID, oreSlot, packOre } from '../../src/geology/materials';
import { saltDome, sinkholes, spires, vents } from '../../src/landforms/anchored';
import { evalCell, newColumn, prepareColumn } from '../../src/geology/column';
import { generateParts } from '../../src/planetgen/generate';
import { checkContract, ctxFor } from './helpers';

const col = (base: number, surface: number) => ({ base, surface }) as ColumnContext;
const at = (x: number, z: number, depth: number, material: number) => ({ x, z, depth, material, ore: packOre(3, 9) });

describe('crystal spires', () => {
  const make = () => {
    const ctx = ctxFor('moon', 2);
    ctx.anchors.rareOre = [at(600, 600, 12, BASALT), at(1400, 1400, 20, BASALT)];
    return ctx;
  };

  it('grow over exotic ore, made of its host rock and full of that exotic', () => {
    const list = checkContract(spires, make);
    expect(list.length).toBe(2);
    expect(list.map((l) => [l.x, l.z]).sort()).toEqual([[1400, 1400], [600, 600]]);
    const l = list[0];
    expect(l.data[0]).toBe(BASALT);
    let peak = { h: 0, x: 0, z: 0 };
    for (let i = -40; i <= 40; i += 2) for (let k = -40; k <= 40; k += 2) {
      const h = spires.height(l, l.x + i, l.z + k, 0);
      if (h > peak.h) peak = { h, x: l.x + i, z: l.z + k };
    }
    expect(peak.h).toBeGreaterThan(l.size * 0.3);
    expect(spires.fill!(l, peak.x, peak.z)).toBe(BASALT);
    const out = newCellInfo();
    const band = { landform: l, fill: BASALT, top: peak.h, bottom: 0 };
    spires.cell!(l, peak.x, 5, peak.z, col(0, peak.h), out, band);
    expect(oreSlot(out.ore)).toBe(3);
    expect(out.oreSource).toBe(ORE_SOURCE.spire);
    // Nothing below the spire's own band, nor where it has none.
    const below = newCellInfo();
    spires.cell!(l, peak.x, -1, peak.z, col(0, peak.h), below, band);
    spires.cell!(l, peak.x, 5, peak.z, col(0, peak.h), below, null);
    expect(below.oreSource).toBe(ORE_SOURCE.none);
  });

  it('are absent without rare ore near the surface', () => {
    const ctx = ctxFor('moon', 2);
    ctx.anchors.rareOre = [];
    expect(spires.place(ctx)).toEqual([]);
  });
});

describe('vents', () => {
  it('build altered-rock mounds over gas with an open shaft down to it', () => {
    const make = () => {
      const ctx = ctxFor('storm', 3);
      ctx.anchors.gas = [at(900, 900, 18, SHALE)];
      return ctx;
    };
    const [l] = checkContract(vents, make);
    expect([l.x, l.z]).toEqual([900, 900]);
    expect(vents.height(l, l.x + l.radius * 0.5, l.z, 0)).toBeGreaterThan(0);
    expect(vents.height(l, l.x, l.z, 0)).toBeLessThan(0);
    expect(vents.fill!(l, l.x + l.radius * 0.5, l.z)).toBe(ALTERED);
    const out = newCellInfo();
    out.material = SHALE;
    vents.cell!(l, l.x + 1, -10, l.z, col(0, -2), out);
    expect(out.material).toBe(VOID);
    out.material = SHALE;
    vents.cell!(l, l.x + 1, -30, l.z, col(0, -2), out);
    expect(out.material).toBe(SHALE);
  });
});

describe('spires and vents on ground earlier landforms moved', () => {
  it('skip anchors a crater has cut away', () => {
    const ctx = ctxFor('storm', 3);
    ctx.anchors.gas = [at(900, 900, 18, SHALE), at(1300, 1300, 18, SHALE)];
    ctx.anchors.rareOre = [at(900, 900, 12, BASALT), at(1300, 1300, 12, BASALT)];
    ctx.placed = [{ id: 'crater', x: 900, z: 900, radius: 160, size: 40, angle: 0, seed: 1, data: [100, 5] }];
    expect(vents.place(ctx).map((l) => [l.x, l.z])).toEqual([[1300, 1300]]);
    expect(spires.place(ctx).map((l) => [l.x, l.z])).toEqual([[1300, 1300]]);
  });

  it('leave every vent shaft reaching its gas on storm worlds', () => {
    let vents = 0;
    for (let k = 1; k <= 6; k++) {
      const p = generateParts(7919 * k, 'storm', { grid: { size: 4000, spacing: 8 }, depth: 40 }), g = p.geology, c = newColumn(g), info = newCellInfo();
      for (const l of g.landforms) {
        if (l.id !== 'vents') continue;
        vents++;
        prepareColumn(g, p.heights, l.x + 1, l.z, c);
        // The open shaft reaches a cell centre at the depth its gas was found (sampled at 4 m steps, so within 2 m of it) or deeper.
        let reaches = false;
        for (let y = g.grid.yTop - g.grid.cell / 2; y > g.grid.yBottom; y -= g.grid.cell)
          if (y < c.surface && y <= c.base - l.data[0] + 2 && evalCell(g, c, y, info).material === VOID) reaches = true;
        expect(reaches, `seed ${7919 * k} vent at ${l.x}, ${l.z}`).toBe(true);
      }
    }
    expect(vents).toBeGreaterThan(0);
  }, 120_000);
});

describe('sinkholes', () => {
  it('open over limestone caves, with a shaft that reaches the cave', () => {
    const make = () => {
      const ctx = ctxFor('storm', 3);
      ctx.anchors.caves = [at(700, 700, 26, LIMESTONE), at(1300, 700, 26, BASALT)];
      return ctx;
    };
    const list = checkContract(sinkholes, make);
    expect(list.map((l) => [l.x, l.z])).toEqual([[700, 700]]);
    const l = list[0];
    expect(sinkholes.height(l, l.x, l.z, 0)).toBeCloseTo(-l.size, 6);
    const out = newCellInfo();
    out.material = LIMESTONE;
    sinkholes.cell!(l, l.x, -26, l.z, col(0, -20), out);
    expect(out.material).toBe(VOID);
  });

  it('stay closed when the floor stops well above the cave', () => {
    const ctx = ctxFor('storm', 3);
    ctx.anchors.caves = [at(700, 700, 26, LIMESTONE)];
    const [l] = sinkholes.place(ctx);
    const out = newCellInfo();
    out.material = LIMESTONE;
    sinkholes.cell!(l, l.x, -26, l.z, col(0, -5), out);
    expect(out.material).toBe(LIMESTONE);
  });
});

describe('salt domes', () => {
  it('lift the ground and layers over buried salt', () => {
    const make = () => {
      const ctx = ctxFor('storm', 3);
      ctx.anchors.salt = [at(1000, 1000, 30, SALT)];
      return ctx;
    };
    const [l] = checkContract(saltDome, make);
    expect(saltDome.uplift!(l, l.x + l.radius * 0.3, l.z)).toBeGreaterThan(saltDome.uplift!(l, l.x + l.radius * 0.7, l.z));
    const none = ctxFor('storm', 3);
    none.anchors.salt = [];
    none.geology.stack = none.geology.stack.filter((s) => s.material !== SALT);
    expect(saltDome.place(none)).toEqual([]);
  });
});
