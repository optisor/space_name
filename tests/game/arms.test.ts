import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BUILDER_ARM, BaseArms, PORT_ARM, builderSite, enricherSite, extractorSite, handOffSpot, portSite, storageSite } from '../../src/game/arms';
import { BELT_OWNER } from '../../src/game/belts';
import type { Dir } from '../../src/game/base';
import { Base, builderLooked, builderRect, distToRect, rectOf, toLocal, turn } from '../../src/game/base';
import { feedIce, feedUranium } from '../../src/game/baseCost';
import { BuilderUnit } from '../../src/game/builderUnit';
import { Cargo } from '../../src/game/cargo';
import { itemKg } from '../../src/game/mass';
import { heldIn, kgIn, type OrderCtx, type OrderItem } from '../../src/game/orders';
import { MuleGround } from '../../src/game/muleGround';
import { Player, type MoveEnv, type MoveInput, type Solidity } from '../../src/game/player';
import { BASALT, BRICK, GRAVEL, ICE, REGOLITH } from '../../src/geology/materials';
import { Drops, NO_OWNER, type Pickup } from '../../src/voxel/drops';

const DT = 1 / 60;
const A = T.base.arm;
const far = { x: 500, y: 500, z: 500 };
const COMM: readonly string[] = [];
const block = (material: number): Pickup => ({ kind: 'block', material, slot: 0, tonnes: 0 });
const legs = [0.3, 0.3, 0.3, 0.3];

/** Drops (material, x, z) on flat ground at y = 0, rested, lasting until taken. */
function lay(...at: [number, number, number][]): Drops {
  const drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6);
  drops.setLife(Infinity);
  drops.put(at.map(([m]) => block(m)), at.map(([, x, z]) => ({ x, y: 0.5, z })));
  for (let i = 0; i < 120; i++) drops.step(DT, far);
  return drops;
}

/** Flat ground at y = 0, as `lay` lays drops on. */
const FLAT_GROUND = (): number => 0;

/** Steps the arms then the drops, as a frame does; how many drops landed. */
function run(arms: BaseArms, base: Base, drops: Drops, seconds: number): number {
  let n = 0;
  for (let s = 0; s < seconds - 1e-9; s += DT) {
    n += arms.step(DT, base, drops, null, FLAT_GROUND);
    drops.step(DT, far);
  }
  return n;
}

/** A base whose builder (at the origin, its front to −z) runs a long job and has one brick queued. */
function busyBuilder(): Base {
  const base = new Base(), u = new BuilderUnit(0, 0, 0, Math.PI);
  u.enqueue('brick', 1);
  u.job = { recipe: 'glass', left: 1000 };
  base.setBuilder(u);
  return base;
}

describe('where the arms stand', () => {
  it('stands each post just off its machine, behind its front, on blocks the base keeps whole', () => {
    const u = new BuilderUnit(4, 2, -3, Math.PI), s = builderSite(u), base = new Base();
    base.setBuilder(u);
    expect(distToRect(builderRect(u), s.foot)).toBeGreaterThan(0.2);
    expect(distToRect(builderRect(u), s.foot)).toBeLessThan(T.base.protect.margin);
    expect(toLocal(u, s.foot.x, s.foot.z)[1]).toBeLessThan(0);
    expect(s.foot.y).toBe(2);
    expect(s.into.y).toBeCloseTo(2 + A.into.builder[1], 9);
    expect(base.protects({ x: Math.floor(s.foot.x), y: Math.floor(s.foot.y) - 1, z: Math.floor(s.foot.z) })).toBe(true);
    const m = base.add({ kind: 'extractor', x: 20, y: 1, z: 0, yaw: Math.PI / 2, legs: [0.4, 0.6, 0.5, 0.3] }), e = extractorSite(m);
    expect(distToRect(rectOf(m), e.foot)).toBeGreaterThan(0.2);
    expect(distToRect(rectOf(m), e.foot)).toBeLessThan(T.base.protect.margin);
    expect(e.foot.y).toBeCloseTo(1 - 0.6, 9);
    expect(e.into.y).toBeCloseTo(1 + A.into.extractor[1], 9);
    expect(base.protects({ x: Math.floor(e.foot.x), y: Math.floor(e.foot.y) - 1, z: Math.floor(e.foot.z) })).toBe(true);
  });
});

