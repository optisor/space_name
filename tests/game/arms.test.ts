import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BUILDER_ARM, BaseArms, builderSite, extractorSite } from '../../src/game/arms';
import { Base, builderLooked, builderRect, distToRect, rectOf, toLocal, turn } from '../../src/game/base';
import { feedIce } from '../../src/game/baseCost';
import { BuilderUnit } from '../../src/game/builderUnit';
import { Cargo } from '../../src/game/cargo';
import { itemKg } from '../../src/game/mass';
import { MuleGround } from '../../src/game/muleGround';
import { Player, type MoveEnv, type MoveInput, type Solidity } from '../../src/game/player';
import { ICE, REGOLITH } from '../../src/geology/materials';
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

/** Steps the arms then the drops, as a frame does; how many drops landed. */
function run(arms: BaseArms, base: Base, drops: Drops, seconds: number): number {
  let n = 0;
  for (let s = 0; s < seconds - 1e-9; s += DT) {
    n += arms.step(DT, base, drops);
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
