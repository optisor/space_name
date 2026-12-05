import { describe, expect, it } from 'vitest';
import type { PlanetType } from '../../src/data/planetTypes';
import { generateHeights } from '../../src/planetgen/terrain';
import { evalCell, newCellInfo, newColumn, prepareColumn, type CellInfo, type ColumnContext } from '../../src/geology/column';
import { GOSSAN, IMPACT_MELT, KIMBERLITE, PHYLLIC, VEIN_QUARTZ, oreGrade, oreSlot } from '../../src/geology/materials';
import { buildGeology, type GeologyMeta } from '../../src/geology/model';
import { traceDistance } from '../../src/geology/structure';
import { AGE_ORDER, type Deposit, type SystemKind } from '../../src/geology/systems';
import { PGE_EMBAYMENT, pipeRadius } from '../../src/geology/systems/bodies';
import { boilingLevel, shootFactor, veinHalf } from '../../src/geology/systems/veins';
import type { HeightField } from '../../src/planetgen/heightField';
import { slot, withGeo, world } from './systemHelpers';

/** Keeps the first few failures of each rule, so one survey can check many rules and still report clearly. */
class Faults {
  list: string[] = [];
  check(ok: boolean, what: () => string) {
    if (!ok && this.list.length < 8) this.list.push(what());
  }
}

/**
 * Every cell the deposit can write, every `step`th column within its reach: columns its column step rejects and
 * cells at or below its depth floor are skipped, as evalCell skips them.
 */
function* depositCells(g: GeologyMeta, heights: HeightField, d: Deposit, step: number) {
  const c = newColumn(g), info = newCellInfo();
  for (let ck = 0; ck < g.grid.nz; ck += step)
    for (let ci = 0; ci < g.grid.nx; ci += step) {
      const x = (ci + 0.5) * g.grid.cell, z = (ck + 0.5) * g.grid.cell;
      if (d.reach > 0 && (x - d.x) ** 2 + (z - d.z) ** 2 > d.reach ** 2) continue;
      prepareColumn(g, heights, x, z, c);
      let reached = false;
      for (let k = 0; k < c.depCount; k++) reached ||= c.deps[k] === d.id;
      if (!reached) continue;
      for (let j = 0; j < g.grid.ny; j++) {
        const y = g.grid.yTop - (j + 0.5) * g.grid.cell;
        if (c.surface - y >= c.floor[d.id]) break;
        evalCell(g, c, y, info);
        yield { c: c as ColumnContext, info: info as CellInfo, x, y, z };
      }
    }
}

/** True where a younger system that writes halo rock reaches the column, which may change d's rock but keep its ore. */
const HALO_SYSTEMS: SystemKind[] = ['porphyry', 'greisen', 'kimberlite', 'orogenic', 'epithermal', 'laterite'];
function overprinted(g: GeologyMeta, c: ColumnContext, d: Deposit): boolean {
  for (let k = 0; k < c.depCount; k++) if (c.deps[k] > d.id && HALO_SYSTEMS.includes(g.deposits[c.deps[k]].kind)) return true;
  return false;
}

const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

// ---------------------------------------------------------------- orogenic gold

const orogenicType = withGeo('storm', { tectonics: [0.6, 0.6], age: [3, 3] });
const orogenicWorlds = Array.from({ length: 10 }, (_, i) => world('storm', i + 1, orogenicType, 1024, 8, 200));

interface VeinSurvey {
  d: Deposit;
  g: GeologyMeta;
  gold: number;
  halo: number;
  quartz: number;
  inside: number[];
  outside: number[];
}