describe('the arms at work (machine arms design, 2)', () => {
  it("folds each claw over its post, clear of its machine's hull and the builder's solar panel", () => {
    const base = new Base(), u = new BuilderUnit(4, 2, -3, Math.PI);
    base.setBuilder(u);
    const m = base.add({ kind: 'extractor', x: 20, y: 1, z: 0, yaw: Math.PI / 3, legs: [0.4, 0.6, 0.5, 0.3] });
    const arms = new BaseArms(COMM);
    arms.sync(base, lay());
    const [b, e] = arms.list;
    // The panel stands on the builder's top inside its footprint: a claw outside the footprint is clear of both.
    expect(distToRect(builderRect(u), b.claw)).toBeGreaterThan(A.postWidth / 2);
    expect(distToRect(rectOf(m), e.claw)).toBeGreaterThan(A.postWidth / 2);
    for (const a of [b, e]) {
      expect(Math.hypot(a.claw.x - a.site.foot.x, a.claw.z - a.site.foot.z)).toBeLessThan(A.postWidth / 2);
      expect(a.claw.y).toBeGreaterThan(a.site.foot.y + A.shoulder);
    }
  });

  it('holds an arm still while its guard says wait, and lets it carry on after', () => {
    const base = busyBuilder(), f = builderSite(base.builder!).foot, drops = lay([REGOLITH, f.x - 2, f.z + 1]), arms = new BaseArms(COMM);
    let wait = false;
    const guard = () => wait;
    for (let s = 0; s < 0.5; s += DT) arms.step(DT, base, drops, null, FLAT_GROUND, null, guard);
    const a = arms.list.find((x) => x.key === BUILDER_ARM)!;
    expect(a.phase).not.toBe('rest');
    wait = true;
    const claw = { ...a.claw }, t = a.t;
    for (let s = 0; s < 1; s += DT) arms.step(DT, base, drops, null, FLAT_GROUND, null, guard);
    expect(a.claw).toEqual(claw);
    expect(a.t).toBe(t);
    wait = false;
    expect(run(arms, base, drops, 4)).toBe(1);
  });

  it('brings the builder only what its queue lacks, from within 5 m, and leaves the rest', () => {
    const base = busyBuilder(), f = builderSite(base.builder!).foot;
    const drops = lay([REGOLITH, f.x - 2, f.z + 1], [REGOLITH, f.x + 1, f.z + 3], [REGOLITH, f.x - 3, f.z - 2], [ICE, f.x, f.z + 2], [REGOLITH, f.x + 6, f.z]);
    const arms = new BaseArms(COMM);
    expect(run(arms, base, drops, 12)).toBe(2);
    expect(arms.list.map((a) => a.key)).toEqual([BUILDER_ARM]);
    expect(base.builder!.input.put.count(REGOLITH)).toBe(2);
    expect(drops.items.map((d) => d.material).sort((a, b) => a - b)).toEqual([ICE, REGOLITH, REGOLITH].sort((a, b) => a - b));
  });

  it('carries a drop from the far side over its machine, never through it', () => {
    const half = T.blockDig.dropSize / 2;
    // Each machine with its footprint, its floor's bottom (legs' feet) and top, and a drop on its far side from the post.
    const cases = (() => {
      const eb = new Base(), m = eb.add({ kind: 'extractor', x: 0, y: 0.3, z: 0, yaw: 0.4, legs });
      const bb = busyBuilder(), u = bb.builder!;
      const at = (o: { x: number; z: number; yaw: number }, lx: number, lz: number): [number, number] => {
        const [x, z] = turn(lx, lz, o.yaw);
        return [o.x + x, o.z + z];
      };
      return [
        { base: eb, rect: rectOf(m), low: 0, top: 0.3 + 2.5, material: ICE, drop: at(m, -1.6, 0.6) },
        { base: bb, rect: builderRect(u), low: 0, top: T.base.builder.size[1], material: REGOLITH, drop: at(u, -1.4, 0.3) },
      ];
    })();
    for (const c of cases) {
      const drops = lay([c.material, ...c.drop]), arms = new BaseArms(COMM), d = drops.items[0];
      let swung = 0, landed = 0;
      for (let s = 0; s < 4 && !landed; s += DT) {
        landed += arms.step(DT, c.base, drops);
        drops.step(DT, far);
        const a = arms.list[0];
        if (a.phase !== 'swing') continue;
        swung++;
        // Lowered straight down into the hopper at the end: that column is the way in.
        if (Math.hypot(d.x - a.site.into.x, d.z - a.site.into.z) < 1e-6) continue;
        const inside = distToRect(c.rect, d) < half && d.y - half < c.top && d.y + half > c.low;
        expect(inside).toBe(false);
      }
      expect([swung > 30, landed]).toEqual([true, 1]);
    }
  });

  it("says whether the builder's arm is fetching a block for it", () => {
    const base = busyBuilder(), f = builderSite(base.builder!).foot, drops = lay([REGOLITH, f.x - 2, f.z + 1]);
    const arms = new BaseArms(COMM);
    expect(arms.fetching()).toBe(false);
    run(arms, base, drops, 0.1);
    expect(arms.fetching()).toBe(true);
    run(arms, base, drops, A.reachSeconds + A.gripSeconds);
    expect([arms.list[0].phase, arms.fetching()]).toEqual(['swing', true]);
    run(arms, base, drops, 2);
    expect(arms.fetching()).toBe(false);
  });

  it("fills the extractor's hopper with ice from within 5 m up to iceHopper, and takes more as the extractor uses it", () => {
    const base = new Base(), m = base.add({ kind: 'extractor', x: 0, y: 0.3, z: 0, yaw: 0, legs }), f = extractorSite(m).foot;
    const ice: [number, number, number][] = [];
    for (let i = 0; i < A.iceHopper + 2; i++) ice.push([ICE, f.x + 1 + (i % 3), f.z - 1 - Math.floor(i / 3)]);
    const drops = lay(...ice, [REGOLITH, f.x + 1, f.z + 1]);
    const arms = new BaseArms(COMM);
    run(arms, base, drops, 30);
    expect(base.iceIn.count()).toBe(A.iceHopper);
    expect(drops.items).toHaveLength(3);
    expect(feedIce(base.iceIn.put, new Cargo(Infinity), COMM)).toBeGreaterThan(0);
    expect(base.iceIn.count()).toBe(A.iceHopper - 1);
    run(arms, base, drops, 4);
    expect(base.iceIn.count()).toBe(A.iceHopper);
    expect(drops.items.filter((d) => d.material === ICE)).toHaveLength(1);
  });

  it("keeps an extractor's arm still while its machine unfolds, then sets it to work", () => {
    const base = new Base(), m = base.add({ kind: 'extractor', x: 0, y: 0.3, z: 0, yaw: 0, legs }), f = extractorSite(m).foot;
    const drops = lay([ICE, f.x + 1.5, f.z - 1]), arms = new BaseArms(COMM);
    let unfolding = true;
    const waits = (key: number) => unfolding && key === m.id;
    for (let s = 0; s < 2; s += DT) {
      arms.step(DT, base, drops, waits);
      drops.step(DT, far);
    }
    expect([arms.list[0].phase, drops.owner(drops.items[0].id)]).toEqual(['rest', NO_OWNER]);
    unfolding = false;
    arms.step(DT, base, drops, waits);
    expect(arms.list[0].phase).toBe('reach');
  });

  it("feeds the extractor from its hopper's ice first, then the hold's", () => {
    const input = new Cargo(Infinity), hold = new Cargo(Infinity), ice = { kind: 'block', material: ICE } as const;
    input.add(ice, itemKg(ice));
    hold.add(ice, itemKg(ice));
    expect(feedIce(input, hold, COMM)).toBeCloseTo(itemKg(ice), 9);
    expect([input.count(ICE), hold.count(ICE)]).toEqual([0, 1]);
    expect(feedIce(input, hold, COMM)).toBeCloseTo(itemKg(ice), 9);
    expect(hold.count(ICE)).toBe(0);
    expect(feedIce(input, hold, COMM)).toBe(0);
  });

  it('never sends two arms for one drop', () => {
    const base = new Base();
    const m1 = base.add({ kind: 'extractor', x: 0, y: 0.3, z: 0, yaw: 0, legs });
    base.add({ kind: 'extractor', x: 0, y: 0.3, z: -4, yaw: 0, legs });
    const f = extractorSite(m1).foot, drops = lay([ICE, f.x + 1.5, f.z - 2]);
    const arms = new BaseArms(COMM);
    run(arms, base, drops, 0.1);
    expect(arms.list).toHaveLength(2);
    expect(arms.list.filter((a) => a.phase === 'reach')).toHaveLength(1);
    run(arms, base, drops, 4);
    expect(base.iceIn.count()).toBe(1);
  });

  it("saves a drop in the claw as the machine's input, and lets it fall when the machine goes", () => {
    const base = busyBuilder(), f = builderSite(base.builder!).foot, drops = lay([REGOLITH, f.x - 2, f.z + 1]);
    const arms = new BaseArms(COMM);
    run(arms, base, drops, A.reachSeconds + A.gripSeconds + 0.3);
    const arm = arms.list[0], d = arm.target!;
    expect(arm.phase).toBe('swing');
    expect(Base.fromJSON(JSON.parse(JSON.stringify(base.toJSON()))).builder!.input.put.count(REGOLITH)).toBe(1);
    expect(drops.saved()).toEqual([]);
    expect(base.builder!.input.put.count(REGOLITH)).toBe(0);
    base.setBuilder(null);
    run(arms, base, drops, 3);
    expect(arms.list).toEqual([]);
    expect([d.held, d.resting]).toEqual([false, true]);
    expect(drops.items).toEqual([d]);
  });

  it("never frees a claim in another visit's drops: arms that meet new drops forget their old claims", () => {
    const base = busyBuilder(), f = builderSite(base.builder!).foot, at: [number, number, number] = [REGOLITH, f.x - 2, f.z + 1];
    const old = new BaseArms(COMM), drops = lay(at);
    run(old, base, drops, 0.1);
    expect(old.list[0].phase).toBe('reach');
    // The next visit: its drops laid again (the same ids), one claimed by that visit's builder arm; its builder idle, so
    // nothing the old arms do afresh claims it.
    const next = new Base(), again = lay(at), d = again.items[0];
    next.setBuilder(new BuilderUnit(0, 0, 0, Math.PI));
    expect(again.claim(d, BUILDER_ARM)).toBe(true);
    old.step(DT, next, again);
    expect(again.owner(d.id)).toBe(BUILDER_ARM);
    expect(old.list.map((a) => a.phase)).toEqual(['rest']);
  });

  it('lands a drop in the claw in its input when the drops it came from are gone', () => {
    const base = busyBuilder(), f = builderSite(base.builder!).foot, drops = lay([REGOLITH, f.x - 2, f.z + 1]);
    const arms = new BaseArms(COMM);
    run(arms, base, drops, A.reachSeconds + A.gripSeconds + 0.3);
    expect(arms.list[0].phase).toBe('swing');
    arms.step(DT, base, lay());
    expect(base.builder!.input.put.count(REGOLITH)).toBe(1);
    expect(base.builder!.input.count()).toBe(1);
  });

  it("keeps the extractor hopper's ice through a save, and loads an older base with none", () => {
    const base = new Base(), ice = { kind: 'block', material: ICE } as const;
    base.iceIn.put.add(ice, itemKg(ice));
    expect(Base.fromJSON(JSON.parse(JSON.stringify(base.toJSON()))).iceIn.put.count(ICE)).toBe(1);
    const old: Record<string, unknown> = { ...base.toJSON() };
    delete old.iceIn;
    expect(Base.fromJSON(old).iceIn.count()).toBe(0);
  });

  it("refuses as corrupt an extractor hopper holding anything that isn't water-bearing", () => {
    const base = new Base(), rock = { kind: 'block', material: REGOLITH } as const;
    base.iceIn.put.add(rock, itemKg(rock));
    expect(() => Base.fromJSON(JSON.parse(JSON.stringify(base.toJSON())))).toThrow('Base is corrupt');
    // An ore lump loads: which slot holds water is the planet's, and the feed passes over any other.
    const ok = new Base();
    ok.iceIn.put.add({ kind: 'ore', slot: 3 }, 50);
    expect(Base.fromJSON(JSON.parse(JSON.stringify(ok.toJSON()))).iceIn.count()).toBe(1);
  });
});

describe('the arm posts are solid (machine arms design, 2)', () => {
  const FLAT: Solidity = (_x, y) => -y;
  const walk = (pl: Player, s: Solidity, yaw: number, seconds: number): void => {
    const input: MoveInput = { forward: 1, strafe: 0, run: false, jump: false, yaw };
    const env: MoveEnv = { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true };
    for (let i = 0; i < seconds * 60; i++) pl.step(1 / 60, input, env, s);
  };
  const half = A.postWidth / 2;
  /** The builder 6 m out on +z from the origin, its front (the tray) to −z, on flat ground at y = 0. */
  const world = () => {
    const base = new Base(), u = new BuilderUnit(0, 0, 6, Math.PI);
    base.setBuilder(u);
    return { base, u, foot: builderSite(u).foot };
  };

  it("stands the builder's post in the base's collision shape, from its foot up to the shoulder, covering its ground", () => {
    const { base, foot } = world(), shape = base.shape();
    // Off the builder's +x side, which faces −x with the builder turned to the lander.
    expect(foot.x).toBeCloseTo(-1.3, 9);
    expect(shape.solid(foot.x, 0.6, foot.z)).toBe(true);
    expect(shape.solid(foot.x - half - 0.05, 0.6, foot.z)).toBe(false);
    expect(shape.solid(foot.x, A.shoulder + 0.05, foot.z)).toBe(false);
    expect(shape.covers(foot.x, foot.z, 0)).toBe(true);
    expect(shape.covers(foot.x - half - 0.05, foot.z, 0)).toBe(false);
  });

  it("stops a walker at the builder's post, and the mule's planner sees it as a wall", () => {
    const { base, foot } = world(), shape = base.shape();
    const pl = new Player(foot.x - 3, 0, foot.z);
    walk(pl, shape.over(FLAT), -Math.PI / 2, 3); // toward +x
    expect(pl.x).toBeLessThan(foot.x - half);
    expect(pl.x).toBeGreaterThan(foot.x - half - 1);
    const g = new MuleGround({ height: () => 0 }, null, shape);
    expect(g.height(foot.x, foot.z)).toBe(Infinity);
    expect(g.height(foot.x - 1, foot.z)).toBe(0);
  });

  it("leaves the builder's front clear, so you walk up to its tray and E works it", () => {
    const { base, u } = world(), shape = base.shape();
    // Up along its post side, to the tray front.
    const pl = new Player(-0.9, 0, 3);
    walk(pl, shape.over(FLAT), Math.PI, 3); // toward +z
    expect(pl.z).toBeGreaterThan(6 - T.base.builder.size[2] / 2 - T.onFoot.radius - 0.15);
    expect(pl.z).toBeLessThan(6 - T.base.builder.size[2] / 2);
    const eye = { x: pl.x, y: 1.6, z: pl.z };
    expect(builderLooked(u, eye, { x: 0, y: -0.3, z: 1 })).toBe(true);
    expect(distToRect(builderRect(u), pl)).toBeLessThanOrEqual(T.base.builder.reach);
  });

  it("stands an extractor's post at its leg's foot, clear of its pipe, and walkers and the mule keep off it", () => {
    const base = new Base(), m = base.add({ kind: 'extractor', x: 20, y: 1, z: 0, yaw: 0, legs: [0.4, 0.6, 0.5, 0.3] });
    const foot = extractorSite(m).foot, shape = base.shape(), ground: Solidity = (_x, y) => 0.4 - y;
    expect(shape.solid(foot.x, foot.y + 0.6, foot.z)).toBe(true);
    expect(shape.solid(foot.x, foot.y - 0.05, foot.z)).toBe(false);
    expect(shape.covers(foot.x, foot.z, 0)).toBe(true);
    // The pipe runs out at z = 0 in its frame: the post is a leg's width behind it.
    expect(Math.abs(toLocal(m, foot.x, foot.z)[1])).toBeGreaterThan(half + 0.5);
    const pl = new Player(foot.x + 3, 0.4, foot.z);
    walk(pl, shape.over(ground), Math.PI / 2, 3); // toward −x
    expect(pl.x).toBeGreaterThan(foot.x + half);
    expect(pl.x).toBeLessThan(foot.x + half + 1);
    expect(new MuleGround({ height: () => 0.4 }, null, shape).height(foot.x, foot.z)).toBe(Infinity);
  });

  it('drops the posts from the shape with their machines', () => {
    const { base, foot } = world();
    const m = base.add({ kind: 'extractor', x: 20, y: 1, z: 0, yaw: 0, legs }), e = extractorSite(m).foot;
    expect(base.shape().covers(e.x, e.z, 0)).toBe(true);
    base.remove(m.id);
    base.setBuilder(null);
    expect(base.shape().covers(e.x, e.z, 0)).toBe(false);
    expect(base.shape().covers(foot.x, foot.z, 0)).toBe(false);
  });
});

