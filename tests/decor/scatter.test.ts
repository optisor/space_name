import { describe, expect, it } from 'vitest';
import type { PlanetTypeId } from '../../src/data/planetTypes';
import { TUNING as T } from '../../src/data/tuning';
import { KIND } from '../../src/decor/kinds';
import { BIG, SMALL, SMALL_BASE, scatterSquare, type DecorWorld, type Pass } from '../../src/decor/scatter';
import { GROUP, H, KIND_AT, LIFT, SHAPE, R, SIZE, STRIDE, X, Y, YAW, Z, volumeOf } from '../../src/decor/shape';
import { GeoOut, LOOKS, genPiece } from '../../src/decor/gen';
import { pieceSeed } from '../../src/decor/themes';
import { ANGULAR, BLOCK, CINDER, FIN, RIB, ROUNDED, SLABS } from '../../src/decor/themes';
import { BASALT, ICE, REGOLITH, SANDSTONE, TALUS } from '../../src/geology/materials';
import { landformModule, registerLandform } from '../../src/landforms';
import type { Landform } from '../../src/landforms/types';
import { WORLD_LOOKS } from '../../src/render/presets';

const flat = (typeId: PlanetTypeId, material = REGOLITH, over: Partial<DecorWorld> = {}): DecorWorld => ({
  seed: 7, typeId, size: 4000, style: WORLD_LOOKS[typeId].rocks, site: () => ({ material, slope: 0, height: 0 }),
  height: () => 0, landforms: [], deposits: [], palette: [], pads: [], ...over,
});
const kinds = (a: Float32Array): number[] => Array.from({ length: a.length / STRIDE }, (_, i) => a[i * STRIDE + KIND_AT]);
/** Every piece of both passes over n × n squares from square (i0, k0). */
function area(w: DecorWorld, n: number, i0 = 50, k0 = 50): Float32Array[] {
  const out: Float32Array[] = [];
  for (let i = i0; i < i0 + n; i++) for (let k = k0; k < k0 + n; k++) out.push(scatterSquare(w, i, k, BIG), scatterSquare(w, i, k, SMALL));
  return out;
}

/** A world on a plane falling along +x at `deg` degrees (the moon by default, no landforms). */
const slope = (deg: number, typeId: PlanetTypeId = 'moon', material = REGOLITH, over: Partial<DecorWorld> = {}): DecorWorld => {
  const t = Math.tan((deg * Math.PI) / 180);
  return flat(typeId, material, { site: (x) => ({ material, slope: deg, height: -t * x }), height: (x) => -t * x, ...over });
};
/** Every piece of one pass over n x n squares from square (i0, i0), a row of STRIDE numbers each. */
function rows(w: DecorWorld, pass: Pass, looks = true, i0 = 50, n = 5): number[][] {
  const out: number[][] = [];
  for (let i = i0; i < i0 + n; i++) for (let k = i0; k < i0 + n; k++) {
    const a = scatterSquare(w, i, k, pass, looks);
    for (let o = 0; o < a.length; o += STRIDE) out.push(Array.from(a.subarray(o, o + STRIDE)));
  }
  return out;
}
const themeIn = (p: number[]): number => Math.floor(p[SHAPE] / 2) & 3;