let orogenicSurveyed: { faults: Faults; veins: VeinSurvey[] } | null = null;
function orogenicSurvey() {
  if (orogenicSurveyed) return orogenicSurveyed;
  const f = new Faults(), veins: VeinSurvey[] = [];
  for (const { g, heights } of orogenicWorlds)
    for (const d of g.deposits.filter((k) => k.kind === 'orogenic')) {
      const v: VeinSurvey = { d, g, gold: 0, halo: 0, quartz: 0, inside: [], outside: [] };
      const au = slot(g, 'gold');
      for (const { c, info, x, y, z } of depositCells(g, heights, d, 2)) {
        if (info.deposit !== d.id) continue;
        const s = c.scratch[d.id], k = s[0];
        const at = () => `seed ${g.seed} deposit ${d.id} (${x}, ${y}, ${z}) zone ${info.zone} material ${info.material}`;
        f.check(k >= 0, () => `no host slot ${at()}`);
        const dist = Math.abs(c.faults.s0[k] + y * c.faults.ds[k]);
        const hw = veinHalf(d, g, s[2], y, s[1]);
        f.check(info.depth >= 8 && hw > 0 && dist < 6 * hw + 12, () => `outside the halo ${at()} dist ${dist} hw ${hw}`);
        if (info.ore) {
          f.check(oreSlot(info.ore) === au && dist < 2 && (info.zone === 1 || info.zone === 2), () => `gold ${at()} dist ${dist}`);
          v.gold++;
          (shootFactor(d, g, s[2], y) > 2 ? v.inside : v.outside).push(oreGrade(info.ore));
        }
        if (info.material === VEIN_QUARTZ) {
          v.quartz++;
          f.check(hw >= 2 && dist < 2, () => `quartz ${at()} hw ${hw}`);
        }
        if ((info.zone === 3 || info.zone === 4) && !info.ore) {
          v.halo++;
          if (!overprinted(g, c, d)) {
            if (info.zone === 3) f.check(info.material === PHYLLIC, () => `sericite halo ${at()}`);
            else f.check(info.material === GOSSAN && info.depth < 30 && g.params.water === 'ancient', () => `gossan ${at()}`);
          }
        }
      }
      veins.push(v);
    }
  return (orogenicSurveyed = { faults: f, veins });
}

describe('orogenic gold', () => {
  it('hangs on second-order segments within 1.5 km of the first-order fault, at most 4 per planet', () => {
    let count = 0;
    for (const { g } of orogenicWorlds) {
      const list = g.deposits.filter((d) => d.kind === 'orogenic');
      expect(list.length).toBeLessThanOrEqual(4);
      const first = g.faults.filter((f) => f.order === 1);
      for (const d of list) {
        const f = g.faults[d.host];
        expect(f.order).toBe(2);
        expect(Math.min(...first.map((o) => traceDistance(o, f.x, f.z)))).toBeLessThanOrEqual(1500);
        expect(d.size).toBeGreaterThanOrEqual(0.6);
        expect(d.size).toBeLessThanOrEqual(2.5);
        expect(d.ores).toEqual(['gold']);
        count++;
      }
    }
    expect(count).toBeGreaterThan(0);
  });

  it('puts gold within 2 m of the fault surface, quartz only where the vein is 4 m thick, and a wide bleached halo', () => {
    const { faults, veins } = orogenicSurvey();
    expect(faults.list).toEqual([]);
    const gold = veins.reduce((s, v) => s + v.gold, 0), halo = veins.reduce((s, v) => s + v.halo, 0);
    const quartz = veins.reduce((s, v) => s + v.quartz, 0);
    console.info(`orogenic: ${veins.length} veins, ${gold} gold, ${quartz} quartz and ${halo} halo cells (${(halo / gold).toFixed(1)}×)`);
    const ratios = veins.filter((v) => v.gold > 50).map((v) => v.halo / v.gold);
    const shoot = veins.reduce((s, v) => s + v.inside.length, 0) / gold;
    console.info(`per-vein halo ratio (veins with over 50 gold cells): ${Math.min(...ratios).toFixed(1)} to ${Math.max(...ratios).toFixed(1)}; ${(100 * shoot).toFixed(1)}% of gold cells in shoots`);
    expect(gold).toBeGreaterThan(0);
    expect(quartz).toBeGreaterThan(0);
    // Spec 13 and preflight P23: the halo holds at least ten times the vein's ore cells.
    expect(halo).toBeGreaterThanOrEqual(10 * gold);
  });

  it('is at least twice as rich inside its ore shoots as outside them', () => {
    const v = orogenicSurvey().veins.reduce((a, b) => (b.gold > a.gold ? b : a));
    expect(v.inside.length).toBeGreaterThan(0);
    expect(v.outside.length).toBeGreaterThan(0);
    console.info(`shoots: seed ${v.g.seed} vein ${v.d.id}, mean grade ${mean(v.inside).toFixed(2)} inside (${v.inside.length}) and ${mean(v.outside).toFixed(2)} outside (${v.outside.length})`);
    expect(mean(v.inside)).toBeGreaterThanOrEqual(2 * mean(v.outside));
  });
});

// ---------------------------------------------------------------- epithermal gold-silver

