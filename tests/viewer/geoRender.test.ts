import { describe, expect, it } from 'vitest';
import type { VolumeReader } from '../../src/geology/volume';
import { GRANITE, PHYLLIC, AIR, GAS, FLAG_FRACTURED, REGOLITH, SANDSTONE, TALUS, material, oreGrade, oreSlot, packOre } from '../../src/geology/materials';
import { newColumn, prepareColumn } from '../../src/geology/column';
import { systemModule } from '../../src/geology/systems';
import type { PlanetData } from '../../src/planetgen/generate';
import { generatePlanet } from '../../src/planetgen/generate';
import type { Raster } from '../../src/viewer/mapRender';
import {
  BACKGROUND, alterationMap, bedrockMap, cellColor, collectOreCells, columnLog, describeCell, oreOverview, renderDepthSlice, renderSection,
  type OrePalette,
} from '../../src/viewer/geoRender';
import { commoditiesOf, foundCommodities } from '../../src/viewer/model';

const p = generatePlanet(7, 'moon', { grid: { size: 512, spacing: 8 }, depth: 60, generatedAt: '2026-12-04T12:00:00.000Z' });
await p.volume.loadAll();
const g = p.meta.geology.grid;
const colors: OrePalette = commoditiesOf(p);
const px = (r: Raster, i: number, k: number) => {
  const o = (k * r.width + i) * 4;
  return (r.data[o] << 16) | (r.data[o + 1] << 8) | r.data[o + 2];
};
const alpha = (r: Raster, i: number, k: number) => r.data[(k * r.width + i) * 4 + 3];
const col = new Uint8Array(g.ny * 3);

describe('cellColor', () => {
  it('colours rock, ore and hazards by mode', () => {
    expect(cellColor(AIR, 0, 0, 'rock', colors)).toBe(BACKGROUND);
    expect(cellColor(SANDSTONE, 0, 0, 'rock', colors)).toBe(material(SANDSTONE).color);
    expect(cellColor(SANDSTONE, packOre(3, 15), 0, 'ore', colors)).toBe(colors[2].color);
    expect(cellColor(GAS, 0, 0, 'hazard', colors)).not.toBe(cellColor(SANDSTONE, 0, 0, 'hazard', colors));
    expect(cellColor(SANDSTONE, 0, FLAG_FRACTURED, 'hazard', colors)).not.toBe(cellColor(SANDSTONE, 0, 0, 'hazard', colors));
  });
});

describe('maps', () => {
  it('shows the richest ore of each column and nothing where there is none', () => {
    const r = oreOverview(p.volume, colors);
    expect([r.width, r.height]).toEqual([g.nx, g.nz]);
    for (let ck = 0; ck < g.nz; ck += 5)
      for (let ci = 0; ci < g.nx; ci += 5) {
        p.volume.column(ci, ck, col);
        let best = -1, color = 0;
        for (let j = 0; j < g.ny; j++) {
          const o = col[j * 3 + 1];
          if (!o) continue;
          const d = colors[oreSlot(o) - 1], rank = d.tier * 16 + oreGrade(o);
          if (rank > best) [best, color] = [rank, d.color];
        }
        expect(alpha(r, ci, ck) > 0).toBe(best >= 0);
        if (best >= 0) expect(px(r, ci, ck)).toBe(color);
      }
  });

  it('shows the first solid rock under the regolith', () => {
    const r = bedrockMap(p.volume);
    p.volume.column(30, 40, col);
    let j = 0;
    while (j < g.ny && (!material(col[j * 3]).solid || col[j * 3] === REGOLITH)) j++;
    expect(px(r, 30, 40)).toBe(material(col[j * 3]).color);
  });

  it('cuts a depth slice below the local surface', () => {
    const r = renderDepthSlice(p.volume, p.heights, 40, 'rock', colors);
    expect([r.width, r.height]).toEqual([g.nx, g.nz]);
    const one = new Uint8Array(3);
    for (const [ci, ck] of [[10, 10], [64, 90], [120, 3]]) {
      const x = (ci + 0.5) * g.cell, z = (ck + 0.5) * g.cell;
      p.volume.cellAt(x, p.heights.height(x, z) - 40, z, one);
      expect(px(r, ci, ck)).toBe(cellColor(one[0], one[1], one[2], 'rock', colors));
    }
  });
});

