import type { CommodityId } from '../../data/resources';
import { fbm2, valueNoise2, valueNoise3 } from '../../world/noise';
import { evalCell, newCellInfo, newColumn, prepareColumn } from '../column';
import { plutonE, type Pluton } from '../intrusions';
import type { GeologyMeta } from '../model';
import type { HeightField } from '../../planetgen/heightField';
import { columnBoundaries } from '../stack';
import { foldAt } from '../structure';
import { ALTERED, GABBRO, GOSSAN, LEUCOGRANITE, LIMESTONE, PERIDOTITE, PHYLLIC, POTASSIC, PROPYLITIC, SKARN } from '../materials';
import { CARBONATE, NO_HALO, SCRATCH, isRock, putHalo, putOre, seedFrom } from './helpers';
import type { Deposit, DepositDraft, SystemModule } from './types';

/*
 * The magmatic systems (real-geology.md 6.3 and 6.4): each hangs on one pluton. Every shell and contact is
 * noise-shaped, so no ore body or halo is a sphere, a cylinder or a flat-topped slab: where the plan gives a hard
 * number (a radius, a height), noise pulls the boundary inside it.
 */

const pluton = (g: { intrusions: readonly unknown[] }, i: number) => g.intrusions[i] as Pluton;
/** Elliptical ρ² of a column from a pluton's vertical axis. */
const rho2 = (it: Pluton, x: number, z: number) => ((x - it.x) / it.rx) ** 2 + ((z - it.z) / it.rz) ** 2;

// ---------------------------------------------------------------- porphyry

/** Shell numbers (q) of the porphyry zones (real-geology.md, section 6.4). */
const Q = { ore: 1, moLo: 0.95, moHi: 1.25, gold: 0.6, phyllic: 2.6, propylitic: 6 } as const;
/** Vertical stretch of the shells: 2.5 times taller than wide. */
const STRETCH = 2.5;
/** 3D lobes on the shells, ±3% of q on a 90 m scale: the column warp alone would leave every vertical section a perfect ellipse. */
const LOBE = 0.06;
/** The smallest warp × lobe: the 250 m warp is 1 ± 15% (spec 6.4), the lobes 1 ± 3%. */
export const MIN_WARP = 0.85 * (1 - LOBE / 2);
const PORPHYRY_ORES: CommodityId[] = ['copper', 'molybdenum', 'gold'];
/** Gold noise cut: about 20% of the inner core (q < 0.6) holds gold (spec 6.4; measured 22% on giant seed 2). */
const GOLD_CUT = 0.65;

/** Shell number q of a cell, from the deposit and its column numbers (s[0] = ρ², s[1] = the 250 m warp, s[2] = the old water table). */
export function porphyryShell(d: Deposit, s: ArrayLike<number>, x: number, y: number, z: number): number {
  const dy = (y - d.y) / (STRETCH * d.size);
  return Math.sqrt(s[0] + dy * dy) * s[1] * (1 + LOBE * (valueNoise3(x / 90, y / 90, z / 90, d.seed + 3) - 0.5));
}

