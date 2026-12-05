import { describe, expect, it } from 'vitest';
import type { PlanetType } from '../../src/data/planetTypes';
import type { CommodityId } from '../../src/data/resources';
import { ageFrac, plutonE, type Pluton } from '../../src/geology/intrusions';
import {
  ALTERED, GABBRO, GOSSAN, LIMESTONE, PERIDOTITE, PHYLLIC, POTASSIC, PROPYLITIC, SKARN, material, oreGrade, oreSlot,
} from '../../src/geology/materials';
import type { GeologyMeta } from '../../src/geology/model';
import type { Deposit } from '../../src/geology/systems';
import { MIN_WARP, porphyryShell } from '../../src/geology/systems/magmatic';
import { cells, slot, withGeo, world } from './systemHelpers';

/** Keeps the first few failures of each rule, so one survey can check many rules and still report clearly. */
class Faults {
  list: string[] = [];
  check(ok: boolean, what: () => string) {
    if (!ok && this.list.length < 8) this.list.push(what());
  }
}

const commodity = (g: GeologyMeta, ore: number): CommodityId | undefined => g.commodities[oreSlot(ore) - 1];
const near = (d: { x: number; z: number }, r: number) => (x: number, z: number) => (x - d.x) ** 2 + (z - d.z) ** 2 < r * r;

// ---------------------------------------------------------------- porphyry

/** The porphyry test planet: a 4 km giant (P11), so the 6R propylitic halo is not clipped by the planet's edge. */
const porphyryType = (geo: Partial<PlanetType['geology']>) =>
  withGeo('giant', { age: [2, 2], volcanism: [0.9, 0.9], water: ['ancient'], ...geo });

const porphyryWorlds = new Map<string, ReturnType<typeof makePorphyryWorld>>();
function makePorphyryWorld(seed: number, geo: Partial<PlanetType['geology']>) {
  const w = world('giant', seed, porphyryType(geo), 4096, 16, 600);
  return { ...w, d: w.g.deposits.find((k) => k.kind === 'porphyry') };
}
function porphyryWorld(seed: number, geo: Partial<PlanetType['geology']> = {}) {
  const key = `${seed} ${JSON.stringify(geo)}`;
  if (!porphyryWorlds.has(key)) porphyryWorlds.set(key, makePorphyryWorld(seed, geo));
  return porphyryWorlds.get(key)!;
}
/**
 * The first seed from 1 to 30 with a porphyry deposit whose molybdenum shell (q = 1.25, unwarped) rises at least
 * 50 m above the water table, so the window holds both the gossan and the supergene blanket.
 */
function porphyrySeed(): number {
  for (let seed = 1; seed <= 30; seed++) {
    const { g, d } = porphyryWorld(seed);
    if (d && d.y + 2.5 * 1.25 * d.size > g.waterTable + 50) return seed;
  }
  return Infinity;
}

/** Younger systems that write halo rock over older ore. */
const OVERPRINTS = ['porphyry', 'greisen', 'laterite'];

