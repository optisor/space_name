import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { GRANITE, SANDSTONE, packOre } from '../../src/geology/materials';
import { Drops, NO_OWNER } from '../../src/voxel/drops';
import type { Pickup } from '../../src/voxel/drops';
import type { Vec3 } from '../../src/voxel/solidity';
import type { BrokenBlock } from '../../src/voxel/tools';

/** Flat ground: solid below y = 10, except a hole at x 20–21 that `open` can make. */
function world() {
  const w = { open: false, wall: false };
  const solidity = (x: number, y: number, _z: number) => (w.wall && x >= 15 && x < 16 ? 1 : w.open && x >= 20 && x < 21 ? -1 : y < 10 ? 1 : -1);
  return { w, solidity };
}
const far = { x: 500, y: 500, z: 500 };
const block = (over: Partial<BrokenBlock> = {}): BrokenBlock => ({ x: 20, y: 12, z: 5, material: GRANITE, ore: 0, tonnes: 0, drops: true, ...over });
const run = (d: Drops, seconds: number, eye = far) => {
  const got = [];
  for (let t = 0; t < seconds; t += 1 / 60) got.push(...d.step(1 / 60, eye));
  return got;
};

describe('drops', () => {
  it('pops lumps of broken decor up like dug blocks, pushing out the oldest past the limit (procedural decor design, 5)', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6), lump = { kind: 'block' as const, material: GRANITE, slot: 0, tonnes: 0 };
    d.burst([lump], [{ x: 20.5, y: 12, z: 5.5 }]);
    expect(d.items[0]).toMatchObject({ vy: T.blockDig.dropPop, resting: false, x: 20.5, z: 5.5 });
    const first = d.items[0].id;
    d.burst(Array.from({ length: T.blockDig.maxDrops }, () => lump), [{ x: 20.5, y: 12, z: 5.5 }]);
    expect(d.items).toHaveLength(T.blockDig.maxDrops);
    expect(d.items.some((i) => i.id === first)).toBe(false);
  });

  it('takes nothing on while muted, so a meteor never pushes out what lies already (day and night design, 9)', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6), lump = { kind: 'block' as const, material: GRANITE, slot: 0, tonnes: 0 };
    d.burst(Array.from({ length: T.blockDig.maxDrops }, () => lump), [{ x: 20.5, y: 12, z: 5.5 }]);
    const ids = d.items.map((i) => i.id);
    d.muted = true;
    d.spawn(block());
    d.burst([lump], [{ x: 20.5, y: 12, z: 5.5 }]);
    d.muted = false;
    expect(d.items.map((i) => i.id)).toEqual(ids);
  });

  it('drops one block item, and an ore lump for an ore block', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    d.spawn(block());
    d.spawn(block({ material: SANDSTONE, ore: packOre(2, 9), tonnes: 0.4 }));
    d.spawn(block({ drops: false }));
    expect(d.items.map((i) => i.kind)).toEqual(['block', 'block', 'ore']);
    expect(d.items[2]).toMatchObject({ slot: 2, tonnes: 0.4, material: SANDSTONE });
  });

  it('falls under gravity and rests on the ground, and falls again when the ground goes', () => {
    const { w, solidity } = world(), d = new Drops(solidity, 3.8);
    d.spawn(block());
    run(d, 4);
    const i = d.items[0];
    expect(i.resting).toBe(true);
    expect(i.y - T.blockDig.dropSize / 2).toBeGreaterThanOrEqual(10);
    expect(i.y - T.blockDig.dropSize / 2).toBeLessThan(10.05);
    w.open = true;
    d.groundChanged();
    run(d, 0.5);
    expect(i.resting).toBe(false);
    expect(i.y).toBeLessThan(10);
  });

  it('re-checks the ground under resting drops only after the ground changed', () => {
    const { w, solidity } = world();
    let probes = 0;
    const d = new Drops((x, y, z) => (probes++, solidity(x, y, z)), 3.8);
    d.spawn(block());
    run(d, 4);
    const i = d.items[0];
    expect(i.resting).toBe(true);
    w.open = true;
    probes = 0;
    run(d, 0.5);
    expect(probes).toBe(0);
    expect(i.resting).toBe(true);
    d.groundChanged();
    run(d, 0.5);
    expect(i.resting).toBe(false);
  });

  it('lifts a resting drop onto a block placed over it', () => {
    // Ground at y = 10; a block placed on it fills x, z 20–21 up to y = 11.
    const w = { placed: false };
    const solidity = (x: number, y: number, z: number) =>
      y < 10 || (w.placed && x >= 20 && x < 21 && z >= 5 && z < 6 && y < 11) ? 1 : -1;
    const d = new Drops(solidity, 3.8), half = T.blockDig.dropSize / 2;
    d.spawn(block());
    run(d, 4);
    const i = d.items[0];
    expect(i.resting).toBe(true);
    expect(i.y - half).toBeLessThan(10.05);
    w.placed = true;
    d.groundChanged();
    run(d, 0.5);
    expect(i.resting).toBe(true);
    expect(i.y - half).toBeGreaterThanOrEqual(11);
    expect(i.y - half).toBeLessThan(11.05);
  });

  it('keeps at most maxDrops alive, dropping the oldest first', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6), max = T.blockDig.maxDrops;
    for (let n = 0; n < max + 10; n++) d.spawn(block({ x: n }));
    expect(d.items.length).toBe(max);
    expect(d.items[0].x).toBe(10.5);
    expect(d.items[max - 1].x).toBe(max + 9.5);
  });

  it('counts a revision whenever drops come or go', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    const r0 = d.revision;
    d.spawn(block());
    expect(d.revision).toBeGreaterThan(r0);
    const r1 = d.revision;
    run(d, 1);
    expect(d.revision).toBe(r1);
    run(d, 1, { x: 20.5, y: 12, z: 5.5 });
    expect(d.items.length).toBe(0);
    expect(d.revision).toBeGreaterThan(r1);
  });

  it('vanishes after dropLife', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    d.spawn(block());
    d.step(T.blockDig.dropLife - 1, far);
    expect(d.items).toHaveLength(1);
    d.step(1, far);
    expect(d.items).toHaveLength(0);
  });

  it('lasts with an endless life (the game)', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    d.setLife(Infinity);
    d.spawn(block());
    for (let k = 0; k < 10; k++) d.step(T.blockDig.dropLife, far);
    expect(d.items).toHaveLength(1);
  });

  it('saves the lying drops and restores them resting where they lay', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    d.spawn(block());
    d.spawn(block({ x: 25, material: SANDSTONE, ore: packOre(2, 9), tonnes: 0.4 }));
    run(d, 4);
    const saved = d.saved();
    expect(saved).toHaveLength(3);
    const e = new Drops(solidity, 1.6);
    e.restore(JSON.parse(JSON.stringify(saved)));
    run(e, 1);
    expect(e.saved()).toEqual(saved);
    expect(e.items.every((i) => i.resting)).toBe(true);
  });

  it('a restored drop waits for its ground to load, then settles onto it', () => {
    let loaded = false;
    const solidity = (_x: number, y: number) => (!loaded ? NaN : y < 10 ? 1 : -1);
    const d = new Drops(solidity, 1.6), half = T.blockDig.dropSize / 2;
    // One saved in mid-air, one sunk into the ground.
    d.restore([
      { kind: 'block', material: GRANITE, slot: 0, tonnes: 0, x: 1.5, y: 11, z: 1.5 },
      { kind: 'block', material: GRANITE, slot: 0, tonnes: 0, x: 3.5, y: 9.9, z: 1.5 },
    ]);
    run(d, 1);
    expect(d.items.map((i) => i.y)).toEqual([11, 9.9]); // unknown ground: nothing moves
    loaded = true;
    run(d, 4);
    for (const i of d.items) {
      expect(i.resting).toBe(true);
      expect(i.y - half).toBeGreaterThanOrEqual(10);
      expect(i.y - half).toBeLessThan(10.05);
    }
  });

  it('flies to a camera within pickupRadius over pickupTime and is collected', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    d.spawn(block());
    run(d, 3);
    const lying = d.items[0];
    const eye = { x: lying.x + T.blockDig.pickupRadius + 0.1, y: lying.y, z: lying.z };
    expect(run(d, 0.5, eye)).toEqual([]);
    const near = { x: lying.x + T.blockDig.pickupRadius - 0.1, y: lying.y, z: lying.z };
    expect(d.step(T.blockDig.pickupTime / 2, near)).toEqual([]);
    expect(d.items[0].x).toBeGreaterThan(lying.from.x);
    expect(d.step(T.blockDig.pickupTime, near)).toEqual([{ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 }]);
    expect(d.items).toHaveLength(0);
  });

  it('does not fall through a one-block floor after a long step', () => {
    const solidity = (_x: number, y: number, _z: number) => (y >= 9 && y < 10 ? 1 : -1);
    const d = new Drops(solidity, 9.8);
    d.spawn(block({ y: 20 }));
    d.step(1, far);
    d.step(1, far);
    expect(d.items[0].resting).toBe(true);
    expect(d.items[0].y - T.blockDig.dropSize / 2).toBeGreaterThanOrEqual(10);
  });

  it('hands a drop to a taker when it comes within the radius, and returns nothing', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    d.spawn(block());
    const eye = { x: 20.5, y: 11, z: 5.5 };
    const taken: Pickup[] = [];
    const got = [];
    for (let t = 0; t < 3; t += 1 / 60) got.push(...d.step(1 / 60, eye, (p) => (taken.push(p), true), 1.5));
    expect(got).toEqual([]);
    expect(taken).toHaveLength(1);
    expect(d.items).toHaveLength(0);
  });

  it('leaves a refused drop lying and asks again later', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    d.spawn(block());
    const eye = { x: 20.5, y: 11, z: 5.5 };
    let asked = 0, accept = false;
    const take = () => (asked++, accept);
    for (let t = 0; t < 2; t += 1 / 60) d.step(1 / 60, eye, take, 1.5);
    expect(d.items).toHaveLength(1);
    expect(d.items[0].flight).toBe(-1);
    expect(asked).toBeGreaterThan(1);
    accept = true;
    for (let t = 0; t < 2; t += 1 / 60) d.step(1 / 60, eye, take, 1.5);
    expect(d.items).toHaveLength(0);
  });

  it('uses the given pickup radius', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    d.spawn(block());
    const eye = { x: 22.3, y: 10.3, z: 5.5 }; // about 1.8 m from where the drop rests
    let asked = 0;
    for (let t = 0; t < 2; t += 1 / 60) d.step(1 / 60, eye, () => (asked++, true), 1.5);
    expect(asked).toBe(0);
  });

  describe('aiming and taking', () => {
    const toward = (from: Vec3, to: Vec3) => {
      const l = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
      return { x: (to.x - from.x) / l, y: (to.y - from.y) / l, z: (to.z - from.z) / l };
    };
    const eye = { x: 10.5, y: 12, z: 5.5 };
    const lying = (xs: number[]) => {
      const { w, solidity } = world(), d = new Drops(solidity, 3.8);
      for (const x of xs) d.spawn(block({ x }));
      run(d, 4);
      return { w, d };
    };

    it('aims at the nearest drop on the ray, and at none off it', () => {
      const { d } = lying([20, 24]);
      const near = d.items.find((i) => i.x < 22)!, far2 = d.items.find((i) => i.x > 22)!;
      expect(d.aimed(eye, toward(eye, near), 20)?.id).toBe(near.id);
      // Each drop is aimed at along its own line of sight.
      expect(d.aimed(eye, toward(eye, far2), 20)?.id).toBe(far2.id);
      expect(d.aimed(eye, { x: 0, y: 1, z: 0 }, 20)).toBeNull();
      expect(d.aimed(eye, { x: -1, y: 0, z: 0 }, 20)).toBeNull();
    });

    it('picks the nearer of two drops on one ray', () => {
      const { d } = lying([20, 20]);
      d.items[1].x += 3;
      d.items[1].y = d.items[0].y;
      d.items[1].z = d.items[0].z;
      const dir = toward(eye, d.items[0]);
      expect(d.aimed(eye, dir, 30)?.id).toBe(d.items[0].id);
    });

    it('does not aim at a drop behind a wall', () => {
      const { w, d } = lying([20]);
      const dir = toward(eye, d.items[0]);
      expect(d.aimed(eye, dir, 20)).not.toBeNull();
      w.wall = true;
      expect(d.aimed(eye, dir, 20)).toBeNull();
    });

    it('does not aim at a drop through a band of unknown ground, and does through a clear one', () => {
      const { d } = lying([20]);
      const dir = toward(eye, d.items[0]);
      const band = (v: number) => (x: number, y: number, _z: number) => (y < 10 ? 1 : x >= 15 && x < 16 ? v : -1);
      const through = (v: number) => {
        const g = new Drops(band(v), 3.8);
        g.items.push(d.items[0]);
        return g.aimed(eye, dir, 20);
      };
      expect(through(NaN)).toBeNull();
      expect(through(-1)?.id).toBe(d.items[0].id);
    });

    it('does not aim beyond reach', () => {
      const { d } = lying([20]);
      const dir = toward(eye, d.items[0]);
      expect(d.aimed(eye, dir, 5)).toBeNull();
    });

    it('takes exactly the one drop, and bumps the revision', () => {
      const { d } = lying([20, 24]);
      const [a, b] = d.items.map((i) => ({ id: i.id }));
      const rev = d.revision;
      const got = d.take(a.id);
      expect(got).toMatchObject({ kind: 'block', material: GRANITE });
      expect(d.items.map((i) => i.id)).toEqual([b.id]);
      expect(d.revision).toBe(rev + 1);
      expect(d.take(a.id)).toBeNull();
    });
  });

  it('puts set-down pickups at their spots; they fall, rest and are saved like any drop', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    const list: Pickup[] = [{ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 }, { kind: 'ore', material: 0, slot: 3, tonnes: 0.012 }];
    const before = d.revision;
    expect(d.put(list, [{ x: 2.2, y: 10.5, z: 4 }, { x: 2.8, y: 10.5, z: 4 }])).toBe(true);
    expect(d.revision).toBe(before + 1);
    run(d, 3);
    expect(d.items.map((i) => [i.kind, i.resting])).toEqual([['block', true], ['ore', true]]);
    expect(d.items[0].y - T.blockDig.dropSize / 2).toBeGreaterThanOrEqual(10);
    expect(d.items[0].y - T.blockDig.dropSize / 2).toBeLessThan(10.05);
    expect(d.saved()).toEqual([
      { kind: 'block', material: GRANITE, slot: 0, tonnes: 0, x: 2.2, y: d.items[0].y, z: 4 },
      { kind: 'ore', material: 0, slot: 3, tonnes: 0.012, x: 2.8, y: d.items[1].y, z: 4 },
    ]);
    expect(d.take(d.items[1].id)).toEqual(list[1]);
  });

  it('refuses a set-down, adding none, that would pass maxDrops', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    const one: Pickup = { kind: 'block', material: GRANITE, slot: 0, tonnes: 0 }, at = { x: 0, y: 11, z: 0 };
    const n = T.blockDig.maxDrops - 1;
    expect(d.put(Array.from({ length: n }, () => one), Array.from({ length: n }, () => at))).toBe(true);
    expect(d.put([one, one], [at, at])).toBe(false);
    expect(d.items).toHaveLength(n);
  });

  it('lays broken decor\'s lumps past maxDrops, the oldest drops going as when digging', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    const one: Pickup = { kind: 'block', material: GRANITE, slot: 0, tonnes: 0 }, at = { x: 0, y: 11, z: 0 };
    const n = T.blockDig.maxDrops;
    d.put(Array.from({ length: n }, () => one), Array.from({ length: n }, () => at));
    const first = d.items[0].id, lump: Pickup = { kind: 'ore', material: GRANITE, slot: 1, tonnes: 0.1 };
    expect(d.put([lump, lump], [at, at], true)).toBe(true);
    expect(d.items).toHaveLength(n);
    expect(d.items.some((i) => i.id === first)).toBe(false);
    expect(d.items.slice(-2).map((i) => i.kind)).toEqual(['ore', 'ore']);
  });
});