export const porphyry: SystemModule = {
  kind: 'porphyry', name: 'Porphyry copper',
  signs: 'Copper, molybdenum and gold in shells around the top of a granodiorite porphyry stock, wrapped in halos kilometres wide.',
  pathfinders: 'zinc, lead, silver and manganese in the outer halo; tellurium and bismuth; arsenic, antimony and mercury above',
  zones: [
    { name: 'potassic ore shell', meaning: 'The copper ore itself: pink potassic rock with copper sulfides.' },
    { name: 'molybdenum shell', meaning: 'Molybdenum just outside the copper: the copper shell is a little further in.' },
    { name: 'phyllic (pyrite) halo', meaning: 'Bleached rock full of pyrite. The ore is the inner edge of this zone.' },
    { name: 'propylitic halo', meaning: 'Green chlorite and epidote: the outer halo. The stock and its ore lie towards the centre of the ring.' },
    { name: 'leached cap (gossan)', meaning: 'Iron oxide left where water washed the copper down. Look below the old water table for a rich copper blanket.' },
    { name: 'supergene copper blanket', meaning: 'Copper washed down from above and redeposited at the old water table: the richest copper here.' },
  ],
  plan({ g, rand }) {
    const out: DepositDraft[] = [];
    for (let i = 0; i < g.intrusions.length; i++) {
      const it = g.intrusions[i];
      if (it.kind !== 'pluton' || it.suite !== 'arc') continue;
      const r = 0.8 * Math.min(it.rx, it.rz);
      out.push({
        // The reach is the halo's widest edge, 6R over the smallest warp (P32), so no halo is cut to a circle.
        kind: 'porphyry', x: it.x, z: it.z, reach: (Q.propylitic * r) / MIN_WARP + 8, host: i, y: it.y + it.ry - 0.5 * r, size: r,
        seed: it.seed + 17 + Math.floor(rand() * 1000), ores: [...PORPHYRY_ORES], data: [],
      });
    }
    return out;
  },
  column(d, g, c, s) {
    s[0] = ((c.x - d.x) ** 2 + (c.z - d.z) ** 2) / d.size ** 2;
    s[1] = 1 + 0.3 * (fbm2(c.x / 250, c.z / 250, d.seed, 3) - 0.5);
    // The old water table that leached the cap and laid the blanket rolled with the old ground, ±7.5 m: the gossan
    // base and the blanket are never one flat plane. Only the porphyry uses it; fluids and karst keep g.waterTable.
    s[2] = g.waterTable + 15 * (fbm2(c.x / 300, c.z / 300, d.seed + 11, 2) - 0.5);
    // Even at the shells' widest level the column is beyond the propylitic halo: nothing here.
    const reach = Q.propylitic / (s[1] * (1 - LOBE / 2));
    if (s[0] >= reach * reach) return false;
    // A gossan crops out: thin the regolith where the leached cap reaches the surface.
    if (g.params.water === 'ancient' && c.surface > s[2]) {
      const dy = (c.surface - d.y) / (STRETCH * d.size);
      if (Math.sqrt(s[0] + dy * dy) * s[1] * (1 - LOBE / 2) < Q.phyllic) c.regolith *= 0.3;
    }
    // Below the halo's lowest point in this column, nothing.
    return c.surface - (d.y - STRETCH * d.size * Math.sqrt(reach * reach - s[0]));
  },
  cell(d, g, c, y, out, s) {
    if (!isRock(out) || NO_HALO.has(out.material)) return;
    // An older skarn (its garnet and pyroxene rock and its marble front) keeps its own ore and zone.
    if (out.material === SKARN || (out.deposit >= 0 && g.deposits[out.deposit].kind === 'skarn')) return;
    const dy = (y - d.y) / (STRETCH * d.size);
    const q0 = Math.sqrt(s[0] + dy * dy) * s[1];
    const lo = q0 * (1 - LOBE / 2), hi = q0 * (1 + LOBE / 2);
    if (lo >= Q.propylitic) return;
    // The lobe noise moves q by at most ±3%: it is worked out only where that can change the zone (near the
    // phyllic or propylitic edge) or where q sets ore grades (inside the molybdenum shell). Elsewhere q0 gives
    // the same zone, which keeps the wide halo cheap.
    const exact = lo < Q.moHi || hi >= Q.propylitic || (lo < Q.phyllic && hi >= Q.phyllic);
    const q = exact ? q0 * (1 + LOBE * (valueNoise3(c.x / 90, y / 90, c.z / 90, d.seed + 3) - 0.5)) : q0;
    if (q >= Q.propylitic) return;
    const wet = g.params.water === 'ancient';
    // Limestone, marble and an older skarn keep their rock: skarn forms there instead of a halo (6.4, P13).
    const limestone = CARBONATE.has(out.material);
    if (wet && y > s[2] && q < Q.phyllic) {
      putHalo(out, d, GOSSAN, 5);
      out.ore = 0;
      out.deposit = d.id;
      out.zone = 5;
      return;
    }
    if (q >= Q.moHi) {
      if (!limestone) putHalo(out, d, q < Q.phyllic ? PHYLLIC : PROPYLITIC, q < Q.phyllic ? 3 : 4);
      return;
    }
    // Ore shells: grade noise only where there is ore.
    const n = valueNoise3(c.x / 14, y / 14, c.z / 14, d.seed + 5);
    if (q < Q.ore) {
      if (!limestone) putHalo(out, d, POTASSIC, 1);
      putOre(out, d, 0, 4 + 10 * Math.exp(-(((q - 0.75) / 0.3) ** 2)) * (0.7 + 0.6 * n), 1);
      if (q < Q.gold && valueNoise3(c.x / 9, y / 9, c.z / 9, d.seed + 9) > GOLD_CUT) putOre(out, d, 2, 3 + 5 * n, 1);
    } else if (!limestone) putHalo(out, d, PHYLLIC, 2);
    if (q >= Q.moLo) putOre(out, d, 1, 4 + 6 * n, 2);
    if (wet && y <= s[2] && y > s[2] - 12) putOre(out, d, 0, 12 + 3 * n, 6);
  },
  core: (d) => [d.x, d.y, d.z],
};