interface PorphyrySurvey {
  seed: number;
  g: GeologyMeta;
  d: Deposit;
  faults: Faults;
  ore: number;
  halo: number;
  gossan: number;
  blanket: number;
  /** Zone 1 cells whose rock was checked (not overprinted by a younger halo). */
  potassic: number;
  /** Share of the inner core's (q < 0.6) ore cells that hold gold. */
  goldShare: number;
  /** Metres between the lowest and highest old water table under the blanket. */
  tableRange: number;
}
let porphyrySurveyed: PorphyrySurvey | null = null;
/** One pass over every 8th column within the deposit's reach, checking every zoning rule. */
function porphyrySurvey(): PorphyrySurvey {
  if (porphyrySurveyed) return porphyrySurveyed;
  const seed = porphyrySeed();
  const { g, heights, d } = porphyryWorld(seed);
  const f = new Faults();
  const cu = slot(g, 'copper'), mo = slot(g, 'molybdenum'), au = slot(g, 'gold');
  let ore = 0, halo = 0, gossan = 0, blanket = 0, potassic = 0, core = 0, gold = 0;
  // The old water table of each column (s[2]): its range shows the blanket base is not one flat plane.
  let tableLo = Infinity, tableHi = -Infinity;
  for (const { c, info, x, y, z } of cells(g, heights, 8, near(d!, d!.reach))) {
    if (info.deposit !== d!.id) continue;
    const q = porphyryShell(d!, c.scratch[d!.id], x, y, z);
    const table = c.scratch[d!.id][2];
    const at = () => `(${x}, ${y}, ${z}) q ${q.toFixed(3)} zone ${info.zone} material ${info.material}`;
    const s = oreSlot(info.ore);
    if (info.ore) ore++;
    if (q < 0.6 && info.zone === 1) {
      core++;
      if (s === au) gold++;
    }
    if (s === cu) f.check((info.zone === 1 || info.zone === 6) && q < 1.25 + 1e-9, () => `copper ${at()}`);
    if (s === mo) f.check(info.zone === 2 && q >= 0.95 - 1e-9 && q < 1.25, () => `molybdenum ${at()}`);
    if (s === au) f.check(info.zone === 1 && q < 0.6, () => `gold ${at()}`);
    // A younger halo keeps d's ore and zone but changes the rock (putHalo), so rock checks skip overprinted columns.
    let overprinted = false;
    for (let k = 0; k < c.depCount; k++) overprinted ||= c.deps[k] > d!.id && OVERPRINTS.includes(g.deposits[c.deps[k]].kind);
    if (info.zone === 1 && !overprinted) potassic++;
    // An older skarn keeps its own ore and zone: the porphyry never claims a skarn cell.
    f.check(info.material !== SKARN, () => `porphyry claims skarn ${at()}`);
    if (info.zone === 1 && !overprinted) f.check([POTASSIC, LIMESTONE, ALTERED, SKARN].includes(info.material), () => `potassic ${at()}`);
    if (info.zone === 3) f.check(info.material === PHYLLIC && q >= 1 && q < 2.6, () => `phyllic ${at()}`);
    if (info.zone === 4) f.check(info.material === PROPYLITIC && q >= 2.6 && q < 6, () => `propylitic ${at()}`);
    if ((info.zone === 3 || info.zone === 4) && !info.ore) halo++;
    if (info.zone === 5) {
      gossan++;
      f.check(info.material === GOSSAN && !info.ore && y > table && q < 2.6, () => `gossan ${at()}`);
    }
    if (info.zone === 6) {
      blanket++;
      tableLo = Math.min(tableLo, table);
      tableHi = Math.max(tableHi, table);
      f.check(
        s === cu && oreGrade(info.ore) >= 12 && y > table - 12 && y <= table && q < 1.25 && Math.abs(table - g.waterTable) <= 7.5,
        () => `blanket ${at()} grade ${oreGrade(info.ore)} old water table ${table}`,
      );
    }
  }
  return (porphyrySurveyed = { seed, g, d: d!, faults: f, ore, halo, gossan, blanket, potassic, goldShare: gold / core, tableRange: tableHi - tableLo });
}

describe('porphyry copper', () => {
  it('zones copper inside the potassic shell, molybdenum just outside, and halos far wider than the ore', () => {
    const { seed, d, faults, ore, halo, potassic, goldShare } = porphyrySurvey();
    // The seed used is reported here; with these parameters every giant's first pluton is an arc stock.
    expect(seed).toBeLessThanOrEqual(30);
    console.info(`porphyry test planet: giant seed ${seed}, stock radius ${d.size.toFixed(0)} m, ${ore} ore and ${halo} halo cells, gold in ${(100 * goldShare).toFixed(1)}% of the q < 0.6 core`);
    // Spec 6.4: gold in about 20% of the cells where q < 0.6.
    expect(goldShare).toBeGreaterThan(0.12);
    expect(goldShare).toBeLessThan(0.3);
    expect(faults.list).toEqual([]);
    expect(potassic).toBeGreaterThan(0);
    expect(ore).toBeGreaterThan(0);
    expect(halo).toBeGreaterThanOrEqual(10 * ore);
  });

  it('puts a gossan over the shells above the water table, and a supergene blanket below it, only with ancient water', () => {
    const { seed, d, faults, gossan, blanket, tableRange } = porphyrySurvey();
    expect(faults.list).toEqual([]);
    expect(gossan).toBeGreaterThan(0);
    expect(blanket).toBeGreaterThan(0);
    // No straight lines: the old water table rolls by metres across the blanket.
    expect(tableRange).toBeGreaterThan(3);
    const dry = porphyryWorld(seed, { water: ['none'] });
    let wrong = 0;
    for (const { info } of cells(dry.g, dry.heights, 8, near(dry.d!, dry.d!.reach))) {
      if (info.material === GOSSAN || (info.deposit === dry.d!.id && (info.zone === 5 || info.zone === 6))) wrong++;
    }
    expect(dry.d!.size).toBeCloseTo(d.size, 9);
    expect(wrong).toBe(0);
  });

  it('sits deeper on young worlds: the stock top follows the erosion level and shallow potassic rock is rare at age 1', () => {
    const seed = porphyrySeed();
    const shallow: number[] = [];
    for (const age of [1, 4]) {
      const { g, heights, d } = porphyryWorld(seed, { age: [age, age] });
      const { min } = heights.minMax();
      expect(d!.y + 0.5 * d!.size).toBeCloseTo(min - (600 - 540 * ageFrac(g.params)), 6);
      let n = 0;
      const top = d!.y + (2.5 * d!.size) / MIN_WARP + 4;
      for (const { info, y } of cells(g, heights, 4, near(d!, d!.size / MIN_WARP + 8))) {
        if (info.deposit !== d!.id || info.material !== POTASSIC) continue;
        expect(y).toBeLessThanOrEqual(top);
        if (info.depth < 200) n++;
      }
      shallow.push(n);
    }
    expect(shallow[1]).toBeGreaterThan(0);
    expect(shallow[0]).toBeLessThan(0.25 * shallow[1]);
  });
});