describe('storage arms (logistics design, 3)', () => {
  const S = T.base.storage;
  const rock = (material: number) => ({ kind: 'block', material }) as const;
  /** A storage unit on flat ground at (x, z), its floor over 0.3 m legs, turned 0. */
  const unit = (base: Base, x: number, z: number) => base.add({ kind: 'storage', x, y: 0.3, z, yaw: 0, legs });
  const fill = (base: Base, id: number, material: number, n: number) => {
    const store = base.stores.get(id)!;
    for (let i = 0; i < n; i++) store.put.add(rock(material), itemKg(rock(material)));
    return store;
  };

  it('gathers a block 3 m off its post and leaves one 7 m off', () => {
    const base = new Base(), m = unit(base, 0, 0), f = storageSite(m).foot;
    const drops = lay([REGOLITH, f.x + 3, f.z], [BASALT, f.x + 7, f.z]), arms = new BaseArms(COMM);
    expect(run(arms, base, drops, 6)).toBe(1);
    expect(arms.list.map((a) => [a.key, a.kind])).toEqual([[m.id, 'storage']]);
    expect(base.stores.get(m.id)!.put.count(REGOLITH)).toBe(1);
    expect(drops.items.map((d) => d.material)).toEqual([BASALT]);
  });

  it('leaves a drop heavier than the room it has left', () => {
    const base = new Base(), m = unit(base, 0, 0), f = storageSite(m).foot;
    base.stores.get(m.id)!.put.add({ kind: 'ore', slot: 1 }, S.kg - itemKg(rock(REGOLITH)) + 100);
    const drops = lay([REGOLITH, f.x + 3, f.z]), arms = new BaseArms(COMM);
    expect(run(arms, base, drops, 6)).toBe(0);
    expect(drops.items).toHaveLength(1);
    expect(drops.owner(drops.items[0].id)).toBe(NO_OWNER);
  });

  it("leaves the builder's arm a block it wants and reaches, and stores one it doesn't want", () => {
    const base = busyBuilder(), f = builderSite(base.builder!).foot, m = unit(base, -6, 0), s = storageSite(m).foot;
    // The builder's arm goes first for the nearer regolith, out of the unit's reach; the farther one lies within both
    // reaches all that while, nearer the unit's post than the basalt.
    const drops = lay([REGOLITH, f.x + 1.2, f.z + 1.5], [REGOLITH, f.x - 2.5, f.z + 1.5], [BASALT, s.x - 3, s.z]);
    const [near, both, basalt] = drops.items, arms = new BaseArms(COMM);
    const off = (d: { x: number; z: number }, p: { x: number; z: number }) => Math.hypot(d.x - p.x, d.z - p.z);
    expect([off(near, f) < off(both, f), off(near, s) > A.reach, off(both, f) < A.reach]).toEqual([true, true, true]);
    expect(off(both, s)).toBeLessThan(off(basalt, s));
    expect(off(basalt, f)).toBeGreaterThan(A.reach);
    let stolen = false;
    for (let t = 0; t < 10; t += DT) {
      arms.step(DT, base, drops, null, FLAT_GROUND);
      drops.step(DT, far);
      if (drops.items.includes(both) && drops.owner(both.id) === m.id) stolen = true;
    }
    expect(stolen).toBe(false);
    expect(base.builder!.input.put.count(REGOLITH)).toBe(2);
    expect(base.stores.get(m.id)!.put.count(BASALT)).toBe(1);
    expect(drops.items).toEqual([]);
  });

  it("leaves an extractor's arm the ice it wants and reaches", () => {
    // The unit is added first, so its arm looks first.
    const base = new Base(), m = unit(base, 5, 0), e = base.add({ kind: 'extractor', x: 0, y: 0.3, z: 0, yaw: 0, legs });
    const f = extractorSite(e).foot, s = storageSite(m).foot, drops = lay([ICE, f.x + 1.5, f.z - 1]), arms = new BaseArms(COMM);
    expect(Math.hypot(drops.items[0].x - s.x, drops.items[0].z - s.z)).toBeLessThan(A.reach);
    run(arms, base, drops, 0.1);
    expect(arms.list.map((a) => a.kind)).toEqual(['storage', 'extractor']);
    run(arms, base, drops, 5);
    expect(base.iceIn.count()).toBe(1);
    expect(base.stores.get(m.id)!.holds()).toBe(false);
  });

  it("hands the builder's tray only what its queue lacks when the tray is in reach", () => {
    const base = busyBuilder(), m = unit(base, -4, 0), store = fill(base, m.id, REGOLITH, 3);
    const into = builderSite(base.builder!).into, s = storageSite(m).foot;
    expect(Math.hypot(into.x - s.x, into.z - s.z)).toBeLessThan(A.reach);
    const drops = lay(), arms = new BaseArms(COMM);
    let tray = false;
    for (let t = 0; t < 20; t += DT) {
      arms.step(DT, base, drops, null, FLAT_GROUND);
      drops.step(DT, far);
      if (arms.list.some((a) => a.handing === 'tray')) tray = true;
    }
    expect(tray).toBe(true);
    expect(base.builder!.input.put.count(REGOLITH)).toBe(2);
    expect(base.builder!.input.count()).toBe(2);
    expect(store.put.count(REGOLITH)).toBe(1);
    expect(store.inKg()).toBeCloseTo(itemKg(rock(REGOLITH)), 6);
    expect(drops.items).toEqual([]);
  });

  /** Drops on flat ground as `lay` lays them, of any pickups: (pickup, x, z). */
  const layAny = (...at: [Pickup, number, number][]): Drops => {
    const drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6);
    drops.setLife(Infinity);
    drops.put(at.map(([p]) => p), at.map(([, x, z]) => ({ x, y: 0.5, z })));
    for (let i = 0; i < 120; i++) drops.step(DT, far);
    return drops;
  };
  const ORE: Pickup = { kind: 'ore', material: 0, slot: 1, tonnes: 0 };

  it('takes in only what it is set to (equipment screens): ore only, blocks only, nothing', () => {
    const at = (takesIn: string, key = 'takesIn') => {
      const base = new Base(), m = unit(base, 0, 0), f = storageSite(m).foot;
      expect(base.setSetting(m.id, key, takesIn)).toBe(true);
      const drops = layAny([block(REGOLITH), f.x + 3, f.z], [ORE, f.x, f.z + 3]), arms = new BaseArms(COMM);
      run(arms, base, drops, 12);
      const st = base.stores.get(m.id)!;
      return [st.put.count(REGOLITH), heldIn(st.put, { kind: 'ore', slot: 1 }), drops.items.map((d) => d.kind).sort()];
    };
    expect(at('ore')).toEqual([0, 1, ['block']]);
    expect(at('blocks')).toEqual([1, 0, ['ore']]);
    for (const mode of ['give', 'off']) expect(at(mode, 'mode')).toEqual([0, 0, ['block', 'ore']]);
    expect(at('take', 'mode')).toEqual([1, 1, []]);
    expect(at('any')).toEqual([1, 1, []]);
  });

  it("feeds the builder nothing while it is Off, and leaves a block 3 m off its post", () => {
    const base = busyBuilder(), m = unit(base, -4, 0), store = fill(base, m.id, REGOLITH, 3);
    base.setSetting(m.id, 'mode', 'off');
    const drops = lay(), arms = new BaseArms(COMM);
    let tray = false;
    for (let t = 0; t < 20; t += DT) {
      arms.step(DT, base, drops, null, FLAT_GROUND);
      drops.step(DT, far);
      if (arms.list.some((a) => a.handing !== null)) tray = true;
    }
    expect([tray, base.builder!.input.count(), store.put.count(REGOLITH)]).toEqual([false, 0, 3]);
    const b2 = new Base(), m2 = unit(b2, 0, 0), f = storageSite(m2).foot;
    b2.setSetting(m2.id, 'mode', 'off');
    const d2 = lay([REGOLITH, f.x + 3, f.z]), a2 = new BaseArms(COMM);
    expect(run(a2, b2, d2, 10)).toBe(0);
    expect([b2.stores.get(m2.id)!.put.count(REGOLITH), d2.items.length]).toEqual([0, 1]);
    expect(a2.storageDoing(m2.id)).toBe('resting');
  });

  it('says what its arm is doing (equipment screens)', () => {
    const base = new Base(), m = unit(base, 0, 0), f = storageSite(m).foot, arms = new BaseArms(COMM);
    run(arms, base, lay(), 2);
    expect(arms.storageDoing(m.id)).toBe('idle');
    const drops = lay([REGOLITH, f.x + 3, f.z]), b = new Base(), n = unit(b, 0, 0), a = new BaseArms(COMM);
    a.step(DT, b, drops, null, FLAT_GROUND);
    expect(a.storageDoing(n.id)).toBe('collecting');
    const bb = busyBuilder(), k = unit(bb, -4, 0);
    fill(bb, k.id, REGOLITH, 3);
    const ab = new BaseArms(COMM);
    run(ab, bb, lay(), A.scanEvery + A.reachSeconds + A.gripSeconds + 0.3);
    expect(ab.list.find((x) => x.kind === 'storage')!.handing).toBe('tray');
    expect(ab.storageDoing(k.id)).toBe('feeding');
    base.setSetting(m.id, 'mode', 'off');
    expect(arms.storageDoing(m.id)).toBe('resting');
    expect(arms.storageDoing(9999)).toBe('idle');
  });

  it("sets a block down on a spot both arms reach when the tray is out of reach, and the builder's arm takes it", () => {
    const base = busyBuilder(), b = builderSite(base.builder!), m = unit(base, -8, 0), store = fill(base, m.id, REGOLITH, 3);
    const s = storageSite(m).foot;
    expect(Math.hypot(b.into.x - s.x, b.into.z - s.z)).toBeGreaterThan(A.reach);
    const drops = lay(), arms = new BaseArms(COMM);
    let spot = false, setDown = 0;
    for (let t = 0; t < 30; t += DT) {
      arms.step(DT, base, drops, null, FLAT_GROUND);
      drops.step(DT, far);
      if (arms.list.some((a) => a.handing === 'spot')) spot = true;
      for (const d of drops.items) {
        if (d.held || !d.resting) continue;
        setDown++;
        expect(Math.hypot(d.x - s.x, d.z - s.z)).toBeLessThanOrEqual(A.reach - S.spotMargin + 1e-6);
        expect(Math.hypot(d.x - b.foot.x, d.z - b.foot.z)).toBeLessThanOrEqual(A.reach - S.spotMargin + 1e-6);
      }
    }
    expect([spot, setDown > 0]).toEqual([true, true]);
    expect(base.builder!.input.put.count(REGOLITH)).toBe(2);
    expect(store.put.count(REGOLITH)).toBe(1);
    expect(drops.items).toEqual([]);
  });

  it("hands out nothing when the two arms' reaches don't overlap", () => {
    const base = busyBuilder(), m = unit(base, -12, 0), store = fill(base, m.id, REGOLITH, 3);
    const drops = lay(), arms = new BaseArms(COMM);
    let handing = false;
    for (let t = 0; t < 10; t += DT) {
      arms.step(DT, base, drops, null, FLAT_GROUND);
      drops.step(DT, far);
      if (arms.list.some((a) => a.handing !== null)) handing = true;
    }
    expect(handing).toBe(false);
    expect([store.put.count(REGOLITH), base.builder!.input.count()]).toEqual([3, 0]);
  });

  it("calls a tray hand-out off when the builder is taken back, and lets the unit go when it is", () => {
    const base = busyBuilder(), m = unit(base, -4, 0), store = fill(base, m.id, REGOLITH, 3), u = base.builder!;
    const drops = lay(), arms = new BaseArms(COMM);
    run(arms, base, drops, A.scanEvery + A.reachSeconds + A.gripSeconds + 0.3);
    const a = arms.list.find((x) => x.kind === 'storage')!;
    expect(a.handing).toBe('tray');
    base.setBuilder(null);
    run(arms, base, drops, DT);
    expect(a.handing).toBe(null);
    expect([store.put.count(REGOLITH), store.inKg()]).toEqual([2, 2 * itemKg(rock(REGOLITH))]);
    expect(u.input.count()).toBe(0);
    expect(drops.items).toHaveLength(1);
    expect([drops.items[0].held, drops.owner(drops.items[0].id)]).toEqual([false, NO_OWNER]);
    // With no builder to want it, the unit gathers the fallen block back.
    run(arms, base, drops, 8);
    expect([store.put.count(REGOLITH), drops.items.length]).toEqual([3, 0]);
    base.remove(m.id);
    run(arms, base, drops, 0.1);
    expect(arms.list).toEqual([]);
  });

  /**
   * Regolith dropped at (x, z) on ground at y = 0 but for `pit` (x, z within its half widths), whose floor lies `depth`
   * down: the drop falls to the floor and rests.
   */
  function pitDrop(x: number, z: number, pit: { x: number; z: number; hx: number; hz: number }, depth: number): Drops {
    const inPit = (px: number, pz: number) => Math.abs(px - pit.x) < pit.hx && Math.abs(pz - pit.z) < pit.hz;
    const drops = new Drops((px, y, pz) => (y < (inPit(px, pz) ? -depth : 0) ? 1 : -1), 1.6);
    drops.setLife(Infinity);
    drops.put([block(REGOLITH)], [{ x, y: 0.5, z }]);
    for (let i = 0; i < 600; i++) drops.step(DT, far);
    return drops;
  }

  it("holds no hand-out back for a wanted block down a pit the builder's arm can't reach", () => {
    const base = busyBuilder(), f = builderSite(base.builder!).foot, m = unit(base, -4, 0), store = fill(base, m.id, REGOLITH, 3);
    const s = storageSite(m).foot, x = f.x + 3, z = f.z + 2.5;
    const drops = pitDrop(x, z, { x, z, hx: 1, hz: 1 }, 3), pit = drops.items[0];
    // Along the ground the builder's arm reaches it (the old check), but it lies past `below`; the unit's arm is too far.
    expect([pit.resting, Math.hypot(pit.x - f.x, pit.z - f.z) < A.reach, pit.y < f.y - A.below]).toEqual([true, true, true]);
    expect(Math.hypot(pit.x - s.x, pit.z - s.z)).toBeGreaterThan(A.reach);
    const arms = new BaseArms(COMM);
    run(arms, base, drops, 0.1);
    expect(arms.list.find((a) => a.kind === 'builder')!.reaches(pit)).toBe(false);
    run(arms, base, drops, 20);
    expect([base.builder!.input.put.count(REGOLITH), store.put.count(REGOLITH)]).toEqual([2, 1]);
    // Nobody takes it: it still lies at the bottom.
    expect(drops.items).toEqual([pit]);
    expect(drops.owner(pit.id)).toBe(NO_OWNER);
  });

  it("gathers a wanted block the builder's arm can't reach down a pit, when its own arm reaches it", () => {
    // The unit stands on the floor of a pit 3 m deep west of x = −3; the block lies there too, 3 m off the builder's post.
    const base = busyBuilder(), f = builderSite(base.builder!).foot;
    const m = base.add({ kind: 'storage', x: -7, y: -2.7, z: 0, yaw: 0, legs }), s = storageSite(m).foot;
    const drops = pitDrop(f.x - 3, f.z, { x: -53, z: 0, hx: 50, hz: 50 }, 3), pit = drops.items[0];
    expect([pit.resting, Math.hypot(pit.x - f.x, pit.z - f.z) < A.reach, pit.y < f.y - A.below]).toEqual([true, true, true]);
    expect([s.y, Math.hypot(pit.x - s.x, pit.z - s.z) < A.reach]).toEqual([-3, true]);
    const arms = new BaseArms(COMM);
    run(arms, base, drops, 8);
    expect(base.stores.get(m.id)!.put.count(REGOLITH)).toBe(1);
    expect(drops.items).toEqual([]);
  });

  it("says a block is on its way to the builder while a unit's arm hands one out, into the tray or onto a spot", () => {
    for (const [x, kind] of [[-4, 'tray'], [-8, 'spot']] as const) {
      const base = busyBuilder(), m = unit(base, x, 0);
      fill(base, m.id, REGOLITH, 3);
      const drops = lay(), arms = new BaseArms(COMM);
      let seen = 0;
      for (let t = 0; t < 8; t += DT) {
        arms.step(DT, base, drops, null, FLAT_GROUND);
        drops.step(DT, far);
        const b = arms.list.find((a) => a.kind === 'builder')!, a = arms.list.find((o) => o.kind === 'storage')!;
        if (a.handing === kind && b.phase !== 'reach' && b.phase !== 'grip' && b.phase !== 'swing') {
          seen++;
          expect(arms.fetching()).toBe(true);
        }
        if (a.handing === null && b.phase !== 'reach' && b.phase !== 'grip' && b.phase !== 'swing') expect(arms.fetching()).toBe(false);
      }
      expect(seen).toBeGreaterThan(0);
    }
  });

  it("keeps a hand-off spot off the lander's footprint", () => {
    const base = busyBuilder(), b = builderSite(base.builder!), m = unit(base, -8, 0), store = fill(base, m.id, REGOLITH, 3);
    const s = storageSite(m).foot, mx = (s.x + b.foot.x) / 2, mz = (s.z + b.foot.z) / 2;
    // The lander stands 2 m to one side of the posts' midpoint, over the line between them.
    const lander = { x: mx + 0.2, y: 0, z: mz + 2 }, keep = T.base.landerFoot + S.spotMargin;
    base.setLander(lander);
    expect(Math.hypot(mx - lander.x, mz - lander.z)).toBeLessThan(keep);
    expect(handOffSpot(storageSite(m), b, () => false, FLAT_GROUND)).toMatchObject({ x: mx, z: mz });
    const drops = lay(), arms = new BaseArms(COMM);
    let setDown = 0;
    for (let t = 0; t < 30; t += DT) {
      arms.step(DT, base, drops, null, FLAT_GROUND);
      drops.step(DT, far);
      for (const d of drops.items) {
        if (d.held || !d.resting) continue;
        setDown++;
        expect(Math.hypot(d.x - lander.x, d.z - lander.z)).toBeGreaterThanOrEqual(keep - 0.05);
      }
    }
    expect(setDown).toBeGreaterThan(0);
    expect([base.builder!.input.put.count(REGOLITH), store.put.count(REGOLITH)]).toEqual([2, 1]);
  });

  it("puts a block being handed out back in its store when the drops are another visit's, mid tray or spot hand-out", () => {
    const kg = itemKg(rock(REGOLITH));
    for (const [x, kind] of [[-4, 'tray'], [-8, 'spot']] as const) {
      const base = busyBuilder(), u = base.builder!, m = unit(base, x, 0), store = fill(base, m.id, REGOLITH, 3);
      const d1 = lay(), arms = new BaseArms(COMM);
      for (let t = 0; t < 20 && !arms.list.some((a) => a.handing === kind && a.phase === 'swing'); t += DT) {
        arms.step(DT, base, d1, null, FLAT_GROUND);
        d1.step(DT, far);
      }
      const a = arms.list.find((o) => o.kind === 'storage')!;
      expect([a.handing, a.phase, store.put.count(REGOLITH)]).toEqual([kind, 'swing', 2]);
      expect(store.inKg()).toBeCloseTo(3 * kg, 6);
      expect(u.input.count()).toBe(kind === 'tray' ? 1 : 0);
      // The next visit: new drops, with nothing in them.
      const d2 = lay();
      arms.step(DT, base, d2, null, FLAT_GROUND);
      expect(store.put.count(REGOLITH)).toBe(3);
      expect(store.inKg()).toBeCloseTo(3 * kg, 6);
      expect(store.toJSON()).toEqual(store.put.toJSON());
      expect([u.input.count(), u.input.toJSON().stacks.length]).toEqual([0, 0]);
      expect(d2.items).toEqual([]);
      expect(arms.list.every((o) => o.handing === null)).toBe(true);
      // Handing out afresh brings the builder its two and leaves one: none made twice.
      run(arms, base, d2, 30);
      expect([u.input.put.count(REGOLITH), store.put.count(REGOLITH), d2.items.length]).toEqual([2, 1, 0]);
      expect(store.inKg()).toBeCloseTo(kg, 6);
    }
  });
});

