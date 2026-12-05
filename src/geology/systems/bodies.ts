import { fbm2, valueNoise2, valueNoise3 } from '../../world/noise';
import { IMPACT_MELT, KIMBERLITE } from '../materials';
import { clamp01, isRock, putHalo, putOre, seedFrom } from './helpers';
import type { DepositDraft, SystemModule } from './types';

/*
 * Bodies of their own rock (real-geology.md 6.3): an impact melt sheet pooled in an old basin, and kimberlite
 * pipes. Each replaces the rock it fills, and with it any older ore. Their edges are noise-shaped: the basin's
 * margin wanders, the sheet's top and base undulate, and the pipes' walls are ragged, inside the plan's numbers.
 */

// ---------------------------------------------------------------- impact melt sheet

/** Metres over which the sheet thins to nothing at the basin's margin. */
const MARGIN = 600;
/** The basin's margin wanders up to this many metres either way, so it is not a circle. */
const WANDER = 300;
/**
 * Embayment depth, m, beyond which the floor holds platinum-metal veins. As in the nickel system and in real melt
 * sheets (Sudbury), the sulfide and its platinum metals collect in footwall embayments, not under the whole sheet:
 * the veins lie under the same embayments as the nickel pools.
 */
export const PGE_EMBAYMENT = 8;

export const meltSheet: SystemModule = {
  kind: 'meltSheet', name: 'Impact melt sheet',
  signs: 'A sheet of rock melted by a giant impact that pooled in its basin, with impactor nickel at its base and glass in its chilled top.',
  pathfinders: 'nickel, cobalt, iridium and platinum metals from the impactor; shocked quartz in the floor rock',
  zones: [
    { name: 'basal nickel pool', meaning: 'Nickel at the base of the melt sheet, in its embayments: you are at the bottom of the sheet.' },
    { name: 'platinum veins', meaning: 'Platinum metals in veins in the floor rock under an embayment of the sheet: the sheet and its nickel pools are just above.' },
    { name: 'chilled glassy top', meaning: 'Moon glass in the top of the melt sheet, which cooled too fast to crystallise: the sheet continues below.' },
    { name: 'melt rock', meaning: 'Dark rock melted by an impact: nickel pools at its base, glass at its top.' },
  ],
  plan({ g, size, surfaceMin, rand }) {
    const p = g.params;
    if (p.composition !== 'rocky' || p.water !== 'none' || p.impacts < 0.6 || p.age < 3) return [];
    const rb = 6000 + 9000 * rand(), a = 2 * Math.PI * rand();
    // The basin's centre lies off the planet, so its margin crosses the window.
    const r = rb - (500 + 2500 * rand());
    const y = surfaceMin - (20 + 60 * rand());
    const t0 = 80 + 70 * rand();
    const d: DepositDraft = {
      kind: 'meltSheet', x: size / 2 + r * Math.cos(a), z: size / 2 + r * Math.sin(a), reach: 0, host: -1, y, size: t0,
      seed: seedFrom(rand), ores: ['nickel', 'pgm', 'moonglass'], data: [rb, t0],
    };
    return [d];
  },
  column(d, g, c, s) {
    const rb = d.data[0], t0 = d.data[1];
    const dist0 = Math.hypot(c.x - d.x, c.z - d.z);
    if (dist0 - WANDER >= rb) return false;
    const dist = dist0 + 2 * WANDER * (fbm2(c.x / 900, c.z / 900, d.seed + 2, 3) - 0.5);
    const edge = clamp01((rb - dist) / MARGIN);
    s[0] = t0 * edge;
    if (s[0] <= 0) return false;
    s[1] = d.y + 10 * (fbm2(c.x / 400, c.z / 400, d.seed, 3) - 0.5);
    // The embayments thin with the sheet, so it ends at the margin without a step.
    s[2] = 50 * Math.max(0, fbm2(c.x / 300, c.z / 300, d.seed + 1, 3) - 0.5) * edge;
    s[3] = s[1] - s[0] - s[2];
    // The deepest real height whose restored height can reach the platinum veins 40 m under the base:
    // faults drop the hanging wall (restored height is y − fold + drop − lift).
    // Without an embayment there are no platinum veins, and nothing below the base.
    let drop = 0;
    for (let k = 0; k < c.faults.count; k++) drop += g.faults[c.faults.index[k]].throw;
    return c.surface - (s[3] - (s[2] > PGE_EMBAYMENT ? 40 : 0) + c.fold - drop - Math.abs(c.lift)) + 1;
  },
  cell(d, _g, c, y, out, s) {
    if (s[0] <= 0 || !isRock(out)) return;
    const yr = out.yr;
    if (yr >= s[1] || yr <= s[3] - 40) return;
    if (yr > s[3]) {
      // The melt replaced the rock and any older ore in it.
      out.ore = 0;
      putHalo(out, d, IMPACT_MELT, 4);
      if (yr - s[3] < 6 && s[2] > PGE_EMBAYMENT) putOre(out, d, 0, 6 + 8 * valueNoise3(c.x / 12, y / 12, c.z / 12, d.seed + 5), 1);
      if (s[1] - yr < 6) {
        const n2 = valueNoise3(c.x / 9, y / 9, c.z / 9, d.seed + 4);
        if (n2 > 0.55) putOre(out, d, 2, 5 + 18 * (n2 - 0.55), 3);
      }
    } else if (s[2] > PGE_EMBAYMENT && Math.abs(valueNoise3(c.x / 25, y / 25, c.z / 25, d.seed + 3) - 0.5) < 0.03) {
      putOre(out, d, 1, 5 + 7 * valueNoise3(c.x / 12, y / 12, c.z / 12, d.seed + 5), 2);
    }
  },
  // The sheet's base, where the nickel pools, under the point.
  core: (d, _g, x, _y, z) => [x, d.y - d.size, z],
};

