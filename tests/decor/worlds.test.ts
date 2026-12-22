import { describe, expect, it } from 'vitest';
import type { PlanetTypeId } from '../../src/data/planetTypes';
import { TUNING as T } from '../../src/data/tuning';
import type { RockSite } from '../../src/decor/density';
import { KIND } from '../../src/decor/kinds';
import { BIG, SMALL, scatterSquare, type DecorWorld, type Pass } from '../../src/decor/scatter';
import { H, KIND_AT, LIFT, SIZE, STRIDE, X, Z } from '../../src/decor/shape';
import { fillColumn, newCellInfo, newColumn } from '../../src/geology/column';
import { generateParts } from '../../src/planetgen/generate';
import { WORLD_LOOKS } from '../../src/render/presets';
import { SurfaceSampler } from '../../src/render/surfaceSampler';

// The retune's targets (surface decor design, 3), sampled from the real scatter on a generated planet of each world.

const made = new Map<string, DecorWorld>();
/** A planet's decor world as the scene builds it (rockSite), the ground's material read from columns made on demand. */
function worldOf(seed: number, typeId: PlanetTypeId): DecorWorld {
  const key = `${typeId}-${seed}`, have = made.get(key);
  if (have) return have;
  const w = makeWorld(seed, typeId);
  made.set(key, w);
  return w;
}
function makeWorld(seed: number, typeId: PlanetTypeId): DecorWorld {
  const p = generateParts(seed, typeId, { depth: 30 });
  const g = p.geology, c = newColumn(g), info = newCellInfo(), f = p.heights;
  const sampler = new SurfaceSampler({
    grid: g.grid,
    column: (ci, ck, out) => { fillColumn(g, f, ci, ck, c, info, out, p.talus); return true; },
  });
  const tmp = { material: 0, under: 0 };
  const site = (x: number, z: number): RockSite => {
    const height = f.height(x, z);
    const dx = (f.height(x + 1, z) - f.height(x - 1, z)) / 2, dz = (f.height(x, z + 1) - f.height(x, z - 1)) / 2;
    sampler.sample(x, height, z, tmp);
    return { material: tmp.material, under: tmp.under, slope: (Math.atan(Math.hypot(dx, dz)) * 180) / Math.PI, height };
  };
  return {
    seed, typeId, size: f.size, style: WORLD_LOOKS[typeId].rocks, site, height: (x, z) => f.height(x, z),
    landforms: g.landforms, deposits: g.deposits, palette: g.commodities, pads: p.landingAreas,
  };
}

interface Piece { x: number; z: number; size: number; tall: number; kind: number }
/** Every piece of the passes whose middle is within r of (x, z). */
function disc(w: DecorWorld, x: number, z: number, r: number, passes: readonly Pass[] = [BIG, SMALL]): Piece[] {
  const S = T.decor.square, out: Piece[] = [];
  for (let si = Math.floor((x - r) / S); si <= Math.floor((x + r) / S); si++) for (let sk = Math.floor((z - r) / S); sk <= Math.floor((z + r) / S); sk++) {
    if (si < 0 || sk < 0 || si * S >= w.size || sk * S >= w.size) continue;
    for (const pass of passes) {
      const a = scatterSquare(w, si, sk, pass);
      for (let o = 0; o < a.length; o += STRIDE) {
        if (Math.hypot(a[o + X] - x, a[o + Z] - z) > r) continue;
        out.push({ x: a[o + X], z: a[o + Z], size: a[o + SIZE], tall: a[o + H] + a[o + LIFT], kind: a[o + KIND_AT] });
      }
    }
  }
  return out;
}

/** Spots on open ground 150 to 300 m from the landing areas, at least 100 m past every pad's edge. */
function spots(w: DecorWorld, n: number): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (let i = 0; out.length < n && i < 400; i++) {
    const p = w.pads[i % w.pads.length], ang = i * 2.399, d = 150 + ((i * 37) % 150);
    const x = p.x + Math.cos(ang) * d, z = p.z + Math.sin(ang) * d;
    if (x < 200 || z < 200 || x > w.size - 200 || z > w.size - 200) continue;
    if (w.pads.some((q) => Math.hypot(q.x - x, q.z - z) < q.radius + 100)) continue;
    out.push({ x, z });
  }
  return out;
}

/** The kinds each world is given (design, 2). Moon ice lies on wide crater floors only, so it is looked for near any spot. */
const GIVEN: Record<PlanetTypeId, number[]> = {
  moon: [KIND.rock, KIND.meteorite, KIND.geode, KIND.glass],
  storm: [KIND.rock, KIND.meteorite, KIND.pillar, KIND.pillarCap, KIND.concretion],
  giant: [KIND.rock, KIND.meteorite, KIND.geode, KIND.basalt, KIND.vent, KIND.sulfur],
  ice: [KIND.rock, KIND.meteorite, KIND.geode, KIND.iceBoulder, KIND.iceSpike, KIND.stainedIce, KIND.vent],
  asteroid: [KIND.rock, KIND.meteorite, KIND.geode, KIND.glass],
};
const SOMEWHERE: Partial<Record<PlanetTypeId, number[]>> = { moon: [KIND.iceBoulder] };

