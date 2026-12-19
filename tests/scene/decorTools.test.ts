import { describe, expect, it, vi } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DecorField } from '../../src/decor/field';
import { BIG, type DecorWorld } from '../../src/decor/scatter';
import { STRIDE, X, Z } from '../../src/decor/shape';
import { REGOLITH } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';
import { PlanetScene } from '../../src/scene/planetScene';

// Every tool on decor (procedural decor design, 5), run on a bare scene object: no renderer.

const world: DecorWorld = {
  seed: 11, typeId: 'moon', size: 4000, style: WORLD_LOOKS.moon.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height: () => 0, landforms: [], deposits: [], palette: [], pads: [],
};

function setup() {
  const decor = new DecorField(world);
  decor.want(1010, 1010, 60);
  decor.work(1e9);
  const s = Object.create(PlanetScene.prototype) as Record<string, unknown>;
  Object.assign(s, {
    decor, tier: 1, decorGroups: [], dig: { drops: { burst: vi.fn() } }, planet: { meta: { typeId: 'moon', geology: { commodities: [] } } },
    onDecorBroken: vi.fn(),
  });
  const call = (name: string, ...args: unknown[]) => (PlanetScene.prototype as unknown as Record<string, (...a: unknown[]) => unknown>)[name].apply(s, args);
  return { s, call, decor };
}

/** The first piece of the 7 × 7 indexed squares round (1010, 1010) whose group's height passes the test. */
function find(decor: DecorField, test: (tall: number) => boolean): { id: number; x: number; z: number } {
  for (let i = 47; i <= 53; i++) for (let k = 47; k <= 53; k++) {
    const { data, ids } = decor.liveSquare(i, k, BIG);
    for (let j = 0; j < ids.length; j++) if (test(decor.tallest(ids[j]))) return { id: ids[j], x: data[j * STRIDE + X], z: data[j * STRIDE + Z] };
  }
  throw new Error('none found');
}
const box = (p: { x: number; z: number }) => [p.x - 0.05, 0, p.z - 0.05, p.x + 0.05, 1, p.z + 0.05];

describe('every tool breaks decor (procedural decor design, 5)', () => {
  it('breaks every group a charge\'s blast reaches, at once', () => {
    const t = setup(), p = find(t.decor, (h) => h > 0);
    t.call('decorBlast', p.x, 0.5, p.z, 2);
    expect(t.decor.live(p.id)).toBe(false);
    expect(t.s.onDecorBroken).toHaveBeenCalledWith(expect.any(Float32Array), 'charge', expect.any(Number));
  });

  it('lets the vehicle crush a small piece at once and grind a tall one, which stops it', () => {
    const t = setup(), small = find(t.decor, (h) => h <= T.decor.crush), tall = find(t.decor, (h) => h > T.decor.crush);
    t.call('grindDecor', 'vehicle', ...box(small), 1e-6);
    expect(t.decor.live(small.id)).toBe(false);
    expect(t.call('driveDecor', [{ x: Math.floor(tall.x), y: 0, z: Math.floor(tall.z) }], 1e-6)).toBe(true);
    expect(t.decor.live(tall.id)).toBe(true);
    t.call('grindDecor', 'vehicle', ...box(tall), 1e6);
    expect(t.decor.live(tall.id)).toBe(false);
  });

  it('grinds what the borer\'s layer touches at its tier\'s rate, however small', () => {
    const t = setup(), small = find(t.decor, (h) => h > 0 && h <= T.decor.crush);
    expect(t.call('grindDecor', 'borer', ...box(small), 1e-6)).toBe(true);
    expect(t.decor.live(small.id)).toBe(true);
    t.call('grindDecor', 'borer', ...box(small), 1e6);
    expect(t.decor.live(small.id)).toBe(false);
  });
});
