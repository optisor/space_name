import { describe, expect, it } from 'vitest';
import { COVER } from '../../src/geology/codes';
import type { CommodityId } from '../../src/data/resources';
import {
  BRECCIA, CRYO_ICE, ICE_CRUST, ICY_ROCK, IRON_NICKEL, METHANE_ICE, PALLASITE, STAINED_ICE, oreGrade, oreSlot,
} from '../../src/geology/materials';
import type { GeologyMeta } from '../../src/geology/model';
import { slotOf } from '../../src/geology/systems/veins';
import { cells, slot, world } from './systemHelpers';

/** Keeps the first few failures of each rule, so one survey can check many rules and still report clearly. */
class Faults {
  list: string[] = [];
  check(ok: boolean, what: () => string) {
    if (!ok && this.list.length < 8) this.list.push(what());
  }
}

const commodity = (g: GeologyMeta, ore: number): CommodityId | undefined => g.commodities[oreSlot(ore) - 1];

// ---------------------------------------------------------------- ice moon

describe('ice moon systems (ice-1005)', () => {
  const { g, heights } = world('ice', 1005, undefined, 1024, 8, 160);
  const f = new Faults();
  const kindOf = (id: number) => g.deposits[id]?.kind;
  const count = { stained: 0, stainedBrine: 0, stainedCryo: 0, stainedKept: 0, salts: 0, ammonia: 0, opal: 0, water: 0, methane: 0 };
  const saltZone: Record<string, number> = {};

  for (const { c, info, y } of cells(g, heights, 1)) {
    const kind = info.deposit >= 0 ? kindOf(info.deposit) : undefined;
    if (info.material === STAINED_ICE) {
      count.stained++;
      if (kind === 'brineBands') count.stainedBrine++;
      else if (kind === 'cryoDikes') count.stainedCryo++;
      else {
        // An older system's ore survives a stain (putHalo keeps ore): the cell keeps that deposit.
        count.stainedKept++;
        f.check(info.ore !== 0 && (kind === 'cleanIce' || kind === 'clathrate'), () => `stained cell with deposit ${kind} and no older ore at y ${y}`);
      }
      f.check((info.zone >= 1 && info.zone <= 3) || info.ore !== 0, () => `stained cell with zone ${info.zone}`);
    }
    if (!info.ore) continue;
    const id = commodity(g, info.ore);
    f.check(id !== undefined && oreGrade(info.ore) >= 1, () => `ore byte ${info.ore} is not in the palette`);
    if (id === 'water') {
      count.water++;
      f.check(kind === 'cleanIce' && info.zone === 1 && info.host === ICE_CRUST, () => `water in ${kind} zone ${info.zone} host ${info.host}`);
    } else if (id === 'methane') {
      count.methane++;
      f.check(kind === 'clathrate' && info.zone === 1 && info.host === METHANE_ICE, () => `methane in ${kind} zone ${info.zone} host ${info.host}`);
    } else if (id === 'salts') {
      count.salts++;
      saltZone[info.zone] = (saltZone[info.zone] ?? 0) + 1;
      const d = g.deposits[info.deposit];
      f.check(kind === 'brineBands' && info.zone === 1 && info.material === STAINED_ICE, () => `salts in ${kind} zone ${info.zone} material ${info.material}`);
      const k = slotOf(d, c);
      f.check(k >= 0 && Math.abs(c.faults.s0[k] + y * c.faults.ds[k]) < 3, () => `salts ${k < 0 ? 'off the segment' : Math.abs(c.faults.s0[k] + y * c.faults.ds[k]).toFixed(2) + ' m'} from the fault surface`);
    } else if (id === 'ammonia') {
      count.ammonia++;
      f.check(kind === 'cryoDikes' && info.zone === 1 && info.material === CRYO_ICE && info.intrusionDist === 0, () => `ammonia in ${kind} material ${info.material}`);
      f.check(g.intrusions[info.intrusion]?.suite === 'cryo' && g.intrusions[info.intrusion].kind === 'dike', () => 'ammonia outside a cryo dike');
    } else if (id === 'frostopal') {
      count.opal++;
      f.check(kind === 'cryoDikes' && info.zone === 2 && info.material === ICY_ROCK, () => `frost opal in ${kind} material ${info.material}`);
      f.check(info.intrusionDist > 0 && info.intrusionDist < 15 && g.intrusions[info.intrusion]?.suite === 'cryo', () => `frost opal ${info.intrusionDist} m from an intrusion`);
    } else f.check(false, () => `unexpected commodity ${id}`);
  }

  it('has a palette of only ice commodities, with water and methane', () => {
    for (const id of g.commodities) expect(['water', 'salts', 'methane', 'ammonia', 'frostopal']).toContain(id);
    expect(g.commodities).toEqual(expect.arrayContaining(['water', 'methane']));
    expect(g.deposits.map((d) => d.kind)).toEqual(expect.arrayContaining(['cleanIce', 'clathrate', 'brineBands']));
  });

  it('keeps every ore in its own host, zone and distance', () => {
    expect(count.water).toBeGreaterThan(0);
    expect(count.methane).toBeGreaterThan(0);
    expect(f.list).toEqual([]);
  });

  it('puts sea salts only within 3 m of a fault segment surface, and finds some', () => {
    expect(count.salts).toBeGreaterThan(0);
    expect(Object.keys(saltZone)).toEqual(['1']);
  });

  it('stains ice only where a brine band or cryo dike put the stain', () => {
    expect(count.stained).toBeGreaterThan(0);
    expect(count.stainedBrine).toBeGreaterThan(0);
    // Stain whose deposit id is an older system kept its ore: a minority of the cells.
    expect(count.stainedKept).toBeLessThan(count.stained / 2);
  });

  it('keeps ammonia inside cryo dike ice and frost opal in icy rock within 15 m of a cryo intrusion', () => {
    expect(g.intrusions.some((it) => it.suite === 'cryo')).toBe(true);
    expect(count.ammonia).toBeGreaterThan(0);
    expect(count.opal).toBeGreaterThan(0);
    expect(count.stainedCryo).toBeGreaterThan(0);
  });

  it('has a brine deposit on every fault segment, each reaching its whole segment', () => {
    const brine = g.deposits.filter((d) => d.kind === 'brineBands');
    expect(brine.map((d) => d.host).sort((a, b) => a - b)).toEqual(g.faults.map((_, i) => i));
    for (const d of brine) {
      const seg = g.faults[d.host];
      expect(d.reach).toBeGreaterThan(Math.hypot(seg.half, 30));
      expect(d.size).toBe(0);
      expect(d.data).toEqual([0, 1]);
    }
  });
});