// ---------------------------------------------------------------- skarn

const SKARN_ORES: Record<string, CommodityId[]> = { mafic: ['iron'], arc: ['copper'], sType: ['tungsten', 'tin'] };
/** The lobes move a pluton's boundary by up to ±0.275 of its shape number e (intrusions.ts); 0.3 with a margin. */
const LOBE_E = 0.3;
/** Skarn and its marble front reach at most 98 m from the contact (the cell rule below). */
const SKARN_REACH = 98;

/**
 * A cheap first look: true where the pluton's lobed contact zone can meet limestone inside the volume. Samples
 * columns over the lobed footprint: in each, the span around the ellipsoid roof and floor that the lobes and the
 * skarn reach can cover (the whole span near the rim) against every limestone layer, folded to real heights and
 * clipped to the ground surface and the volume's bottom.
 */
function meetsLimestone(g: GeologyMeta, base: HeightField, it: Pluton): boolean {
  const bounds = new Float64Array(g.stack.length);
  const k = 1 + LOBE_E, contact = LOBE_E * it.ry + SKARN_REACH;
  for (let a = -6; a <= 6; a++)
    for (let b = -6; b <= 6; b++) {
      const r2 = (a * a + b * b) / 36;
      if (r2 > 1) continue;
      const x = it.x + (a * k * it.rx) / 6, z = it.z + (b * k * it.rz) / 6;
      if (x < 0 || z < 0 || x > base.size || z > base.size) continue;
      const e2 = r2 * k * k, h = it.ry * Math.sqrt(Math.max(0, 1 - e2)), rim = e2 > 0.7;
      const fold = foldAt(g.params, g.seed, x, z), surface = base.height(x, z);
      columnBoundaries(g.stack, g.datum, x, z, bounds);
      for (let li = 0; li < g.stack.length; li++) {
        if (g.stack[li].material !== LIMESTONE) continue;
        const top = Math.min((li === 0 ? g.datum : bounds[li - 1]) + fold, surface);
        const bottom = Math.max(bounds[li] + fold, g.grid.yBottom);
        if (top <= bottom) continue;
        const hits = (lo: number, hi: number) => lo < top && hi > bottom;
        if (rim ? hits(it.y - h - contact, it.y + h + contact) : hits(it.y + h - contact, it.y + h + contact) || hits(it.y - h - contact, it.y - h + contact)) return true;
      }
    }
  return false;
}

/**
 * True where the skarn deposit d would write at least one skarn cell with ore: runs the real cell test (the
 * column, the host rock, the nearest intrusion and the skarn rule itself) on 13 × 13 columns over the pluton's
 * lobed footprint, every cell down the spans its roof and floor contacts can reach. The planet has no deposits
 * yet, so evalCell gives the host rock and the intrusions only, as the skarn cell sees them.
 */