describe('handOffSpot (logistics design, 3)', () => {
  const S = T.base.storage, near = A.reach - S.spotMargin;
  const site = (x: number, z: number) => ({ foot: { x, y: 0, z }, into: { x, y: 2, z }, restYaw: 0, clear: 3 });
  const free = () => false;
  const within = (p: { x: number; z: number }, s: ReturnType<typeof site>) => Math.hypot(p.x - s.foot.x, p.z - s.foot.z) <= near + 1e-9;

  it('picks a point within both reaches, outside blocked areas, on its ground', () => {
    const a = site(0, 0), b = site(6, 2), p = handOffSpot(a, b, free, FLAT_GROUND)!;
    expect(p).not.toBeNull();
    expect([within(p, a), within(p, b), p.y]).toEqual([true, true, 0]);
    expect(Math.hypot(p.x - 3, p.z - 1)).toBeLessThan(1e-9);
  });

  it('moves aside when the midpoint is blocked', () => {
    const a = site(0, 0), b = site(6, 0), blocked = (x: number, z: number) => Math.hypot(x - 3, z) < 0.3;
    const p = handOffSpot(a, b, blocked, FLAT_GROUND)!;
    expect(p).not.toBeNull();
    expect(blocked(p.x, p.z)).toBe(false);
    expect([within(p, a), within(p, b)]).toEqual([true, true]);
    expect(Math.hypot(p.x - 3, p.z)).toBeCloseTo(S.spotStep, 9);
  });

  it('gives null when every point is blocked, the posts are too far apart, or no ground is known', () => {
    expect(handOffSpot(site(0, 0), site(6, 0), () => true, FLAT_GROUND)).toBeNull();
    expect(handOffSpot(site(0, 0), site(2 * near + 0.5, 0), free, FLAT_GROUND)).toBeNull();
    expect(handOffSpot(site(0, 0), site(6, 0), free, () => NaN)).toBeNull();
    expect(handOffSpot(site(0, 0), site(6, 0), free, () => -Infinity)).toBeNull();
    expect(handOffSpot(site(0, 0), site(6, 0), free, () => A.below + 0.5)).toBeNull();
  });
});

