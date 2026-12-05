import type { CommodityId } from '../../data/resources';
import { fbm2, valueNoise3 } from '../../world/noise';
import type { ColumnContext } from '../column';
import type { GeologyMeta } from '../model';
import { GOSSAN, PHYLLIC, VEIN_QUARTZ } from '../materials';
import { segmentFrame, traceDistance, traceOffset, type FaultSegment } from '../structure';
import { NO_HALO, clamp01, isRock, putHalo, putOre, seedFrom, ss } from './helpers';
import type { Deposit, DepositDraft, SystemModule } from './types';

/*
 * The vein systems (real-geology.md 6.5): a vein lies on its host fault segment's surface, so it bends with the
 * fault's trace, dips with it and ends at its tip line. Its thickness pinches and swells on a 40 m scale and swells
 * again at releasing bends, so no vein is a flat slab and no halo has a straight edge.
 */

/**
 * Per column, for a vein on fault segment d.host: s[0] the segment's slot in c.faults (−1 if absent),
 * s[1] dilation (1 to 2.5, from bends that open under the fault's strike-slip part), s[2] u along the segment.
 */
export function veinColumn(d: Deposit, g: GeologyMeta, c: ColumnContext, s: Float64Array): void {
  s[0] = -1;
  for (let k = 0; k < c.faults.count; k++)
    if (c.faults.index[k] === d.host) {
      const f = g.faults[d.host], u = c.faults.u[k];
      const slope = (traceOffset(f, u + 8) - traceOffset(f, u - 8)) / 16;
      s[0] = k;
      s[1] = 1 + 1.5 * clamp01((f.sense * slope) / 0.06);
      s[2] = u;
      return;
    }
}

/** Vein half-thickness at (u, y), m: w0 × tip-line taper × pinch and swell × dilation. */
export function veinHalf(d: Deposit, g: GeologyMeta, u: number, y: number, dilation: number): number {
  const f = g.faults[d.host];
  const e = 1 - (u / f.half) ** 2 - ((y - f.refY) / f.halfHeight) ** 2;
  if (e <= 0) return 0;
  return d.size * Math.sqrt(e) * Math.exp(0.7 * (2 * valueNoise3(u / 40, y / 40, 0.3, d.seed) - 1)) * dilation;
}

/** Ore shoot factor, 1 to 6: pipes in the vein plane plunging at data[0], data[1] metres wide. */
export function shootFactor(d: Deposit, g: GeologyMeta, u: number, y: number): number {
  const f = g.faults[d.host], phi = d.data[0];
  const across = u * Math.sin(phi) - (y - f.refY) * Math.cos(phi);
  return 1 + 5 * ss(0.62, 0.75, fbm2(across / d.data[1], 0.5, d.seed + 3, 2));
}

/** The largest dilation veinColumn gives, and the largest pinch-and-swell factor, e^0.7. */
const MAX_DILATION = 2.5;
const MAX_PINCH = Math.exp(0.7);
/** Cells shallower than this hold no vein: the top 8 m is weathered out. */
const MIN_DEPTH = 8;
/**
 * Metres added above and below the planning-time volume when sizing the reach: landforms and the relief refit
 * move the final surface after the deposits are planned (planetgen/generate.ts rebuilds the grid).
 */
const SLACK = 150;

/** The thickest the vein can be in a column, from its tip-line taper there (1 − uu) and its dilation. */
const hwMax = (d: { size: number }, tip: number, dilation: number) => d.size * Math.sqrt(Math.max(0, tip)) * MAX_PINCH * dilation;
const orogenicHalo = (hw: number) => 6 * hw + 12;
/** The epithermal clay halo before it widens upwards: 5 × w + 15 m. */
const epithermalHalo = (hw: number) => 5 * hw + 15;
const widen = (rel: number) => 1 + Math.max(0, rel) / 100;

/**
 * Reach of a vein deposit centred on its segment (preflight P24): along strike the segment's half length; across,
 * the trace's bends (two octaves of noise stand at most about 1.9 × bend off the middle line), how far the dipping
 * surface moves across the volume's height inside the tip line, and the widest halo.
 */
