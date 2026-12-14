import { describe, expect, it } from 'vitest';
import type { ModuleKind } from '../../src/data/modules';
import {
  Base, aimGround, distToRect, groundBelow, heading, legPoints, overlap, pickModule, plan, removeRefusal, snapTo, toLocal,
  turn, wrap, type Module, type NewModule, type PlaceEnv,
} from '../../src/game/base';
import { Cargo } from '../../src/game/cargo';
import type { Solidity } from '../../src/game/player';

const FLAT: Solidity = (_x, y) => -y;
const LEGS = [0.2, 0.2, 0.2, 0.2];
const mod = (kind: ModuleKind, x: number, z: number, yaw = 0, y = 0.2): NewModule => ({ kind, x, y, z, yaw, legs: [...LEGS], paid: new Cargo(Infinity) });
const env = (o: Partial<PlaceEnv> = {}): PlaceEnv => ({ world: FLAT, lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });

/** A habitat at (20, 0.2, 0), a corridor on its +z port and an airlock on the corridor's far end. */
function outpost(): { base: Base; h: Module; c: Module; a: Module } {
  const base = new Base();
  const h = base.add(mod('habitat', 20, 0));
  const s1 = snapTo(base, 'corridor', 20, 5.5)!;
  const c = base.add(mod('corridor', s1.x, s1.z, s1.yaw, s1.y));
  const s2 = snapTo(base, 'airlock', 20, 8.8)!;
  const a = base.add(mod('airlock', s2.x, s2.z, s2.yaw, s2.y));
  return { base, h, c, a };
}

describe('frames', () => {
  it('turns offsets and back', () => {
    const [x, z] = turn(0, 1, Math.PI / 2);
    expect(x).toBeCloseTo(1, 9);
    expect(z).toBeCloseTo(0, 9);
    expect(heading(...turn(0, 1, 0.7))).toBeCloseTo(0.7, 9);
    const [ox, oz] = turn(1.5, -0.5, 0.7);
    const [lx, lz] = toLocal({ x: 5, z: -2, yaw: 0.7 }, 5 + ox, -2 + oz);
    expect(lx).toBeCloseTo(1.5, 9);
    expect(lz).toBeCloseTo(-0.5, 9);
    expect(wrap(3 * Math.PI)).toBeCloseTo(Math.PI, 9);
    expect(wrap((-3 * Math.PI) / 2)).toBeCloseTo(Math.PI / 2, 9);
  });

  it('puts the legs inside the footprint', () => {
    const p = legPoints('generator', 10, 10, 0);
    expect(p).toHaveLength(4);
    expect(p[0][0]).toBeCloseTo(10 - 0.85, 9);
    expect(p[2][1]).toBeCloseTo(10 + 0.85, 9);
  });
});

describe('joining', () => {
  it('snaps a corridor to a free habitat port', () => {
    const base = new Base();
    const h = base.add(mod('habitat', 20, 0));
    const s = snapTo(base, 'corridor', 20.5, 4.5)!;
    expect(s.x).toBeCloseTo(20, 9);
    expect(s.z).toBeCloseTo(5.5, 9);
    expect(s.y).toBe(0.2);
    expect(Math.cos(s.yaw)).toBeCloseTo(1, 9);
    expect(s.port).toBe(`${h.id}:1`);
    expect(snapTo(base, 'corridor', 20, 9)).toBeNull();
    expect(snapTo(base, 'corridor', 20, 0.4)).toBeNull(); // 3.1 m from the nearest port
    expect(snapTo(base, 'habitat', 20, 3.5)?.z).toBeCloseTo(7, 9);
    expect(snapTo(base, 'corridor', 20, 3.5)?.port).toBe(`${h.id}:1`);
    expect(snapTo(base, 'solar', 20, 5.5)).toBeNull();
  });

  it('turns a snapped module to face the port', () => {
    const base = new Base();
    base.add(mod('habitat', 0, 0, Math.PI / 2)); // its +z port faces +x
    const s = snapTo(base, 'airlock', 3.5, 0)!;
    expect(s.x).toBeCloseTo(4.8, 9);
    expect(s.z).toBeCloseTo(0, 9);
  });

  it('joins ports that meet and groups what they join', () => {
    const { base, h, c, a } = outpost();
    for (const k of [`${h.id}:1`, `${c.id}:0`, `${c.id}:1`, `${a.id}:0`]) expect(base.isJoined(k)).toBe(true);
    expect(base.freePorts().map((p) => p.key)).toEqual([`${h.id}:0`]);
    expect(base.groups()).toEqual([{ ids: [h.id, c.id, a.id], airlocks: [a.id] }]);
    expect(base.groups(a.id)).toEqual([{ ids: [h.id, c.id], airlocks: [] }]);
    expect(base.groupOfModule(c.id)?.airlocks).toEqual([a.id]);
    const two = new Base();
    two.add(mod('habitat', 0, 0));
    two.add(mod('habitat', 30, 0));
    expect(two.groups()).toHaveLength(2);
  });

  it('opens the doors of joined ports; a new airlock is open to the outside', () => {
    const { base, a } = outpost();
    expect(base.shapeModules().map((m) => m.open)).toEqual([[false, true], [true, true], [false, true]]);
    expect(base.lock(a.id)).toBe('out');
  });

  it('frees a port when a module is taken down', () => {
    const { base, h, c } = outpost();
    const rev = base.revision;
    expect(base.remove(c.id)?.id).toBe(c.id);
    expect(base.revision).toBeGreaterThan(rev);
    expect(base.isJoined(`${h.id}:1`)).toBe(false);
    expect(base.remove(c.id)).toBeNull();
  });

  it('finds the room a point is in', () => {
    const { base, h, c } = outpost();
    expect(base.roomAt({ x: 20, y: 1.2, z: 0 })?.id).toBe(h.id);
    expect(base.roomAt({ x: 20, y: 1.2, z: 5.5 })?.id).toBe(c.id);
    expect(base.roomAt({ x: 40, y: 1.2, z: 0 })).toBeNull();
  });
});