describe('claims and held drops (machine arms design, 2)', () => {
  const pick = (): Pickup => ({ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 });
  /** Drops set down at each x (z = 5) on world()'s ground, lasting until taken, and left to rest. */
  function lying(xs: number[]) {
    const wd = world(), d = new Drops(wd.solidity, 3.8);
    d.setLife(Infinity);
    d.put(xs.map(pick), xs.map((x) => ({ x, y: 11, z: 5 })));
    run(d, 3);
    return { ...wd, d };
  }

  it('lets one arm claim a drop: another is refused, and only the owner releases it', () => {
    const { d } = lying([30.5]), dr = d.items[0];
    expect(d.owner(dr.id)).toBe(NO_OWNER);
    expect(d.claim(dr, 1)).toBe(true);
    expect(d.claim(dr, 1)).toBe(true);
    expect(d.claim(dr, 2)).toBe(false);
    d.release(dr.id, 2);
    expect(d.owner(dr.id)).toBe(1);
    d.release(dr.id, 1);
    expect(d.owner(dr.id)).toBe(NO_OWNER);
  });

  it('ends a claim when the drop is taken (F) or its own ground changes, not when ground elsewhere does', () => {
    const { w, d } = lying([20.5, 15.5, 30.5]), [over, inWall, still] = d.items;
    d.claim(over, 1);
    d.claim(inWall, 2);
    d.claim(still, 3);
    w.open = true; // the ground under the first goes
    w.wall = true; // a block placed onto the second lifts it
    d.groundChanged();
    run(d, 0.1);
    expect(d.owner(over.id)).toBe(NO_OWNER);
    expect(d.owner(inWall.id)).toBe(NO_OWNER);
    expect(d.owner(still.id)).toBe(3);
    expect(d.take(still.id)).not.toBeNull();
    expect(d.owner(still.id)).toBe(NO_OWNER);
  });

  it('still lets F aim at a claimed drop, but not at one held in a claw', () => {
    const { d } = lying([30.5]), dr = d.items[0], eye = { x: dr.x - 2, y: dr.y, z: dr.z }, dir = { x: 1, y: 0, z: 0 };
    d.claim(dr, 1);
    expect(d.aimed(eye, dir, 5)).toBe(dr);
    expect(d.hold(dr, 2)).toBe(false);
    expect(d.hold(dr, 1)).toBe(true);
    expect(d.aimed(eye, dir, 5)).toBeNull();
  });

  it('keeps a held drop where its arm puts it: it does not fall or age, is not saved, and is never pushed out', () => {
    const { d } = lying([30.5, 31.5]), [a] = d.items;
    d.claim(a, 1);
    d.hold(a, 1);
    a.x = 33;
    a.y = 14;
    d.setLife(1); // both are 3 s old: the other ages out
    run(d, 0.1);
    expect(d.items).toEqual([a]);
    expect([a.x, a.y]).toEqual([33, 14]);
    expect(d.saved()).toEqual([]);
    d.setLife(Infinity);
    for (let i = 0; i < T.blockDig.maxDrops; i++) d.spawn(block({ x: 40 }));
    expect(d.items).toHaveLength(T.blockDig.maxDrops);
    expect(d.items).toContain(a);
    expect(d.owner(a.id)).toBe(1);
  });

  it('lets a held drop go to fall from where it is, unclaimed', () => {
    const { d } = lying([30.5]), dr = d.items[0];
    d.claim(dr, 1);
    d.hold(dr, 1);
    dr.y = 13;
    d.letGo(dr, 2); // not its arm: nothing happens
    expect(dr.held).toBe(true);
    d.letGo(dr, 1);
    expect([dr.held, d.owner(dr.id)]).toEqual([false, NO_OWNER]);
    run(d, 3);
    expect(dr.resting).toBe(true);
    expect(dr.y).toBeLessThan(10.2);
  });

  it('makes a held drop claimed by an arm (a storage unit hands a block out): not saved, not moved by a step', () => {
    const { d } = lying([30.5]), before = d.revision;
    const h = d.putHeld('block', SANDSTONE, 0, 0, { x: 33, y: 14, z: 5 }, 4);
    expect(d.items).toContain(h);
    expect(d.revision).toBeGreaterThan(before);
    expect(h).toMatchObject({ kind: 'block', material: SANDSTONE, slot: 0, tonnes: 0, x: 33, y: 14, z: 5, held: true, resting: true, flight: -1 });
    expect(d.owner(h.id)).toBe(4);
    expect(h.id).not.toBe(d.items[0].id);
    expect(d.saved()).toHaveLength(1);
    expect(d.saved()[0].x).toBe(30.5);
    run(d, 1);
    expect([h.x, h.y, h.z, h.held, h.resting]).toEqual([33, 14, 5, true, true]);
    d.letGo(h, 4);
    run(d, 3);
    expect([h.resting, d.owner(h.id)]).toEqual([true, NO_OWNER]);
    expect(h.y).toBeLessThan(10.2);
  });

  it('transfers a held drop from one owner to the next, and refuses when the first is not its owner', () => {
    const { d } = lying([30.5]);
    const h = d.putHeld('block', SANDSTONE, 0, 0, { x: 33, y: 14, z: 5 }, 4);
    expect(d.transfer(h, 5, 6)).toBe(false);
    expect(d.owner(h.id)).toBe(4);
    expect(d.transfer(h, 4, 6)).toBe(true);
    expect([d.owner(h.id), h.held]).toEqual([6, true]);
    expect(d.hold(h, 6)).toBe(true);
    expect(d.claim(h, 4)).toBe(false);
  });
});
