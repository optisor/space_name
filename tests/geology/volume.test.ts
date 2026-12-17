import { describe, expect, it } from 'vitest';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { TUNING as T } from '../../src/data/tuning';
import { evalCell, fillColumn, newCellInfo, newColumn, prepareColumn } from '../../src/geology/column';
import { BRINE, GAS, IRON_NICKEL, VOID, WATER, oreGrade, oreSlot } from '../../src/geology/materials';
import { buildGeology } from '../../src/geology/model';
import {
  ByteWriter, MemoryTileSource, VolumeReader, buildTiles, buildVolume, finishStats, decodeColumn, encodeColumn, tileCount, tileOf, tileRect,
} from '../../src/geology/volume';
import type { LandingArea } from '../../src/planetgen/landing';
import { generateHeights } from '../../src/planetgen/terrain';
import { firstDiff } from '../helpers';

const type = PLANET_TYPES.moon;
const heights = generateHeights(7, type, { size: 512, spacing: 8 });
const g = buildGeology(7, type, heights, 60);
const area: LandingArea = { id: 'la-0', name: 'Test', x: 256, z: 256, y: 0, radius: 6, difficulty: 0 };
const built = buildVolume(g, heights, [area]);

describe('column runs', () => {
  it('round-trips a column, splitting runs longer than 255 cells', () => {
    const ny = 600;
    const cells = new Uint8Array(ny * 3);
    for (let j = 0; j < ny; j++) cells.set(j < 300 ? [25, 0, 0] : [19, j % 3 ? 0 : 0x45, 1], j * 3);
    const w = new ByteWriter();
    w.u8(9);
    encodeColumn(cells, ny, w);
    const bytes = w.bytes();
    const out = new Uint8Array(ny * 3);
    expect(decodeColumn(bytes, 1, ny, out)).toBe(bytes.length);
    expect(out).toEqual(cells);
    expect(bytes[1] | (bytes[2] << 8)).toBeGreaterThan(2);
  });
});

describe('tiles', () => {
  it('cover the grid with partial tiles at the far edges', () => {
    const grid = { ...g.grid, nx: 1000, nz: 1000, tilesX: 16, tilesZ: 16 };
    expect(tileCount(grid)).toBe(256);
    expect(tileOf(grid, 999, 0)).toBe(15);
    expect(tileRect(grid, 255)).toEqual({ ci0: 960, ck0: 960, w: 40, h: 40 });
  });
});

