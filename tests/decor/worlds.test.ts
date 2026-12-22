import { describe, expect, it } from 'vitest';
import type { PlanetTypeId } from '../../src/data/planetTypes';
import { TALUS } from '../../src/geology/materials';
import { TUNING as T } from '../../src/data/tuning';
import type { RockSite } from '../../src/decor/density';
import { KIND } from '../../src/decor/kinds';
import { BIG, SMALL, scatterSquare, type DecorWorld, type Pass } from '../../src/decor/scatter';
import { H, KIND_AT, LIFT, R, SIZE, STRIDE, X, Y, Z } from '../../src/decor/shape';
import { BLOCK, ANGULAR, FIN, RIB, ROUNDED, SLABS, themeOf } from '../../src/decor/themes';
import { familyAt, insideByRegistry, mountainsNear } from '../../src/decor/mountain';
import { faultFoot, faultTrace } from '../../src/landforms/tectonic';
import type { Landform } from '../../src/landforms/types';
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

interface Piece { x: number; z: number; y: number; r: number; size: number; tall: number; kind: number; theme: number }
/** Every piece of the passes whose middle is within r of (x, z); `looks` false for the plain look. */
function disc(w: DecorWorld, x: number, z: number, r: number, passes: readonly Pass[] = [BIG, SMALL], looks = true): Piece[] {
  const S = T.decor.square, out: Piece[] = [];
  for (let si = Math.floor((x - r) / S); si <= Math.floor((x + r) / S); si++) for (let sk = Math.floor((z - r) / S); sk <= Math.floor((z + r) / S); sk++) {
    if (si < 0 || sk < 0 || si * S >= w.size || sk * S >= w.size) continue;
    for (const pass of passes) {
      const a = scatterSquare(w, si, sk, pass, looks);
      for (let o = 0; o < a.length; o += STRIDE) {
        if (Math.hypot(a[o + X] - x, a[o + Z] - z) > r) continue;
        out.push({ x: a[o + X], z: a[o + Z], y: a[o + Y], r: a[o + R], size: a[o + SIZE], tall: a[o + H] + a[o + LIFT], kind: a[o + KIND_AT], theme: themeOf(a, o) });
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

/** The first of the giant's seeds with a volcano and a ridge whose middle is clear of every volcano and caldera. */
function giantMountains(): { w: DecorWorld; volcano: Landform; ridge: Landform } {
  for (const seed of [11, 1004]) {
    const w = worldOf(seed, 'giant'), volcano = w.landforms.find((l) => l.id === 'volcano');
    const ridge = w.landforms.find((l) => l.id === 'ridges'
      && !w.landforms.some((v) => (v.id === 'volcano' || v.id === 'caldera') && Math.hypot(v.x - l.x, v.z - l.z) < v.radius));
    if (volcano && ridge) return { w, volcano, ridge };
  }
  throw new Error('no giant with a volcano and a clear ridge');
}

/** Pieces of the squares within `n` squares of a landform's middle, filtered to ground the landform holds or its talus. */
function onLandform(w: DecorWorld, l: Landform, n: number, keep: (p: Piece, w: DecorWorld) => boolean): Piece[] {
  return disc(w, l.x, l.z, n * T.decor.square).filter((p) => keep(p, w));
}
const inLandform = (l: Landform) => (p: Piece): boolean => insideByRegistry(l, p.x, p.z);
const onTalus = (p: Piece, w: DecorWorld): boolean => w.site(p.x, p.z).material === TALUS;

describe('mountain decor on generated worlds (mountain decor design, 3, 5 and 7)', () => {
  it('giant: lava bombs on a volcano, crags on a ridge', () => {
    const { w, volcano: v, ridge } = giantMountains();
    // Halfway from the volcano's middle toward the planet's.
    const d = Math.hypot(w.size / 2 - v.x, w.size / 2 - v.z) || 1, k = Math.min(1, (0.5 * v.radius) / d);
    const on = disc(w, v.x + (w.size / 2 - v.x) * k, v.z + (w.size / 2 - v.z) * k, 40);
    const bombs = on.filter((p) => p.kind === KIND.bomb).length, rocks = on.filter((p) => p.kind === KIND.rock).length;
    const volcanoCrags = on.filter((p) => p.kind === KIND.crag).length;
    expect(bombs).toBeGreaterThan(20);
    expect(bombs).toBeGreaterThan(rocks);
    expect(volcanoCrags).toBe(0);
    const ridgeBig = disc(w, ridge.x, ridge.z, 60, [BIG]);
    const crags = ridgeBig.filter((p) => p.kind === KIND.crag);
    expect(crags.length).toBeGreaterThanOrEqual(1);
    expect(crags.every((p) => p.theme === FIN || p.theme === RIB)).toBe(true);
    console.log(`giant: ${bombs} lava bombs, ${rocks} rocks and ${volcanoCrags} crags on the volcano's flank; ${crags.length} crags within 60 m of a ridge's middle`);
  });

  it('every pick shows on generated planets: slabs, talus blocks, cap blocks, perched boulders, scree off the landforms', () => {
    const log: string[] = [];
    let capTotal = 0, perched = 0;
    // Layered: a plateau (giant 1002) and mesas (storm 11): slabs on the landform; blocks fallen at a fault cliff's foot; cap blocks on a crest.
    for (const [seed, t, id] of [[1002, 'giant', 'plateau'], [1002, 'storm', 'mesas']] as const) {
      const w = worldOf(seed, t), l = w.landforms.find((q) => q.id === id)!;
      const on = onLandform(w, l, 8, inLandform(l)), slabs = on.filter((p) => p.kind === KIND.rock && p.theme === SLABS).length;
      expect(slabs, `${t} ${id}: slabs`).toBeGreaterThanOrEqual(1);
      // Cap blocks: crags of blocks off the talus, looked for round up to ten edge cells of any such landform (ground of 20 degrees or more).
      let caps = 0;
      for (const q of w.landforms.filter((o) => o.id === id)) {
        let n = 0;
        for (let x = q.x - q.radius; x < q.x + q.radius && n < 10; x += 15) for (let z = q.z - q.radius; z < q.z + q.radius && n < 10; z += 15) {
          if (x < 40 || z < 40 || x > w.size - 40 || z > w.size - 40 || !insideByRegistry(q, x, z)) continue;
          const s0 = w.site(x, z);
          if (s0.slope < 20 || s0.material === TALUS) continue;
          n++;
          caps += disc(w, x, z, 15, [BIG]).filter((p) => p.kind === KIND.crag && p.theme === BLOCK && !onTalus(p, w)).length;
        }
      }
      capTotal += caps;
      log.push(`${t} ${id}: ${slabs} slabs, ${caps} cap blocks`);
    }
    // Talus under a layered mountain (a plateau, a mesa): fallen blocks and angular boulders; cap blocks on its crest. (Fault cliffs
    // here are 3 to 43 m high and almost never have talus at their foot, so the cliffs' own foot is not looked for.)
    let blocks = 0, talusBoulders = 0, talusCells = 0;
    for (const [seed, t, id] of [[1002, 'giant', 'plateau'], [1002, 'storm', 'mesas']] as const) {
      const w = worldOf(seed, t);
      for (const l of w.landforms.filter((q) => q.id === id)) {
        const at: { x: number; z: number }[] = [];
        for (let x = l.x - l.radius; x < l.x + l.radius && at.length < 8; x += 15) for (let z = l.z - l.radius; z < l.z + l.radius && at.length < 8; z += 15) {
          if (x < 40 || z < 40 || x > w.size - 40 || z > w.size - 40 || !insideByRegistry(l, x, z)) continue;
          if (w.site(x, z).material === TALUS) at.push({ x, z });
        }
        talusCells += at.length;
        for (const q of at) {
          const talus = disc(w, q.x, q.z, 15, [BIG]).filter((p) => onTalus(p, w));
          blocks += talus.filter((p) => p.kind === KIND.crag && p.theme === BLOCK).length;
          talusBoulders += talus.filter((p) => p.kind === KIND.rock && p.theme === ANGULAR && p.size >= 1).length;
        }
      }
    }
    expect(talusCells, 'talus spots under layered mountains').toBeGreaterThanOrEqual(4);
    expect(blocks, 'fallen blocks on layered talus').toBeGreaterThanOrEqual(1);
    expect(talusBoulders, 'angular talus boulders').toBeGreaterThanOrEqual(1);
    log.push(`layered talus (${talusCells} spots of 15 m): ${blocks} fallen blocks, ${talusBoulders} angular boulders`);
    expect(capTotal, 'cap blocks on layered edges').toBeGreaterThanOrEqual(1);
    // Perched boulders: big rounded rocks on the giant's ridges, none on the plain look.
    const { w: gw, ridge } = giantMountains();
    const crestAt = (x: number, z: number): boolean => {
      const P = T.decor.mountain.probe, h = gw.height;
      return h(x, z) - (h(x + P, z) + h(x - P, z) + h(x, z + P) + h(x, z - P)) / 4 > T.decor.mountain.crest;
    };
    let offCrest = 0, plainCrest = 0, plainOff = 0;
    const roundedBig = (p: Piece): boolean => p.kind === KIND.rock && p.theme === ROUNDED && p.size >= T.decor.mountain.perch;
    for (const l of gw.landforms.filter((q) => q.id === 'ridges')) {
      for (const p of disc(gw, l.x, l.z, 120, [BIG]).filter((q) => roundedBig(q) && insideByRegistry(l, q.x, q.z))) crestAt(p.x, p.z) ? perched++ : offCrest++;
      for (const p of disc(gw, l.x, l.z, 120, [BIG], false).filter((q) => roundedBig(q) && insideByRegistry(l, q.x, q.z))) crestAt(p.x, p.z) ? plainCrest++ : plainOff++;
    }
    expect(perched, 'perched boulders on ridge crests').toBeGreaterThanOrEqual(1);
    // Off the crest the ridge's boulders are angular, so far fewer are rounded than on the plain look.
    expect(offCrest / Math.max(1, plainOff)).toBeLessThan(0.5);
    log.push(`giant ridges: ${perched} rounded boulders of 1.5 m or more on crests, ${offCrest} off them (plain look: ${plainCrest} on, ${plainOff} off)`);
    // Scree on steep ground that is no listed landform: a moon crater's wall.
    const mw = worldOf(1002, 'moon');
    let angular = 0, rocks = 0, plainAngular = 0, plainRocks = 0, steepCrags = 0, spotsUsed = 0;
    for (const c of mw.landforms.filter((q) => q.id === 'crater' && q.radius >= 30).slice(0, 80)) {
      if (spotsUsed >= 3) break;
      for (let a = 0; a < 8 && spotsUsed < 3; a++) {
        const x = c.x + Math.cos(a * 0.785) * c.radius * 0.9, z = c.z + Math.sin(a * 0.785) * c.radius * 0.9;
        if (x < 60 || z < 60 || x > mw.size - 60 || z > mw.size - 60 || mw.site(x, z).slope < 30) continue;
        spotsUsed++;
        const steep = (p: Piece) => mw.site(p.x, p.z).slope >= T.decor.mountain.steep;
        const looks = disc(mw, x, z, 25).filter(steep), plain = disc(mw, x, z, 25, [BIG, SMALL], false).filter(steep);
        const r1 = looks.filter((p) => p.kind === KIND.rock), r0 = plain.filter((p) => p.kind === KIND.rock);
        rocks += r1.length; angular += r1.filter((p) => p.theme === ANGULAR).length;
        plainRocks += r0.length; plainAngular += r0.filter((p) => p.theme === ANGULAR).length;
        steepCrags += looks.filter((p) => p.kind === KIND.crag).length;
      }
    }
    expect(spotsUsed, 'steep crater wall spots').toBeGreaterThanOrEqual(1);
    expect(rocks).toBeGreaterThan(20);
    expect(angular / rocks).toBeGreaterThan(0.95);
    expect(angular / rocks).toBeGreaterThan(plainAngular / Math.max(1, plainRocks) + 0.2);
    expect(steepCrags).toBeGreaterThanOrEqual(1);
    log.push(`moon crater walls (${spotsUsed} spots): ${angular}/${rocks} steep rocks angular (plain look ${plainAngular}/${plainRocks}), ${steepCrags} crags`);
    console.log(log.join('\n'));
  });

  it('no crag stands more than 1.5 radii above its foot on any world', () => {
    let n = 0;
    for (const [seed, t, id] of [[11, 'giant', 'ridges'], [1002, 'giant', 'plateau'], [11, 'storm', 'faultCliff'], [11, 'ice', 'doubleRidge']] as const) {
      const w = worldOf(seed, t), l = w.landforms.find((q) => q.id === id)!;
      for (const p of disc(w, l.x, l.z, 100, [BIG])) {
        if (p.kind !== KIND.crag) continue;
        n++;
        expect(w.height(p.x, p.z) - p.y, `${t} ${id}`).toBeLessThanOrEqual(1.5 * p.r + 1e-3);
      }
    }
    expect(n).toBeGreaterThan(5);
    console.log(`${n} crags checked for burial`);
  });

  it('giant: about as many pieces as the plain look at typical spots', () => {
    const w = worldOf(11, 'giant'), at = spots(w, 6);
    let now = 0, plain = 0;
    for (const s of at) {
      now += disc(w, s.x, s.z, 40).length;
      plain += disc(w, s.x, s.z, 40, [BIG, SMALL], false).length;
    }
    console.log(`giant: ${now} pieces in six 40 m discs with mountain looks, ${plain} without`);
    expect(now / plain).toBeGreaterThan(0.85);
    expect(now / plain).toBeLessThan(1.15);
  });

  it('fallen blocks lie at the foot of generated fault cliffs, 5 m out on the dropped side (user pick)', () => {
    for (const [seed, type] of [[11, 'storm'], [11, 'giant'], [1002, 'storm'], [1002, 'giant']] as const) {
      const w = worldOf(seed, type);
      let blocks = 0, points = 0;
      for (const l of w.landforms) {
        if (l.id !== 'faultCliff') continue;
        const tr = faultTrace(l), off = l.data[5] / 2 + 5, c = Math.cos(l.data[2]), s = Math.sin(l.data[2]);
        // The dropped side is +v: (−sin, cos) of the strike.
        for (let i = 0; i < tr.length; i += 8) {
          const x = tr[i] - s * off, z = tr[i + 1] + c * off;
          if (!(Math.abs(faultFoot(l, x, z) - 5) < 0.5) || x < 0 || z < 0 || x >= w.size || z >= w.size) continue;
          points++;
          blocks += disc(w, x, z, T.decor.mountain.cliffFoot, [BIG]).filter((p) => p.kind === KIND.crag && p.theme === BLOCK).length;
        }
      }
      console.log(`${type} ${seed}: ${blocks} fallen blocks within 15 m of ${points} points 5 m out from fault cliffs`);
      expect(points).toBeGreaterThan(0);
      expect(blocks).toBeGreaterThanOrEqual(2);
    }
  });

  it('giant: the scatter costs little more on mountain ground', () => {
    const { w, ridge } = giantMountains(), S = T.decor.square, i0 = Math.floor(ridge.x / S) - 3, k0 = Math.floor(ridge.z / S) - 3;
    const ms = (looks: boolean): number => {
      const t0 = performance.now();
      for (let i = i0; i < i0 + 6; i++) for (let k = k0; k < k0 + 6; k++) {
        scatterSquare(w, i, k, BIG, looks);
        scatterSquare(w, i, k, SMALL, looks);
      }
      return (performance.now() - t0) / 36;
    };
    // Warm both paths, then alternate plain and mountain for 7 rounds and compare the medians.
    ms(false);
    ms(true);
    const plains: number[] = [], mountains: number[] = [];
    for (let r = 0; r < 7; r++) {
      plains.push(ms(false));
      mountains.push(ms(true));
    }
    const median = (v: number[]): number => v.slice().sort((p, q) => p - q)[v.length >> 1];
    const plain = median(plains), mountain = median(mountains);
    console.log(`giant: a square ${plain.toFixed(2)} ms plain, ${mountain.toFixed(2)} ms with mountain looks (${(mountain / plain).toFixed(2)}x, medians of 7)`);
    expect(mountain).toBeLessThanOrEqual(plain * 1.5 + 0.05);
  });
});
