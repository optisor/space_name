import { describe, expect, it } from 'vitest';
import { GRANITE, SANDSTONE } from '../../src/geology/materials';
import { Stock } from '../../src/voxel/stock';

describe('stock', () => {
  it('counts blocks per material and ore per commodity', () => {
    const s = new Stock();
    s.add({ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 });
    s.add({ kind: 'block', material: GRANITE, slot: 0, tonnes: 0 });
    s.add({ kind: 'block', material: SANDSTONE, slot: 0, tonnes: 0 });
    s.add({ kind: 'ore', material: SANDSTONE, slot: 2, tonnes: 0.25 });
    expect(s.count(GRANITE)).toBe(2);
    expect(s.materials()).toEqual([SANDSTONE, GRANITE].sort((a, b) => a - b));
    expect(s.ore[1]).toBeCloseTo(0.25, 12);
  });

  it('places from stock one block at a time, never ore', () => {
    const s = new Stock();
    s.addBlocks(GRANITE, 1);
    expect(s.take(GRANITE)).toBe(true);
    expect(s.take(GRANITE)).toBe(false);
    expect(s.materials()).toEqual([]);
  });

  it('saves and loads', () => {
    const s = new Stock();
    s.addBlocks(GRANITE, 3);
    s.ore[0] = 1.5;
    const back = Stock.decode(s.encode());
    expect(back.count(GRANITE)).toBe(3);
    expect(back.ore).toEqual([1.5]);
    expect(() => Stock.decode(new TextEncoder().encode('{"v":2}'))).toThrow(/corrupt/);
  });

  it('rejects truncated, misshapen and negative data as corrupt', () => {
    const dec = (t: string) => () => Stock.decode(new TextEncoder().encode(t));
    expect(dec('{"v":1,"blocks":[[1,')).toThrow(/corrupt/);
    expect(dec('null')).toThrow(/corrupt/);
    expect(dec('{"v":1,"blocks":[5],"ore":[]}')).toThrow(/corrupt/);
    expect(dec('{"v":1,"blocks":[[1,-2]],"ore":[]}')).toThrow(/corrupt/);
    expect(dec('{"v":1,"blocks":[],"ore":[-0.5]}')).toThrow(/corrupt/);
    expect(dec('{"v":1,"blocks":[],"ore":["x"]}')).toThrow(/corrupt/);
    expect(dec('{"v":1,"blocks":[],"ore":[1e999]}')).toThrow(/corrupt/);
  });
});