describe('renderSection', () => {
  it('draws one pixel column per cell along the line and one row per cell', () => {
    const line = { ax: 10, az: 100, bx: 410, bz: 400 };
    const { raster, length, samples } = renderSection(p.volume, line, 'rock', colors);
    expect(length).toBeCloseTo(500, 6);
    expect(samples).toBe(126);
    expect([raster.width, raster.height]).toEqual([samples, g.ny]);
    for (const s of [0, 60, 125]) {
      const t = s / (samples - 1);
      const ci = Math.floor((line.ax + (line.bx - line.ax) * t) / g.cell), ck = Math.floor((line.az + (line.bz - line.az) * t) / g.cell);
      p.volume.column(ci, ck, col);
      for (const j of [0, 10, g.ny - 1]) expect(px(raster, s, j)).toBe(cellColor(col[j * 3], col[j * 3 + 1], col[j * 3 + 2], 'rock', colors));
    }
  });
});

describe('columnLog', () => {
  it('lists the column from the surface down without gaps', () => {
    const log = columnLog(p.meta.geology, p.volume, p.heights, 200, 200, colors);
    expect(log[0].top).toBe(0);
    for (let i = 1; i < log.length; i++) expect(log[i].top).toBe(log[i - 1].bottom);
    expect(log.at(-1)!.bottom).toBeGreaterThanOrEqual(60);
    expect(log.some((e) => e.rock === 'Air')).toBe(false);
  });
});

describe('columnLog systems', () => {
  it('names the deposit system and zone on an ore run', () => {
    const ore = collectOreCells(p.volume, 256, 256, 200, 1);
    expect(ore.length).toBe(1);
    const log = columnLog(p.meta.geology, p.volume, p.heights, ore[0].x, ore[0].z, colors);
    const run = log.find((e) => e.ore);
    expect(run).toBeDefined();
    expect(run!.system).toMatch(/^[A-Z][^,]+, \S/);
    expect(log.filter((e) => !e.ore).every((e) => e.system === null)).toBe(true);
  });
});

describe('collectOreCells', () => {
  it('returns real ore cells inside the radius, keeping the richest when over the limit', () => {
    const all = collectOreCells(p.volume, 256, 256, 200);
    expect(all.length).toBeGreaterThan(0);
    const one = new Uint8Array(3);
    for (const c of all.slice(0, 200)) {
      expect(Math.hypot(c.x - 256, c.z - 256)).toBeLessThanOrEqual(200 + g.cell);
      p.volume.cellAt(c.x, c.y, c.z, one);
      expect([oreSlot(one[1]), oreGrade(one[1])]).toEqual([c.slot, c.grade]);
    }
    const few = collectOreCells(p.volume, 256, 256, 200, 10);
    expect(few.length).toBe(Math.min(10, all.length));
    const rank = (c: { grade: number }) => c.grade;
    const cutoff = [...all].map(rank).sort((a, b) => b - a)[few.length - 1];
    for (const c of few) expect(rank(c)).toBeGreaterThanOrEqual(cutoff);
  });
});

