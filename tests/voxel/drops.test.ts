import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { GRANITE, SANDSTONE, packOre } from '../../src/geology/materials';
import { Drops } from '../../src/voxel/drops';
import type { BrokenBlock } from '../../src/voxel/tools';

/** Flat ground: solid below y = 10, except a hole at x 20–21 that `open` can make. */
function world() {
  const w = { open: false };
  const solidity = (x: number, y: number, _z: number) => (w.open && x >= 20 && x < 21 ? -1 : y < 10 ? 1 : -1);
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
    run(d, 0.5);
    expect(i.resting).toBe(false);
    expect(i.y).toBeLessThan(10);
  });

  it('vanishes after dropLife', () => {
    const { solidity } = world(), d = new Drops(solidity, 1.6);
    d.spawn(block());
    d.step(T.blockDig.dropLife - 1, far);
    expect(d.items).toHaveLength(1);
    d.step(1, far);
    expect(d.items).toHaveLength(0);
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
});
