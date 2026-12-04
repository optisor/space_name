import { describe, expect, it } from 'vitest';
import type { VolumeReader } from '../../src/geology/volume';
import { GRANITE, PHYLLIC, AIR, GAS, FLAG_FRACTURED, REGOLITH, SANDSTONE, material, oreGrade, oreSlot, packOre } from '../../src/geology/materials';
import { generatePlanet } from '../../src/planetgen/generate';
import type { Raster } from '../../src/viewer/mapRender';
import {
  BACKGROUND, alterationMap, bedrockMap, cellColor, collectOreCells, columnLog, describeCell, oreOverview, renderDepthSlice, renderSection,
  type OrePalette,
} from '../../src/viewer/geoRender';
import { commoditiesOf } from '../../src/viewer/model';

const p = generatePlanet(7, 'giant', { grid: { size: 512, spacing: 8 }, depth: 60, generatedAt: '2026-12-04T12:00:00.000Z' });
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
    const log = columnLog(p.volume, p.heights, 200, 200, colors);
    expect(log[0].top).toBe(0);
    for (let i = 1; i < log.length; i++) expect(log[i].top).toBe(log[i - 1].bottom);
    expect(log.at(-1)!.bottom).toBeGreaterThanOrEqual(60);
    expect(log.some((e) => e.rock === 'Air')).toBe(false);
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
