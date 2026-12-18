import { describe, expect, it } from 'vitest';
import { STARTER_KIT, type ModuleKind } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import {
  Base, aimGround, armPost, cellFloor, builderFits, builderLooked, builderPost, builderRect, distToRect, extractorPost, groundBelow, heading, legPoints, overlap, plan,
  pieceRects, planBelt, planHatch, pickPiece, portPost, removeRefusal, storeFull, toLocal, turn, wrap, type BeltEnv, type NewModule, type PlaceEnv,
} from '../../src/game/base';
import { BlockCargo, Cargo } from '../../src/game/cargo';
import { DEFAULTS } from '../../src/game/pieceSettings';
import { BuilderUnit } from '../../src/game/builderUnit';
import type { Solidity } from '../../src/game/player';
import { EMPTY, type CellAt } from '../../src/game/rooms';
import { BASALT, ICE, REGOLITH } from '../../src/geology/materials';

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

  it("reads how full a cell's partial ground is at its middle, whatever is in the cell above", () => {
    const c = { x: 3, y: 5, z: 7 };
    // Ground 0.4 up the cell; a placed block over the cell is solid from its bottom face (solidity reads a cell's own
    // block state at y = c.y + 1).
    const ground = (y: number) => (y < c.y + 0.4 ? 1 : -1);
    const roofed: Solidity = (_x, y) => (y >= c.y + 1 ? 1 : ground(y));
    expect(cellFloor(roofed, c)).toBeCloseTo(0.4, 3);
    expect(cellFloor((_x, y) => ground(y), c)).toBeCloseTo(0.4, 3);
    expect(cellFloor(() => 1, c)).toBe(1);
    expect(cellFloor((_x, y) => (y >= c.y + 1 ? 1 : -1), c)).toBe(0);
    expect(cellFloor(() => NaN, c)).toBe(1);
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

  it('keeps the builder off a lift shaft\'s mouth', () => {
    const s = { x: 10, y: 0, z: 10, yaw: Math.PI }, base = new Base();
    base.addLift({ x: 9, z: 9, y0: -10, y1: 0, fromKit: true });
    expect(builderFits(base, s)).toBe(false);
    expect(builderFits(base, { ...s, x: 20 })).toBe(true);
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

describe('storage units', () => {
  const inJSON = (b: Base) => JSON.parse(JSON.stringify(b.toJSON()));
  const block = { kind: 'block' as const, material: REGOLITH };

  it('makes an empty store of 10 t with the module, and drops it when taken back', () => {
    const base = new Base(), s = base.add(mod('storage', 30, 0));
    expect(base.stores.get(s.id)!.put.limitKg).toBe(10000);
    expect(base.stores.get(s.id)!.inKg()).toBe(0);
    base.remove(s.id);
    expect(base.stores.size).toBe(0);
    const e = base.add(mod('extractor', 30, 0));
    expect(base.stores.has(e.id)).toBe(false);
  });

  it('BlockCargo refuses items and takes blocks up to its limit', () => {
    const c = new BlockCargo(3000);
    expect(c.add({ kind: 'item', id: 'pack' as never, pack: null } as never, 1)).toBe(false);
    expect(c.add({ kind: 'ore', slot: 0 }, 10)).toBe(true);
    expect(c.add(block, 2000)).toBe(true);
    expect(c.add(block, 1000)).toBe(false);
    expect(c.add(block, 990)).toBe(true);
  });

  it("refuses taking it back while it holds anything, and not when empty", () => {
    const base = new Base(), s = base.add(mod('storage', 30, 0)), far = { x: 0, y: 0, z: 0 };
    expect(removeRefusal(base, s.id, far)).toBeNull();
    base.stores.get(s.id)!.put.add(block, 1500);
    expect(removeRefusal(base, s.id, far)).toBe('Empty it first');
    const t = base.add(mod('storage', 40, 0)), u = base.stores.get(t.id)!;
    u.ride(9, block, 100);
    expect(removeRefusal(base, t.id, far)).toBe('Empty it first');
    u.unride(9);
    u.lend(9, block, 100);
    expect(removeRefusal(base, t.id, far)).toBe('Empty it first');
  });

  it('turns its light amber once it has no room for a 1.5 t block, riding and lent items counted', () => {
    const base = new Base(), s = base.add(mod('storage', 30, 0)), st = base.stores.get(s.id)!;
    expect(storeFull(st)).toBe(false);
    st.put.add(block, 8500);
    expect(storeFull(st)).toBe(false);
    st.ride(1, block, 1);
    expect(storeFull(st)).toBe(true);
    st.unride(1);
    st.lend(2, block, 1);
    expect(storeFull(st)).toBe(true);
  });

  it('saves and loads the contents, riding and lent items included', () => {
    const base = new Base(), s = base.add(mod('storage', 30, 0)), st = base.stores.get(s.id)!;
    st.put.add(block, 1500);
    st.ride(1, { kind: 'ore', slot: 2 }, 40);
    st.lend(2, { kind: 'block', material: ICE }, 900);
    const back = Base.fromJSON(inJSON(base)), b = back.stores.get(s.id)!;
    expect(b.put.count(REGOLITH)).toBe(1);
    expect(b.put.count(ICE)).toBe(1);
    expect(b.inKg()).toBe(2440);
    expect(b.put.limitKg).toBe(10000);
    expect(b.put.add({ kind: 'item', id: 'pack' as never, pack: null } as never, 1)).toBe(false);
  });

  it('loads an older record with empty stores, and refuses a bad store', () => {
    const base = new Base(), s = base.add(mod('storage', 30, 0));
    const old = inJSON(base);
    delete old.stores;
    expect(Base.fromJSON(old).stores.get(s.id)!.inKg()).toBe(0);
    const tool = inJSON(base);
    tool.stores = [{ id: s.id, cargo: { v: 1, limitKg: 10000, stacks: [{ item: { kind: 'item', id: 'pack', pack: null }, count: 1, kg: 1, keep: false }] } }];
    expect(() => Base.fromJSON(tool)).toThrow('Base is corrupt');
    const e = new Base(), x = e.add(mod('extractor', 30, 0)), wrong = inJSON(e);
    wrong.stores = [{ id: x.id, cargo: new BlockCargo(10000).toJSON() }];
    expect(() => Base.fromJSON(wrong)).toThrow('Base is corrupt');
  });

  it("gives an older record's kit without storage 2 less the units placed", () => {
    const base = new Base();
    base.add(mod('storage', 30, 0));
    const old = inJSON(base);
    delete old.kit.storage;
    delete old.stores;
    expect(Base.fromJSON(old).kit.storage).toBe(STARTER_KIT.storage - 1);
  });

  it("adds the lander once its pad is known, and each lift's tower over its top stop", () => {
    const b = new Base();
    expect(b.shape().solid(0, 1.8, 0)).toBe(false);
    b.setLander({ x: 0, y: 0, z: 0 });
    expect(b.shape().solid(0, 1.8, 0)).toBe(true);
    expect(b.shape().covers(0, 0, 0)).toBe(true);
    b.addLift({ x: 10, z: 10, y0: -10, y1: 0, fromKit: true });
    expect(b.shape().solid(10.04, 3, 10.04)).toBe(true);   // a tower leg over the top stop
    expect(b.shape().solid(10.5, 1, 10.04)).toBe(false);   // an open side under the ring
    expect(b.shape().covers(10.5, 10.5, 0)).toBe(false);   // towers don't cover ground: the mule can plan into a big lift
  });

  it("puts the storage arm's post at [1.15, -0.55] turned by yaw, with a post shape and a placement gap", () => {
    const base = new Base(), s = base.add({ ...mod('storage', 30, 5, 0.7), legs: [0.3, 0.4, 0.5, 0.6] });
    const [px, pz] = turn(1.15, -0.55, 0.7), p = armPost(s)!;
    expect([p.x, p.y, p.z]).toEqual([s.x + px, s.y - 0.4, s.z + pz]);
    expect(armPost(base.add(mod('solar', 50, 0)))).toBeNull();
    expect(base.shape().solid(p.x, p.y + 0.1, p.z)).toBe(true);
    const flat = new Base(), f = flat.add(mod('storage', 40, 0)), fp = armPost(f)!, W = T.base.arm.postWidth / 2;
    expect(plan(flat, 'generator', { x: fp.x + W - 0.1 + 1, y: 0, z: fp.z }, 0, env()).why).toBe('Blocked');
    expect(plan(flat, 'generator', { x: fp.x + W + 0.1 + 1, y: 0, z: fp.z }, 0, env()).why).toBeNull();
  });

  it("stands the port's arm post at [0.9, -0.6] from the port, solid and kept clear (conveyor belts, 9)", () => {
    const base = new Base(), port = { kind: 'port' as const, x: 40, y: 0.3, z: 40, yaw: 0 };
    base.setPort(port);
    const p = portPost(port), W = T.base.arm.postWidth / 2;
    expect([p.x, p.y, p.z]).toEqual([40.9, 0.3, 39.4]);
    expect(base.shape().solid(p.x, p.y + 0.1, p.z)).toBe(true);
    expect(pieceRects(base).some((r) => distToRect(r, p) === 0 && r.hx === W)).toBe(true);
    // A generator whose −x side covers the post but stops short of the port itself.
    expect(plan(base, 'generator', { x: p.x + W - 0.1 + 1, y: 0, z: p.z }, 0, env()).why).toBe('Blocked');
    expect(plan(base, 'generator', { x: p.x + W + 0.1 + 1, y: 0, z: p.z }, 0, env()).why).toBeNull();
  });
});

describe('belt metres (conveyor belts, 1)', () => {
  const ground: CellAt = (_x, y) => (y < 0 ? BASALT : EMPTY);
  const benv = (o: Partial<BeltEnv> = {}): BeltEnv => ({ world: ground, lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null, ...o });
  const cell = { x: 10, y: 0, z: 10 };

  it('accepts an empty supported cell in range and keeps the direction', () => {
    const base = new Base();
    expect(planBelt(base, cell, 3, benv())).toEqual({ kind: 'belt', x: 10, y: 0, z: 10, dir: 3, floor: 0, why: null });
  });

  it('refuses full, unsupported, far, near the lander, and a cell already belted', () => {
    const base = new Base();
    expect(planBelt(base, { x: 10, y: -1, z: 10 }, 0, benv()).why).toBe('Blocked');
    expect(planBelt(base, { x: 10, y: 5, z: 10 }, 0, benv()).why).toBe('Needs ground under it');
    expect(planBelt(base, { x: 200, y: 0, z: 0 }, 0, benv()).why).toBe('Too far from the lander');
    expect(planBelt(base, { x: 1, y: 0, z: 1 }, 0, benv()).why).toBe('Blocked');
    expect(planBelt(base, cell, 0, benv({ bodies: [{ x: 10.5, y: 0, z: 10.5 }] })).why).toBe('Blocked');
    base.addBelt({ ...cell, dir: 0, fromKit: true });
    expect(planBelt(base, cell, 1, benv()).why).toBe('Blocked');
  });

  /** Partial ground by floor, and the world as `worldCells` reads it: a cell is solid where its middle is in ground. */
  const keyOf = (c: { x: number; y: number; z: number }) => `${c.x},${c.y},${c.z}`;
  const partial = (floors: Map<string, number>) => ({
    world: ((x, y, z) => (y < 0 || (floors.get(keyOf({ x, y, z })) ?? 0) > 0.5 ? BASALT : EMPTY)) as CellAt,
    floorAt: (c: { x: number; y: number; z: number }) => floors.get(keyOf(c)) ?? null,
  });

  it('puts a belt on top of partial ground, keeping the ground, and refuses other ground', () => {
    const base = new Base(), solidCell: CellAt = (_x, y) => (y <= 0 ? BASALT : EMPTY);
    // Ground over the cell's middle reads solid: it takes a belt only as partial ground.
    const floors = new Map([['10,0,10', 0.6]]), pg = partial(floors);
    const p = planBelt(base, cell, 0, benv(pg));
    expect([p.why, p.floor]).toEqual([null, 0.6]);
    expect(planBelt(base, { x: 11, y: 0, z: 10 }, 0, benv({ world: solidCell, floorAt: pg.floorAt })).why).toBe('Blocked');
    expect(planBelt(base, cell, 0, benv({ world: pg.world })).why).toBe('Blocked');
    // A cell whose middle is clear, with partial ground low in it, rests on that ground too.
    floors.set('10,0,10', 0.3);
    expect(planBelt(base, cell, 0, benv(pg)).floor).toBe(0.3);
    floors.set('10,0,10', 0.6);
    // Partial ground still needs support, the kit and the usual clearances.
    expect(planBelt(base, cell, 0, benv({ ...pg, short: () => 'None left in the kit' })).why).toBe('None left in the kit');
    // Laid, the metre keeps its floor; nothing in the base clears ground.
    const laid = new Base();
    laid.build(p, true);
    expect(laid.belts[0]).toMatchObject({ x: 10, y: 0, z: 10, floor: 0.6 });
    base.add(mod('generator', 10.5, 10.5));
    expect(planBelt(base, cell, 0, benv(pg)).why).toBe('Blocked');
  });

  it('refuses ground fuller than maxFloor, and takes the cell above it only on nearly full ground', () => {
    const base = new Base(), floors = new Map<string, number>([['10,0,10', T.belts.maxFloor + 0.05]]), pg = partial(floors);
    expect(planBelt(base, cell, 0, benv(pg)).why).toBe('Too full: lay it one higher');
    floors.set('10,0,10', T.belts.maxFloor);
    expect(planBelt(base, cell, 0, benv(pg)).why).toBeNull();
    // The cell above too-full ground: the ground under it is support.
    floors.set('10,0,10', 0.9);
    const up = planBelt(base, { x: 10, y: 1, z: 10 }, 0, benv(pg));
    expect([up.why, up.y, up.floor]).toEqual([null, 1, 0]);
    // Partial ground at 0.6 reads solid (its middle is in ground) but is no support: a metre over it would float.
    floors.set('10,0,10', 0.6);
    expect(pg.world(10, 0, 10)).not.toBe(EMPTY);
    expect(planBelt(base, { x: 10, y: 1, z: 10 }, 0, benv(pg)).why).toBe('Needs ground under it');
    // Nor is low partial ground, whose middle reads empty.
    floors.set('10,0,10', 0.3);
    expect(planBelt(base, { x: 10, y: 1, z: 10 }, 0, benv(pg)).why).toBe('Needs ground under it');
  });

  it('refuses a metre straight over or under another', () => {
    const base = new Base(), solidCell: CellAt = (_x, y) => (y <= 0 ? BASALT : EMPTY), floorAt = (c: { y: number }) => (c.y === 0 ? 0.6 : null);
    base.addBelt({ x: 10, y: 1, z: 10, dir: 0, fromKit: true });
    expect(planBelt(base, cell, 0, benv({ world: solidCell, floorAt })).why).toBe('Blocked');
    const under = new Base();
    under.addBelt({ ...cell, dir: 0, fromKit: true, floor: 0.6 });
    expect(planBelt(under, { x: 10, y: 1, z: 10 }, 0, benv({ world: solidCell })).why).toBe('Blocked');
  });

  it('refuses a machine, the builder, a hatch, a post and the port', () => {
    const base = new Base();
    base.add(mod('generator', 30.5, 30.5));
    expect(planBelt(base, { x: 30, y: 0, z: 30 }, 0, benv()).why).toBe('Blocked');
    base.setBuilder(new BuilderUnit(20.5, 0, 20.5, 0));
    expect(planBelt(base, { x: 20, y: 0, z: 20 }, 0, benv()).why).toBe('Blocked');
    base.addHatch({ x: 12, y: 0, z: 12, dir: 0, fromKit: true });
    expect(planBelt(base, { x: 12, y: 0, z: 12 }, 0, benv()).why).toBe('Blocked');
    const bp = builderPost(base.builder!);
    expect(planBelt(base, { x: Math.floor(bp.x), y: 0, z: Math.floor(bp.z) }, 0, benv()).why).toBe('Blocked');
    base.setPort({ kind: 'port', x: 40.5, y: 0, z: 40.5, yaw: 0 });
    expect(planBelt(base, { x: 40, y: 0, z: 40 }, 0, benv()).why).toBe('Blocked');
  });

  it('refuses a machine, a hatch and the builder on a belt metre', () => {
    const base = new Base();
    base.addBelt({ x: 30, y: 0, z: 30, dir: 0, fromKit: true });
    expect(plan(base, 'generator', { x: 30.5, y: 0, z: 30.5 }, 0, env()).why).toBe('Blocked');
    expect(plan(base, 'generator', { x: 36.5, y: 0, z: 30.5 }, 0, env()).why).toBeNull();
    const world: CellAt = (_x, y) => (y < 0 ? BASALT : EMPTY);
    const henv = { world, lander: { x: 0, y: 0, z: 0 }, bodies: [], short: () => null };
    expect(planHatch(base, { x: 30, y: 0, z: 30 }, 0, henv).why).toBe('Blocked');
    expect(planHatch(base, { x: 30, y: -1, z: 30 }, 0, { ...henv, world: (_x, y) => (y < -1 ? BASALT : EMPTY) }).why).toBe('Blocked');
    expect(planHatch(base, { x: 32, y: 0, z: 30 }, 0, henv).why).toBeNull();
    const s = { x: 30.5, y: 0, z: 31, yaw: Math.PI };
    expect(builderFits(base, s)).toBe(false);
    expect(builderFits(base, { ...s, x: 40.5 })).toBe(true);
    // Its arm's post on the belt is refused too.
    const bp = builderPost({ ...s, x: 40.5 }), clear = new Base();
    clear.addBelt({ x: Math.floor(bp.x), y: 0, z: Math.floor(bp.z), dir: 0, fromKit: true });
    expect(builderFits(clear, { ...s, x: 40.5 })).toBe(false);
  });

  it('keeps hand-off spots off belt metres (a footprint each)', () => {
    const base = new Base();
    base.addBelt({ x: 30, y: 0, z: 30, dir: 0, fromKit: true });
    base.addBelt({ x: 31, y: 0, z: 30, dir: 1, fromKit: true });
    const rects = pieceRects(base);
    expect(rects.some((r) => distToRect(r, { x: 30.5, z: 30.5 }) === 0)).toBe(true);
    expect(rects.some((r) => distToRect(r, { x: 31.5, z: 30.5 }) === 0)).toBe(true);
    expect(rects.some((r) => distToRect(r, { x: 33.5, z: 30.5 }) === 0)).toBe(false);
  });

  it('refuses a metre whose top, or a neighbour\'s it changes, would rise into a cell that is not clear', () => {
    // Blocks at (11, 0, 10) (a step's support) and, in the bad case, over the lower metre.
    const solidAt = (cells: string[]): CellAt => (x, y, z) => (y < 0 || cells.includes(`${x},${y},${z}`) ? BASALT : EMPTY);
    // A step up: A at (10, 0, 10) along +x, then B laid at (11, 1, 10): the ramp is on A, its headroom (10, 1, 10).
    const up = new Base();
    up.addBelt({ x: 10, y: 0, z: 10, dir: 1, fromKit: true });
    const b = { x: 11, y: 1, z: 10 };
    expect(planBelt(up, b, 1, benv({ world: solidAt(['11,0,10']) })).why).toBeNull();
    expect(planBelt(up, b, 1, benv({ world: solidAt(['11,0,10', '10,1,10']) })).why).toBe('No room for the ramp');
    // Turned, it still links, so the block over A is in the way.
    expect(planBelt(up, b, 0, benv({ world: solidAt(['11,0,10', '10,1,10']) })).why).toBe('No room for the ramp');
    // Laying the lower metre after the upper one is refused the same way.
    const up2 = new Base();
    up2.addBelt({ x: 11, y: 1, z: 10, dir: 1, fromKit: true });
    expect(planBelt(up2, { x: 10, y: 0, z: 10 }, 1, benv({ world: solidAt(['11,0,10', '10,1,10']) })).why).toBe('No room for the ramp');
    // A step down: A at (10, 1, 10) on a block, B laid at (11, 0, 10): the ramp is on B, its headroom (11, 1, 10).
    const down = new Base();
    down.addBelt({ x: 10, y: 1, z: 10, dir: 1, fromKit: true });
    expect(planBelt(down, { x: 11, y: 0, z: 10 }, 1, benv({ world: solidAt(['10,0,10']) })).why).toBeNull();
    expect(planBelt(down, { x: 11, y: 0, z: 10 }, 1, benv({ world: solidAt(['10,0,10', '11,1,10']) })).why).toBe('No room for the ramp');
    // A dip bridged level: C laid at (12, 1, 10) after A and B lifts B's front edge to 1, so B's headroom must be clear.
    down.addBelt({ x: 11, y: 0, z: 10, dir: 1, fromKit: true });
    const dip = solidAt(['10,0,10', '12,0,10']);
    expect(planBelt(down, { x: 12, y: 1, z: 10 }, 1, benv({ world: dip })).why).toBeNull();
    expect(planBelt(down, { x: 12, y: 1, z: 10 }, 1, benv({ world: solidAt(['10,0,10', '12,0,10', '11,1,10']) })).why).toBe('No room for the ramp');
    // On floors: the top with a rider on it counts. A flat metre on 0.5 keeps under the cell above; on 0.6 it needs it clear.
    const full = solidAt(['10,1,10', '11,1,10', '12,0,10']);
    expect(planBelt(new Base(), { x: 11, y: 0, z: 10 }, 1, benv({ world: full, floorAt: (c) => (c.y === 0 ? 0.5 : null) })).why).toBeNull();
    expect(planBelt(new Base(), { x: 11, y: 0, z: 10 }, 1, benv({ world: full, floorAt: (c) => (c.y === 0 ? 0.6 : null) })).why).toBe('No room for the ramp');
    expect(planBelt(new Base(), { x: 11, y: 0, z: 10 }, 1, benv({ world: solidAt(['12,0,10']), floorAt: (c) => (c.y === 0 ? 0.6 : null) })).why).toBeNull();
    const step = new Base();
    step.addBelt({ x: 10, y: 0, z: 10, dir: 1, fromKit: true, floor: 0.1 });
    expect(planBelt(step, { x: 11, y: 1, z: 10 }, 1, benv({ world: solidAt(['11,0,10', '10,1,10']) })).why).toBe('No room for the ramp');
  });

  it('keeps the cell two up clear too where a rider on a ramp reaches into it', () => {
    const solidAt = (cells: string[]): CellAt => (x, y, z) => (y < 0 || cells.includes(`${x},${y},${z}`) ? BASALT : EMPTY);
    // A on ground 0.6 full at (10, 0, 10), along +x; B laid at (11, 1, 10) on ground 0.8 full: A's top rises to 1.8 + the
    // frame, and a rider on it reaches 2.25, into (10, 2, 10).
    const base = new Base();
    base.addBelt({ x: 10, y: 0, z: 10, dir: 1, fromKit: true, floor: 0.6 });
    const floorAt = (c: { x: number; y: number }) => (c.x === 11 && c.y === 1 ? 0.8 : null);
    const ground = ['10,0,10', '11,0,10', '11,1,10'];
    const b = { x: 11, y: 1, z: 10 };
    expect(planBelt(base, b, 1, benv({ world: solidAt(ground), floorAt })).why).toBeNull();
    expect(planBelt(base, b, 1, benv({ world: solidAt([...ground, '10,2,10']), floorAt })).why).toBe('No room for the ramp');
    // A lower step keeps under the cell two up.
    const low = new Base();
    low.addBelt({ x: 10, y: 0, z: 10, dir: 1, fromKit: true, floor: 0.5 });
    expect(planBelt(low, b, 1, benv({ world: solidAt([...ground, '10,2,10']), floorAt: (c) => (c.x === 11 && c.y === 1 ? 0.5 : null) })).why).toBeNull();
    // Laid, the cells over the ramp's metre are its headroom, two up as well; B's own rider reaches its cell above.
    base.addBelt({ x: 11, y: 1, z: 10, dir: 1, fromKit: true, floor: 0.8 });
    expect([base.rampUnder(10, 1, 10), base.rampUnder(10, 2, 10), base.rampUnder(10, 3, 10)]).toEqual([true, true, false]);
    expect([base.rampUnder(11, 2, 10), base.rampUnder(11, 3, 10)]).toEqual([true, false]);
    low.addBelt({ x: 11, y: 1, z: 10, dir: 1, fromKit: true, floor: 0.5 });
    expect([low.rampUnder(10, 1, 10), low.rampUnder(10, 2, 10)]).toEqual([true, false]);
  });

  it('says where a ramp runs under a cell, so no block is placed into a top\'s headroom', () => {
    const base = new Base();
    for (const [x, y] of [[0, 0], [1, 1], [2, 1], [3, 0]]) base.addBelt({ x, y, z: 0, dir: 1, fromKit: true });
    // The step up's ramp is on (0, 0, 0), the step down's on (3, 0, 0): the cells over them are its headroom.
    expect([base.rampUnder(0, 1, 0), base.rampUnder(3, 1, 0)]).toEqual([true, true]);
    expect([base.rampUnder(1, 2, 0), base.rampUnder(2, 2, 0), base.rampUnder(0, 0, 0), base.rampUnder(9, 1, 9)]).toEqual([false, false, false, false]);
    // In step with the base: the upper metres gone, no ramp.
    base.removeBelt(base.beltAt(1, 1, 0)!.id);
    base.removeBelt(base.beltAt(2, 1, 0)!.id);
    expect([base.rampUnder(0, 1, 0), base.rampUnder(3, 1, 0)]).toEqual([false, false]);
    // A dip bridged level rises into the cell over its low metre. On the flat, a rider on a metre on 0.6 reaches the
    // cell above (top 0.8 plus a drop); on 0.5 it does not.
    const dip = new Base();
    for (const [x, y] of [[0, 1], [1, 0], [2, 1]]) dip.addBelt({ x, y, z: 5, dir: 1, fromKit: true });
    dip.addBelt({ x: 9, y: 0, z: 5, dir: 1, fromKit: true, floor: 0.6 });
    dip.addBelt({ x: 9, y: 0, z: 8, dir: 1, fromKit: true, floor: 0.5 });
    expect([dip.rampUnder(1, 1, 5), dip.rampUnder(9, 1, 5), dip.rampUnder(9, 1, 8)]).toEqual([true, true, false]);
  });

  it('refuses with no kit left', () => {
    expect(planBelt(new Base(), cell, 0, benv({ short: (k) => (k === 'belt' ? 'None left in the kit' : null) })).why).toBe('None left in the kit');
  });

  it('builds a metre from the kit and a take-back returns it', () => {
    const base = new Base(), rev = base.revision;
    base.build(planBelt(base, cell, 2, benv()), true);
    expect(base.belts).toHaveLength(1);
    expect(base.belts[0]).toMatchObject({ x: 10, y: 0, z: 10, dir: 2, fromKit: true });
    expect(base.kit.belt).toBe(STARTER_KIT.belt - 1);
    expect(base.revision).toBeGreaterThan(rev);
    base.takeBack({ kind: 'belt', belt: base.belts[0] });
    expect(base.belts).toHaveLength(0);
    expect(base.kit.belt).toBe(STARTER_KIT.belt);
    base.build(planBelt(base, cell, 2, benv()), false);
    base.takeBack({ kind: 'belt', belt: base.belts[0] });
    expect(base.kit.belt).toBe(STARTER_KIT.belt);
  });

  it('picks a belt metre along the view', () => {
    const base = new Base(), b = base.addBelt({ x: 5, y: 0, z: 0, dir: 0, fromKit: true });
    expect(pickPiece(base, { x: 5.5, y: 1, z: -3 }, { x: 0, y: -0.2, z: 1 }, 12)).toEqual({ kind: 'belt', belt: b });
  });

  it('protects the cell under a belt and its own cell\'s ground, and none beside it', () => {
    const base = new Base();
    base.addBelt({ x: 10, y: 0, z: 10, dir: 0, fromKit: true, floor: 0.4 });
    expect(base.protects({ x: 10, y: -1, z: 10 })).toBe(true);
    expect(base.protects({ x: 10, y: 0, z: 10 })).toBe(true);
    expect(base.protects({ x: 10, y: 1, z: 10 })).toBe(false);
    expect(base.protects({ x: 11, y: -1, z: 10 })).toBe(false);
    expect(base.protects({ x: 10, y: -2, z: 10 })).toBe(false);
  });

  it("adds a 'belt' slab per belt, a cell wide and T.belts.height tall", () => {
    const base = new Base();
    base.addBelt({ x: 10, y: 0, z: 10, dir: 1, fromKit: true });
    base.addBelt({ x: 11, y: 1, z: 10, dir: 1, fromKit: true });
    const s = base.shape();
    expect(s.count).toBe(2);
    expect(s.solid(10.1, 0.1, 10.9)).toBe(true);
    expect(s.solid(10.9, T.belts.height - 0.01, 10.1)).toBe(true);
    expect(s.solid(10.5, T.belts.height + 0.05, 10.5)).toBe(false);
    expect(s.solid(11.5, 1.1, 10.5)).toBe(true);
    expect(s.solid(12.5, 0.1, 10.5)).toBe(false);
    // On partial ground the slab is flat at the floor, up to floor + height.
    const on = new Base();
    on.addBelt({ x: 10, y: 0, z: 10, dir: 1, fromKit: true, floor: 0.5 });
    const t = on.shape();
    expect([t.solid(10.5, 0.45, 10.5), t.solid(10.5, 0.55, 10.5), t.solid(10.5, 0.5 + T.belts.height + 0.05, 10.5)]).toEqual([false, true, false]);
  });

  it('saves and loads belts with a rider passed through; older records have none and a kit of 100 less the metres', () => {
    const base = new Base();
    base.addBelt({ x: 10, y: 0, z: 10, dir: 1, fromKit: true });
    const b2 = base.addBelt({ x: 11, y: 0, z: 10, dir: 2, fromKit: false, floor: 0.35 });
    base.belts[1].rider = { item: { kind: 'block', material: 3 }, progress: 0.25 };
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    expect(j.belts).toHaveLength(2);
    const back = Base.fromJSON(j);
    expect(back.belts).toEqual(base.belts);
    expect(back.belts[1].id).toBe(b2.id);
    expect(back.belts[0].rider).toBeUndefined();
    expect(back.belts.map((b) => b.floor)).toEqual([0, 0.35]);
    // An older record's metres have no floor: their cells were cleared, so they rest on 0.
    const noFloor = JSON.parse(JSON.stringify(base.toJSON()));
    for (const b of noFloor.belts) delete b.floor;
    expect(Base.fromJSON(noFloor).belts.map((b) => b.floor)).toEqual([0, 0]);
    const badFloor = JSON.parse(JSON.stringify(base.toJSON()));
    badFloor.belts[0].floor = 1.5;
    expect(() => Base.fromJSON(badFloor)).toThrow('Base is corrupt');
    expect(JSON.parse(JSON.stringify(back.toJSON()))).toEqual(j);
    const old = JSON.parse(JSON.stringify(new Base().toJSON()));
    delete old.belts;
    delete old.kit.belt;
    const o = Base.fromJSON(old);
    expect(o.belts).toEqual([]);
    expect(o.kit.belt).toBe(STARTER_KIT.belt);
    const withOne = JSON.parse(JSON.stringify(base.toJSON()));
    delete withOne.kit.belt;
    expect(Base.fromJSON(withOne).kit.belt).toBe(STARTER_KIT.belt - 2);
    const corrupt = JSON.parse(JSON.stringify(base.toJSON()));
    corrupt.belts[0].dir = 7;
    expect(() => Base.fromJSON(corrupt)).toThrow('Base is corrupt');
  });

  it("saves and loads the order to the hold and riders' order tags; an older record has none; a corrupt one is refused", () => {
    const base = new Base(), m = base.add(mod('storage', 0, 0)), basalt = { kind: 'block', material: BASALT } as const;
    const ctx = { held: 5, kg: 3000, freeKg: 1e6, canSend: true, unitName: 'Storage 1' };
    expect(base.orders.add(m.id, basalt, 3, ctx)).toBeNull();
    base.orders.onSent(base.orders.lines[0].id);
    base.addBelt({ x: 10, y: 0, z: 10, dir: 1, fromKit: true });
    base.belts[0].rider = { item: basalt, progress: 0.5, order: base.orders.lines[0].id };
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    expect(j.orders.lines).toHaveLength(1);
    const back = Base.fromJSON(j);
    expect(back.orders.toJSON()).toEqual(base.orders.toJSON());
    expect(back.belts[0].rider).toEqual(base.belts[0].rider);
    expect(JSON.parse(JSON.stringify(back.toJSON()))).toEqual(j);
    const old = structuredClone(j);
    delete old.orders;
    expect(Base.fromJSON(old).orders.lines).toEqual([]);
    const bad = (f: (c: typeof j) => void) => {
      const c = structuredClone(j);
      f(c);
      return () => Base.fromJSON(c);
    };
    expect(bad((c) => (c.orders.lines[0].sent = 7))).toThrow('Base is corrupt');
    // A rider tag that is no order id, and a line marked gone with anything but true.
    expect(bad((c) => (c.orders.lines[0].gone = false))).toThrow('Base is corrupt');
    expect(bad((c) => (c.belts[0].rider.order = -2))).toThrow('Base is corrupt');
    expect(bad((c) => (c.belts[0].rider.order = 1.5))).toThrow('Base is corrupt');
  });

  it('loads a save whose order lines outlive their taken-back units: a sent line and a done line', () => {
    const base = new Base(), basalt = { kind: 'block', material: BASALT } as const;
    const a = base.add(mod('storage', 0, 0)), b = base.add(mod('storage', 20, 0)), keep = base.add(mod('storage', 40, 0));
    const ctx = { held: 5, kg: 3000, freeKg: 1e6, canSend: true, unitName: 'Storage 1' };
    for (const u of [a, b, keep]) expect(base.orders.add(u.id, basalt, 2, ctx)).toBeNull();
    const [la, lb] = base.orders.lines;
    // A: one sent, one not. B: both sent and aboard (done).
    base.orders.onSent(la.id);
    for (let k = 0; k < 2; k++) {
      base.orders.onSent(lb.id);
      base.orders.onArrived(lb.id);
    }
    base.remove(a.id);
    base.remove(b.id);
    const j = JSON.parse(JSON.stringify(base.toJSON()));
    const back = Base.fromJSON(j);
    expect(back.orders.lines.map((l) => [l.unit, l.n, l.sent, l.aboard, l.gone ?? false])).toEqual([
      [a.id, 1, 1, 0, true], [b.id, 2, 2, 2, true], [keep.id, 2, 0, 0, false],
    ]);
    expect(JSON.parse(JSON.stringify(back.toJSON()))).toEqual(j);
    // A line naming a unit that is missing but not marked gone (written some other way) loads as gone.
    const odd = structuredClone(j);
    odd.orders.lines[2].unit = 999;
    delete odd.orders.lines[2].gone;
    odd.orders.lines[2].sent = 1;
    const o = Base.fromJSON(odd);
    expect(o.orders.lines[2]).toMatchObject({ unit: 999, n: 1, sent: 1, gone: true });
  });
});

describe('piece settings (equipment screens, 1)', () => {
  const kitMod = (kind: ModuleKind, x: number): NewModule => ({ ...mod(kind, x, 0), fromKit: true });
  it('stores defaults and changes', () => {
    const b = new Base();
    const bat = b.add(kitMod('battery', 0)), pole = b.addPole({ x: 5, y: 0, z: 0, bracket: false, fromKit: true });
    const lift = b.addLift({ x: 9, z: 0, y0: 0, y1: 4, fromKit: true }), big = b.addLift({ x: 20, z: 0, y0: 0, y1: 4, fromKit: true, size: 2 });
    expect(b.settingsOf(bat.id)).toBe(DEFAULTS.battery);
    expect(b.settingsOf(pole.id)).toBeNull();
    expect(b.screenKindOf(big.id)).toBe('lift');
    const rev = b.settingsRevision;
    expect(b.setSetting(bat.id, 'mode', 'give')).toBe(true);
    expect(b.setting(bat.id, 'battery').mode).toBe('give');
    expect(b.settingsRevision).toBe(rev + 1);
    expect(b.setSetting(bat.id, 'stopAt', 0.9)).toBe(false);
    expect(b.setSetting(pole.id, 'on', false)).toBe(false);
    expect(b.setSetting(lift.id, 'waitsAt', 'top')).toBe(false);
    expect(b.settingsRevision).toBe(rev + 1);
    expect(b.setSetting(big.id, 'waitsAt', 'surface')).toBe(true);
  });

  it('forgets settings of a removed piece', () => {
    const b = new Base();
    const bat = b.add(kitMod('battery', 0)), lift = b.addLift({ x: 9, z: 0, y0: 0, y1: 4, fromKit: true });
    b.setSetting(bat.id, 'mode', 'give');
    b.setSetting(lift.id, 'waitsAt', 'surface');
    b.remove(bat.id);
    b.removeLift(lift.id);
    b.add(kitMod('battery', 0));
    expect('settings' in b.toJSON()).toBe(false);
    expect(b.settingsOf(bat.id)).toBeNull();
  });

  it('saves only non-default settings and round-trips them', () => {
    const b = new Base();
    const bat = b.add(kitMod('battery', 0)), st = b.add(kitMod('storage', 10));
    expect('settings' in b.toJSON()).toBe(false);
    b.setSetting(bat.id, 'priority', 'high');
    b.setSetting(st.id, 'takesIn', 'ore');
    b.setSetting(st.id, 'arm', 'working');
    const j = b.toJSON();
    expect(j.settings).toEqual([{ id: bat.id, s: { priority: 'high' } }, { id: st.id, s: { takesIn: 'ore' } }]);
    const r = Base.fromJSON(JSON.parse(JSON.stringify(j)));
    expect(r.setting(bat.id, 'battery').priority).toBe('high');
    expect(r.setting(st.id, 'storage').takesIn).toBe('ore');
    expect(r.setting(st.id, 'storage').arm).toBe('working');
  });

  it('loads an old save with defaults', () => {
    const b = new Base();
    const bat = b.add(kitMod('battery', 0));
    const j = JSON.parse(JSON.stringify(b.toJSON()));
    delete j.settings;
    expect(Base.fromJSON(j).settingsOf(bat.id)).toBe(DEFAULTS.battery);
  });

  it('refuses a corrupt settings list', () => {
    const b = new Base();
    const bat = b.add(kitMod('battery', 0));
    const pole = b.addPole({ x: 5, y: 0, z: 0, bracket: false, fromKit: true });
    const hatch = b.addHatch({ x: 40, y: 0, z: 0, dir: 1, fromKit: true });
    const base = JSON.parse(JSON.stringify(b.toJSON()));
    const load = (settings: unknown) => () => Base.fromJSON({ ...base, settings });
    expect(load([{ id: bat.id, s: { mode: 'give' } }])).not.toThrow();
    for (const id of [pole.id, hatch.id, 999]) expect(load([{ id, s: { mode: 'give' } }])).toThrow('Base is corrupt');
    expect(load([{ id: bat.id, s: { mode: 'give' } }, { id: bat.id, s: { priority: 'low' } }])).toThrow('Base is corrupt');
    expect(load([{ id: bat.id, s: { colour: 'red' } }])).toThrow('Base is corrupt');
    expect(load([{ id: bat.id, s: { mode: 'off' } }])).toThrow('Base is corrupt');
  });
});

describe('reactors in saves and moves (reactors design)', () => {
  it("keeps each reactor's fuel, heat and SCRAM through a save, and loads an older record with fresh reactors", () => {
    const b = new Base(), id = b.add({ kind: 'smr', x: 0, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0], fromKit: true }).id;
    Object.assign(b.reactors.get(id)!, { fuel: 12.5, heat: 410, scram: true, open: 0.5 });
    const back = Base.fromJSON(JSON.parse(JSON.stringify(b.toJSON())));
    expect(back.reactors.get(id)).toEqual({ fuel: 12.5, heat: 410, scram: true, open: 1 });
    const old = b.toJSON() as unknown as Record<string, unknown>;
    delete old.reactors;
    expect(Base.fromJSON(old).reactors.get(id)).toEqual({ fuel: 0, heat: T.reactor.coldC, scram: false, open: 1 });
    // Fuel over the tank is cut to it; a reactor entry for a machine that isn't a reactor is corrupt.
    const over = { ...b.toJSON(), reactors: [{ id, fuel: 99, heat: 20 }] };
    expect(Base.fromJSON(over).reactors.get(id)!.fuel).toBe(30);
    const gen = b.add({ kind: 'generator', x: 9, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0] }).id;
    expect(() => Base.fromJSON({ ...b.toJSON(), reactors: [{ id: gen, fuel: 1, heat: 20 }] })).toThrow('Base is corrupt');
  });

  it('saves a moving reactor in its place, and leaves reactors out of a base with none', () => {
    const b = new Base();
    expect(b.toJSON().reactors).toBeUndefined();
    const g = b.add({ kind: 'generator', x: 9, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0] });
    const m = b.add({ kind: 'smr', x: 0, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0], fromKit: true });
    Object.assign(b.reactors.get(m.id)!, { fuel: 2, heat: 100 });
    const j = JSON.parse(JSON.stringify(b.toJSON()));
    b.pickUp({ kind: 'module', module: m });
    expect(JSON.parse(JSON.stringify(b.toJSON()))).toEqual(j);
    expect(g.kind).toBe('generator');
  });

  it('moves a reactor with its fuel and heat, and refuses to take one back holding a kilogram of fuel', () => {
    const b = new Base(), m = b.add({ kind: 'smr', x: 0, y: 0, z: 0, yaw: 0, legs: [0, 0, 0, 0], fromKit: true });
    b.reactors.get(m.id)!.fuel = 3;
    b.pickUp({ kind: 'module', module: m });
    expect(b.reactors.has(m.id)).toBe(false);
    b.putBack();
    expect(b.reactors.get(m.id)!.fuel).toBe(3);
    expect(removeRefusal(b, m.id, { x: 50, y: 0, z: 50 })).toBe('It holds fuel: burn it first');
    b.reactors.get(m.id)!.fuel = 0.4;
    expect(removeRefusal(b, m.id, { x: 50, y: 0, z: 50 })).toBeNull();
  });

  it('sets a moved reactor down on its new id with its fuel and heat', () => {
    const b = new Base(), m = b.add({ kind: 'smr', x: 0, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    Object.assign(b.reactors.get(m.id)!, { fuel: 7, heat: 200 });
    b.pickUp({ kind: 'module', module: m });
    b.setDown({ kind: 'smr', x: 20, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], why: null, wires: [] });
    const now = b.modules.find((x) => x.kind === 'smr')!;
    expect(now.id).not.toBe(m.id);
    expect(b.reactors.get(now.id)).toMatchObject({ fuel: 7, heat: 200 });
    expect(b.reactors.has(m.id)).toBe(false);
  });

  it("looks up over a reactor's radiators as soon as one is placed or moved, then on the session's period", () => {
    const b = new Base();
    expect(b.radiatorsDue).toBe(false);
    const m = b.add({ kind: 'smr', x: 0, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    expect(b.radiatorsDue).toBe(true);
    // A roof over everything: every radiator point covered.
    b.lookUpRadiators((_x, y) => (y > 10 && y < 11 ? 1 : -1));
    expect(b.radiatorsDue).toBe(false);
    expect(b.reactors.get(m.id)!.open).toBe(0);
    b.pickUp({ kind: 'module', module: m });
    b.setDown({ kind: 'smr', x: 20, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], why: null, wires: [] });
    expect(b.radiatorsDue).toBe(true);
    b.lookUpRadiators(() => -1);
    expect(b.reactors.get(b.modules[0].id)!.open).toBe(1);
  });

  it('the session looks up when due at once, then every reactor.skyEvery s (skyStep)', () => {
    const b = new Base(), m = b.add({ kind: 'smr', x: 0, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    let roof = true, looks = 0;
    const solid: Solidity = (_x, y) => { looks++; return roof && y > 10 && y < 11 ? 1 : -1; };
    b.skyStep(0.01, solid);
    expect(b.radiatorsDue).toBe(false);
    expect(b.reactors.get(m.id)!.open).toBe(0);
    roof = false;
    looks = 0;
    b.skyStep(T.reactor.skyEvery / 2, solid);
    expect(looks).toBe(0);
    expect(b.reactors.get(m.id)!.open).toBe(0);
    b.skyStep(T.reactor.skyEvery / 2 + 0.01, solid);
    expect(b.reactors.get(m.id)!.open).toBe(1);
    // Due again (moved or placed): at once, whatever the period.
    roof = true;
    b.radiatorsDue = true;
    b.skyStep(0.01, solid);
    expect(b.reactors.get(m.id)!.open).toBe(0);
  });

  it('hands its news over once (takeNews)', () => {
    const b = new Base(), said: string[] = [];
    expect(b.takeNews((t) => said.push(t))).toBe(false);
    b.news.push('Small reactor 1 shut down', 'A 1000 kW reactor has arrived');
    expect(b.takeNews((t) => said.push(t))).toBe(true);
    expect(b.takeNews((t) => said.push(t))).toBe(false);
    expect(said).toEqual(['Small reactor 1 shut down', 'A 1000 kW reactor has arrived']);
    expect(b.news).toEqual([]);
  });

  it('refuses Start while the core is over restartC, and says why', () => {
    const b = new Base(), m = b.add({ kind: 'smr', x: 0, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    b.setSetting(m.id, 'run', false);
    Object.assign(b.reactors.get(m.id)!, { heat: T.reactor.restartC + 50, scram: true });
    expect(b.setSetting(m.id, 'run', true)).toBe(false);
    expect(b.startRefusal(m.id)).toBe(`Too hot to start: ${T.reactor.restartC + 50} °C; it starts at ${T.reactor.restartC} °C or under`);
    b.reactors.get(m.id)!.heat = T.reactor.restartC;
    expect(b.startRefusal(m.id)).toBeNull();
    expect(b.setSetting(m.id, 'run', true)).toBe(true);
  });
});

describe('the fuel tray in saves (reactors design)', () => {
  it("keeps the fuel tray, the enricher's hopper and its arms' uranium through a save; older records have none", () => {
    const b = new Base();
    b.fuelReady = 3.5; b.fuelHopper = 1.25; b.fuelMade = 7;
    b.uraniumIn.put.add({ kind: 'ore', slot: 2 }, 900);
    const back = Base.fromJSON(JSON.parse(JSON.stringify(b.toJSON())));
    expect([back.fuelReady, back.fuelHopper, back.fuelMade]).toEqual([3.5, 1.25, 7]);
    expect(back.uraniumIn.count()).toBe(1);
    const old = b.toJSON() as unknown as Record<string, unknown>;
    delete old.fuel;
    delete old.uraniumIn;
    const o = Base.fromJSON(old);
    expect([o.fuelReady, o.fuelHopper, o.fuelMade, o.uraniumIn.count()]).toEqual([0, 0, 0, 0]);
    // Blocks in the uranium hopper are corrupt; a tray over trayKg is cut to it.
    const blocks = b.toJSON();
    const withBlock = new Cargo(Infinity);
    withBlock.add({ kind: 'block', material: 1 }, 1000);
    blocks.uraniumIn = withBlock.toJSON();
    expect(() => Base.fromJSON(blocks)).toThrow('Base is corrupt');
    expect(Base.fromJSON({ ...b.toJSON(), fuel: { ready: 999, hopper: 0, made: 0 } }).fuelReady).toBe(T.enricher.trayKg);
  });

  it('loads a tray a float hair under 0 as empty, still refuses a really negative one, and cuts the hopper to trayKg', () => {
    const b = new Base();
    const hair = Base.fromJSON({ ...b.toJSON(), fuel: { ready: -1e-13, hopper: 0, made: 0 } });
    expect(hair.fuelReady).toBe(0);
    expect(() => Base.fromJSON({ ...b.toJSON(), fuel: { ready: -0.5, hopper: 0, made: 0 } })).toThrow('Base is corrupt');
    expect(Base.fromJSON({ ...b.toJSON(), fuel: { ready: 0, hopper: 1e9, made: 0 } }).fuelHopper).toBe(T.enricher.trayKg);
  });
});