describe('arms and belts (conveyor belts, 7 to 12)', () => {
  const rock = (material: number) => ({ kind: 'block', material }) as const;
  const unit = (base: Base, x: number, z: number) => base.add({ kind: 'storage', x, y: 0.3, z, yaw: 0, legs });
  const fill = (base: Base, id: number, material: number, n: number) => {
    const store = base.stores.get(id)!;
    for (let i = 0; i < n; i++) store.put.add(rock(material), itemKg(rock(material)));
    return store;
  };
  /** Lays a straight run of belt metres from (x0, z0), n long, each pointing `dir`. */
  const lay3 = (base: Base, x0: number, z0: number, n: number, dir: Dir) => {
    const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][dir];
    for (let i = 0; i < n; i++) base.addBelt({ x: x0 + dx * i, y: 0, z: z0 + dz * i, dir, fromKit: true });
  };
  /** Steps the arms (belts first) then the drops, as a frame does, with the lander's hold. */
  const go = (arms: BaseArms, base: Base, drops: Drops, seconds: number, hold: Cargo | null = null, each?: () => void) => {
    for (let s = 0; s < seconds - 1e-9; s += DT) {
      arms.step(DT, base, drops, null, FLAT_GROUND, hold);
      drops.step(DT, far);
      each?.();
    }
  };
  const riding = (drops: Drops) => drops.items.filter((d) => d.held && drops.owner(d.id) === BELT_OWNER);

  it("has a storage unit put on a run's start the regolith the builder's queued brick needs, 2 and no more, and the builder's arm take it off the end", () => {
    // The builder at the origin (its post at (−1.3, 0.4)); the unit 14 m off along −x, too far for a tray or spot hand-out.
    const base = busyBuilder(), m = unit(base, -14, 0), store = fill(base, m.id, REGOLITH, 3);
    lay3(base, -12, 0, 9, 1);
    const drops = lay(), arms = new BaseArms(COMM);
    let most = 0, onBelt = false;
    go(arms, base, drops, 40, null, () => {
      most = Math.max(most, riding(drops).length);
      if (arms.list.some((a) => a.handing === 'belt')) onBelt = true;
    });
    expect(onBelt).toBe(true);
    expect(arms.endOwner(8)).toBe(BUILDER_ARM);
    expect(arms.runEnd(0)).toBe(8);
    expect(most).toBe(2);
    expect([base.builder!.input.put.count(REGOLITH), store.put.count(REGOLITH)]).toEqual([2, 1]);
    expect(drops.items).toEqual([]);
  });

  it("boards a block laid on a run's middle metre, rides it to the end and has the storage unit's arm take it in (solid things)", () => {
    const base = new Base(), m = unit(base, -14, 0), store = base.stores.get(m.id)!;
    lay3(base, -3, 2, 9, 3);
    const drops = lay([REGOLITH, -6.5, 2.5]), arms = new BaseArms(COMM);
    go(arms, base, drops, 10);
    expect([store.put.count(REGOLITH), drops.items.length]).toEqual([1, 0]);
  });

  it("sends a Belt job's brick to the outbox, from which the builder's arm puts it on a run a storage unit's arm takes it off", () => {
    const base = new Base(), u = new BuilderUnit(0, 0, 0, Math.PI);
    base.setBuilder(u);
    u.enqueue('brick', 1, 'belt');
    u.input.put.add(rock(GRAVEL), itemKg(rock(GRAVEL)));
    u.input.put.add(rock(GRAVEL), itemKg(rock(GRAVEL)));
    u.step(0, [u.input.put]);
    u.step(8, [u.input.put]);
    expect([u.tray.brick, u.outbox.put.count(BRICK)]).toEqual([0, 1]);
    const m = unit(base, -14, 0), store = base.stores.get(m.id)!;
    lay3(base, -3, 2, 9, 3);
    const drops = lay(), arms = new BaseArms(COMM);
    go(arms, base, drops, 1);
    expect([arms.endOwner(8), arms.runEnd(0)]).toEqual([m.id, 8]);
    go(arms, base, drops, 30);
    expect([store.put.count(BRICK), u.outbox.holds(), u.tray.brick, drops.items.length]).toEqual([1, false, 0, 0]);
  });

  it('leaves a block rider waiting on the end of a unit set to ore only, and takes it once set back to anything', () => {
    const base = new Base(), m = unit(base, -14, 0), store = base.stores.get(m.id)!;
    lay3(base, -3, 2, 9, 3);
    base.setSetting(m.id, 'takesIn', 'ore');
    const drops = lay(), arms = new BaseArms(COMM);
    go(arms, base, drops, DT);
    expect(arms.endOwner(8)).toBe(m.id);
    const r = drops.putHeld('block', REGOLITH, 0, 0, { x: -2.5, y: 0.5, z: 2.5 }, 77);
    expect(arms.net.accept(r, 0, 77)).toBe(true);
    go(arms, base, drops, 30);
    expect([arms.net.endRider(8), store.put.count(REGOLITH)]).toEqual([r, 0]);
    base.setSetting(m.id, 'takesIn', 'any');
    go(arms, base, drops, 10);
    expect([store.put.count(REGOLITH), drops.items.length]).toEqual([1, 0]);
  });

  it("has the port's arm put what arrives at its run's end into the hold, and wait while the hold is full", () => {
    const base = new Base(), hold = new Cargo(itemKg(rock(REGOLITH)) * 1.5);
    base.setPort({ kind: 'port', x: 10, y: 0, z: 0, yaw: 0 });
    lay3(base, 4, 0, 5, 1);
    const drops = lay(), arms = new BaseArms(COMM);
    go(arms, base, drops, DT, hold);
    expect(arms.list.map((a) => [a.key, a.kind])).toEqual([[PORT_ARM, 'port']]);
    expect(arms.list[0].site).toEqual(portSite(base.port!));
    expect(arms.endOwner(4)).toBe(PORT_ARM);
    const a = drops.putHeld('block', REGOLITH, 0, 0, { x: 4.5, y: 0.5, z: 0.5 }, 77);
    expect(arms.net.accept(a, 0, 77)).toBe(true);
    go(arms, base, drops, 1.5, hold);
    const b = drops.putHeld('block', REGOLITH, 0, 0, { x: 4.5, y: 0.5, z: 0.5 }, 77);
    expect(arms.net.accept(b, 0, 77)).toBe(true);
    go(arms, base, drops, 20, hold);
    expect(hold.count(REGOLITH)).toBe(1);
    expect([arms.net.endRider(4), arms.list[0].phase]).toEqual([b, 'rest']);
    hold.take(REGOLITH);
    go(arms, base, drops, 5, hold);
    expect([hold.count(REGOLITH), drops.items.length]).toEqual([1, 0]);
    // The port's arm never gathers from the ground.
    const ground = lay([REGOLITH, 9.5, 0]);
    hold.take(REGOLITH);
    go(arms, base, ground, 6, hold);
    expect([hold.count(REGOLITH), ground.items.length]).toEqual([0, 1]);
  });

  it("gives an end to the builder's arm before the port's before the nearest storage unit's, and to nobody when no arm reaches it", () => {
    const base = new Base(), u = new BuilderUnit(0, 0, 0, Math.PI);
    base.setBuilder(u);
    base.setPort({ kind: 'port', x: 3, y: 0, z: 0, yaw: 0 });
    const a = unit(base, 8, 0), b = unit(base, 16, 0);
    // Single metres (each a start and an end), then a 2 m run and a loop.
    for (const x of [1, 6, 12, 14, 40]) base.addBelt({ x, y: 0, z: 0, dir: 0, fromKit: true });
    lay3(base, 30, 5, 2, 1);
    for (const [x, z, dir] of [[50, 0, 1], [51, 0, 0], [51, 1, 3], [50, 1, 2]] as const) base.addBelt({ x, y: 0, z, dir, fromKit: true });
    const arms = new BaseArms(COMM), hold = new Cargo(1000);
    go(arms, base, lay(), DT, hold);
    expect([0, 1, 2, 3, 4].map((i) => arms.endOwner(i))).toEqual([BUILDER_ARM, PORT_ARM, a.id, b.id, -1]);
    expect([arms.runEnd(5), arms.runEnd(6), arms.runEnd(7), arms.endOwner(5), arms.endOwner(99)]).toEqual([6, 6, -1, -1, -1]);
    // Owners follow the base: with the builder gone, the port's arm has the first metre.
    base.setBuilder(null);
    go(arms, base, lay(), DT, hold);
    expect(arms.endOwner(0)).toBe(PORT_ARM);
  });

  it("queues riders behind an end nobody wants, and the start's arm stops putting on", () => {
    const base = new Base(), u = new BuilderUnit(0, 0, 0, Math.PI);
    base.setBuilder(u);
    for (let i = 0; i < 10; i++) u.outbox.put.add(rock(BRICK), itemKg(rock(BRICK)));
    const m = unit(base, -11, 2), store = base.stores.get(m.id)!;
    store.put.add({ kind: 'ore', slot: 1 }, T.base.storage.kg - 100);
    lay3(base, -3, 2, 6, 3);
    const drops = lay(), arms = new BaseArms(COMM);
    go(arms, base, drops, 1);
    expect(arms.endOwner(5)).toBe(m.id);
    go(arms, base, drops, 60);
    expect(riding(drops)).toHaveLength(6);
    expect([u.outbox.put.count(BRICK), store.put.count(BRICK), arms.list.every((a) => a.handing === null)]).toEqual([4, 0, true]);
    expect(drops.items).toHaveLength(6);
  });

  it("carries riders and a hand-out from the outbox over into another visit's drops, as a save would", () => {
    const base = new Base(), u = new BuilderUnit(0, 0, 0, Math.PI);
    base.setBuilder(u);
    for (let i = 0; i < 3; i++) u.outbox.put.add(rock(BRICK), itemKg(rock(BRICK)));
    unit(base, -14, 0);
    lay3(base, -3, 2, 9, 3);
    const d1 = lay(), arms = new BaseArms(COMM);
    go(arms, base, d1, 1);
    let t = 0;
    while (t < 20 && !(riding(d1).length === 1 && arms.list[0].handing === 'belt' && arms.list[0].phase === 'swing')) {
      go(arms, base, d1, DT);
      t += DT;
    }
    expect([riding(d1).length, u.outbox.put.count(BRICK)]).toEqual([1, 1]);
    const d2 = lay();
    go(arms, base, d2, DT);
    expect([riding(d2).length, u.outbox.put.count(BRICK), arms.list.every((a) => a.handing === null)]).toEqual([1, 2, true]);
    expect(base.belts.filter((b) => b.rider)).toHaveLength(1);
  });

  it('saves riders once through the base, and keeps saved ones before its first step of a visit', () => {
    const base = new Base();
    base.setPort({ kind: 'port', x: 10, y: 0, z: 0, yaw: 0 });
    lay3(base, 0, 0, 3, 1);
    const drops = lay(), arms = new BaseArms(COMM), hold = new Cargo(1000);
    go(arms, base, drops, DT, hold);
    const a = drops.putHeld('block', REGOLITH, 0, 0, { x: 0.5, y: 0.5, z: 0.5 }, 77);
    expect(arms.net.accept(a, 0, 77)).toBe(true);
    go(arms, base, drops, 0.5, hold);
    arms.keepRiders(base);
    const saved = base.toJSON();
    expect(saved.belts!.filter((b) => b.rider)).toHaveLength(1);
    // Loaded: a new visit's arms, asked to keep riders before they have stepped, leave the saved ones alone.
    const again = Base.fromJSON(JSON.parse(JSON.stringify(saved))), fresh = new BaseArms(COMM);
    fresh.keepRiders(again);
    expect(again.belts.filter((b) => b.rider)).toHaveLength(1);
    const d2 = lay();
    go(fresh, again, d2, DT, hold);
    expect(riding(d2)).toHaveLength(1);
    fresh.keepRiders(again);
    expect(again.toJSON().belts!.filter((b) => b.rider)).toHaveLength(1);
    expect(d2.saved()).toEqual([]);
  });

  it('sends the builder no more than its queue needs from two storage units on joined runs, counting a put-on from its reach', () => {
    // Unit A at a run's start along +x to the builder; unit B at the start of a run along +z that joins it.
    const base = busyBuilder(), a = unit(base, -14, 0), b = unit(base, -8, -8);
    const sa = fill(base, a.id, REGOLITH, 3), sb = fill(base, b.id, REGOLITH, 3);
    // The brick lacks one block: whichever unit looks first sends it, and the other, seeing it on its way, does not.
    base.builder!.input.put.add(rock(REGOLITH), itemKg(rock(REGOLITH)));
    lay3(base, -12, 0, 9, 1);
    lay3(base, -8, -5, 5, 0);
    const drops = lay(), arms = new BaseArms(COMM);
    let most = 0;
    let putting = 0;
    go(arms, base, drops, 40, null, () => {
      most = Math.max(most, riding(drops).length);
      putting = Math.max(putting, arms.list.filter((o) => o.handing === 'belt').length);
    });
    expect([arms.runEnd(0), arms.runEnd(9), arms.endOwner(8)]).toEqual([8, 8, BUILDER_ARM]);
    expect([most, putting]).toEqual([1, 1]);
    expect([base.builder!.input.put.count(REGOLITH), sa.put.count(REGOLITH) + sb.put.count(REGOLITH)]).toEqual([2, 5]);
    expect(drops.items).toEqual([]);
  });
  it("keeps the port arm's block whatever fills the hold during its swing: its kg is kept free, saved with the hold, and it never vanishes", () => {
    const kg = itemKg(rock(REGOLITH)), base = new Base(), hold = new Cargo(kg * 1.5);
    base.setPort({ kind: 'port', x: 10, y: 0, z: 0, yaw: 0 });
    lay3(base, 4, 0, 5, 1);
    const drops = lay(), arms = new BaseArms(COMM);
    go(arms, base, drops, DT, hold);
    const a = drops.putHeld('block', REGOLITH, 0, 0, { x: 4.5, y: 0.5, z: 0.5 }, 77);
    expect(arms.net.accept(a, 0, 77)).toBe(true);
    const arm = arms.list[0];
    let t = 0;
    while (t < 20 && arm.phase !== 'swing') {
      go(arms, base, drops, DT, hold);
      t += DT;
    }
    expect(arm.phase).toBe('swing');
    // The screens and the cockpit fill the hold as it swings: the block's kg is not theirs to take.
    expect(hold.fits(kg)).toBe(false);
    expect(hold.add({ kind: 'ore', slot: 1 }, kg * 0.4)).toBe(true);
    expect(hold.add({ kind: 'ore', slot: 1 }, kg * 0.4)).toBe(false);
    expect(hold.free()).toBeCloseTo(kg * 0.1, 6);
    // A save mid-swing keeps the block in the hold, and loads.
    expect(Cargo.fromJSON(JSON.parse(JSON.stringify(arms.holdJSON()))).count(REGOLITH)).toBe(1);
    go(arms, base, drops, 5, hold);
    expect([hold.count(REGOLITH), drops.items.length, arm.phase]).toEqual([1, 0, 'rest']);
    // With the arm gone, nothing is kept free.
    base.setPort(null);
    go(arms, base, drops, DT, hold);
    hold.take(REGOLITH);
    expect(hold.free()).toBeCloseTo(kg * 1.1, 6);
  });

  it("lets the port arm's block fall by the chute, unclaimed, when the hold is filled past it some other way", () => {
    const kg = itemKg(rock(REGOLITH)), base = new Base(), hold = new Cargo(kg * 1.5);
    base.setPort({ kind: 'port', x: 10, y: 0, z: 0, yaw: 0 });
    lay3(base, 4, 0, 5, 1);
    const drops = lay(), arms = new BaseArms(COMM);
    go(arms, base, drops, DT, hold);
    const a = drops.putHeld('block', REGOLITH, 0, 0, { x: 4.5, y: 0.5, z: 0.5 }, 77);
    arms.net.accept(a, 0, 77);
    const arm = arms.list[0];
    let t = 0;
    while (t < 20 && arm.phase !== 'swing') {
      go(arms, base, drops, DT, hold);
      t += DT;
    }
    hold.stacks.push({ item: { kind: 'ore', slot: 1 }, count: 1, kg, keep: false });
    go(arms, base, drops, 5, hold);
    expect(hold.count(REGOLITH)).toBe(0);
    expect(drops.items).toEqual([a]);
    expect([a.held ?? false, drops.owner(a.id), a.resting]).toEqual([false, NO_OWNER, true]);
    const into = portSite(base.port!).into;
    expect(Math.hypot(a.x - into.x, a.z - into.z)).toBeLessThan(0.01);
  });

  it("has the builder's arm take off any block riding to an end it owns, wanted or not, into its input for Take all", () => {
    const base = busyBuilder(), u = base.builder!, m = unit(base, -14, 0);
    fill(base, m.id, REGOLITH, 3);
    lay3(base, -12, 0, 9, 1);
    const drops = lay(), arms = new BaseArms(COMM);
    let t = 0;
    while (t < 30 && riding(drops).length < 2) {
      go(arms, base, drops, DT);
      t += DT;
    }
    expect(riding(drops)).toHaveLength(2);
    // The queue is cleared mid-delivery: both riders are spare now.
    u.clear();
    go(arms, base, drops, 30);
    expect([riding(drops).length, arms.net.endRider(8), drops.items.length]).toEqual([0, null, 0]);
    expect(u.input.put.count(REGOLITH)).toBe(2);
    const back: number[] = [];
    expect(u.takeAll((it) => (it.kind === 'block' && back.push(it.material), true))).toBe(2);
    expect(back).toEqual([REGOLITH, REGOLITH]);
  });
});