describe('scatterSquare (surface decor design, 1 to 3)', () => {
  it('gives the same pieces for the same square and pass, and other pieces for the other pass', () => {
    const w = flat('storm');
    expect(scatterSquare(w, 60, 61, BIG)).toEqual(scatterSquare(w, 60, 61, BIG));
    expect(scatterSquare(w, 60, 61, SMALL)).not.toEqual(scatterSquare(w, 60, 61, BIG));
  });

  it('keeps every rock in its square, and each pass under 2048 pieces', () => {
    const w = flat('asteroid');
    for (const pass of [BIG, SMALL] as const) {
      const a = scatterSquare(w, 70, 80, pass);
      expect(a.length / STRIDE).toBeLessThan(SMALL_BASE);
      for (let o = 0; o < a.length; o += STRIDE) {
        if (a[o + KIND_AT] !== KIND.rock) continue;
        expect(a[o + X]).toBeGreaterThanOrEqual(1400);
        expect(a[o + X]).toBeLessThan(1420);
        expect(a[o + Z]).toBeGreaterThanOrEqual(1600);
        expect(a[o + Z]).toBeLessThan(1620);
      }
    }
  });

  it('puts the open-ground multiplier on the storm world\'s rocks of 1 m and more (22 × 3 a hectare), plus its boulders', () => {
    const w = flat('storm');
    let n = 0;
    for (const a of area(w, 25)) for (let o = 0; o < a.length; o += STRIDE) if (a[o + KIND_AT] === KIND.rock && a[o + SIZE] >= 1) n++;
    // 25 × 25 squares of 400 m² are 25 ha.
    const want = 22 * 3 + T.decor.boulders.storm;
    expect(n / 25).toBeGreaterThan(want * 0.85);
    expect(n / 25).toBeLessThan(want * 1.15);
  });

  it('sets boulders on the ground: of 1 m to the largest, buried less than rocks, more on rough ground', () => {
    const count = (slope: number) => {
      let n = 0;
      for (const a of area(flat('moon', REGOLITH, { site: () => ({ material: REGOLITH, slope, height: 0 }) }), 10)) {
        for (let o = 0; o < a.length; o += STRIDE) if (a[o + KIND_AT] === KIND.rock && a[o + H] + a[o + LIFT] > 1) n++;
      }
      return n;
    };
    // 10 × 10 squares are 4 ha: at least 2 pieces over 1 m tall in a 40 m disc (0.5 ha) is 16 here.
    expect(count(0)).toBeGreaterThan(16);
    expect(count(35)).toBeGreaterThan(count(0) * 1.8);
  });

  it('clips a pass at 2048 pieces, so ids never reach the other pass or the next square', () => {
    const D = T.decor as unknown as { cap: number; more: { asteroid: { plain: number } } }, was = [D.cap, D.more.asteroid.plain];
    try {
      D.cap = 1000;
      D.more.asteroid.plain = 60;
      for (const pass of [BIG, SMALL] as const) expect(scatterSquare(flat('asteroid'), 70, 80, pass).length / STRIDE).toBe(SMALL_BASE);
    } finally {
      [D.cap, D.more.asteroid.plain] = was;
    }
  });

  it('keeps the densest real squares well under the clip', () => {
    // A fresh crater's rim on the ice moon at the ceiling, with a chaos field over it, and the asteroid anywhere.
    const crater = { id: 'crater', x: 1010, z: 1010, radius: 60, data: [40, 0, 0.05] } as never;
    const chaos = { id: 'chaos', x: 1010, z: 1010, radius: 200, data: [] } as never;
    const ice = flat('ice', ICE, { landforms: [crater, chaos], site: () => ({ material: ICE, slope: 25, height: 0 }) });
    let most = 0;
    for (const w of [ice, flat('asteroid')]) for (let i = 48; i < 54; i++) for (const pass of [BIG, SMALL] as const) {
      most = Math.max(most, scatterSquare(w, i, 50, pass).length / STRIDE);
    }
    console.log(`densest square pass: ${most} pieces`);
    expect(most).toBeGreaterThan(100);
    expect(most).toBeLessThan(SMALL_BASE / 4);
  });

  it('holds the asteroid\'s rubble to the ceiling of 0.6 pieces a square metre', () => {
    const w = flat('asteroid');
    let n = 0;
    for (const a of area(w, 10)) n += a.length / STRIDE;
    expect(n / (100 * 400)).toBeGreaterThan(T.decor.cap * 0.9);
    expect(n / (100 * 400)).toBeLessThan(T.decor.cap * 1.1);
  });

  it('makes the small pass from minSize to the split and the big pass from the split', () => {
    const w = flat('storm');
    for (const a of area(w, 4).filter((_, i) => i % 2 === 1)) for (let o = 0; o < a.length; o += STRIDE) {
      if (a[o + KIND_AT] !== KIND.rock) continue;
      expect(a[o + SIZE]).toBeGreaterThanOrEqual(T.decor.minSize - 1e-6);
      expect(a[o + SIZE]).toBeLessThanOrEqual(T.decor.split + 1e-6);
    }
    for (const a of area(w, 4).filter((_, i) => i % 2 === 0)) for (let o = 0; o < a.length; o += STRIDE) {
      if (a[o + KIND_AT] === KIND.rock) expect(a[o + SIZE]).toBeGreaterThanOrEqual(T.decor.split - 1e-6);
    }
  });

  it('puts each kind only on its worlds', () => {
    const on = (w: DecorWorld) => new Set(area(w, 12).flatMap(kinds));
    expect(on(flat('storm', SANDSTONE, { site: () => ({ material: SANDSTONE, slope: 20, height: 0 }) })).has(KIND.pillar)).toBe(true);
    for (const t of ['moon', 'giant', 'ice', 'asteroid'] as const) expect(on(flat(t)).has(KIND.pillar)).toBe(false);
    expect(on(flat('storm', SANDSTONE)).has(KIND.geode)).toBe(false);
    expect(on(flat('moon')).has(KIND.vent)).toBe(false);
    expect(on(flat('giant', BASALT)).has(KIND.basalt)).toBe(true);
    expect(on(flat('ice', ICE)).has(KIND.iceBoulder)).toBe(true);
  });

  it('makes concretions only where the palette holds storm pearl or iron', () => {
    const none = new Set(area(flat('storm', SANDSTONE), 8).flatMap(kinds));
    const some = new Set(area(flat('storm', SANDSTONE, { palette: ['stormpearl'] }), 8).flatMap(kinds));
    expect(none.has(KIND.concretion)).toBe(false);
    expect(some.has(KIND.concretion)).toBe(true);
  });

  it('keeps a wind pillar\'s stem and cap in one group, the cap lifted onto the stem', () => {
    const w = flat('storm', SANDSTONE, { site: () => ({ material: SANDSTONE, slope: 20, height: 0 }) });
    const a = area(w, 12).find((s) => kinds(s).includes(KIND.pillarCap))!;
    const ks = kinds(a), cap = ks.indexOf(KIND.pillarCap), stem = cap - 1;
    expect(ks[stem]).toBe(KIND.pillar);
    expect(a[cap * STRIDE + GROUP]).toBe(stem);
    expect(a[stem * STRIDE + GROUP]).toBe(stem);
    expect(a[cap * STRIDE + LIFT]).toBeGreaterThan(2);
  });

  it('keeps landing pads bare to their radius plus padClear', () => {
    const pad = { x: 1010, z: 1010, radius: 8 };
    const w = flat('asteroid', REGOLITH, { pads: [pad] });
    for (const a of area(w, 2, 50, 50)) for (let o = 0; o < a.length; o += STRIDE) {
      expect(Math.hypot(a[o + X] - pad.x, a[o + Z] - pad.z)).toBeGreaterThan(pad.radius + T.decor.padClear);
    }
  });

  it('puts two vents 40 to 130 m from each landing area on the giant, none on the moon', () => {
    const pad = { x: 2000, z: 2000, radius: 6 };
    const vents = (t: PlanetTypeId) => {
      const out: number[] = [];
      for (let i = 93; i < 107; i++) for (let k = 93; k < 107; k++) {
        const a = scatterSquare(flat(t, REGOLITH, { pads: [pad] }), i, k, BIG);
        for (let o = 0; o < a.length; o += STRIDE) {
          const d = Math.hypot(a[o + X] - pad.x, a[o + Z] - pad.z);
          if (a[o + KIND_AT] === KIND.vent && d >= 40 && d <= 130) out.push(d);
        }
      }
      return out;
    };
    expect(vents('giant').length).toBeGreaterThanOrEqual(2);
    expect(vents('moon')).toEqual([]);
  });
});