describe('buildVolume and VolumeReader', () => {
  it('stores exactly what the evaluator produces', async () => {
    expect(built.tiles.length).toBe(tileCount(g.grid));
    const reader = new VolumeReader(g.grid, new MemoryTileSource(built.tiles));
    await reader.loadAll();
    const c = newColumn(g), info = newCellInfo();
    const want = new Uint8Array(g.grid.ny * 3), got = new Uint8Array(g.grid.ny * 3), one = new Uint8Array(3);
    for (const [ci, ck] of [[0, 0], [63, 64], [127, 127], [40, 90]]) {
      fillColumn(g, heights, ci, ck, c, info, want);
      expect(reader.column(ci, ck, got)).toBe(true);
      expect(got).toEqual(want);
      expect(reader.cell(ci, ck, 10, one)).toBe(true);
      expect([...one]).toEqual([...want.subarray(30, 33)]);
    }
    expect(reader.cell(-1, 0, 0, one)).toBe(true);
    expect([...one]).toEqual([0, 0, 0]);
  });

  it('reads only loaded tiles and keeps at most maxTiles', async () => {
    const reader = new VolumeReader(g.grid, new MemoryTileSource(built.tiles), 1);
    const one = new Uint8Array(3);
    expect(reader.cell(0, 0, 0, one)).toBe(false);
    await reader.load([0]);
    expect(reader.isLoaded(0)).toBe(true);
    await reader.load([1]);
    expect(reader.isLoaded(1)).toBe(true);
    expect(reader.isLoaded(0)).toBe(false);
    expect(reader.loadedCount).toBe(1);
  });

  it('raises the load revision on every decode, also once memory is full', async () => {
    const reader = new VolumeReader(g.grid, new MemoryTileSource(built.tiles), 1);
    expect(reader.loadRevision).toBe(0);
    await reader.load([0]);
    await reader.load([1]);
    expect(reader.loadedCount).toBe(1);
    expect(reader.loadRevision).toBe(2);
    await reader.load([1]);
    expect(reader.loadRevision).toBe(2);
  });

  it('rejects a corrupt tile', async () => {
    const bad = built.tiles.map((t, i) => (i === 0 ? t.slice(0, t.length - 3) : t));
    const reader = new VolumeReader(g.grid, new MemoryTileSource(bad));
    await expect(reader.load([0])).rejects.toThrow(/truncated or corrupt/);
  });

  it('counts ore, caves, gas and water that match a recount', async () => {
    const reader = new VolumeReader(g.grid, new MemoryTileSource(built.tiles));
    await reader.loadAll();
    const { cell, nx, nz, ny, yTop } = g.grid;
    const col = new Uint8Array(ny * 3);
    const n = g.commodities.length;
    const tonnes = new Array<number>(n).fill(0), near = new Array<number>(n).fill(0);
    let cave = 0, gas = 0, water = 0, deepest = 0;
    for (let ck = 0; ck < nz; ck++)
      for (let ci = 0; ci < nx; ci++) {
        reader.column(ci, ck, col);
        const x = Math.min(heights.size, (ci + 0.5) * cell), z = Math.min(heights.size, (ck + 0.5) * cell);
        const isNear = Math.hypot(x - area.x, z - area.z) <= T.planet.nearbyRadius;
        for (let j = 0; j < ny; j++) {
          const m = col[j * 3], o = col[j * 3 + 1];
          if (o) {
            const t = oreGrade(o) * T.geology.tonnesPerGrade;
            tonnes[oreSlot(o) - 1] += t;
            if (isNear) near[oreSlot(o) - 1] += t;
            deepest = Math.max(deepest, heights.height(x, z) - (yTop - (j + 0.5) * cell));
          }
          if (m === VOID) cave += cell ** 3;
          if (m === GAS) gas += cell ** 3;
          if (m === WATER || m === BRINE) water += cell ** 3;
        }
      }
    const s = built.stats;
    expect(s.oreTonnes).toEqual(tonnes.map(Math.round));
    expect(s.nearby['la-0']).toEqual(near.map(Math.round));
    expect([s.caveVolume, s.gasVolume, s.waterVolume]).toEqual([cave, gas, water]);
    expect(s.deepestOre).toBeCloseTo(Math.round(deepest * 10) / 10, 6);
    expect(s.oreTonnes.length).toBe(g.commodities.length);
    expect(s.oreTonnes.reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  });

  it('builds the same bytes every time', () => {
    const again = buildVolume(g, heights, [area]);
    expect(again.tiles.length).toBe(built.tiles.length);
    again.tiles.forEach((t, i) => expect(firstDiff(t, built.tiles[i])).toBe(-1));
  });

  it('gives the same tiles and stats however the tiles are split between builders', () => {
    const total = tileCount(g.grid);
    const mid = Math.floor(total / 3);
    const a = buildTiles(g, heights, [area], 0, mid);
    const b = buildTiles(g, heights, [area], mid, total);
    expect(a.stats.length).toBe(mid);
    const split = [...a.tiles, ...b.tiles];
    expect(split.length).toBe(built.tiles.length);
    split.forEach((t, i) => expect(firstDiff(t, built.tiles[i])).toBe(-1));
    expect(finishStats([...a.stats, ...b.stats])).toEqual(built.stats);
  });
});

describe('column caches', () => {
  it('give an asteroid column the same bytes after another column was filled with the same context (A, B, A)', () => {
    const atype = PLANET_TYPES.asteroid;
    const ah = generateHeights(3, atype, { size: 512, spacing: 8 });
    const ag = buildGeology(3, atype, ah, 120);
    const ny = ag.grid.ny;
    const nickel = ag.commodities.indexOf('nickel') + 1, pgm = ag.commodities.indexOf('pgm') + 1;
    const fresh = (ci: number, ck: number) => {
      const out = new Uint8Array(ny * 3);
      fillColumn(ag, ah, ci, ck, newColumn(ag), newCellInfo(), out);
      return out;
    };
    // Column A holds metal-body ore, whose band and platinum noises are cached per column.
    let a: [number, number] | null = null;
    for (let k = 4; k < 128 && !a; k += 9)
      for (let i = 4; i < 128 && !a; i += 9) {
        const col = fresh(i, k);
        for (let j = 0; j < ny; j++) if ([nickel, pgm].includes(oreSlot(col[j * 3 + 1]))) a = [i, k];
      }
    expect(a).not.toBeNull();
    const want = fresh(a![0], a![1]);
    const c = newColumn(ag), info = newCellInfo(), first = new Uint8Array(ny * 3), other = new Uint8Array(ny * 3), again = new Uint8Array(ny * 3);
    fillColumn(ag, ah, a![0], a![1], c, info, first);
    fillColumn(ag, ah, (a![0] + 61) % 128, (a![1] + 37) % 128, c, info, other);
    fillColumn(ag, ah, a![0], a![1], c, info, again);
    expect(firstDiff(first, want)).toBe(-1);
    expect(firstDiff(again, want)).toBe(-1);
    // fillColumn walks every column from the top down, so B's last cached lattice plane rarely matches A's first.
    // So, cell by cell: B at a height two noise planes away (its planes worked out afresh), B at the height y,
    // then A at y. A cache left over from B (the band noise steps every 25 m) would be read for A.
    const b: [number, number] = [(a![0] + 30) % 128, a![1]];
    const bCol = fresh(b[0], b[1]);
    const yOf = (k: number) => ag.grid.yTop - (k + 0.5) * ag.grid.cell;
    const at = (col: [number, number], y: number) => {
      prepareColumn(ag, ah, (col[0] + 0.5) * ag.grid.cell, (col[1] + 0.5) * ag.grid.cell, c);
      return evalCell(ag, c, y, info).ore;
    };
    let metal = 0;
    const wrong: number[] = [];
    for (let k = 0; k < ny; k++) {
      if (want[k * 3] !== IRON_NICKEL || bCol[k * 3] !== IRON_NICKEL) continue;
      const y = yOf(k);
      let far = -1;
      for (let q = 0; q < ny && far < 0; q++) if (bCol[q * 3] === IRON_NICKEL && Math.abs(Math.floor(yOf(q) / 25) - Math.floor(y / 25)) >= 2) far = q;
      if (far < 0) continue;
      metal++;
      at(b, yOf(far));
      at(b, y);
      if (at(a!, y) !== want[k * 3 + 1]) wrong.push(k);
    }
    expect(metal).toBeGreaterThan(5);
    expect(wrong).toEqual([]);
  });
});
