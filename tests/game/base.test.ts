import { describe, expect, it } from 'vitest';
import { STARTER_KIT, type ModuleKind } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import {
  Base, aimGround, builderFits, builderLooked, builderPost, builderRect, distToRect, extractorPost, groundBelow, heading, legPoints, overlap, plan,
  planHatch, removeRefusal, toLocal, turn, wrap, type NewModule, type PlaceEnv,
} from '../../src/game/base';
import { BuilderUnit } from '../../src/game/builderUnit';
import type { Solidity } from '../../src/game/player';
import { EMPTY, type CellAt } from '../../src/game/rooms';
import { BASALT } from '../../src/geology/materials';

const FLAT: Solidity = (_x, y) => -y;
const mod = (kind: ModuleKind, x: number, z: number, yaw = 0, y = 0.2): NewModule => ({ kind, x, y, z, yaw, legs: [0.2, 0.2, 0.2, 0.2] });
const env = (o: Partial<PlaceEnv> = {}): PlaceEnv => ({ world: FLAT, lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });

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

  it('keeps blocks whole in and round a machine', () => {
    const base = new Base();
    base.add(mod('generator', 20, 0));
    expect(base.protects({ x: 20, y: -1, z: 0 })).toBe(true);
    expect(base.protects({ x: 21, y: 0, z: 0 })).toBe(true);
    expect(base.protects({ x: 23, y: 0, z: 0 })).toBe(false);
    expect(base.protects({ x: 20, y: 4, z: 0 })).toBe(false);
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
});

describe('placing a machine', () => {
  it('stands it on short legs on flat ground', () => {
    const p = plan(new Base(), 'generator', { x: 20, y: 0, z: 0 }, 0, env());
    expect(p.why).toBeNull();
    expect(p.y).toBeCloseTo(0.2, 2);
    for (const l of p.legs) expect(l).toBeCloseTo(0.2, 2);
  });

  it('refuses far from the lander, on the lander, on the player, and over a machine', () => {
    expect(plan(new Base(), 'generator', { x: 200, y: 0, z: 0 }, 0, env()).why).toBe('Too far from the lander');
    expect(plan(new Base(), 'generator', { x: 4, y: 0, z: 0 }, 0, env()).why).toBe('Blocked');
    expect(plan(new Base(), 'generator', { x: 20, y: 0, z: 0 }, 0, env({ bodies: [{ x: 20.5, y: 0, z: 0.5 }] })).why).toBe('Blocked');
    const base = new Base();
    base.add(mod('generator', 20, 0));
    expect(plan(base, 'generator', { x: 21, y: 0, z: 0 }, 0, env()).why).toBe('Blocked');
  });

  it('refuses steep ground and takes the legs up to their longest', () => {
    const slope: Solidity = (x, y) => 0.5 * x - y;
    expect(plan(new Base(), 'solar', { x: 20, y: 10, z: 0 }, 0, env({ world: slope })).why).toBe('Too steep');
    const g = plan(new Base(), 'generator', { x: 20, y: 10, z: 0 }, 0, env({ world: slope }));
    expect(g.why).toBeNull();
    expect(Math.min(...g.legs)).toBeCloseTo(0.2, 2);
    expect(Math.max(...g.legs)).toBeCloseTo(1.05, 2);
  });

  it('calls a hillside too steep even where the uphill ground starts in rock', () => {
    const hill: Solidity = (x, y) => x - y;
    expect(plan(new Base(), 'generator', { x: 20, y: 20, z: 0 }, 0, env({ world: hill })).why).toBe('Too steep');
  });

  it('refuses ground that pokes into the machine, and says what the kit lacks', () => {
    const spike: Solidity = (x, y, z) => (Math.abs(x - 20.3) < 0.3 && Math.abs(z - 0.3) < 0.3 && y < 3 ? 1 : -y);
    expect(plan(new Base(), 'generator', { x: 20, y: 0, z: 0 }, 0, env({ world: spike })).why).toBe('Blocked');
    // A smooth bump 0.3 m over the floor (at 0.2), clear of the legs and the middle, between the 1 m probes.
    const bump: Solidity = (x, y, z) => 0.5 * Math.max(0, 1 - (Math.hypot(x - 20.5, z - 0.25) / 0.4) ** 2) - y;
    expect(plan(new Base(), 'generator', { x: 20, y: 0, z: 0 }, 0, env({ world: bump })).why).toBe('Blocked');
    expect(plan(new Base(), 'generator', { x: 20, y: 0, z: 0 }, 0, env({ short: () => 'None left in the kit' })).why).toBe('None left in the kit');
  });
});