describe('mountain decor (mountain decor design, 2 to 6)', () => {
  it('makes the same pieces as before on flat ground', () => {
    const fp = (a: Float32Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * ((i % 97) + 1); return `${a.length}:${s.toFixed(1)}`; };
    const got = [flat('storm'), flat('giant', BASALT), flat('moon')].flatMap((w) => [BIG, SMALL].map((p) => fp(scatterSquare(w, 50, 50, p as Pass))));
    expect(got).toEqual(['154:825079.0', '728:4869592.6', '588:4005863.4', '2758:20319030.6', '70:306935.2', '112:633138.1']);
  });

  it('gives steep ground angular rocks and scree, and crags along the contour standing out of the slope', () => {
    const w = slope(35), all = [...rows(w, BIG), ...rows(w, SMALL)];
    const rocks = all.filter((p) => p[KIND_AT] === KIND.rock), crags = all.filter((p) => p[KIND_AT] === KIND.crag);
    expect(rocks.length).toBeGreaterThan(100);
    expect(rocks.every((p) => themeIn(p) === ANGULAR)).toBe(true);
    expect(crags.length).toBeGreaterThanOrEqual(3);
    for (const c of crags) {
      const ground = -Math.tan((35 * Math.PI) / 180) * c[X];
      expect(Math.abs(c[YAW] - Math.PI / 2)).toBeLessThanOrEqual(0.31);
      expect(c[Y]).toBeLessThan(ground);
      expect(c[Y] + c[H]).toBeGreaterThanOrEqual(ground + 1.2 - 1e-3);
      expect([FIN, RIB]).toContain(themeIn(c));
    }
  });

  it('thickens scree with the slope', () => {
    const n = (deg: number) => rows(slope(deg), SMALL).length;
    expect(n(45) / n(30)).toBeGreaterThan(1.3);
  });

  it('keeps about as many pieces on steep ground as the plain look', () => {
    const w = slope(35), n = (looks: boolean) => rows(w, BIG, looks).length + rows(w, SMALL, looks).length;
    const r = n(true) / n(false);
    expect(r).toBeGreaterThan(0.85);
    expect(r).toBeLessThan(1.1);
  });

  it('covers a volcano in lava bombs, cinder in the small pass, and no crags', () => {
    const volcano: Landform = { id: 'volcano', x: 1050, z: 1050, radius: 500, size: 200, angle: 0, seed: 1, data: [0, 30, 10] };
    const w = slope(30, 'giant', REGOLITH, { landforms: [volcano] }), big = rows(w, BIG), small = rows(w, SMALL);
    const kinds = new Set([...big, ...small].map((p) => p[KIND_AT]));
    expect(kinds.has(KIND.rock)).toBe(false);
    expect(kinds.has(KIND.crag)).toBe(false);
    expect(big.filter((p) => p[KIND_AT] === KIND.bomb).length).toBeGreaterThan(10);
    const cinder = small.filter((p) => p[KIND_AT] === KIND.bomb);
    expect(cinder.length).toBeGreaterThan(100);
    expect(cinder.every((p) => themeIn(p) === CINDER)).toBe(true);
  });

  it('lays a layered mountain in slabs, with fallen blocks on the talus at its foot', () => {
    const real = landformModule('plateau');
    registerLandform({ ...real, inside: (l, x, z) => Math.hypot(x - l.x, z - l.z) < l.radius });
    try {
      const plateau: Landform = { id: 'plateau', x: 1080, z: 1080, radius: 500, size: 100, angle: 0, seed: 1, data: [3] };
      const w = slope(30, 'moon', TALUS, { landforms: [plateau] }), big = rows(w, BIG, true, 50, 8), small = rows(w, SMALL, true, 50, 8);
      const crags = big.filter((p) => p[KIND_AT] === KIND.crag);
      expect(crags.length).toBeGreaterThanOrEqual(1);
      expect(crags.every((p) => themeIn(p) === BLOCK)).toBe(true);
      expect(small.filter((p) => p[KIND_AT] === KIND.rock).every((p) => themeIn(p) === SLABS)).toBe(true);
      expect(big.filter((p) => p[KIND_AT] === KIND.rock).every((p) => themeIn(p) === SLABS || themeIn(p) === ANGULAR)).toBe(true);
    } finally {
      registerLandform(real);
    }
  });

  it('skips a crag whose footprint drops too far, and stands the rest within 1.5 radii of their ground', () => {
    const t = Math.tan((35 * Math.PI) / 180);
    // A 35 degree slope with a 5 m cliff down it every 6 m.
    const step = (x: number) => -t * x - 5 * Math.floor(x / 6);
    const w = slope(35, 'moon', REGOLITH, { height: step });
    const crags = rows(w, BIG, true, 49, 12).filter((p) => p[KIND_AT] === KIND.crag);
    expect(crags.length).toBeGreaterThan(0);
    for (const c of crags) expect(step(c[X])).toBeLessThanOrEqual(c[Y] + 1.5 * c[R] + 1e-3);
    const even = rows(slope(35), BIG).filter((p) => p[KIND_AT] === KIND.crag);
    expect(even.length).toBeGreaterThanOrEqual(3);
    for (const c of even) expect(-t * c[X]).toBeLessThanOrEqual(c[Y] + 1.5 * c[R] + 1e-3);
  });

  it('perches big rounded boulders on a crest and nowhere off it', () => {
    const ridge = (x: number) => -Math.abs(x - 1010);
    const w = flat('moon', REGOLITH, { site: (x) => ({ material: REGOLITH, slope: 45, height: ridge(x) }), height: ridge });
    const perched = rows(w, BIG, true, 49, 3).filter((p) => p[KIND_AT] === KIND.rock && themeIn(p) === ROUNDED);
    expect(perched.length).toBeGreaterThan(0);
    for (const p of perched) {
      expect(Math.abs(p[X] - 1010)).toBeLessThanOrEqual(5.01);
      expect(p[SIZE]).toBeGreaterThanOrEqual(T.decor.mountain.perch - 1e-6);
    }
  });
});