describe('footprints', () => {
  it('overlaps and distances', () => {
    const a = { x: 0, z: 0, yaw: 0, hx: 1, hz: 1 };
    expect(overlap(a, { ...a, x: 1.5 })).toBe(true);
    expect(overlap(a, { ...a, x: 2 })).toBe(false); // touching
    expect(overlap(a, { ...a, x: 2.3, z: 2.3, yaw: Math.PI / 4 })).toBe(false);
    expect(overlap(a, { ...a, x: 2.2, yaw: Math.PI / 4 })).toBe(true);
    expect(distToRect(a, { x: 4, z: 0 })).toBeCloseTo(3, 9);
    expect(distToRect(a, { x: 0.5, z: 0.5 })).toBe(0);
  });

  it('keeps blocks whole in and round a footprint', () => {
    const { base } = outpost();
    expect(base.protects({ x: 20, y: -1, z: 0 })).toBe(true);
    expect(base.protects({ x: 24, y: 0, z: 0 })).toBe(true);
    expect(base.protects({ x: 25, y: 0, z: 0 })).toBe(false);
    expect(base.protects({ x: 20, y: 5, z: 0 })).toBe(false);
    expect(base.protects({ x: 30, y: 0, z: -10 })).toBe(false);
  });
});

describe('ground and aim', () => {
  it('finds the ground under a point', () => {
    expect(groundBelow(FLAT, 0, 0, 3, 6)).toBeCloseTo(0, 3);
    expect(groundBelow(FLAT, 0, 0, -1, 6)).toBeNaN();
    expect(groundBelow(() => -1, 0, 0, 3, 6)).toBe(-Infinity);
  });

  it('aims at the ground within reach', () => {
    const d = Math.SQRT1_2;
    const hit = aimGround(FLAT, { x: 0, y: 1.65, z: 0 }, { x: 0, y: -d, z: -d }, 12)!;
    expect(hit.y).toBeCloseTo(0, 2);
    expect(hit.z).toBeCloseTo(-1.65, 2);
    expect(aimGround(FLAT, { x: 0, y: 1.65, z: 0 }, { x: 0, y: 1, z: 0 }, 12)).toBeNull();
    expect(aimGround(FLAT, { x: 0, y: -1, z: 0 }, { x: 0, y: 1, z: 0 }, 12)).toBeNull();
  });

  it('picks the module a ray meets first', () => {
    const { base, h, a } = outpost();
    expect(pickModule(base, { x: 20, y: 1.6, z: 20 }, { x: 0, y: 0, z: -1 }, 12)?.id).toBe(a.id);
    expect(pickModule(base, { x: 20, y: 1.6, z: 20 }, { x: 0, y: 0, z: -1 }, 5)).toBeNull();
    expect(pickModule(base, { x: 20, y: 1.6, z: -10 }, { x: 0, y: 0, z: 1 }, 12)?.id).toBe(h.id);
  });
});