describe('orders to the hold (capsule ordering, 6 to 8)', () => {
  const rock = (material: number) => ({ kind: 'block', material }) as const;
  const basalt = rock(BASALT), KG = itemKg(basalt);
  const unit = (base: Base, x: number, z: number) => base.add({ kind: 'storage', x, y: 0.3, z, yaw: 0, legs });
  const fill = (base: Base, id: number, material: number, n: number) => {
    const store = base.stores.get(id)!;
    for (let i = 0; i < n; i++) store.put.add(rock(material), itemKg(rock(material)));
    return store;
  };
  const lay3 = (base: Base, x0: number, z0: number, n: number, dir: Dir) => {
    const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][dir];
    for (let i = 0; i < n; i++) base.addBelt({ x: x0 + dx * i, y: 0, z: z0 + dz * i, dir, fromKit: true });
  };
  const go = (arms: BaseArms, base: Base, drops: Drops, seconds: number, hold: Cargo | null, each?: () => void) => {
    for (let s = 0; s < seconds - 1e-9; s += DT) {
      arms.step(DT, base, drops, null, FLAT_GROUND, hold);
      drops.step(DT, far);
      each?.();
    }
  };
  const riding = (drops: Drops) => drops.items.filter((d) => d.held && drops.owner(d.id) === BELT_OWNER);
  /** What the panel would check an addition against. */
  const ctx = (arms: BaseArms, base: Base, id: number, hold: Cargo, item: OrderItem = basalt): OrderCtx => {
    const store = base.stores.get(id)!.put;
    return { held: heldIn(store, item), kg: kgIn(store, item), freeKg: hold.free(), canSend: arms.canSend(id), unitName: 'Storage 1' };
  };
  /**
   * The loading port at the origin, its arm owning the end of an 11 m run along +x from (−12, 0); a storage unit at
   * (−14, 0), its arm reaching the run's start, holding 3 basalt (all its 10 t takes).
   */
  const portRun = (holdKg = KG * 100) => {
    const base = new Base(), hold = new Cargo(holdKg);
    base.setPort({ kind: 'port', x: 0, y: 0, z: 0, yaw: 0 });
    const m = unit(base, -14, 0), store = fill(base, m.id, BASALT, 3);
    lay3(base, -12, 0, 11, 1);
    const drops = lay(), arms = new BaseArms(COMM);
    go(arms, base, drops, DT, hold);
    return { base, hold, m, store, drops, arms };
  };

  it('sends exactly what was ordered down the run to the port, each tagged, and the line counts it aboard', () => {
    const { base, hold, m, store, drops, arms } = portRun();
    expect([arms.endOwner(10), arms.runEnd(0), arms.canSend(m.id)]).toEqual([PORT_ARM, 10, true]);
    expect(base.orders.add(m.id, basalt, 3, ctx(arms, base, m.id, hold))).toBeNull();
    const line = base.orders.lines[0];
    const seen = new Map<number, number>();
    go(arms, base, drops, 70, hold, () => {
      for (let i = 0; i < arms.net.length; i++) {
        const d = arms.net.riderAt(i);
        if (d) seen.set(d.id, arms.net.orderAt(i));
      }
    });
    expect([...seen.values()]).toEqual([line.id, line.id, line.id]);
    expect(line).toMatchObject({ n: 3, sent: 3, aboard: 3 });
    expect([store.put.count(BASALT), hold.count(BASALT), drops.items.length]).toEqual([0, 3, 0]);
    expect(store.inKg()).toBe(0);
    // Done lines stay until the panel clears them.
    expect(base.orders.open()).toEqual([]);
    base.orders.clearDone();
    expect(base.orders.lines).toEqual([]);
  });

  it('sends what was ordered while its arm rests (equipment screens)', () => {
    const { base, hold, m, store, drops, arms } = portRun();
    base.setSetting(m.id, 'mode', 'off');
    base.setSetting(m.id, 'takesIn', 'none');
    expect(base.orders.add(m.id, basalt, 2, ctx(arms, base, m.id, hold))).toBeNull();
    let sending = false;
    go(arms, base, drops, 60, hold, () => {
      if (arms.storageDoing(m.id) === 'sending') sending = true;
    });
    expect(sending).toBe(true);
    expect(base.orders.lines[0]).toMatchObject({ sent: 2, aboard: 2 });
    expect([store.put.count(BASALT), hold.count(BASALT)]).toEqual([1, 2]);
  });

  it('sends ore lumps too, at their own mass', () => {
    const { base, hold, m, store, drops, arms } = portRun();
    const ore = { kind: 'ore', slot: 2 } as const;
    expect(store.put.add(ore, 300)).toBe(true);
    expect(store.put.add(ore, 500)).toBe(true);
    expect(base.orders.add(m.id, ore, 2, ctx(arms, base, m.id, hold, ore))).toBeNull();
    go(arms, base, drops, 60, hold);
    expect(base.orders.lines[0]).toMatchObject({ sent: 2, aboard: 2 });
    expect(hold.stacks.find((s) => s.item.kind === 'ore')).toMatchObject({ count: 2, kg: 800 });
    expect([heldIn(store.put, ore), store.put.count(BASALT), drops.items.length]).toEqual([0, 3, 0]);
  });

  it('sends one while the hold has room for it and what is on its way, waits with no put-ons, and goes on when the hold is emptied', () => {
    const { base, hold, m, drops, arms } = portRun(KG * 10);
    expect(base.orders.add(m.id, basalt, 3, ctx(arms, base, m.id, hold))).toBeNull();
    const line = base.orders.lines[0];
    // The hold fills some other way: room for one and a half.
    expect(hold.add({ kind: 'ore', slot: 1 }, KG * 8.5)).toBe(true);
    let most = 0;
    go(arms, base, drops, 50, hold, () => (most = Math.max(most, riding(drops).length + arms.list.filter((a) => a.handing === 'belt').length)));
    expect(most).toBe(1);
    expect(line).toMatchObject({ sent: 1, aboard: 1 });
    expect(arms.sendRoom(KG)).toBe(false);
    let putting = false;
    go(arms, base, drops, 10, hold, () => (putting ||= arms.list.some((a) => a.handing !== null)));
    expect(putting).toBe(false);
    hold.takeAt(hold.stacks.findIndex((s) => s.item.kind === 'ore'));
    expect(arms.sendRoom(KG)).toBe(true);
    go(arms, base, drops, 60, hold);
    expect(line).toMatchObject({ sent: 3, aboard: 3 });
    expect(hold.count(BASALT)).toBe(3);
  });

  it("says a unit can't send with no run to the port in its arm's reach, and its order is refused", () => {
    const { base, hold, drops, arms } = portRun();
    const lone = unit(base, -14, 12), mid = unit(base, 14, 0);
    fill(base, lone.id, BASALT, 3);
    fill(base, mid.id, BASALT, 3);
    // A run from beside the second unit, ending at its own arm, not the port's.
    lay3(base, 16, 0, 3, 1);
    go(arms, base, drops, DT, hold);
    expect(arms.endOwner(13)).toBe(mid.id);
    expect([arms.canSend(lone.id), arms.canSend(mid.id), arms.canSend(999)]).toEqual([false, false, false]);
    expect(base.orders.add(lone.id, basalt, 1, ctx(arms, base, lone.id, hold))).toBe('No belt to the port');
    expect(base.orders.lines).toEqual([]);
  });

  it('keeps builder feeding first, on its own run, beside an order run to the port', () => {
    // The builder at the origin lacks 2 regolith; its run along +x from (−12, 0). The port's run along +z from (−13, 2).
    const base = busyBuilder(), hold = new Cargo(KG * 100), reg = rock(REGOLITH);
    base.setPort({ kind: 'port', x: -10, y: 0, z: 10, yaw: 0 });
    const m = unit(base, -14, 0), store = fill(base, m.id, REGOLITH, 2);
    fill(base, m.id, BASALT, 1);
    lay3(base, -12, 0, 9, 1);
    lay3(base, -13, 2, 7, 0);
    const drops = lay(), arms = new BaseArms(COMM);
    go(arms, base, drops, DT, hold);
    expect([arms.endOwner(8), arms.endOwner(15), arms.canSend(m.id)]).toEqual([BUILDER_ARM, PORT_ARM, true]);
    // The store holds just the 2 regolith the builder lacks, and 1 is ordered: the builder gets both, by its run, and
    // the regolith line stays unsent. The basalt line goes to the hold.
    expect(base.orders.add(m.id, basalt, 1, ctx(arms, base, m.id, hold))).toBeNull();
    expect(base.orders.add(m.id, reg, 1, ctx(arms, base, m.id, hold, reg))).toBeNull();
    go(arms, base, drops, 80, hold);
    const u = base.builder!;
    expect([u.input.put.count(REGOLITH), u.input.put.count(BASALT), store.put.count(REGOLITH)]).toEqual([2, 0, 0]);
    expect([hold.count(BASALT), hold.count(REGOLITH), store.put.count(BASALT)]).toEqual([1, 0, 0]);
    expect(base.orders.lines.map((l) => [l.sent, l.aboard])).toEqual([[1, 1], [0, 0]]);
    expect(drops.items).toEqual([]);
  });

  it('counts a rider spilled by taking its metre back as unsent, and sends another', () => {
    const { base, hold, m, store, drops, arms } = portRun();
    expect(base.orders.add(m.id, basalt, 2, ctx(arms, base, m.id, hold))).toBeNull();
    const line = base.orders.lines[0];
    // Wait for the first rider to pass the storage arm's reach, at metre 7.
    let t = 0;
    while (t < 30 && !arms.net.taken(7)) {
      go(arms, base, drops, DT, hold);
      t += DT;
    }
    expect(arms.net.orderAt(7)).toBe(line.id);
    const sentThen = line.sent, b = base.belts[7];
    // As the session takes a metre back: its rider spills, then the metre goes, and is laid again.
    arms.net.drop(7, drops);
    base.removeBelt(b.id);
    expect(line.sent).toBe(sentThen - 1);
    go(arms, base, drops, DT, hold);
    base.addBelt({ x: b.x, y: b.y, z: b.z, dir: b.dir, fromKit: true });
    go(arms, base, drops, 70, hold);
    expect(line).toMatchObject({ n: 2, sent: 2, aboard: 2 });
    // The spilled block lay on the laid-again metre, boarded it untagged (solid things) and came in with the others.
    expect([hold.count(BASALT), store.put.count(BASALT)]).toEqual([3, 0]);
    expect(drops.items).toHaveLength(0);
  });

  it('saves and loads its lines and tagged riders mid-send, and counts nothing twice', () => {
    const { base, hold, m, drops, arms } = portRun();
    expect(base.orders.add(m.id, basalt, 3, ctx(arms, base, m.id, hold))).toBeNull();
    // Save with one tagged rider on the belt and the storage arm swinging the next to the start.
    const sa = arms.storeArms()[0];
    let t = 0;
    while (t < 40 && !(riding(drops).length === 1 && sa.handing === 'belt' && sa.phase === 'swing')) {
      go(arms, base, drops, DT, hold);
      t += DT;
    }
    expect([riding(drops).length, sa.handing, base.orders.lines[0].sent]).toEqual([1, 'belt', 1]);
    arms.keepRiders(base);
    const saved = JSON.parse(JSON.stringify(base.toJSON())), held = arms.holdJSON();
    expect(saved.orders.lines).toHaveLength(1);
    expect(saved.belts.filter((b: { rider?: { order?: number } }) => b.rider?.order === base.orders.lines[0].id)).toHaveLength(1);
    const again = Base.fromJSON(saved), hold2 = Cargo.fromJSON(JSON.parse(JSON.stringify(held)));
    again.setPort(base.port);
    const arms2 = new BaseArms(COMM), d2 = lay();
    expect(again.orders.lines[0]).toMatchObject({ n: 3, sent: 1, aboard: 0 });
    expect(again.stores.get(m.id)!.put.count(BASALT)).toBe(2);
    go(arms2, again, d2, 80, hold2);
    expect(again.orders.lines[0]).toMatchObject({ n: 3, sent: 3, aboard: 3 });
    expect([hold2.count(BASALT), again.stores.get(m.id)!.put.count(BASALT), d2.items.length]).toEqual([3, 0, 0]);
  });

  it("counts one in the port arm's claw as aboard, as the hold's save keeps it, so a load mid-swing counts it once", () => {
    const { base, hold, m, drops, arms } = portRun();
    expect(base.orders.add(m.id, basalt, 2, ctx(arms, base, m.id, hold))).toBeNull();
    const pa = arms.list.find((a) => a.kind === 'port')!;
    let t = 0;
    while (t < 40 && pa.phase !== 'swing') {
      go(arms, base, drops, DT, hold);
      t += DT;
    }
    expect([pa.phase, base.orders.lines[0].aboard, hold.count(BASALT)]).toEqual(['swing', 1, 0]);
    arms.keepRiders(base);
    const again = Base.fromJSON(JSON.parse(JSON.stringify(base.toJSON()))), hold2 = Cargo.fromJSON(JSON.parse(JSON.stringify(arms.holdJSON())));
    expect(hold2.count(BASALT)).toBe(1);
    again.setPort(base.port);
    const arms2 = new BaseArms(COMM), d2 = lay();
    go(arms2, again, d2, 60, hold2);
    expect(again.orders.lines[0]).toMatchObject({ n: 2, sent: 2, aboard: 2 });
    expect([hold2.count(BASALT), again.stores.get(m.id)!.put.count(BASALT), d2.items.length]).toEqual([2, 1, 0]);
  });

  it("finishes a taken-back unit's line as its riders arrive, and frees the room of one lost", () => {
    const { base, hold, m, drops, arms } = portRun();
    expect(base.orders.add(m.id, basalt, 3, ctx(arms, base, m.id, hold))).toBeNull();
    const line = base.orders.lines[0];
    let t = 0;
    while (t < 40 && line.sent < 2) {
      go(arms, base, drops, DT, hold);
      t += DT;
    }
    expect(line.sent).toBe(2);
    // Taken back (the store left as is): nothing more is sent; one rider is lost off the belts, the other arrives.
    base.remove(m.id);
    expect(line).toMatchObject({ n: 2, gone: true });
    const i = [...Array(arms.net.length).keys()].find((k) => arms.net.orderAt(k) === line.id)!;
    arms.net.drop(i, drops);
    expect(line).toMatchObject({ n: 1, sent: 1 });
    go(arms, base, drops, 40, hold);
    expect(line).toMatchObject({ n: 1, sent: 1, aboard: 1 });
    expect(base.orders.pendingKg()).toBe(0);
    // The one lost lay on its metre and rode it too (solid things), untagged: it came in as well.
    expect(hold.count(BASALT)).toBe(2);
    base.orders.clearDone();
    expect(base.orders.lines).toEqual([]);
  });

  it("says which order line's item a unit's arm has in its claw, from the store until the belt takes it", () => {
    const { base, hold, m, store, drops, arms } = portRun();
    expect(base.orders.add(m.id, basalt, 1, ctx(arms, base, m.id, hold))).toBeNull();
    const line = base.orders.lines[0], sa = arms.storeArms()[0];
    expect(arms.inClaw(m.id, line.id)).toBe(0);
    // Reaching, the block is still in the store; from the grip it is lent out, and in the claw.
    let t = 0;
    while (t < 20 && sa.phase !== 'grip') {
      go(arms, base, drops, DT, hold);
      t += DT;
    }
    expect([sa.handing, store.put.count(BASALT), line.sent]).toEqual(['belt', 2, 0]);
    expect([arms.inClaw(m.id, line.id), arms.inClaw(m.id, line.id + 1), arms.inClaw(999, line.id)]).toEqual([1, 0, 0]);
    // What the panel checks against: the 2 in the store and the 1 in the claw.
    const c = ctx(arms, base, m.id, hold);
    expect(base.orders.add(m.id, basalt, 2, { ...c, held: c.held + arms.inClaw(m.id, line.id) })).toBeNull();
    while (t < 40 && line.sent < 1) {
      go(arms, base, drops, DT, hold);
      t += DT;
    }
    expect([line.sent, arms.inClaw(m.id, line.id)]).toEqual([1, 0]);
  });

  it("says no unit can send with no port arm (no hold)", () => {
    const { base, m, drops, arms } = portRun();
    expect(arms.canSend(m.id)).toBe(true);
    go(arms, base, drops, DT, null);
    expect(arms.canSend(m.id)).toBe(false);
  });

  it("cancels a taken-back unit's unsent order", () => {
    const { base, hold, m, arms } = portRun();
    base.orders.add(m.id, basalt, 3, ctx(arms, base, m.id, hold));
    base.remove(m.id);
    expect(base.orders.lines).toEqual([]);
  });
});