describe('pieces standing on slopes (vent slope fix)', () => {
  const t40 = Math.tan((40 * Math.PI) / 180);
  /** The lowest ground on a ring of radius r round (x, z), finely sampled. */
  const lowest = (w: DecorWorld, x: number, z: number, r: number): number => {
    let lo = w.height(x, z);
    for (let j = 0; j < 256; j++) lo = Math.min(lo, w.height(x + Math.cos((j * TAU) / 256) * r, z + Math.sin((j * TAU) / 256) * r));
    return lo;
  };
  const TAU = Math.PI * 2;
  /** Every vertex of a piece's drawn shape at its base (unit y at or under 0), in the world. */
  const baseVerts = (p: number[], id: number, seed: number): number[][] => {
    const outs = Array.from({ length: LOOKS }, () => new GeoOut()), out: number[][] = [];
    genPiece(pieceSeed(seed, id), p[KIND_AT], themeIn(p), p[SHAPE] % 2, p[SIZE], { y: 1, z: 1 }, false, outs);
    const c = Math.cos(p[YAW]), s = Math.sin(p[YAW]), foot = p[Y] + p[LIFT];
    for (const g of outs) for (let v = 0; v < g.nv; v++) {
      const ux = g.pos[v * 3] * p[R], uy = g.pos[v * 3 + 1], uz = g.pos[v * 3 + 2] * p[R];
      if (uy > 1e-6) continue;
      out.push([p[X] + ux * c + uz * s, foot + uy * p[H], p[Z] - ux * s + uz * c]);
    }
    return out;
  };
  const padVents = (w: DecorWorld): number[][] => {
    const out: number[][] = [];
    for (let i = 93; i < 107; i++) for (let k = 93; k < 107; k++) {
      const a = scatterSquare(w, i, k, BIG);
      for (let o = 0; o < a.length; o += STRIDE) if (a[o + KIND_AT] === KIND.vent) out.push(Array.from(a.subarray(o, o + STRIDE)));
    }
    return out;
  };

  it('stands a vent on a 40 degree slope from the lowest ground under it, its top and yield where they were', () => {
    const pad = { x: 2000, z: 2000, radius: 6 };
    const g = (x: number) => -t40 * x;
    const steep = slope(40, 'giant', REGOLITH, { pads: [pad] }), even = flat('giant', REGOLITH, { pads: [pad] });
    const on = padVents(steep), off = padVents(even);
    // The pad's own vents (from the pad's stream) are the same draws on both; the cells' own vents are not.
    const pairs = on.map((v) => [v, off.find((u) => u[X] === v[X] && u[Z] === v[Z])] as const).filter((p) => p[1]);
    expect(pairs.length).toBeGreaterThanOrEqual(2);
    for (const [v, f] of pairs as [number[], number[]][]) {
      expect(v[R]).toBe(f[R]);
      expect(v[Y]).toBeCloseTo(g(v[X]), 3);
      const foot = v[Y] + v[LIFT], lo = lowest(steep, v[X], v[Z], v[R]);
      expect(foot).toBeLessThanOrEqual(lo + 1e-3);
      expect(foot).toBeGreaterThan(lo - 0.1 * v[R]);
      expect(v[Y] + v[LIFT] + v[H]).toBeCloseTo(g(v[X]) + f[H], 3);
      expect(volumeOf(v, 0)).toBeCloseTo(volumeOf(f, 0), 4);
      expect(v[SIZE]).toBeCloseTo(f[SIZE], 5);
    }
  });

  it('buries the base of every drawn vent in the slope all round', () => {
    const pad = { x: 2000, z: 2000, radius: 6 };
    const w = slope(40, 'giant', REGOLITH, { pads: [pad] });
    for (const [n, v] of padVents(w).entries()) for (let id = n; id < n + 40; id++) {
      for (const [x, y, z] of baseVerts(v, id * 7919, w.seed)) expect(y).toBeLessThanOrEqual(w.height(x, z) + 1e-3);
    }
  });

  it('buries the base of the other kinds that stand on a flat base, on slopes up to 40 degrees', () => {
    const cases: [DecorWorld, Pass, number[]][] = [
      [slope(40, 'moon'), BIG, [KIND.geode]],
      [slope(40, 'giant', BASALT), BIG, [KIND.basalt]],
      [slope(30, 'storm', SANDSTONE), BIG, [KIND.pillar]],
      [slope(9, 'ice', ICE), BIG, [KIND.iceSpike]],
    ];
    for (const [w, pass, want] of cases) {
      const got = rows(w, pass, true, 50, 12).filter((p) => want.includes(p[KIND_AT]));
      expect(got.length, `kind ${want}`).toBeGreaterThan(3);
      for (const [n, p] of got.entries()) {
        expect(p[Y] + p[LIFT], `kind ${p[KIND_AT]} foot`).toBeLessThanOrEqual(lowest(w, p[X], p[Z], p[R]) + 1e-3);
        for (const [x, y, z] of baseVerts(p, n, w.seed)) expect(y, `kind ${p[KIND_AT]} base`).toBeLessThanOrEqual(w.height(x, z) + 1e-3);
      }
    }
  });

  it('never sinks a kind that rolls (a concretion), so it can still be kicked down a slope', () => {
    const got = rows(slope(30, 'storm', SANDSTONE, { palette: ['stormpearl'] }), SMALL, true, 50, 6).filter((p) => p[KIND_AT] === KIND.concretion);
    expect(got.length).toBeGreaterThan(3);
    for (const p of got) {
      expect(p[LIFT]).toBe(0);
      expect(p[H]).toBeCloseTo(0.7 * p[R], 5);
    }
  });

  it('keeps every piece on flat ground on its foot', () => {
    for (const w of [flat('giant', BASALT), flat('storm', SANDSTONE, { palette: ['stormpearl'] }), flat('moon')]) {
      for (const p of [...rows(w, BIG), ...rows(w, SMALL)]) expect(p[LIFT]).toBeGreaterThanOrEqual(0);
    }
  });
});
