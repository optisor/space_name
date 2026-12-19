import { describe, expect, it } from 'vitest';
import { MODULES } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { NO_VENT, VENT_IN_WAY, blockRefusal, decorRefusal, placementBox } from '../../src/decor/build';
import { DecorField } from '../../src/decor/field';
import { KIND } from '../../src/decor/kinds';
import { BIG, type DecorWorld } from '../../src/decor/scatter';
import { H, KIND_AT, STRIDE, X, Y, Z } from '../../src/decor/shape';
import { REGOLITH } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';

const world: DecorWorld = {
  seed: 21, typeId: 'giant', size: 4000, style: WORLD_LOOKS.giant.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height: () => 0, landforms: [], deposits: [], palette: [], pads: [{ x: 2000, z: 2000, radius: 6 }],
};

/** The field round the pad, and the first live piece of a kind or a test. */
function find(test: (a: Float32Array, o: number) => boolean): { f: DecorField; x: number; y: number; z: number } {
  const f = new DecorField(world);
  for (let i = 93; i < 107; i++) for (let k = 93; k < 107; k++) {
    f.want(i * 20 + 10, k * 20 + 10, 0);
    const { data } = f.liveSquare(i, k, BIG);
    for (let o = 0; o < data.length; o += STRIDE) if (test(data, o)) return { f, x: data[o + X], y: data[o + Y], z: data[o + Z] };
  }
  throw new Error('none found');
}

describe('building over decor (surface decor design, 9)', () => {
  it('boxes a turned machine by its footprint, legs to top', () => {
    const b = placementBox({ kind: 'solar', x: 10, y: 1, z: 5, yaw: Math.PI / 2, legs: [0.3, 0.2, 0.2, 0.2], why: null } as never);
    const d = MODULES.solar;
    expect(b.x1 - b.x0).toBeCloseTo(2 * d.half.z, 6);
    expect(b.z1 - b.z0).toBeCloseTo(2 * d.half.x, 6);
    expect([b.y0, b.y1]).toEqual([expect.closeTo(0.7, 6), expect.closeTo(1 + d.height, 6)]);
  });

  it('refuses over a big piece, naming it, and not over open ground', () => {
    const { f, x, y, z } = find((a, o) => a[o + KIND_AT] === KIND.rock && a[o + H] > T.decor.knee);
    expect(decorRefusal(f, { x0: x - 0.5, z0: z - 0.5, x1: x + 0.5, z1: z + 0.5, y0: y, y1: y + 2 }, false)).toBe('A boulder is in the way: break it first');
    expect(blockRefusal(f, { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) })).toBe('A boulder is in the way: break it first');
  });

  it('refuses over a vent, unless it is the vent tap', () => {
    const { f, x, y, z } = find((a, o) => a[o + KIND_AT] === KIND.vent);
    const box = { x0: x - 0.9, z0: z - 0.9, x1: x + 0.9, z1: z + 0.9, y0: y, y1: y + 2.2 };
    expect(decorRefusal(f, box, false)).toBe(VENT_IN_WAY);
    expect(decorRefusal(f, box, true)).toBeNull();
    expect(f.ventNear(x + 2, z, T.decor.vent.snap)).toBeGreaterThanOrEqual(0);
    expect(NO_VENT).toBe('A vent tap stands only over a gas vent');
  });
});