function skarnForms(g: GeologyMeta, base: HeightField, d: Deposit): boolean {
  const it = pluton(g, d.host);
  const c = newColumn(g), info = newCellInfo(), s = new Float64Array(SCRATCH);
  const { cell, yBottom } = g.grid;
  const k = 1 + LOBE_E, win = LOBE_E * it.ry + SKARN_REACH;
  for (let a = -6; a <= 6; a++)
    for (let b = -6; b <= 6; b++) {
      const r2 = (a * a + b * b) / 36;
      if (r2 > 1) continue;
      const x = it.x + (a * k * it.rx) / 6, z = it.z + (b * k * it.rz) / 6;
      if (x < 0 || z < 0 || x > base.size || z > base.size) continue;
      prepareColumn(g, base, x, z, c);
      const h = it.ry * Math.sqrt(Math.max(0, 1 - r2 * k * k));
      const top = Math.min(c.surface, it.y + h + win), bottom = Math.max(yBottom, it.y - h - win);
      for (let y = top - 0.5 * cell; y > bottom; y -= cell) {
        // The pluton's inside, between the two contact spans, cannot hold skarn.
        if (y < it.y + h - win && y > it.y - h + win) {
          y = it.y - h + win;
          continue;
        }
        evalCell(g, c, y, info);
        skarn.cell(d, g, c, y, info, s);
        if (info.material === SKARN && info.ore) return true;
      }
    }
  return false;
}

export const skarn: SystemModule = {
  kind: 'skarn', name: 'Skarn',
  signs: 'Garnet and pyroxene rock grown where a pluton\'s hot fluids met limestone, with iron, copper, tungsten or tin at the contact.',
  pathfinders: 'garnet and pyroxene; zinc and lead in the outer marble; bismuth and molybdenum with tungsten',
  zones: [
    { name: 'garnet skarn', meaning: 'The richest skarn, right against the pluton: follow the contact.' },
    { name: 'pyroxene skarn', meaning: 'Leaner skarn a little further out: the pluton and the rich garnet skarn are towards it.' },
    { name: 'marble front', meaning: 'Limestone baked to marble beyond the skarn: the skarn lies between here and the pluton.' },
  ],
  plan({ g, base, rand }) {
    if (!g.stack.some((l) => l.material === LIMESTONE)) return [];
    const out: DepositDraft[] = [];
    for (let i = 0; i < g.intrusions.length; i++) {
      const it = g.intrusions[i];
      if (it.kind !== 'pluton' || it.suite === 'cryo' || !meetsLimestone(g, base, it)) continue;
      const r = Math.max(it.rx, it.rz);
      const draft: DepositDraft = { kind: 'skarn', x: it.x, z: it.z, reach: r + 120, host: i, y: it.y, size: r, seed: seedFrom(rand), ores: [...SKARN_ORES[it.suite]], data: [] };
      // Only where skarn with ore really forms, so no palette slot is spent on a skarn that writes nothing.
      if (skarnForms(g, base, { ...draft, id: -1, slots: draft.ores.map((_, n) => n + 1) })) out.push(draft);
    }
    return out;
  },
  cell(d, g, c, y, out) {
    if (out.intrusion !== d.host || !(out.intrusionDist > 0) || out.intrusionDist >= 98) return;
    if ((out.material !== LIMESTONE && out.material !== ALTERED) || !isRock(out) || g.stack[out.layer]?.material !== LIMESTONE) return;
    const n = valueNoise3(c.x / 30, y / 30, c.z / 30, d.seed);
    const w = 8 + 40 * n + (out.faultDist < 30 ? 30 : 0);
    const t = out.intrusionDist;
    if (t >= w + 20) return;
    if (t >= w) {
      putHalo(out, d, ALTERED, 3);
      return;
    }
    const n2 = valueNoise3(c.x / 10, y / 10, c.z / 10, d.seed + 1);
    const k = d.ores.length > 1 && valueNoise3(c.x / 40, y / 40, c.z / 40, d.seed + 2) > 0.7 ? 1 : 0;
    putHalo(out, d, SKARN, t < 0.5 * w ? 1 : 2);
    putOre(out, d, k, t < 0.5 * w ? 7 + 8 * n2 : 3 + 4 * n2, t < 0.5 * w ? 1 : 2);
  },
  core: (d, g, x, y, z) => {
    // The nearest point of the host pluton's contact, seen from (x, y, z).
    const it = pluton(g, d.host);
    const dx = (x - it.x) / it.rx, dy = (y - it.y) / it.ry, dz = (z - it.z) / it.rz;
    const e = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    return [it.x + (x - it.x) / e, it.y + (y - it.y) / e, it.z + (z - it.z) / e];
  },
};