// ---------------------------------------------------------------- kimberlite pipes

/** Pipe walls at 83°: the radius shrinks 0.123 m per metre down, to a 25 m root. */
const TAPER = 0.123, ROOT = 25;
/** The walls are ragged inwards by up to 8% of the radius, on a 35 m scale down the pipe. */
const RAGGED = 0.08;

/** The pipe's radius at height y, before its ragged walls. */
export const pipeRadius = (r0: number, top: number, y: number) => Math.max(ROOT, r0 - (top - y) * TAPER);

export const kimberlite: SystemModule = {
  kind: 'kimberlite', name: 'Kimberlite pipe',
  signs: 'A carrot-shaped pipe of mantle rock that punched up from deep under an old continental root, carrying diamonds.',
  pathfinders: 'garnet, chrome diopside and ilmenite indicator minerals in the soil around the pipe',
  zones: [
    { name: 'blue ground (diatreme)', meaning: 'Fresh kimberlite in the pipe: diamonds are sparse and scattered through it, all the way down.' },
    { name: 'yellow ground', meaning: 'Weathered kimberlite at the top of the pipe: the pipe goes straight down from here and narrows.' },
  ],
  plan({ g, size, surfaceMax, rand }) {
    const p = g.params;
    if (p.composition !== 'rocky' || p.volcanism < 0.4 || p.age < 1.8) return [];
    const margin = 300, out: DepositDraft[] = [];
    const n = 1 + Math.floor(3 * rand());
    for (let i = 0; i < n; i++) {
      let x = 0, z = 0, ok = false;
      for (let t = 0; t < 10 && !ok; t++) {
        x = margin + rand() * (size - 2 * margin);
        z = margin + rand() * (size - 2 * margin);
        ok = out.every((o) => Math.hypot(o.x - x, o.z - z) >= 800);
      }
      if (!ok) continue;
      const r0 = 80 + 140 * rand(), richness = 0.3 + 0.9 * rand();
      out.push({
        kind: 'kimberlite', x, z, reach: 1.15 * r0 + 10, host: -1, y: surfaceMax, size: r0, seed: seedFrom(rand),
        ores: ['corediamond'], data: [r0, richness],
      });
    }
    return out;
  },
  column(d, _g, c, s) {
    const r0 = d.data[0];
    s[0] = Math.hypot(c.x - d.x, c.z - d.z) / (1 + 0.24 * (valueNoise2(c.x / 60, c.z / 60, d.seed) - 0.5));
    if (s[0] >= r0) return false;
    // Below the height where the tapering walls pass this column, nothing; inside the root, all the way down.
    if (s[0] < ROOT) return undefined;
    return c.surface - (d.y - (r0 - s[0]) / TAPER) + 1;
  },
  cell(d, _g, c, y, out, s) {
    if (!isRock(out)) return;
    const r = pipeRadius(d.data[0], d.y, y);
    if (s[0] >= r) return;
    // Ragged walls: worked out only near the wall, where they can move it past this column.
    if (s[0] >= r * (1 - RAGGED) && s[0] >= r * (1 - RAGGED * valueNoise2(y / 35, 0.5, d.seed + 1))) return;
    const zone = out.depth < 30 ? 2 : 1;
    // The pipe replaced the rock and any older ore in it.
    out.ore = 0;
    putHalo(out, d, KIMBERLITE, zone);
    const v = valueNoise3(c.x / 10, y / 10, c.z / 10, d.seed);
    if (v > 0.82) putOre(out, d, 0, (3 + 60 * (v - 0.82)) * d.data[1], zone);
  },
  core: (d, _g, _x, y, _z) => [d.x, y, d.z],
};

export const bodySystems: SystemModule[] = [meltSheet, kimberlite];
