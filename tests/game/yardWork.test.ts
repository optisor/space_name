import { describe, expect, it } from 'vitest';
import { BaseArms } from '../../src/game/arms';
import { Base } from '../../src/game/base';
import { YardWork, yardFed, yardLine, type YardGround } from '../../src/game/yardWork';
import { planYard } from '../../src/game/yardPlan';
import { toWorld } from '../../src/game/yardPlace';
import { DigSession } from '../../src/scene/digSession';
import { BlockGrids, PLACED } from '../../src/voxel/blocks';
import { BlockDamage } from '../../src/voxel/damage';
import { Drops } from '../../src/voxel/drops';
import { FakeVolume, SEED, groundHeight, makeHeights } from '../voxel/fixtures';

const DT = 0.05;
/** A yard over flat ground at y 0 with a grid of blocks, a belt of `n` metres into its tray from the front and one out to the right. */
function rig(yaw = 0, out = true, [inX, from, to] = [0, 12, 6]) {
  const base = new Base(), drops = new Drops((_x, y) => -y, 1.6), arms = new BaseArms([]), work = new YardWork(), grid = new Map<string, number>();
  const key = (p: { x: number; y: number; z: number }) => `${p.x},${p.y},${p.z}`;
  const p = planYard(base, { x: 0.5, y: 0, z: 0.5 }, yaw, { world: (_x, y) => -y, lander: { x: -40, y: 0, z: 0 }, bodies: [], short: () => null, cell: (_x, y) => (y < 0 ? 'full' : 'open') });
  expect(p.why).toBeNull();
  base.build(p, true);
  const m = base.modules[0], turns = Math.round(yaw / (Math.PI / 2));
  const lay = (x: number, z: number, dir: number) => { const c = toWorld(m, x, 0, z); base.addBelt({ x: c.x, y: 0, z: c.z, dir: ((dir + turns) % 4) as 0, fromKit: true }); };
  for (let z = from; z >= to; z--) lay(inX, z, 2);
  if (out) for (let x = 2; x <= 8; x++) lay(x, 4, 1);
  const bat = base.add({ kind: 'battery', x: 30, y: 0.2, z: 30, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
  base.charge.set(bat.id, 20);
  base.addWire(m.id, bat.id);
  const g: YardGround = {
    blocks: { state: (x, y, z) => grid.get(`${x},${y},${z}`) ?? 0 }, natural: (_x, y) => y < 0, ready: () => true, surface: () => 0, bodies: [], wind: 0,
    setLayer: (at, mat) => (at.some((c) => grid.has(key(c))) ? false : (at.forEach((c, i) => grid.set(key(c), mat[i] + PLACED)), true)),
    takeLayer: (at) => (at.every((c) => grid.has(key(c))) ? (at.forEach((c) => grid.delete(key(c))), true) : false),
  };
  const y = base.yards.get(m.id)!;
  let fed = 0, off = 0, taking = true;
  const run = (s: number, feed = 0) => {
    for (let t = 0; t < s; t += DT) {
      base.step(DT, 0, () => 0);
      arms.step(DT, base, drops, () => false, () => 0, null);
      const net = arms.net;
      if (feed > 0 && !net.taken(0)) {
        const at = net.top(0, { x: 0, y: 0, z: 0 }), d = drops.putHeld('block', 3, 0, 0, at, 77);
        expect(net.accept(d, 0, 77)).toBe(true);
        feed--;
        fed++;
      }
      work.step(DT, base, net, drops, g);
      // Whatever reaches the belt out's end is taken off it.
      if (out && taking) { const d = net.endRider(base.belts.length - 1); if (d && net.release(d, 78)) (drops.take(d.id), off++); }
      expect(grid.size + y.inHand().length + drops.items.length + off).toBe(fed);
    }
  };
  return { stopTaking: () => (taking = false), base, m, y, grid, run, work, bat, arms, count: () => ({ fed, off }) };
}

describe('a storage yard on its belts', () => {
  for (const q of [0, 1, 2, 3]) it(`fills from a belt and sends back what is asked for, turned ${q} quarters`, () => {
    const r = rig((q * Math.PI) / 2);
    r.run(60, 27);
    expect(r.grid.size).toBe(27);
    expect(r.work.hasOut(r.base, r.m.id)).toBe(true);
    expect(r.y.ask({ kind: 'block', material: 3 }, 9)).toBe(9);
    r.run(40);
    expect(r.count().off).toBe(9);
    expect(r.grid.size).toBe(18);
  });

  it('says when the belt out is full, and puts what waits away again on Cancel', () => {
    const r = rig();
    r.run(60, 27);
    expect(r.y.ask({ kind: 'block', material: 3 }, 9)).toBe(9);
    // Nothing takes from the belt out's end now: it fills.
    r.stopTaking();
    r.run(40);
    expect(r.y.jammed).toBe(true);
    expect(yardLine(r.base, r.m.id, () => 'Basalt')).toEqual({ text: 'The belt out is full', warn: true });
    const left = r.y.outgoing()!.left;
    expect(left).toBeGreaterThan(0);
    r.y.cancel();
    expect(r.y.outgoing()).toBeNull();
    r.run(40);
    expect(r.y.inHand()).toHaveLength(0);
    expect(r.grid.size).toBe(18 + left);
  });

  it("is fed by its belt's end alone, which no storage arm takes from", () => {
    const r = rig();
    expect(yardFed(r.base, 6) >= 0).toBe(true);
    expect(yardFed(r.base, 13) >= 0).toBe(false);
    r.base.add({ kind: 'storage', x: 3, y: 0.2, z: 7.5, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    r.run(1);
    expect(r.arms.endOwner(6)).toBe(-1);
  });

  for (const q of [0, 1, 2, 3]) for (const last of [3, 4]) it(`takes from a belt that ends alongside the tray, not turned into it (${q} quarters, at ${last})`, () => {
    // As a player laid it: down the lane beside the tray, its last metre touching the tray's side.
    const r = rig((q * Math.PI) / 2, false, [-2, 12, last]);
    expect(yardFed(r.base, r.base.belts.length - 1) >= 0).toBe(true);
    r.run(60, 18);
    expect(r.grid.size).toBe(18);
  });

  it('does not take back what it sends out by a belt of one metre', () => {
    const r = rig(0, false);
    r.base.addBelt({ x: 1, y: 0, z: 6, dir: 0, fromKit: true });
    expect(yardFed(r.base, r.base.belts.length - 1) >= 0).toBe(false);
    expect(r.work.hasOut(r.base, r.m.id)).toBe(true);
  });

  it('says when no belt ends at the tray', () => {
    const none = { text: 'No belt ends at the tray', warn: true }, name = () => 'Basalt';
    const short = rig(0, false, [0, 12, 7]);
    short.run(2);
    expect(yardLine(short.base, short.m.id, name)).toEqual(none);
    // Past the tray's side: only the end counts.
    const past = rig(0, false, [-2, 12, 2]);
    past.run(2);
    expect(yardLine(past.base, past.m.id, name)).toEqual(none);
    const r = rig(0, false);
    r.run(2);
    expect(yardLine(r.base, r.m.id, name)).toEqual({ text: 'Waiting for blocks', warn: false });
  });

  it('keeps hold of its load with no power, and goes on when it is back', () => {
    const r = rig();
    r.run(14, 9);
    r.base.charge.set(r.bat.id, 0);
    r.run(10);
    const at = { a: r.y.a, h: r.y.h };
    r.run(5);
    expect({ a: r.y.a, h: r.y.h }).toEqual(at);
    expect(r.y.doing).toBe('noPower');
    r.base.charge.set(r.bat.id, 20);
    r.run(30);
    expect(r.grid.size).toBe(9);
  });

  it('puts away what waited to leave when its belt out is gone', () => {
    const r = rig(0, false);
    expect(r.work.hasOut(r.base, r.m.id)).toBe(false);
    r.run(30, 9);
    r.y.ask({ kind: 'block', material: 3 }, 9);
    r.run(40);
    expect(r.grid.size).toBe(9);
    expect(r.y.request).toBeNull();
  });
});

describe('setting and taking a layer of blocks', () => {
  const heights = makeHeights();
  it('does all or none, with one mesh change, and leaves the ground as it was', () => {
    const s = new DigSession({ heights, volume: new FakeVolume(heights), seed: SEED, commodities: 4, gravity: 1.6 }, new BlockGrids(), new BlockDamage());
    const y = Math.ceil(groundHeight(31, 31)) + 3, at = [0, 1, 2].map((x) => ({ x: 30 + x, y, z: 30 }));
    let n = 0;
    s.onChange = () => n++;
    expect(s.setLayer(at, [3, 4, 3])).toBe(true);
    expect(n).toBe(1);
    expect(s.info(at[1])).toMatchObject({ placed: true, material: 4 });
    expect(s.setLayer([{ x: 40, y, z: 30 }, at[0]], [3, 3])).toBe(false);
    expect(s.info({ x: 40, y, z: 30 })!.exists).toBe(false);
    expect(s.takeLayer([at[0], { x: 40, y, z: 30 }])).toBe(false);
    expect(s.takeLayer(at)).toBe(true);
    expect(s.blocks.state(30, y, 30)).toBe(0);
    expect(s.drops.items).toHaveLength(0);
  });
});