describe('placing beside the arm posts and the loading port (machine arms design, 2)', () => {
  const W = T.base.arm.postWidth / 2;

  it("refuses a machine on the builder's post or an extractor's post, and keeps the gap beside them", () => {
    const base = new Base(), u = new BuilderUnit(20, 0, 6, Math.PI);
    base.setBuilder(u);
    const bp = builderPost(u);
    // A generator whose +x side covers the builder's post but stops short of the builder itself.
    expect(plan(base, 'generator', { x: bp.x - W + 0.1 - 1, y: 0, z: bp.z }, 0, env()).why).toBe('Blocked');
    expect(plan(base, 'generator', { x: bp.x - W - 0.1 - 1, y: 0, z: bp.z }, 0, env()).why).toBeNull();
    const e = base.add(mod('extractor', 40, 0)), ep = extractorPost(e);
    expect(plan(base, 'generator', { x: ep.x + W - 0.1 + 1, y: 0, z: ep.z }, 0, env()).why).toBe('Blocked');
    expect(plan(base, 'generator', { x: ep.x + W + 0.1 + 1, y: 0, z: ep.z }, 0, env()).why).toBeNull();
  });

  it("refuses an extractor whose own post would stand in a neighbouring machine or the loading port", () => {
    const base = new Base(), g = base.add(mod('generator', 21.5 + 1, 0));
    // The extractor at x = 20 reaches to 21.25; its post stands at 21.4 to 21.7, inside the generator from 21.5.
    expect(plan(base, 'extractor', { x: 20, y: 0, z: 0.95 }, 0, env()).why).toBe('Blocked');
    expect(plan(base, 'generator', { x: 20 - 0.3, y: 0, z: 0.95 }, 0, env()).why).toBeNull();
    base.remove(g.id);
    expect(plan(base, 'extractor', { x: 20, y: 0, z: 0.95 }, 0, env()).why).toBeNull();
    base.setPort({ kind: 'port', x: 21.55, y: 0, z: 0, yaw: 0 });
    expect(plan(base, 'extractor', { x: 20, y: 0, z: 0.95 }, 0, env()).why).toBe('Blocked');
  });

  it('refuses a hatch on an arm post', () => {
    const base = new Base(), u = new BuilderUnit(20.1, 0, 6, Math.PI);
    base.setBuilder(u);
    const bp = builderPost(u), cell = { x: Math.floor(bp.x), y: 0, z: Math.floor(bp.z) };
    expect(overlap(builderRect(u), { x: cell.x + 0.5, z: cell.z + 0.5, yaw: 0, hx: 0.5, hz: 0.5 })).toBe(false);
    const world: CellAt = (_x, y) => (y < 0 ? BASALT : EMPTY);
    expect(planHatch(base, cell, 0, { world, lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null }).why).toBe('Blocked');
  });

  it("keeps the builder and its post off the loading port", () => {
    const s = { x: 10, y: 0, z: 10, yaw: Math.PI }, base = new Base();
    expect(builderFits(base, s)).toBe(true);
    base.setPort({ kind: 'port', x: 10 - 1.3, y: 0, z: 10.4, yaw: 0 });
    expect(builderFits(base, s)).toBe(false);
    base.setPort({ kind: 'port', x: 10 + 1.2, y: 0, z: 10, yaw: 0 });
    expect(builderFits(base, s)).toBe(false);
    base.setPort({ kind: 'port', x: 10 + 2, y: 0, z: 10, yaw: 0 });
    expect(builderFits(base, s)).toBe(true);
  });
});

describe('taking back', () => {
  it('refuses while you are inside a machine', () => {
    const base = new Base();
    const g = base.add(mod('generator', 20, 0));
    expect(removeRefusal(base, g.id, { x: 20, y: 1, z: 0 })).toBe('You are inside it');
    expect(removeRefusal(base, g.id, { x: 25, y: 1, z: 0 })).toBeNull();
    expect(removeRefusal(base, 99, { x: 20, y: 1, z: 0 })).toBe('Nothing to take down');
  });
});

describe('E at the builder unit', () => {
  // The builder 6 m out on +z from the origin, 2 m wide, 1.6 m high, 1.4 m deep, standing on y = 0.
  const u = { x: 0, y: 0, z: 6, yaw: Math.PI };
  const eye = { x: 0, y: 1.6, z: 3 };

  it('works the builder when you look at it within reach', () => {
    expect(builderLooked(u, eye, { x: 0, y: -0.2, z: 1 })).toBe(true);
    // Its far side, looking back over it from behind.
    expect(builderLooked(u, { x: 0.5, y: 1.6, z: 8.2 }, { x: 0, y: -0.3, z: -1 })).toBe(true);
  });

  it('leaves E to the lander when you look elsewhere, over it, or from too far', () => {
    expect(builderLooked(u, eye, { x: 0, y: 0, z: -1 })).toBe(false);
    expect(builderLooked(u, eye, { x: 1, y: 0, z: 0 })).toBe(false);
    expect(builderLooked(u, eye, { x: 0, y: 0.6, z: 1 })).toBe(false);
    expect(builderLooked(u, { x: 0, y: 1.6, z: -2 }, { x: 0, y: -0.05, z: 1 })).toBe(false);
  });
});

describe('the kit', () => {
  const hatch = { kind: 'hatch' as const, x: 3, y: 0, z: 3, dir: 0 as const, why: null };
  const solar = { kind: 'solar' as const, x: 20, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], why: null };

  it('gives a piece placed from it, and takes it back only when it came from it', () => {
    const base = new Base();
    base.build(hatch, true);
    base.build(solar, true);
    expect(base.kit.hatch).toBe(STARTER_KIT.hatch - 1);
    expect(base.kit.solar).toBe(STARTER_KIT.solar - 1);
    expect(base.takeBack({ kind: 'hatch', hatch: base.hatches[0] })).toEqual({ kind: 'hatch', fromKit: true });
    expect(base.takeBack({ kind: 'module', module: base.modules[0] })).toEqual({ kind: 'solar', fromKit: true });
    expect(base.kit).toEqual(STARTER_KIT);
    expect([base.hatches.length, base.modules.length]).toEqual([0, 0]);
  });

  it('is left alone by free building, placing and taking back', () => {
    const base = new Base();
    base.build(hatch, false);
    base.build(solar, false);
    expect(base.kit).toEqual(STARTER_KIT);
    expect(base.takeBack({ kind: 'hatch', hatch: base.hatches[0] })).toEqual({ kind: 'hatch', fromKit: false });
    base.takeBack({ kind: 'module', module: base.modules[0] });
    expect(base.kit).toEqual(STARTER_KIT);
  });
});