export function veinReach(f: FaultSegment, g: GeologyMeta, halo: number): number {
  const rise = Math.max(Math.abs(f.refY - (g.grid.yTop + SLACK)), Math.abs(f.refY - (g.grid.yBottom - SLACK)));
  return Math.hypot(f.half, 2 * f.bend + Math.min(f.halfHeight, rise) / Math.tan(f.dip) + halo);
}

/** The deposit's host segment's slot in the column's fault terms, −1 where the column is beyond its tips. */
export function slotOf(d: Deposit, c: ColumnContext): number {
  for (let k = 0; k < c.faults.count; k++) if (c.faults.index[k] === d.host) return k;
  return -1;
}

/**
 * The column's depth floor for a vein whose halo reaches at most `halo` metres from the fault surface, or false
 * where the vein and its halo miss the column: the surface lies within `halo` of a column only over a band of
 * heights (it dips), and the vein only exists inside the tip line and below MIN_DEPTH.
 */
export function veinFloor(g: GeologyMeta, c: ColumnContext, k: number, f: FaultSegment, halo: number, minDepth = MIN_DEPTH): number | false {
  const tip = 1 - c.faults.uu[k];
  if (tip <= 0) return false;
  const hh = f.halfHeight * Math.sqrt(tip), s0 = c.faults.s0[k], ds = c.faults.ds[k];
  const lo = Math.max(f.refY - hh, (-halo - s0) / ds, g.grid.yBottom);
  const hi = Math.min(f.refY + hh, (halo - s0) / ds, c.surface - minDepth);
  if (lo >= hi) return false;
  return c.surface - lo + 1;
}

/**
 * The nearest point of the vein, seen from (x, y, z): at the same height, moved across the segment to its surface.
 * In the segment frame the point's v becomes v − s / sin(dip), s being the square distance to the surface
 * (positive in the hanging wall), which is the surface's own v at that height (preflight P29).
 */
export function veinCore(f: FaultSegment, x: number, y: number, z: number): [number, number, number] {
  const [u0] = segmentFrame(f, x, z);
  const u = Math.max(-f.half, Math.min(f.half, u0));
  const v = traceOffset(f, u) + (f.refY - y) / Math.tan(f.dip);
  const cs = Math.cos(f.strike), sn = Math.sin(f.strike);
  return [f.x + cs * u - sn * v, y, f.z + sn * u + cs * v];
}

/** Plunge (30 to 70°) and width (20 to 200 m) of a vein's ore shoots. */
const shootData = (rand: () => number) => [((30 + 40 * rand()) * Math.PI) / 180, 20 + 180 * rand()];

// ---------------------------------------------------------------- orogenic gold

