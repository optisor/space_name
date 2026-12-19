import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DecorState } from '../../src/decor/state';

describe('DecorState (surface decor design, 11)', () => {
  it('saves only the changes and reads them back', () => {
    const s = new DecorState();
    s.gone.add(4096 * 7 + 3);
    s.searched.add(2 ** 31 + 1);
    s.moved.set(4096 * 9 + 2050, { x: 10.5, z: 20.25, q: [0, 0.6, 0, 0.8] });
    const j = s.toJSON();
    expect(j).toEqual({
      v: 1, gen: T.decor.gen, gone: [4096 * 7 + 3], searched: [2 ** 31 + 1], moved: [4096 * 9 + 2050, 10.5, 20.25, 0, 0.6, 0, 0.8], regrow: [], clock: 0,
    });
    const back = DecorState.fromJSON(JSON.parse(JSON.stringify(j)));
    expect([...back.gone]).toEqual([...s.gone]);
    expect([...back.searched]).toEqual([...s.searched]);
    expect(back.moved.get(4096 * 9 + 2050)).toEqual({ x: 10.5, z: 20.25, q: [0, 0.6, 0, 0.8] });
  });

  it('saves broken vents growing back and the planet\'s clock, and reads records without them (procedural decor design, 7)', () => {
    const s = new DecorState();
    s.clock = 120.5;
    s.regrow.set(4096 * 3 + 4, { at: 100, x: 12.5, z: 30 });
    const back = DecorState.fromJSON(JSON.parse(JSON.stringify(s.toJSON())));
    expect(back.clock).toBe(120.5);
    expect(back.regrow.get(4096 * 3 + 4)).toEqual({ at: 100, x: 12.5, z: 30 });
    expect(back.ventStopped(13, 30, 4)).toBe(true);
    expect(back.ventStopped(20, 30, 4)).toBe(false);
    const lying = DecorState.fromJSON({ v: 1, gen: T.decor.gen, gone: [], searched: [], moved: [], regrow: [1, 9999, 0, 0], clock: 5 });
    expect(lying.regrow.get(1)!.at).toBe(5);
    const old = DecorState.fromJSON({ v: 1, gen: T.decor.gen, gone: [], searched: [], moved: [] });
    expect([old.clock, old.regrow.size]).toEqual([0, 0]);
    expect(() => DecorState.fromJSON({ v: 1, gen: T.decor.gen, gone: [], searched: [], moved: [], regrow: [1, 2, 3] })).toThrow();
    // Another scatter version keeps the clock, not the vents.
    const other = DecorState.fromJSON({ ...s.toJSON(), gen: T.decor.gen + 1 });
    expect([other.clock, other.regrow.size]).toEqual([120.5, 0]);
  });

  it('drops the changes of another scatter version: all decor is new again', () => {
    const j = { v: 1, gen: T.decor.gen + 1, gone: [5], searched: [], moved: [4096 * 9 + 2050, 10.5, 20.25, 0, 0.6, 0, 0.8] };
    const s = DecorState.fromJSON(j);
    expect(s.gone.size).toBe(0);
    expect(s.moved.size).toBe(0);
  });

  it('keeps searched and broken wrecks across a new scatter version (their ids do not come from the scatter)', () => {
    const j = { v: 1, gen: T.decor.gen - 1, gone: [5, 2 ** 31 + 2], searched: [2 ** 31, 2 ** 31 + 1], moved: [] };
    const s = DecorState.fromJSON(j);
    expect([...s.gone]).toEqual([2 ** 31 + 2]);
    expect([...s.searched]).toEqual([2 ** 31, 2 ** 31 + 1]);
  });

  it('refuses a corrupt record', () => {
    expect(() => DecorState.fromJSON({ v: 2, gen: 1, gone: [], searched: [], moved: [] })).toThrow();
    expect(() => DecorState.fromJSON({ v: 1, gen: T.decor.gen, gone: [-1], searched: [], moved: [] })).toThrow();
    expect(() => DecorState.fromJSON({ v: 1, gen: T.decor.gen, gone: [], searched: [], moved: [1, 2, 3] })).toThrow();
  });
});