describe('epithermal gold-silver', () => {
  it('zones gold at a rolling boiling level, silver below it, and sulfur in the cap near the surface', () => {
    const type = withGeo('giant', { age: [1.5, 1.5], volcanism: [0.9, 0.9] });
    let gold = 0, silver = 0, sulfur = 0, seed = 1;
    const levels: number[] = [];
    const f = new Faults();
    for (; seed <= 10 && gold === 0; seed++) {
      const { g, heights } = world('giant', seed, type, 1024, 8, 400);
      const list = g.deposits.filter((d) => d.kind === 'epithermal');
      const surfaceMin = heights.minMax().min;
      expect(list.length).toBeGreaterThan(0);
      expect(list.length).toBeLessThanOrEqual(3);
      expect(new Set(list.map((d) => d.y)).size).toBe(1);
      expect(list[0].y).toBeGreaterThanOrEqual(surfaceMin - 250);
      expect(list[0].y).toBeLessThanOrEqual(surfaceMin - 100);
      const [au, ag, s] = [slot(g, 'gold'), slot(g, 'silver'), slot(g, 'sulfur')];
      for (const d of list)
        for (const { info, x, y, z } of depositCells(g, heights, d, 2)) {
          if (info.deposit !== d.id || !info.ore) continue;
          const at = () => `seed ${seed} deposit ${d.id} (${x}, ${y}, ${z}) zone ${info.zone} rel ${(y - boilingLevel(d, x, z)).toFixed(1)} depth ${info.depth.toFixed(1)}`;
          const id = oreSlot(info.ore);
          if (id === au) levels.push(boilingLevel(d, x, z));
          if (id === au) {
            gold++;
            f.check(Math.abs(y - boilingLevel(d, x, z)) < 50 && info.zone === 1, () => `gold ${at()}`);
          } else if (id === ag) {
            silver++;
            f.check(y - boilingLevel(d, x, z) > -160 && y - boilingLevel(d, x, z) < -50 && info.zone === 2, () => `silver ${at()}`);
          } else if (id === s) {
            sulfur++;
            f.check(info.depth < 40 && y > boilingLevel(d, x, z) && info.zone === 5, () => `sulfur ${at()}`);
          } else f.check(false, () => `other ore ${at()}`);
        }
    }
    console.info(`epithermal: giant seed ${seed - 1}, ${gold} gold, ${silver} silver and ${sulfur} sulfur cells`);
    expect(f.list).toEqual([]);
    expect(gold).toBeGreaterThan(0);
    // The boiling level rolls with the old water table: never one flat plane.
    expect(Math.max(...levels) - Math.min(...levels)).toBeGreaterThan(5);
  });
});

describe('vein rules', () => {
  it('has no orogenic gold on young worlds and no epithermal veins on old ones', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const young = world('storm', seed, withGeo('storm', { age: [1.5, 1.5], tectonics: [0.6, 0.6] }), 512, 8, 100).g;
      expect(young.deposits.some((d) => d.kind === 'orogenic')).toBe(false);
      const old = world('giant', seed, withGeo('giant', { age: [3, 3], volcanism: [0.9, 0.9] }), 512, 8, 100).g;
      expect(old.deposits.some((d) => d.kind === 'epithermal')).toBe(false);
    }
  });
});

// ---------------------------------------------------------------- impact melt sheet