// ---------------------------------------------------------------- tin-tungsten granite

const GREISEN_ORES: CommodityId[] = ['tin', 'tungsten', 'lithium', 'uranium'];

export const greisen: SystemModule = {
  kind: 'greisen', name: 'Tin-tungsten granite',
  signs: 'A pale granite of melted crust whose last fluids bleached its roof to greisen and filled sheeted veins above it with tin and tungsten.',
  pathfinders: 'tin, tungsten, fluorine, boron and lithium; arsenic and bismuth in the veins',
  zones: [
    { name: 'greisen cupola', meaning: 'Bleached granite at the top of the pluton, with tin: the granite lies beneath.' },
    { name: 'sheeted veins', meaning: 'Tin and tungsten in parallel veins in the roof: follow their strike, and the granite top is below.' },
    { name: 'pegmatite dike', meaning: 'Coarse dikes with lithium, a few hundred metres out from the granite: it is towards the centre of their ring.' },
    { name: 'uranium on faults', meaning: 'Uranium where faults cross near the granite: follow the fault, and stay close to the pluton.' },
  ],
  plan({ g, rand }) {
    const out: DepositDraft[] = [];
    for (let i = 0; i < g.intrusions.length; i++) {
      const it = g.intrusions[i];
      if (it.kind !== 'pluton' || it.suite !== 'sType') continue;
      const r = Math.max(it.rx, it.rz);
      // data: vein strike and spacing.
      out.push({
        // The reach: pegmatite dike centres go out to r + 800 m, with half-lengths up to 300 m, plus a margin.
        kind: 'greisen', x: it.x, z: it.z, reach: r + 800 + 300 + 20, host: i, y: it.y + it.ry, size: r, seed: seedFrom(rand),
        ores: [...GREISEN_ORES], data: [rand() * Math.PI, 30 + 30 * rand()],
      });
    }
    return out;
  },
  column(d, g, c, s) {
    const it = pluton(g, d.host);
    const th = d.data[0], spacing = d.data[1];
    s[0] = rho2(it, c.x, c.z);
    s[1] = s[0] < 1 ? it.y + it.ry * Math.sqrt(1 - s[0]) : -1e9;
    // Across-strike position in vein spacings; the veins bow by up to ±8 m along strike.
    const along = -c.x * Math.sin(th) + c.z * Math.cos(th);
    s[2] = (c.x * Math.cos(th) + c.z * Math.sin(th) + 16 * (valueNoise2(along / 120, 0.5, d.seed + 6) - 0.5)) / spacing;
    s[3] = along;
    // Uranium needs the column within r + 150 m of the pluton centre.
    s[4] = Math.hypot(c.x - it.x, c.z - it.z) < d.size + 150 ? 1 : 0;
    // The roof-vein zone's ragged edge: at most ρ² 0.49, 200 m above the roof.
    const v = valueNoise2(c.x / 70, c.z / 70, d.seed + 7);
    s[5] = 0.49 * (0.75 + 0.25 * v);
    s[6] = 200 * (0.7 + 0.3 * v);
    // The cupola base: at most 60 m below the apex, ragged.
    s[7] = d.y - 60 * (0.6 + 0.4 * valueNoise2(c.x / 50, c.z / 50, d.seed + 8));
  },
  cell(d, g, c, y, out, s) {
    const host = out.intrusion === d.host;
    let nv = -1;
    const n = () => (nv >= 0 ? nv : (nv = valueNoise3(c.x / 20, y / 20, c.z / 20, d.seed)));
    if (host && out.intrusionDist === 0) {
      if (out.material === LEUCOGRANITE && y > s[7] && isRock(out)) {
        putHalo(out, d, PHYLLIC, 1);
        putOre(out, d, 0, 4 + 6 * n(), 1);
      }
    } else if (s[0] < s[5] && y - s[1] > 0 && y - s[1] < s[6] && out.intrusionDist > 0 && isRock(out)) {
      const spacing = d.data[1];
      // The veins dip and wander a few metres with height too.
      const ph = s[2] + (6 * (valueNoise2(y / 70, s[3] / 70, d.seed + 9) - 0.5)) / spacing;
      const dist = Math.abs((((ph % 1) + 1) % 1) - 0.5) * spacing;
      if (dist < 2) {
        const hw = 0.8 * Math.exp(0.6 * (2 * valueNoise3((s[2] * spacing) / 40, y / 40, 0.2, d.seed) - 1));
        const k = valueNoise3(c.x / 50, y / 50, c.z / 50, d.seed + 4) > 0.4 ? 1 : 0;
        putOre(out, d, k, (6 + 8 * n()) * Math.min(1, (2 * hw) / 4), 2);
      }
    }
    if (out.intrusionDist === 0 && out.intrusion >= 0 && isRock(out)) {
      const dk = g.intrusions[out.intrusion];
      if (dk.kind === 'dike' && dk.suite === 'sType') {
        // The dike belongs to the nearest S-type pluton only.
        let best = -1, bestD = Infinity;
        for (let i = 0; i < g.intrusions.length; i++) {
          const p = g.intrusions[i];
          if (p.kind !== 'pluton' || p.suite !== 'sType') continue;
          const dd = Math.hypot(dk.x - p.x, dk.z - p.z);
          if (dd < bestD) [best, bestD] = [i, dd];
        }
        const beyond = bestD - d.size;
        if (best === d.host && beyond >= 200 - 1e-6 && beyond <= 800 + 1e-6 && n() > 0.3) putOre(out, d, 2, 6 + 7 * n(), 3);
      }
    }
    if (s[4] && out.faultDist < 6 && isRock(out) && n() > 0.5) putOre(out, d, 3, 5 + 7 * n(), 4);
  },
  core: (d, g) => {
    const it = pluton(g, d.host);
    return [it.x, d.y, it.z];
  },
};