describe('decor on each world (surface decor design, 3)', () => {
  for (const t of ['moon', 'storm', 'giant', 'ice', 'asteroid'] as const) it(`${t}: big pieces, enough knee-high ones, every kind near, within budget`, () => {
    const w = worldOf(11, t), at = spots(w, 6);
    expect(at.length).toBe(6);
    // 40 m discs: on average at least 2 pieces taller than 1 m and 25 of 0.3 m tall or more.
    let tall = 0, knee = 0, all = 0;
    for (const s of at) {
      const ps = disc(w, s.x, s.z, 40);
      all += ps.length;
      tall += ps.filter((p) => p.tall > 1).length;
      knee += ps.filter((p) => p.tall >= 0.3).length;
    }
    expect(tall / at.length).toBeGreaterThanOrEqual(2);
    expect(knee / at.length).toBeGreaterThanOrEqual(25);
    // Every kind the world is given within 150 m of a typical spot: of 2 of 3 spots or more (the rarer ones: of any).
    // A lava bomb is a volcano's rock (mountain decor design, 3).
    const seen: Set<number>[] = at.slice(0, 3).map((s) => new Set(disc(w, s.x, s.z, 150).map((p) => (p.kind === KIND.bomb ? KIND.rock : p.kind))));
    for (const k of GIVEN[t]) expect(seen.filter((s) => s.has(k)).length, `${t}: kind ${k}`).toBeGreaterThanOrEqual(2);
    for (const k of SOMEWHERE[t] ?? []) expect(seen.some((s) => s.has(k)), `${t}: kind ${k} somewhere`).toBe(true);
    // The drawing budget (design, 12) at the first spot on high quality: the small pass within the near ring, the big
    // pass from 0.6 m within the middle ring and from 1.5 m to the rock range (300 m), each with a chunk of slack.
    const s = at[0], R = T.decor.rings, slack = 32;
    const drawn = disc(w, s.x, s.z, R.near + slack, [SMALL]).length
      + disc(w, s.x, s.z, R.mid + slack, [BIG]).filter((p) => p.size >= R.midMin).length
      + disc(w, s.x, s.z, 300 + slack, [BIG]).filter((p) => p.size >= R.farMin).length;
    expect(drawn).toBeLessThanOrEqual(t === 'asteroid' ? 80000 : 30000);
    const game = disc(w, s.x, s.z, T.decor.game.player).length;
    console.log(`${t}: 40 m discs ${Math.round(all / at.length)} pieces, ${(knee / at.length).toFixed(1)} of 0.3 m tall or more, `
      + `${(tall / at.length).toFixed(1)} over 1 m; 48 m round you ${game}; drawn ${drawn}; kinds near ${[...seen[0]].sort((a, b) => a - b).join(',')}`);
  });

  // The real game's worlds, sampled as the density check does: 40 m discs 150 m from the first landing area, each way.
  const REAL: [PlanetTypeId, number][] = [['moon', 1001], ['storm', 1002], ['asteroid', 1003], ['giant', 1004], ['ice', 1005]];
  for (const [t, seed] of REAL) it(`${t} ${seed}: at least 2 pieces over 1 m in every 40 m disc near the first pad`, () => {
    const w = worldOf(seed, t), p = w.pads[0], counts: number[] = [];
    for (const [dx, dz] of [[150, 0], [0, 150], [-150, 0], [0, -150], [120, 0], [0, 120], [-120, 0], [0, -120]]) {
      counts.push(disc(w, p.x + dx, p.z + dz, 40).filter((q) => q.tall > 1).length);
    }
    console.log(`${t} ${seed}: over 1 m per disc ${counts.join(', ')}`);
    // The first four are the 150 m spots (each must hold 2); the 120 m ones lie partly in the pad's clear ring and only count toward the average.
    for (const n of counts.slice(0, 4)) expect(n, `${t}: ${counts.join(',')}`).toBeGreaterThanOrEqual(2);
    expect(counts.reduce((a, b) => a + b, 0) / counts.length).toBeGreaterThanOrEqual(t === 'moon' ? 5 : 3);
  });

  for (const t of ['giant', 'ice'] as const) it(`${t}: vents away from the pads, one or more per 300 × 300 m`, () => {
    const w = worldOf(11, t), S = T.decor.square;
    // 1.2 km × 1.2 km round the middle, leaving out squares within 150 m of a landing area (and so its own 2 vents).
    let vents = 0, area = 0;
    for (let si = 70; si < 130; si++) for (let sk = 70; sk < 130; sk++) {
      const cx = (si + 0.5) * S, cz = (sk + 0.5) * S;
      if (w.pads.some((p) => Math.hypot(p.x - cx, p.z - cz) < 150)) continue;
      area += S * S;
      const a = scatterSquare(w, si, sk, BIG);
      for (let o = 0; o < a.length; o += STRIDE) if (a[o + KIND_AT] === KIND.vent) vents++;
    }
    console.log(`${t}: ${vents} vents over ${(area / 1e6).toFixed(2)} km² off the pads`);
    expect(vents / (area / (300 * 300))).toBeGreaterThanOrEqual(1);
  });
});