describe('impact melt sheet', () => {
  it('fills an old basin on moon 1001 with melt rock, nickel at its base, platinum below and moon glass at its top', () => {
    const { g, heights } = world('moon', 1001, undefined, 1024, 8, 600);
    const sheets = g.deposits.filter((d) => d.kind === 'meltSheet');
    expect(sheets.length).toBe(1);
    const d = sheets[0];
    expect(d.reach).toBe(0);
    const [ni, pge, glass] = [slot(g, 'nickel'), slot(g, 'pgm'), slot(g, 'moonglass')];
    const age = (k: SystemKind) => AGE_ORDER.indexOf(k);
    const f = new Faults();
    let melt = 0, nickel = 0, platinum = 0, moonglass = 0;
    for (const { c, info, x, y, z } of depositCells(g, heights, d, 4)) {
      const s = c.scratch[d.id], yr = info.yr;
      const at = () => `(${x}, ${y}, ${z}) yr ${yr.toFixed(1)} top ${s[1].toFixed(1)} base ${s[3].toFixed(1)} zone ${info.zone}`;
      if (info.material === IMPACT_MELT) {
        melt++;
        // The sheet's own, or a younger deposit's ore over it (preflight P20).
        f.check(info.deposit >= 0 && (info.deposit === d.id || age(g.deposits[info.deposit].kind) > age('meltSheet')), () => `melt ${at()} deposit ${info.deposit}`);
        if (info.deposit === d.id) f.check(yr > s[3] && yr < s[1], () => `melt outside the sheet ${at()}`);
      }
      if (info.deposit !== d.id || !info.ore) continue;
      const id = oreSlot(info.ore);
      if (id === ni) {
        nickel++;
        f.check(yr - s[3] < 6 && s[2] > 8 && info.zone === 1, () => `nickel ${at()} embayment ${s[2].toFixed(1)}`);
      } else if (id === pge) {
        platinum++;
        // Only under footwall embayments, as in the nickel system (Task 7 fix round 1).
        f.check(s[3] - 40 < yr && yr <= s[3] && s[2] > PGE_EMBAYMENT && info.zone === 2, () => `platinum ${at()} embayment ${s[2].toFixed(1)}`);
      } else if (id === glass) {
        moonglass++;
        f.check(s[1] - yr < 6 && info.zone === 3, () => `moon glass ${at()}`);
      }
    }
    console.info(`melt sheet: moon 1001, ${melt} melt, ${nickel} nickel, ${platinum} platinum and ${moonglass} moon glass cells`);
    expect(f.list).toEqual([]);
    expect(melt).toBeGreaterThan(0);
    expect(nickel).toBeGreaterThan(0);
    expect(platinum).toBeGreaterThan(0);
    expect(moonglass).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------- kimberlite pipes

describe('kimberlite pipes', () => {
  const type: PlanetType = withGeo('giant', { age: [2.5, 2.5], volcanism: [0.8, 0.8] });

  it('plans 1 to 3 pipes at least 800 m apart', () => {
    let pipes = 0;
    for (let seed = 1; seed <= 10; seed++) {
      // Planning only, on a 4 km planet where three pipes fit.
      const heights = generateHeights(seed, type, { size: 4096, spacing: 32 });
      const list = buildGeology(seed, type, heights, 100).deposits.filter((d) => d.kind === 'kimberlite');
      expect(list.length).toBeGreaterThanOrEqual(1);
      expect(list.length).toBeLessThanOrEqual(3);
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) expect(Math.hypot(list[i].x - list[j].x, list[i].z - list[j].z)).toBeGreaterThanOrEqual(800);
      pipes += list.length;
    }
    expect(pipes).toBeGreaterThan(10);
  });

  it('keeps kimberlite inside the tapering pipe, with core diamond only in it', () => {
    const f = new Faults();
    let rock = 0, diamond = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const { g, heights } = world('giant', seed, type, 1024, 8, 200);
      const cd = slot(g, 'corediamond');
      for (const d of g.deposits.filter((k) => k.kind === 'kimberlite'))
        for (const { c, info, x, y, z } of depositCells(g, heights, d, 2)) {
          const at = () => `seed ${seed} (${x}, ${y}, ${z}) zone ${info.zone} depth ${info.depth.toFixed(1)}`;
          if (info.material === KIMBERLITE) {
            let inPipe = false;
            for (let k = 0; k < c.depCount; k++) {
              const p = g.deposits[c.deps[k]];
              if (p.kind === 'kimberlite') inPipe ||= c.scratch[p.id][0] < pipeRadius(p.data[0], p.y, y) + 4;
            }
            f.check(inPipe, () => `kimberlite outside its pipe ${at()}`);
          }
          if (info.deposit !== d.id) continue;
          if (info.material === KIMBERLITE) {
            rock++;
            f.check(info.zone === (info.depth < 30 ? 2 : 1), () => `pipe zone ${at()}`);
          }
          if (info.ore && oreSlot(info.ore) === cd) {
            diamond++;
            if (!overprinted(g, c, d)) f.check(info.material === KIMBERLITE, () => `diamond outside kimberlite ${at()} material ${info.material}`);
          }
        }
    }
    console.info(`kimberlite: ${rock} pipe and ${diamond} diamond cells on giant seeds 1 to 3`);
    expect(f.list).toEqual([]);
    expect(rock).toBeGreaterThan(0);
    expect(diamond).toBeGreaterThan(0);
  });
});