// ---------------------------------------------------------------- skarn

const SKARN_METALS: Record<string, CommodityId[]> = { mafic: ['iron'], arc: ['copper'], sType: ['tungsten', 'tin'] };

describe('skarn', () => {
  it('forms only in limestone next to its pluton, with the suite\'s metal', () => {
    const type = withGeo('giant', { water: ['ancient'], volcanism: [0.9, 0.9] });
    let found = 0, ore = 0, seed = 1;
    const f = new Faults();
    for (; seed <= 40 && !found; seed++) {
      const { g, heights } = world('giant', seed, type, 1024, 8, 300);
      const skarns = g.deposits.filter((k) => k.kind === 'skarn');
      if (!skarns.length) continue;
      const inReach = (x: number, z: number) => skarns.some((k) => near(k, k.reach)(x, z));
      for (const { info } of cells(g, heights, 4, inReach)) {
        if (info.material !== SKARN) continue;
        found++;
        const s = skarns.find((k) => k.host === info.intrusion);
        f.check(!!s, () => `seed ${seed}: skarn beside intrusion ${info.intrusion}, which has no skarn deposit`);
        f.check(g.stack[info.layer]?.material === LIMESTONE, () => `seed ${seed}: skarn in layer ${info.layer}`);
        f.check(info.intrusionDist > 0 && info.intrusionDist < 78 + 1e-6, () => `seed ${seed}: skarn ${info.intrusionDist} m out`);
        // A younger porphyry leaves the skarn's own ore and zone alone.
        f.check(info.deposit < 0 || g.deposits[info.deposit].kind === 'skarn', () => `seed ${seed}: skarn cell claimed by ${g.deposits[info.deposit].kind}`);
        if (s && info.deposit === s.id && info.ore) {
          ore++;
          const metal = commodity(g, info.ore)!;
          f.check(SKARN_METALS[g.intrusions[s.host].suite].includes(metal), () => `seed ${seed}: ${metal} skarn`);
          if (info.zone === 1) f.check(info.intrusionDist < 39, () => `seed ${seed}: garnet skarn ${info.intrusionDist} m out`);
        }
      }
    }
    console.info(`skarn test planet: giant seed ${seed - 1}, ${found} skarn cells, ${ore} with skarn ore`);
    expect(f.list).toEqual([]);
    expect(found).toBeGreaterThan(0);
    expect(ore).toBeGreaterThan(0);
    for (let s = 1; s <= 10; s++) expect(world('moon', s).g.deposits.some((k) => k.kind === 'skarn')).toBe(false);
  });
});

describe('skarn planning', () => {
  it('plans a skarn only where its pluton meets limestone, so no palette slot is spent on skarn that never forms', () => {
    let planned = 0;
    const empty: string[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      // The production map size (storm seed 2 planned a skarn there that wrote no cell).
      const { g, heights } = world('storm', seed, undefined, 4000, 8, 500);
      for (const d of g.deposits.filter((k) => k.kind === 'skarn')) {
        planned++;
        let n = 0;
        for (const { info } of cells(g, heights, 3, near(d, d.reach))) if (info.material === SKARN && info.intrusion === d.host && info.ore) n++;
        if (!n) empty.push(`storm seed ${seed}, pluton ${d.host}`);
      }
    }
    console.info(`skarn planning: ${planned} skarns planned on storm seeds 1 to 20`);
    expect(empty).toEqual([]);
    expect(planned).toBeGreaterThan(0);
  }, 120_000);
});

// ---------------------------------------------------------------- tin-tungsten granite