// ---------------------------------------------------------------- magmatic Ni-Cu-PGE

/**
 * Height of the pluton's real, lobed floor in a column at ρ² `s0`, by bisection between a height the lobes cannot
 * reach (ellipsoid e 1.3) and one they cannot leave (e 0.72): 8 steps, under a metre. Where even the column's
 * middle can be outside the lobed body, the ellipsoid floor stands in.
 */
function lobedFloor(it: Pluton, x: number, z: number, s0: number): number {
  let lo = it.y - it.ry * Math.sqrt(1.69 - s0);
  let hi = it.y - it.ry * Math.sqrt(Math.max(0, 0.5184 - s0));
  if (plutonE(it, x, hi, z) >= 1) return it.y - it.ry * Math.sqrt(Math.max(0, 1 - s0));
  for (let k = 0; k < 8; k++) {
    const mid = 0.5 * (lo + hi);
    if (plutonE(it, x, mid, z) < 1) hi = mid;
    else lo = mid;
  }
  return 0.5 * (lo + hi);
}

// Iron last, so its palette slot is the deposit's last cost.
const NICU_ORES: CommodityId[] = ['nickel', 'pgm', 'chromium', 'iron'];

export const nicu: SystemModule = {
  kind: 'nicu', name: 'Magmatic nickel-copper-platinum',
  signs: 'Sulfide liquid that sank through a dark mafic magma and pooled on its floor, with platinum metals, a chromite seam and magnetite layers.',
  pathfinders: 'nickel, copper, cobalt, sulfur; chromium and platinum metals in the peridotite; vanadium with the magnetite',
  zones: [
    { name: 'massive sulfide pool', meaning: 'The richest nickel, on the very floor of the pluton in its embayments: you are at the bottom.' },
    { name: 'net-textured sulfide', meaning: 'Rich nickel just above the floor: the massive pool is a few metres down.' },
    { name: 'disseminated sulfide', meaning: 'Lean nickel in the lowest 30 m of the pluton: dig down to the floor.' },
    { name: 'platinum veins', meaning: 'Platinum metals in veins in the rock below the pluton: the nickel pool is just above.' },
    { name: 'chromitite seam', meaning: 'A thin black seam of chromite in the peridotite: follow it sideways; it keeps one level.' },
    { name: 'magnetite layer', meaning: 'A dark layer of magnetite (iron ore) in the upper gabbro: follow it sideways; it keeps one level, and the nickel is far below at the floor.' },
  ],
  plan({ g, rand }) {
    const out: DepositDraft[] = [];
    for (let i = 0; i < g.intrusions.length; i++) {
      const it = g.intrusions[i];
      if (it.kind !== 'pluton' || it.suite !== 'mafic') continue;
      const r = Math.max(it.rx, it.rz);
      out.push({ kind: 'nicu', x: it.x, z: it.z, reach: 1.1 * r + 20, host: i, y: it.y - it.ry, size: r, seed: seedFrom(rand), ores: [...NICU_ORES], data: [] });
    }
    return out;
  },
  column(d, g, c, s) {
    const it = pluton(g, d.host);
    s[0] = rho2(it, c.x, c.z);
    if (s[0] >= 0.64) return false;
    s[1] = lobedFloor(it, c.x, c.z, s[0]);
    // Embayments in the floor, where the sulfide pools. Sulfide liquid is dense and runs down to the lowest part
    // of the floor, so the gate leans towards the floor's centre: every pluton has a central pool, and
    // embayments elsewhere where the noise is high.
    s[2] = fbm2(c.x / 150, c.z / 150, d.seed, 3) + 0.25 * (1 - s[0] / 0.64);
    // The seam's level here.
    s[3] = it.y - 0.6 * it.ry + 6 * (valueNoise2(c.x / 80, c.z / 80, d.seed + 7) - 0.5);
    // The magnetite layers' levels in the gabbro's upper half: one or two, each warped by up to ±6 m.
    s[4] = it.y + 0.3 * it.ry + 12 * (valueNoise2(c.x / 90, c.z / 90, d.seed + 11) - 0.5);
    s[5] = d.seed % 2 ? it.y + 0.55 * it.ry + 12 * (valueNoise2(c.x / 90, c.z / 90, d.seed + 12) - 0.5) : -1e9;
    // Nothing below the platinum veins, 60 m under the floor.
    return c.surface - (s[1] - 60);
  },
  cell(d, _g, c, y, out, s) {
    if (!isRock(out)) return;
    const h = y - s[1];
    if (out.intrusion === d.host && out.intrusionDist === 0) {
      if (s[2] > 0.55 && h < 30) {
        const n = valueNoise3(c.x / 15, y / 15, c.z / 15, d.seed);
        if (h < 4) putOre(out, d, 0, 10 + 5 * n, 1);
        else if (h < 12) putOre(out, d, 0, 5 + 4 * n, 2);
        else putOre(out, d, 0, 2 + 2 * n, 3);
      }
      // The seam is at most 2 m either side of its level, and pinches and swells.
      if (out.material === PERIDOTITE && Math.abs(y - s[3]) < 2 * (0.5 + 0.5 * valueNoise2(c.x / 40, c.z / 40, d.seed + 8))) {
        putOre(out, d, 2, 8 + 5 * valueNoise3(c.x / 15, y / 15, c.z / 15, d.seed), 5);
      }
      // Magnetite layers: at most 3 m either side of their level, pinching and swelling.
      if (out.material === GABBRO && Math.min(Math.abs(y - s[4]), Math.abs(y - s[5])) < 3 * (0.5 + 0.5 * valueNoise2(c.x / 45, c.z / 45, d.seed + 13))) {
        putOre(out, d, 3, 5 + 5 * valueNoise3(c.x / 15, y / 15, c.z / 15, d.seed + 14), 6);
      }
    } else if (h > -60 && h < 0 && s[2] > 0.5 && Math.abs(valueNoise3(c.x / 25, y / 25, c.z / 25, d.seed + 3) - 0.5) < 0.03) {
      putOre(out, d, 1, 6 + 8 * valueNoise3(c.x / 15, y / 15, c.z / 15, d.seed), 4);
    }
  },
  core: (d) => [d.x, d.y, d.z],
};

export const magmaticSystems: SystemModule[] = [porphyry, skarn, greisen, nicu];
