import { describe, expect, it } from 'vitest';
import type { PlanetTypeId } from '../../src/data/planetTypes';
import { TUNING as T } from '../../src/data/tuning';
import { KIND } from '../../src/decor/kinds';
import { BIG, SMALL, SMALL_BASE, scatterSquare, type DecorWorld } from '../../src/decor/scatter';
import { GROUP, H, KIND_AT, LIFT, SIZE, STRIDE, X, Z } from '../../src/decor/shape';
import { BASALT, ICE, REGOLITH, SANDSTONE } from '../../src/geology/materials';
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