describe('tin-tungsten granite', () => {
  it('bleaches the cupola, carries tin and tungsten in roof veins, lithium in pegmatites and uranium only near faults', () => {
    let hostSuite = '', veinRock = 0;
    // Three plutons: the first is always arc, so the S-type granite is one of the other two.
    const type = withGeo('storm', { tectonics: [0.5, 0.5], volcanism: [0.9, 0.9] });
    const f = new Faults();
    const zones = [0, 0, 0, 0, 0];
    let seed = 1;
    for (; seed <= 40 && !(zones[1] && zones[2] && zones[3] && zones[4]); seed++) {
      const { g, heights } = world('storm', seed, type, 2048, 16, 400);
      const d = g.deposits.find((k) => k.kind === 'greisen');
      if (!d) continue;
      zones.fill(0);
      const it = g.intrusions[d.host] as Pluton;
      hostSuite = `${it.kind} ${it.suite}`;
      veinRock = 0;
      const tin = slot(g, 'tin'), tungsten = slot(g, 'tungsten'), lithium = slot(g, 'lithium'), uranium = slot(g, 'uranium');
      for (const { info, x, y, z } of cells(g, heights, 8, near(d, d.reach))) {
        if (info.deposit !== d.id) continue;
        zones[info.zone]++;
        const rho2 = ((x - it.x) / it.rx) ** 2 + ((z - it.z) / it.rz) ** 2;
        const at = () => `seed ${seed} (${x}, ${y}, ${z}) zone ${info.zone}`;
        const s = oreSlot(info.ore);
        if (info.zone === 1) {
          f.check(info.material === PHYLLIC && info.intrusion === d.host && info.intrusionDist === 0 && y > d.y - 60 && s === tin, at);
        } else if (info.zone === 2) {
          const roof = rho2 < 1 ? it.y + it.ry * Math.sqrt(1 - rho2) : -1e9;
          if (material(info.material).solid) veinRock++;
          f.check(info.intrusionDist > 0 && rho2 < 0.49 && y - roof > 0 && y - roof < 200 && (s === tin || s === tungsten), at);
        } else if (info.zone === 3) {
          const dike = g.intrusions[info.intrusion];
          f.check(s === lithium && dike.kind === 'dike' && dike.suite === 'sType' && info.intrusionDist === 0, at);
        } else if (info.zone === 4) {
          f.check(s === uranium && info.faultDist < 6 && Math.hypot(x - it.x, z - it.z) < Math.max(it.rx, it.rz) + 150, at);
        }
      }
    }
    console.info(`tin-tungsten test planet: storm seed ${seed - 1}, cells by zone ${zones.slice(1).join(', ')}`);
    expect(f.list).toEqual([]);
    expect(hostSuite).toBe('pluton sType');
    for (const k of [1, 2, 3, 4]) expect(zones[k]).toBeGreaterThan(0);
    // Every roof-vein cell is solid rock.
    expect(veinRock).toBe(zones[2]);
  });
});

// ---------------------------------------------------------------- magmatic nickel

describe('magmatic nickel', () => {
  it('pools nickel within 30 m of the floor of mafic plutons and keeps chromium in peridotite', () => {
    // A moon with volcanism 0.2 has one pluton, and its only suite is mafic.
    const type = withGeo('moon', { volcanism: [0.2, 0.2] });
    const f = new Faults();
    let nickel = 0, chromium = 0, pgm = 0, seed = 1, hostSuite = '';
    for (; seed <= 30 && !(nickel && chromium && pgm); seed++) {
      const { g, heights } = world('moon', seed, type, 1024, 8, 600);
      const d = g.deposits.find((k) => k.kind === 'nicu');
      if (!d) continue;
      nickel = chromium = pgm = 0;
      hostSuite = `${g.intrusions[d.host].kind} ${g.intrusions[d.host].suite}`;
      const nickelSlot = slot(g, 'nickel'), crSlot = slot(g, 'chromium'), pgmSlot = slot(g, 'pgm');
      for (const { c, info, x, y, z } of cells(g, heights, 4, near(d, d.reach))) {
        if (info.deposit !== d.id || !info.ore) continue;
        const s = c.scratch[d.id], h = y - s[1], inHost = info.intrusion === d.host && info.intrusionDist === 0;
        const at = () => `seed ${seed} (${x}, ${y}, ${z}) h ${h.toFixed(1)} zone ${info.zone}`;
        const k = oreSlot(info.ore);
        if (k === nickelSlot) {
          nickel++;
          f.check(inHost && s[0] < 0.64 && h < 30 && [1, 2, 3].includes(info.zone) && (info.zone !== 1 || h < 4), at);
          // The pool lies on the real, lobed floor: 5 m below a massive-sulfide cell is outside the pluton.
          if (info.zone === 1) f.check(plutonE(g.intrusions[d.host] as Pluton, x, y - 5, z) >= 1, () => `${at()}: floor more than 5 m down`);
        } else if (k === crSlot) {
          chromium++;
          f.check(info.material === PERIDOTITE && info.zone === 5, at);
        } else if (k === pgmSlot) {
          pgm++;
          f.check(h > -60 && h < 0 && !inHost && info.zone === 4, at);
        }
      }
    }
    console.info(`nickel test planet: moon seed ${seed - 1}, ${nickel} nickel, ${chromium} chromium, ${pgm} platinum cells`);
    expect(f.list).toEqual([]);
    expect(hostSuite).toBe('pluton mafic');
    expect(nickel).toBeGreaterThan(0);
    expect(chromium).toBeGreaterThan(0);
    expect(pgm).toBeGreaterThan(0);
  });
});

