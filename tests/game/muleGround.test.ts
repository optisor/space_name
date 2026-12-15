import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { MuleGround } from '../../src/game/muleGround';
import { BROKEN, BlockGrids, placedState } from '../../src/voxel/blocks';

const G = T.gear;
const at104 = { height: () => 10.4 };
const none = { covers: () => false };

describe('mule ground', () => {
  it('is the height field where no block changed', () => {
    const blocks = new BlockGrids();
    blocks.set(5, 10, 5, BROKEN);
    const g = new MuleGround({ height: (x) => 10 + x * 0.01 }, blocks, none);
    // Another chunk column: the field.
    expect(g.height(100.5, 5.5)).toBeCloseTo(11.005, 9);
    // The same chunk column, an untouched block column: the field.
    expect(g.height(8.5, 5.5)).toBeCloseTo(10.085, 9);
    expect(new MuleGround(at104, null, none).height(5.5, 5.5)).toBeCloseTo(10.4, 9);
  });

  it('sees dug and placed blocks in a changed column', () => {
    const blocks = new BlockGrids();
    blocks.set(5, 10, 5, BROKEN);
    blocks.set(5, 9, 5, BROKEN);
    blocks.set(6, 10, 5, BROKEN);
    blocks.set(7, 10, 5, placedState(3));
    const g = new MuleGround(at104, blocks, none);
    // Two blocks dug: the untouched block under them, at its top.
    expect(g.height(5.5, 5.5)).toBe(9);
    // The block holding the surface dug: the block under it.
    expect(g.height(6.5, 5.5)).toBe(10);
    // A block placed on the ground: its top.
    expect(g.height(7.5, 5.5)).toBe(11);
  });

  it('is a wall where built higher than it looks, a hole where dug deeper, and a wall under a machine', () => {
    const blocks = new BlockGrids();
    for (let y = 10; y <= 10 + G.mulePathAbove; y++) blocks.set(5, y, 5, placedState(3));
    for (let y = 10; y >= 10 - G.mulePathBelow; y--) blocks.set(6, y, 6, BROKEN);
    const g = new MuleGround(at104, blocks, { covers: (x) => x > 20 });
    expect(g.height(5.5, 5.5)).toBe(Infinity);
    expect(g.height(6.5, 6.5)).toBe(-Infinity);
    expect(g.height(21, 0)).toBe(Infinity);
  });

  it('sees a newly changed chunk after blocksChanged, and a new base shape after setShape', () => {
    const blocks = new BlockGrids();
    const g = new MuleGround(at104, blocks, none);
    blocks.set(100, 10, 100, placedState(3));
    expect(g.height(100.5, 100.5)).toBeCloseTo(10.4, 9);
    g.blocksChanged();
    expect(g.height(100.5, 100.5)).toBe(11);
    g.setShape({ covers: () => true });
    expect(g.height(100.5, 100.5)).toBe(Infinity);
  });

  it('sees grids loaded before it was built, and a dig after load once blocksChanged is called', () => {
    // As a visit opens: the saved grids are put into the visit's BlockGrids, then the ground is built over them.
    const saved = new BlockGrids();
    saved.set(5, 10, 5, BROKEN);
    const loaded = new BlockGrids();
    for (const k of saved.keys()) loaded.put(k, saved.chunk(k)!);
    const g = new MuleGround(at104, loaded, none);
    expect(g.height(5.5, 5.5)).toBe(10);
    // A dig after load, in a chunk no save held: seen once the session tells it.
    loaded.set(100, 10, 100, BROKEN);
    g.blocksChanged();
    expect(g.height(100.5, 100.5)).toBe(10);
  });
});