export const orogenic: SystemModule = {
  kind: 'orogenic', name: 'Orogenic gold',
  signs: 'Gold in quartz veins along second-order faults beside a crustal-scale fault, laid by hot fluids from deep in the crust; richest in plunging shoots.',
  pathfinders: 'arsenic, tungsten, antimony, tellurium, boron, bismuth; low base metals',
  zones: [
    { name: 'gold-quartz vein', meaning: 'Gold in the vein itself: follow it along the fault, and down its dip.' },
    { name: 'ore shoot', meaning: 'A rich pipe in the vein that plunges down its plane: follow the plunge, not the strike.' },
    { name: 'sericite-carbonate halo', meaning: 'Bleached, altered rock beside a gold vein: the vein is a few metres away, on the fault.' },
    { name: 'gossan', meaning: 'Rusty iron oxide where water weathered the vein near the surface: the vein runs beneath, along the fault.' },
  ],
  plan({ g, rand }) {
    const p = g.params;
    if (p.composition !== 'rocky' || p.tectonics < 0.4 || p.age < 2) return [];
    const first = g.faults.filter((f) => f.order === 1);
    if (!first.length) return [];
    const out: DepositDraft[] = [];
    for (let i = 0; i < g.faults.length && out.length < 4; i++) {
      const f = g.faults[i];
      if (f.order !== 2 || !first.some((o) => traceDistance(o, f.x, f.z) <= 1500)) continue;
      const size = 0.6 + 1.9 * rand() ** 2;
      out.push({
        kind: 'orogenic', x: f.x, z: f.z, reach: veinReach(f, g, orogenicHalo(hwMax({ size }, 1, MAX_DILATION))), host: i, y: f.refY, size,
        seed: seedFrom(rand), ores: ['gold'], data: shootData(rand),
      });
    }
    return out;
  },
  column(d, g, c, s) {
    const k = slotOf(d, c);
    if (k < 0) return false;
    const f = g.faults[d.host], tip = 1 - c.faults.uu[k];
    // Reject on the widest halo any dilation allows before working out the bends' dilation (two trace samples).
    if (veinFloor(g, c, k, f, orogenicHalo(hwMax(d, tip, MAX_DILATION))) === false) return false;
    veinColumn(d, g, c, s);
    // s[3]: the widest halo in this column, the cut below which no cell needs the pinch-and-swell noise.
    s[3] = orogenicHalo(hwMax(d, tip, s[1]));
    return veinFloor(g, c, k, f, s[3]);
  },
  cell(d, g, c, y, out, s) {
    const k = s[0];
    if (k < 0 || out.depth < MIN_DEPTH) return;
    const dist = Math.abs(c.faults.s0[k] + y * c.faults.ds[k]);
    if (dist >= s[3] || !isRock(out) || NO_HALO.has(out.material)) return;
    const hw = veinHalf(d, g, s[2], y, s[1]);
    if (hw <= 0) return;
    const gossan = g.params.water === 'ancient' && out.depth < 30;
    if (dist < 2) {
      // The cell holds the vein. Thinner than the cell, the vein shares it with bleached wall rock.
      const sh = shootFactor(d, g, s[2], y), zone = sh > 2 ? 2 : 1;
      putHalo(out, d, hw >= 2 ? VEIN_QUARTZ : gossan ? GOSSAN : PHYLLIC, zone);
      const n = valueNoise3(c.x / 10, y / 10, c.z / 10, d.seed + 1);
      putOre(out, d, 0, (2 + 2 * n) * sh * s[1] * Math.min(1, (2 * hw) / 4), zone);
    } else if (dist < orogenicHalo(hw)) {
      putHalo(out, d, gossan ? GOSSAN : PHYLLIC, gossan ? 4 : 3);
    }
  },
  core: (d, g, x, y, z) => veinCore(g.faults[d.host], x, y, z),
};

// ---------------------------------------------------------------- epithermal gold-silver

const EPITHERMAL_ORES: CommodityId[] = ['gold', 'silver', 'sulfur'];