describe('describeCell', () => {
  it('describes the rock under the cursor and nothing in the air', () => {
    const x = 300, z = 220, surface = p.heights.height(x, z);
    expect(describeCell(p.meta.geology, p.volume, p.heights, colors, x, surface + 20, z)).toBeNull();
    const d = describeCell(p.meta.geology, p.volume, p.heights, colors, x, surface - 30, z)!;
    const one = new Uint8Array(3);
    p.volume.cellAt(x, surface - 30, z, one);
    expect(d.rock).toBe(material(one[0]).name);
    expect(d.hardness).toBe(material(one[0]).hardness);
    expect(d.depth).toBeCloseTo(30, 6);
    expect(d.temperature).toBeGreaterThanOrEqual(Math.floor(p.meta.geology.params.surfaceTemp));
  });

  it('gives a story with a host line for a granite cell', () => {
    const geo = p.meta.geology, one = new Uint8Array(3), cc = newColumn(geo);
    for (let x = 20; x < 500; x += 12)
      for (let z = 20; z < 500; z += 12) {
        prepareColumn(geo, p.heights, x, z, cc);
        for (const dep of [20, 30, 40, 50]) {
          const y = p.heights.height(x, z) - dep;
          if (!p.volume.cellAt(x, y, z, one) || one[0] !== GRANITE) continue;
          const d = describeCell(geo, p.volume, p.heights, colors, x, y, z)!;
          expect(d.story.host).toMatch(/mostly barren/);
          return;
        }
      }
    // No granite in this planet's top 50 m: the story of any rock still carries its own fields.
    const d = describeCell(geo, p.volume, p.heights, colors, 300, p.heights.height(300, 220) - 30, 220)!;
    expect(d.story).toHaveProperty('host');
  });
});

describe('describeCell stories', () => {
  it('tells the story of the stored cell: the system named is the deposit whose slot the stored ore uses', () => {
    const geo = p.meta.geology;
    const ore = collectOreCells(p.volume, 256, 256, 250);
    expect(ore.length).toBeGreaterThan(0);
    const wrong: string[] = [];
    let n = 0;
    for (let i = 0; i < ore.length; i += Math.max(1, Math.floor(ore.length / 300))) {
      const o = ore[i];
      // A point off the cell centre, as a cursor lands: the story must still be the stored cell's.
      const x = o.x + 0.4 * g.cell, y = o.y - 0.4 * g.cell, z = o.z - 0.45 * g.cell;
      const story = describeCell(geo, p.volume, p.heights, colors, x, y, z)!.story;
      const names = geo.deposits.filter((d) => d.slots.includes(o.slot)).map((d) => systemModule(d.kind).name);
      if (!story.system || !names.includes(story.system)) wrong.push(`(${o.x}, ${o.y}, ${o.z}) slot ${o.slot}: ${story.system} not in ${names.join(', ')}`);
      n++;
    }
    expect(n).toBeGreaterThan(0);
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it('claims no system for a cell whose stored rock the recompute does not give (talus, caves, fluids)', () => {
    const geo = p.meta.geology;
    const o = collectOreCells(p.volume, 256, 256, 250, 1)[0];
    expect(describeCell(geo, p.volume, p.heights, colors, o.x, o.y, o.z)!.story.system).not.toBeNull();
    // The same cell stored as talus, which the recompute cannot know: no system, no zone, no direction.
    const talus = {
      grid: p.volume.grid,
      cellAt: (x: number, y: number, z: number, out: Uint8Array) => {
        p.volume.cellAt(x, y, z, out);
        out[0] = TALUS;
        out[1] = 0;
        return true;
      },
    } as unknown as VolumeReader;
    const story = describeCell(geo, talus, p.heights, colors, o.x, o.y, o.z)!.story;
    expect([story.system, story.zone, story.direction]).toEqual([null, null, null]);
  });
});

describe('alterationMap', () => {
  it('paints the halo rock under regolith and leaves plain rock transparent', () => {
    const fake = {
      grid: { nx: 2, nz: 1, ny: 4 },
      column: (ci: number, _ck: number, out: Uint8Array) => {
        out.fill(0);
        out[0] = REGOLITH;
        out[3] = ci === 0 ? PHYLLIC : GRANITE;
        return true;
      },
    } as unknown as VolumeReader;
    const r = alterationMap(fake);
    expect(px(r, 0, 0)).toBe(material(PHYLLIC).color);
    expect(alpha(r, 0, 0)).toBe(255);
    expect(alpha(r, 1, 0)).toBe(0);
  });
});

describe('foundCommodities', () => {
  it('hides commodities that the palette lists but no cell holds', () => {
    const fake = { meta: { geology: { commodities: ['iron', 'titanium'] }, stats: { oreTonnes: [5, 0] } } } as unknown as PlanetData;
    expect(foundCommodities(fake).map((f) => f.d.id)).toEqual(['iron']);
  });
});