interface NicuCount { where: string; nickel: number; pgm: number; iron: number; ironOutsideGabbro: number; gabbro: number }
let nicuCounts: NicuCount[] | null = null;
/** Every nicu on storm seeds 1 to 30 and moon seeds 1 to 16, on the production map size, every 2nd column. */
function nicuSurvey(): NicuCount[] {
  if (nicuCounts) return nicuCounts;
  nicuCounts = [];
  for (const [id, last] of [['storm', 30], ['moon', 16]] as const) {
    for (let seed = 1; seed <= last; seed++) {
      // The production map size, so the plutons are the ones the game builds (storm seed 8: 72 × 196 m).
      const { g, heights } = world(id, seed, undefined, 4000, 8, 500);
      for (const d of g.deposits.filter((k) => k.kind === 'nicu')) {
        const ni = slot(g, 'nickel'), pt = slot(g, 'pgm'), fe = slot(g, 'iron');
        const n: NicuCount = { where: `${id} seed ${seed}`, nickel: 0, pgm: 0, iron: 0, ironOutsideGabbro: 0, gabbro: 0 };
        const it = g.intrusions[d.host] as Pluton;
        for (const { info, x, y, z } of cells(g, heights, 2, near(d, d.reach))) {
          // Gabbro at the first magnetite layer's level (0.2 to 0.4 of the half-height above the centre), inside the
          // floor's inner 0.8 of the radius. On moons an old melt sheet can have replaced the gabbro there.
          const inner = ((x - it.x) / it.rx) ** 2 + ((z - it.z) / it.rz) ** 2 < 0.64;
          const level = (y - it.y) / it.ry;
          if (info.material === GABBRO && info.intrusion === d.host && inner && level > 0.2 && level < 0.4) n.gabbro++;
          if (info.deposit !== d.id || !info.ore) continue;
          const k = oreSlot(info.ore);
          if (k === ni) n.nickel++;
          else if (k === pt) n.pgm++;
          else if (k === fe) {
            n.iron++;
            if (info.material !== GABBRO || info.zone !== 6) n.ironOutsideGabbro++;
          }
        }
        nicuCounts.push(n);
      }
    }
  }
  return nicuCounts;
}

describe('magmatic nickel on every pluton', () => {
  it('writes nickel and platinum on every planned nicu, however small its pluton (dense sulfide pools at the floor centre)', () => {
    const list = nicuSurvey();
    console.info(`nickel on every pluton: ${list.length} nicu deposits on storm seeds 1 to 30 and moon seeds 1 to 16`);
    expect(list.length).toBeGreaterThan(10);
    expect(list.filter((n) => !n.nickel || !n.pgm).map((n) => `${n.where}: ${n.nickel} nickel, ${n.pgm} platinum cells`)).toEqual([]);
  }, 120_000);

  it('writes iron in magnetite layers in the upper gabbro of every nicu that has gabbro at the layer level, and nowhere else', () => {
    const list = nicuSurvey();
    expect(list.filter((n) => n.gabbro > 0 && !n.iron).map((n) => `${n.where}: no iron, with ${n.gabbro} gabbro cells at the layer level`)).toEqual([]);
    expect(list.filter((n) => n.ironOutsideGabbro).map((n) => `${n.where}: ${n.ironOutsideGabbro} iron cells outside the gabbro layers`)).toEqual([]);
    expect(list.some((n) => n.iron > 0)).toBe(true);
  }, 120_000);
});