describe("the enricher's arm (reactors design)", () => {
  const COMM_U = ['iron', 'uranium'];
  const lump = (slot: number): Pickup => ({ kind: 'ore', material: BASALT, slot, tonnes: 1 });
  /** Ore lumps (slot, x, z) rested on flat ground at y = 0. */
  function layOre(...at: [number, number, number][]): Drops {
    const drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6);
    drops.setLife(Infinity);
    drops.put(at.map(([s]) => lump(s)), at.map(([, x, z]) => ({ x, y: 0.5, z })));
    for (let i = 0; i < 120; i++) drops.step(DT, far);
    return drops;
  }

  it('stands its post off the +x side and fills its hopper with uranium lumps up to oreHopper, leaving other ore', () => {
    const base = new Base(), m = base.add({ kind: 'enricher', x: 0, y: 0.3, z: 0, yaw: 0, legs }), f = enricherSite(m).foot;
    expect(f.x).toBeCloseTo(T.base.arm.post.enricher[0], 9);
    const at: [number, number, number][] = [];
    for (let i = 0; i < T.enricher.oreHopper + 2; i++) at.push([2, f.x + 1 + (i % 3), f.z - 1 - Math.floor(i / 3)]);
    const drops = layOre(...at, [1, f.x + 1, f.z + 1]);
    const arms = new BaseArms(COMM_U);
    run(arms, base, drops, 30);
    expect(base.uraniumIn.count()).toBe(T.enricher.oreHopper);
    expect(drops.items.filter((d) => d.slot === 1)).toHaveLength(1);
    expect(feedUranium(base.uraniumIn.put, new Cargo(Infinity), COMM_U)).toBeCloseTo(T.enricher.fuelPerT, 9);
    run(arms, base, drops, 4);
    expect(base.uraniumIn.count()).toBe(T.enricher.oreHopper);
  });

  it('drops its arm with its machine, letting go of a lump it held', () => {
    const base = new Base(), m = base.add({ kind: 'enricher', x: 0, y: 0.3, z: 0, yaw: 0, legs }), f = enricherSite(m).foot;
    const drops = layOre([2, f.x + 1.5, f.z - 1]), arms = new BaseArms(COMM_U);
    run(arms, base, drops, 1.2);
    expect(arms.list.some((a) => a.kind === 'enricher')).toBe(true);
    base.remove(m.id);
    run(arms, base, drops, 0.1);
    expect(arms.list.some((a) => a.kind === 'enricher')).toBe(false);
  });
});