// ---------------------------------------------------------------- asteroid

describe('asteroid metal body (asteroid-1003)', () => {
  const { g, heights } = world('asteroid', 1003, undefined, 1024, 8, 450);
  const f = new Faults();
  const metalId = g.deposits.findIndex((d) => d.kind === 'metal');
  const count = { pallasite: 0, void: 0, nickel: 0, pgm: 0, water: 0, deepest: 0 };

  for (const { c, info, y } of cells(g, heights, 1)) {
    const top = g.stack.length ? c.bounds[g.stack.length - 1] : g.datum;
    if (info.material === PALLASITE) {
      count.pallasite++;
      f.check(info.host === IRON_NICKEL && info.yr > top - 30 && info.yr <= top + 1e-6, () => `pallasite at yr ${info.yr}, basement top ${top}`);
    } else if (info.host === IRON_NICKEL && info.cover === COVER.rock && info.cave === 0 && info.yr > top - 30 && info.yr <= top) {
      f.check(false, () => `iron-nickel inside the pallasite shell at y ${y}`);
    }
    if (!info.ore) continue;
    const id = commodity(g, info.ore);
    f.check(info.deposit === metalId, () => `ore of deposit ${info.deposit}`);
    if (id === 'voidcrystal') {
      count.void++;
      f.check(info.material === PALLASITE && info.zone === 1, () => `void crystal in material ${info.material} zone ${info.zone}`);
    } else if (id === 'nickel') {
      count.nickel++;
      f.check(info.zone === 2 && info.host === IRON_NICKEL && info.yr <= top - 30, () => `nickel zone ${info.zone} host ${info.host}`);
    } else if (id === 'pgm') {
      count.pgm++;
      count.deepest = Math.max(count.deepest, info.depth);
      f.check(info.depth > 250 && info.zone === 3 && info.host === IRON_NICKEL, () => `platinum metals at ${info.depth} m, zone ${info.zone}`);
    } else if (id === 'water') {
      count.water++;
      f.check(info.host === BRECCIA && info.zone === 4, () => `water in host ${info.host} zone ${info.zone}`);
    } else f.check(false, () => `unexpected commodity ${id}`);
  }

  it('has the palette water, nickel, pgm, voidcrystal in table order', () => {
    expect(g.commodities).toEqual(['water', 'nickel', 'pgm', 'voidcrystal']);
    expect(slot(g, 'voidcrystal')).toBe(4);
  });

  it('places the metal body once, over the whole planet', () => {
    const bodies = g.deposits.filter((d) => d.kind === 'metal');
    expect(bodies).toHaveLength(1);
    expect(bodies[0].reach).toBe(0);
  });

  it('holds pallasite only in the top 30 m of the basement, and void crystal only in pallasite', () => {
    expect(count.pallasite).toBeGreaterThan(0);
    expect(count.void).toBeGreaterThan(0);
    expect(f.list).toEqual([]);
  });

  it('holds nickel in bands, platinum metals only below 250 m and water only in breccia', () => {
    expect(count.nickel).toBeGreaterThan(0);
    expect(count.pgm).toBeGreaterThan(0);
    expect(count.deepest).toBeGreaterThan(250);
    expect(count.water).toBeGreaterThan(0);
  });
});