export const epithermal: SystemModule = {
  kind: 'epithermal', name: 'Epithermal gold-silver',
  signs: 'Gold and silver in veins where shallow volcanic hot water boiled as it rose along faults, under a bleached clay cap with native sulfur.',
  pathfinders: 'arsenic, antimony, mercury, thallium, selenium above; zinc, lead, copper below',
  zones: [
    { name: 'boiling-level gold', meaning: 'Gold in a band at the old boiling level: it rises and falls gently with the old water table, within about 30 m of one height.' },
    { name: 'silver below', meaning: 'Silver 50 to 160 m below the boiling level: the gold band is above you.' },
    { name: 'barren chalcedony', meaning: 'Glassy quartz vein with no metal: too high or too deep. Gold lies at the boiling level, which stays within about 30 m of one height.' },
    { name: 'clay halo', meaning: 'Bleached clay around the veins, widening upwards: the vein is on the fault, closer below.' },
    { name: 'native sulfur', meaning: 'Sulfur in the clay cap near the surface: the gold band lies far below, along the faults.' },
  ],
  plan({ g, size, surfaceMin, rand }) {
    const p = g.params;
    if (p.composition !== 'rocky' || p.volcanism < 0.4 || p.age > 2.5 || !g.faults.length) return [];
    const arc = g.intrusions.find((it) => it.kind === 'pluton' && it.suite === 'arc');
    const cx = arc && arc.kind === 'pluton' ? arc.x : size / 2, cz = arc && arc.kind === 'pluton' ? arc.z : size / 2;
    const hosts = g.faults
      .map((f, i) => ({ i, dist: traceDistance(f, cx, cz) }))
      .sort((a, b) => a.dist - b.dist || a.i - b.i)
      .slice(0, 3);
    // One mean boiling level for all; each column rolls it with the old water table (boilingLevel).
    const yBoil = surfaceMin - (100 + 150 * rand());
    return hosts.map(({ i }): DepositDraft => {
      const f = g.faults[i], w0 = 1 + 3 * rand();
      const halo = epithermalHalo(hwMax({ size: w0 }, 1, MAX_DILATION)) * widen(g.grid.yTop + SLACK - (yBoil - 30)); // the rolling level dips up to 30 m
      return {
        kind: 'epithermal', x: f.x, z: f.z, reach: veinReach(f, g, halo), host: i, y: yBoil, size: w0,
        seed: seedFrom(rand), ores: [...EPITHERMAL_ORES], data: shootData(rand),
      };
    });
  },
  column(d, g, c, s) {
    const k = slotOf(d, c);
    if (k < 0) return false;
    // s[4]: the boiling level here, which follows the rolling old water table rather than one flat plane.
    s[4] = boilingLevel(d, c.x, c.z);
    const f = g.faults[d.host], tip = 1 - c.faults.uu[k], up = widen(c.surface - s[4]);
    if (veinFloor(g, c, k, f, epithermalHalo(hwMax(d, tip, MAX_DILATION)) * up) === false) return false;
    veinColumn(d, g, c, s);
    // s[3]: the halo's widest base width here; a cell's own bound is s[3] widened for its height.
    s[3] = epithermalHalo(hwMax(d, tip, s[1]));
    return veinFloor(g, c, k, f, s[3] * up);
  },
  cell(d, g, c, y, out, s) {
    const k = s[0];
    if (k < 0 || out.depth < MIN_DEPTH) return;
    const rel = y - s[4], up = widen(rel);
    const dist = Math.abs(c.faults.s0[k] + y * c.faults.ds[k]);
    if (dist >= s[3] * up || !isRock(out) || NO_HALO.has(out.material)) return;
    const hw = veinHalf(d, g, s[2], y, s[1]);
    if (hw <= 0) return;
    let nv = -1;
    const n = () => (nv >= 0 ? nv : (nv = valueNoise3(c.x / 10, y / 10, c.z / 10, d.seed + 1)));
    if (dist < 2) {
      const zone = Math.abs(rel) < 50 ? 1 : rel > -160 && rel < -50 ? 2 : 3;
      putHalo(out, d, hw >= 2 ? VEIN_QUARTZ : PHYLLIC, zone);
      if (zone === 3) return;
      const sh = shootFactor(d, g, s[2], y), fill = Math.min(1, (2 * hw) / 4);
      if (zone === 1) putOre(out, d, 0, (3 + 3 * n()) * sh * fill, 1);
      else putOre(out, d, 1, (3 + 4 * n()) * fill * (sh > 2 ? 1.5 : 1), 2);
    } else if (dist < epithermalHalo(hw) * up) {
      putHalo(out, d, PHYLLIC, 4);
      if (out.depth < 40 && rel > 0 && valueNoise3(c.x / 12, y / 12, c.z / 12, d.seed + 6) > 0.5) putOre(out, d, 2, 4 + 6 * n(), 5);
    }
  },
  // The vein at the boiling level, where the gold is.
  core: (d, g, x, _y, z) => veinCore(g.faults[d.host], x, boilingLevel(d, x, z), z),
};

export const veinSystems: SystemModule[] = [orogenic, epithermal];

/** The old boiling level at (x, z): the deposit's mean level, rolling up to 30 m either way over about 400 m. */
export function boilingLevel(d: Deposit, x: number, z: number): number {
  return d.y + 60 * (fbm2(x / 400, z / 400, d.seed + 21, 2) - 0.5);
}