describe('placing', () => {
  it('stands a module on short legs on flat ground', () => {
    const p = plan(new Base(), 'habitat', { x: 20, y: 0, z: 0 }, 0, env());
    expect(p.why).toBeNull();
    expect(p.y).toBeCloseTo(0.2, 2);
    for (const l of p.legs) expect(l).toBeCloseTo(0.2, 2);
    expect(p.snapped).toBeNull();
  });

  it('refuses far from the lander, on the lander, on the player', () => {
    expect(plan(new Base(), 'habitat', { x: 200, y: 0, z: 0 }, 0, env()).why).toBe('Too far from the lander');
    expect(plan(new Base(), 'habitat', { x: 6, y: 0, z: 0 }, 0, env()).why).toBe('Blocked');
    expect(plan(new Base(), 'habitat', { x: 20, y: 0, z: 0 }, 0, env({ bodies: [{ x: 21, y: 0, z: 1 }] })).why).toBe('Blocked');
  });

  it('refuses steep ground and takes the legs up to their longest', () => {
    const slope: Solidity = (x, y) => 0.5 * x - y;
    expect(plan(new Base(), 'habitat', { x: 20, y: 10, z: 0 }, 0, env({ world: slope })).why).toBe('Too steep');
    const g = plan(new Base(), 'generator', { x: 20, y: 10, z: 0 }, 0, env({ world: slope }));
    expect(g.why).toBeNull();
    expect(Math.min(...g.legs)).toBeCloseTo(0.2, 2);
    expect(Math.max(...g.legs)).toBeCloseTo(1.05, 2);
  });

  it('refuses ground that pokes into the module', () => {
    const spike: Solidity = (x, y, z) => (Math.abs(x - 21) < 0.3 && Math.abs(z - 1) < 0.3 && y < 3 ? 1 : -y);
    expect(plan(new Base(), 'habitat', { x: 20, y: 0, z: 0 }, 0, env({ world: spike })).why).toBe('Blocked');
    // A smooth bump 0.3 m over the floor (at 0.2), between the legs and between the 1 m probes.
    const bump: Solidity = (x, y, z) => 0.5 * Math.max(0, 1 - (Math.hypot(x - 21.5, z - 0.5) / 0.9) ** 2) - y;
    expect(plan(new Base(), 'habitat', { x: 20, y: 0, z: 0 }, 0, env({ world: bump })).why).toBe('Blocked');
  });

  it('calls a hillside too steep even where the uphill ground starts in rock', () => {
    const hill: Solidity = (x, y) => x - y;
    expect(plan(new Base(), 'habitat', { x: 20, y: 20, z: 0 }, 0, env({ world: hill })).why).toBe('Too steep');
  });

  it('says what the hold lacks', () => {
    expect(plan(new Base(), 'habitat', { x: 20, y: 0, z: 0 }, 0, env({ short: () => 'Needs 120 kg more metal' })).why)
      .toBe('Needs 120 kg more metal');
  });

  it('refuses overlapping a module but joins one at its port', () => {
    const base = new Base();
    const h = base.add(mod('habitat', 20, 0));
    expect(plan(base, 'generator', { x: 22, y: 0, z: 0 }, 0, env()).why).toBe('Blocked');
    const c = plan(base, 'corridor', { x: 20, y: 0, z: 5.5 }, 1, env());
    expect(c.why).toBeNull();
    expect(c.snapped).toBe(`${h.id}:1`);
    expect(c.y).toBe(0.2);
    expect(Math.cos(c.yaw)).toBeCloseTo(1, 9);
    for (const l of c.legs) expect(l).toBeCloseTo(0.2, 2);
    // Ground under a snapped module higher than its floor allows is in the way.
    const mound: Solidity = (_x, y, z) => (z > 4 ? 0.5 - y : -y);
    expect(plan(base, 'corridor', { x: 20, y: 0, z: 5.5 }, 0, env({ world: mound })).why).toBe('Blocked');
  });
});

describe('taking down', () => {
  it('refuses while you are inside it or would be left without an airlock', () => {
    const { base, h, c, a } = outpost();
    const inHab = { x: 20, y: 1.2, z: 0 };
    expect(removeRefusal(base, h.id, inHab)).toBe('You are inside it');
    expect(removeRefusal(base, a.id, inHab)).toBe('That would leave you without an airlock');
    expect(removeRefusal(base, c.id, inHab)).toBe('That would leave you without an airlock');
    expect(removeRefusal(base, a.id, { x: 40, y: 1.2, z: 0 })).toBeNull();
    expect(removeRefusal(base, 99, inHab)).toBe('Nothing to take down');
  });
});
