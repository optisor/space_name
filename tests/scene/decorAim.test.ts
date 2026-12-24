import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { DecorField } from '../../src/decor/field';
import { KIND } from '../../src/decor/kinds';
import { BIG, type DecorWorld } from '../../src/decor/scatter';
import { H, KIND_AT, LIFT, R, STRIDE, X, Y, Z } from '../../src/decor/shape';
import { REGOLITH } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';
import { PlanetScene } from '../../src/scene/planetScene';

// The scene's aim and hand laser on decor (surface decor design, 5), run on a bare scene object: no renderer.

const world: DecorWorld = {
  seed: 11, typeId: 'storm', size: 4000, style: WORLD_LOOKS.storm.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height: () => 0, landforms: [], deposits: [], palette: [], pads: [],
};

/** A field round (1010, 1010), its tallest rock, and a bare scene looking at it from 3 m along −x with a block behind. */
function setup(tool: string, kind: number = KIND.rock) {
  const decor = new DecorField(world);
  decor.want(1010, 1010, 0);
  const { data, ids } = decor.liveSquare(50, 50, BIG);
  let best = -1;
  for (let i = 0; i < ids.length; i++) if (data[i * STRIDE + KIND_AT] === KIND.rock && (best < 0 || data[i * STRIDE + H] > data[best * STRIDE + H])) best = i;
  const o = best * STRIDE, id = ids[best];
  // Make it the kind asked for (its floats are the square's own, so the field sees it).
  decor.locate(id);
  decor.arr[decor.off + KIND_AT] = kind;
  const x = data[o + X], y = data[o + Y] + data[o + LIFT] + data[o + H] / 2, z = data[o + Z], r = data[o + R];
  const s = Object.create(PlanetScene.prototype) as Record<string, unknown>;
  const block = { block: { x: Math.floor(x + r + 1), y: Math.floor(y), z: Math.floor(z) }, normal: { x: -1, y: 0, z: 0 }, dist: 3 + r + 1 };
  Object.assign(s, {
    tool, activeOn: true, firing: true, powered: true, tier: 1, handSpeed: 1, reachBonus: 0, chargeReach: 6,
    dig: { info: () => ({ exists: true, material: 1 }) }, aimNow: () => block,
    camera: { position: new THREE.Vector3(x - r - 3, y, z) }, aim: new THREE.Vector3(1, 0, 0),
    decor, decorOut: { id: -1, dist: 0, x: 0, y: 0, z: 0 }, outline: null, faceMark: null,
    planet: { meta: { typeId: 'storm', geology: { commodities: [] } } },
    onDecorBroken: vi.fn(), onDug: vi.fn(), hit: vi.fn(() => null),
  });
  const call = (name: string, ...args: unknown[]) => (PlanetScene.prototype as unknown as Record<string, (...a: unknown[]) => unknown>)[name].apply(s, args);
  return { s, call, id, decor };
}

describe('aiming at decor (surface decor design, 5)', () => {
  it('lets decor in front take the aim from the block only for the laser', () => {
    const laser = setup('laser');
    laser.call('updateAim');
    expect(laser.call('aimed')).toBeNull();
    expect((laser.call('decorAimed') as { id: number }).id).toBe(laser.id);
    for (const tool of ['place', 'charge', 'borer']) {
      const t = setup(tool);
      t.call('updateAim');
      // The block behind stays aimed; the piece is still found, for the visor.
      expect(t.call('aimed')).not.toBeNull();
      expect((t.call('decorAimed') as { id: number }).id).toBe(t.id);
      expect(t.call('decorCuttable')).toBe(false);
    }
  });

  it('cuts meteorites and vents with Laser 1 (procedural decor design, 5)', () => {
    for (const kind of [KIND.meteorite, KIND.vent, KIND.rock]) {
      const t = setup('laser', kind);
      t.call('updateAim');
      expect(t.call('decorCuttable')).toBe(true);
    }
  });

  it('works out the aimed group\'s health once, not each firing frame', () => {
    const t = setup('laser');
    t.call('updateAim');
    const members = vi.spyOn(t.decor, 'members');
    for (let i = 0; i < 5; i++) t.call('stepHand', 1e-4);
    expect(members).toHaveBeenCalledTimes(1);
  });

  it('lets go of an aimed piece that is no longer there', () => {
    const t = setup('laser');
    t.call('updateAim');
    vi.spyOn(t.decor, 'locate').mockReturnValue(false);
    t.call('stepHand', 1 / 60);
    expect(t.call('decorAimed')).toBeNull();
    expect(t.s.onDecorBroken).not.toHaveBeenCalled();
  });

  it('breaks a worn-through piece and pops its lumps out where it stood (procedural decor design, 5)', () => {
    const t = setup('laser'), burst = vi.fn();
    Object.assign(t.s, { dig: { info: () => ({ exists: true, material: 1 }), drops: { burst } } });
    t.call('updateAim');
    t.call('stepHand', 1e6);
    expect(t.decor.live(t.id)).toBe(false);
    const lumps = burst.mock.calls.length ? burst.mock.calls[0][0].length : 0;
    expect(t.s.onDecorBroken).toHaveBeenCalledWith(expect.any(Float32Array), 'laser', lumps);
    expect(t.call('decorAimed')).toBeNull();
  });
});
