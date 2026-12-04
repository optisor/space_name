import { describe, expect, it } from 'vitest';
import { COMMODITY_IDS } from '../../src/data/resources';
import { PLANET_TYPES, PLANET_TYPE_IDS, type PlanetType, type PlanetTypeId } from '../../src/data/planetTypes';
import { COVER } from '../../src/geology/codes';
import { evalCell, newCellInfo, newColumn, prepareColumn, type CellInfo } from '../../src/geology/column';
import { BIF, LATERITE, POTASH, SALT, SANDSTONE, material, oreSlot } from '../../src/geology/materials';
import { buildGeology, type GeologyMeta } from '../../src/geology/model';
import { AGE_ORDER } from '../../src/geology/systems';
import type { HeightField } from '../../src/planetgen/heightField';
import { generateParts } from '../../src/planetgen/generate';
import { generateHeights } from '../../src/planetgen/terrain';

function world(id: PlanetTypeId, seed: number, type: PlanetType = PLANET_TYPES[id]) {
  const heights = generateHeights(seed, type, { size: 1024, spacing: 8 });
  return { g: buildGeology(seed, type, heights, 160), heights };
}
const kinds = (g: GeologyMeta) => g.deposits.map((d) => d.kind);
const withGeo = (id: PlanetTypeId, geo: Partial<PlanetType['geology']>): PlanetType =>
  ({ ...PLANET_TYPES[id], geology: { ...PLANET_TYPES[id].geology, ...geo } });

/** Every cell of every 8th column, with its column context. */
function* cells(g: GeologyMeta, heights: HeightField) {
  const c = newColumn(g), info = newCellInfo();
  for (let ck = 0; ck < g.grid.nz; ck += 8)
    for (let ci = 0; ci < g.grid.nx; ci += 8) {
      prepareColumn(g, heights, (ci + 0.5) * g.grid.cell, (ck + 0.5) * g.grid.cell, c);
      for (let j = 0; j < g.grid.ny; j++) {
        evalCell(g, c, g.grid.yTop - (j + 0.5) * g.grid.cell, info);
        yield { c, info: info as CellInfo };
      }
    }
}

describe('deposit planning', () => {
  it('keeps the palette at 15 or fewer, in table order, matching every deposit\'s slots', () => {
    for (const id of PLANET_TYPE_IDS)
      for (let seed = 1; seed <= 20; seed++) {
        const { g } = world(id, seed);
        expect(g.commodities.length).toBeLessThanOrEqual(15);
        expect([...g.commodities].sort((a, b) => COMMODITY_IDS.indexOf(a) - COMMODITY_IDS.indexOf(b))).toEqual(g.commodities);
        g.deposits.forEach((d, i) => {
          expect(d.id).toBe(i);
          d.ores.forEach((o, k) => expect(g.commodities[d.slots[k] - 1]).toBe(o));
          expect(Number.isFinite(d.reach)).toBe(true);
        });
        const ages = g.deposits.map((d) => AGE_ORDER.indexOf(d.kind));
        expect([...ages].sort((a, b) => a - b)).toEqual(ages);
      }
  });

  it('puts each layered system only where its rules allow', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const moon = world('moon', seed).g;
      expect(kinds(moon)).toContain('regolith');
      expect(kinds(moon).some((k) => ['bif', 'evaporite', 'laterite', 'placer', 'redox'].includes(k))).toBe(false);
      const ice = world('ice', seed).g;
      expect(kinds(ice).some((k) => ['regolith', 'kreep', 'bif'].includes(k))).toBe(false);
    }
    const old = world('storm', 3, withGeo('storm', { age: [3.5, 3.5] })).g;
    expect(kinds(old)).toContain('bif');
    expect(old.stack.some((l) => l.material === BIF)).toBe(true);
    const young = world('storm', 3, withGeo('storm', { age: [2, 2] })).g;
    expect(kinds(young)).not.toContain('bif');
    expect(young.stack.some((l) => l.material === BIF)).toBe(false);
  });
});

describe('layered systems in the cells', () => {
  it('keep potash in salt layer tops, laterite on gentle ground, ore out of cover and fluids', () => {
    const type = withGeo('storm', { age: [3.5, 3.5] });
    for (const seed of [3, 4]) {
      const { g, heights } = world('storm', seed, type);
      let potash = 0, laterite = 0;
      for (const { c, info } of cells(g, heights)) {
        if (info.material === POTASH) {
          potash++;
          expect(g.stack[info.layer].material).toBe(SALT);
          const top = info.layer === 0 ? g.datum : c.bounds[info.layer - 1];
          expect(info.yr).toBeGreaterThan(top - 0.25 * (top - c.bounds[info.layer]) - 1e-6);
        }
        if (info.material === LATERITE) {
          laterite++;
          expect(c.slope).toBeLessThan(8);
        }
        if (info.ore) {
          expect(info.deposit).toBeGreaterThanOrEqual(0);
          expect(material(info.material).fluid).toBe(false);
          expect(info.cover === COVER.built || info.cover === COVER.rubble).toBe(false);
          const d = g.deposits[info.deposit];
          expect(g.commodities[oreSlot(info.ore) - 1]).toBe(d.ores[d.slots.indexOf(oreSlot(info.ore))]);
          if (info.cover === COVER.regolith) expect(['regolith', 'placer']).toContain(d.kind);
          if (d.kind === 'redox') expect(info.host).toBe(SANDSTONE);
        }
      }
      expect(potash + laterite).toBeGreaterThan(0);
    }
  });

  it('gives the moon helium-3 in its top regolith, less on fresh ejecta', () => {
    // The planet with its landforms (P33): geology built without them has no craters, so fresh would be 0 everywhere.
    const { geology: g, heights } = generateParts(1001, 'moon', { grid: { size: 1024, spacing: 8 }, depth: 160 });
    const he = g.commodities.indexOf('helium3') + 1;
    expect(he).toBeGreaterThan(0);
    let found = 0;
    // Top-4 m regolith cells, and how many hold helium-3, on worn ground and on fresh ejecta.
    const top = { worn: 0, wornHe: 0, fresh: 0, freshHe: 0 };
    for (const { c, info } of cells(g, heights)) {
      if (info.cover === COVER.regolith && info.depth < 4) {
        const has = oreSlot(info.ore) === he ? 1 : 0;
        if (c.fresh > 0.5) {
          top.fresh++;
          top.freshHe += has;
        } else if (c.fresh === 0) {
          top.worn++;
          top.wornHe += has;
        }
      }
      if (oreSlot(info.ore) !== he) continue;
      found++;
      expect(info.cover).toBe(COVER.regolith);
      expect(info.depth).toBeLessThan(4);
      expect(c.fresh).toBeLessThan(1);
    }
    expect(found).toBeGreaterThan(0);
    expect(top.fresh).toBeGreaterThan(0);
    expect(top.worn).toBeGreaterThan(0);
    expect(top.freshHe / top.fresh).toBeLessThan(top.wornHe / top.worn);
  });
});
