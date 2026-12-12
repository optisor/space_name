import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BreakProgress, PatternTimer, breakTime, crackStage } from '../../src/voxel/breaking';

describe('breaking', () => {
  it('takes the tuned time per hardness at the matching tier', () => {
    expect([1, 2, 3, 4, 5].map((h) => breakTime(h, h, false))).toEqual([0.3, 0.8, 1.5, 2.5, 4.0]);
    expect(breakTime(0, 1, false)).toBe(0);
  });

  it('speeds up by tierSpeedup per tier above the hardness, and on fractured rock', () => {
    expect(breakTime(2, 4, false)).toBeCloseTo(0.8 * T.blockDig.tierSpeedup ** 2, 12);
    expect(breakTime(3, 3, true)).toBeCloseTo(1.5 * T.blockDig.fracturedSpeedup, 12);
    expect(breakTime(1, 5, true)).toBeCloseTo(0.3 * 0.7 ** 4 * 0.7, 12);
  });

  it('cannot break a block harder than the tier', () => {
    expect(breakTime(4, 3, false)).toBe(Infinity);
    expect(new BreakProgress().step({ key: 'a', seconds: Infinity }, true, 1)).toBe('blocked');
  });

  it('reports a too-hard block as blocked even when not held', () => {
    expect(new BreakProgress().step({ key: 'a', seconds: Infinity }, false, 0.1)).toBe('blocked');
  });

  it('shows five crack stages over the break', () => {
    expect(crackStage(0, 1)).toBe(0);
    expect(crackStage(0.01, 1)).toBe(1);
    expect(crackStage(0.5, 1)).toBe(3);
    expect(crackStage(0.99, 1)).toBe(5);
    expect(crackStage(5, 1)).toBe(5);
    expect(crackStage(1, Infinity)).toBe(0);
  });

  it('breaks after the full time while held on one block, then starts over', () => {
    const p = new BreakProgress();
    const t = { key: '1,2,3', seconds: 0.8 };
    expect(p.step(t, true, 0.3)).toBe('breaking');
    expect(p.stage).toBe(2);
    expect(p.step(t, true, 0.3)).toBe('breaking');
    expect(p.step(t, true, 0.3)).toBe('done');
    expect(p.stage).toBe(0);
    expect(p.step(t, true, 0.3)).toBe('breaking');
  });

  it('resets when let go, when the aim moves, and on reset()', () => {
    const p = new BreakProgress();
    const a = { key: 'a', seconds: 1 }, b = { key: 'b', seconds: 1 };
    p.step(a, true, 0.6);
    expect(p.step(a, false, 0.1)).toBe('idle');
    expect(p.step(a, true, 0.6)).toBe('breaking');
    expect(p.step(b, true, 0.6)).toBe('breaking');
    expect(p.step(a, true, 0.6)).toBe('breaking');
    p.reset();
    expect(p.stage).toBe(0);
    expect(p.step(a, true, 0.6)).toBe('breaking');
    expect(p.step(null, true, 0.1)).toBe('idle');
  });

  it('times a pattern until its seconds have passed on the same key', () => {
    const t = new PatternTimer();
    expect(t.step('layer 10', 1, 0.6)).toBe(false);
    expect(t.step('layer 10', 1, 0.6)).toBe(true);
    expect(t.step('layer 9', 1, 0.6)).toBe(false);
    expect(t.step('layer 8', 1, 0.6)).toBe(false);
    expect(t.step('layer 8', 0, 0)).toBe(true);
  });
});
