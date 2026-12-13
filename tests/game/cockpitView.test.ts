import { describe, expect, it } from 'vitest';
import { Fade, ScreenCache, blendPose, ease, linesKey } from '../../src/game/cockpitView';

describe('fade', () => {
  it('goes dark, swaps once at black, then clears', () => {
    const f = new Fade(0.4);
    expect(f.opacity()).toBe(0);
    expect(f.start()).toBe(true);
    expect(f.start()).toBe(false);
    expect(f.closing()).toBe(true);
    expect(f.step(0.2)).toBe(false);
    expect(f.opacity()).toBeCloseTo(0.5);
    expect(f.step(0.2)).toBe(true);
    expect(f.opacity()).toBe(1);
    expect(f.closing()).toBe(false);
    expect(f.busy()).toBe(true);
    expect(f.step(0.1)).toBe(false);
    expect(f.opacity()).toBeCloseTo(0.75);
    expect(f.step(0.3)).toBe(false);
    expect(f.busy()).toBe(false);
    expect(f.opacity()).toBe(0);
  });

  it('cancels, and a zero length swaps on the first step', () => {
    const f = new Fade(0);
    f.start();
    expect(f.step(0)).toBe(true);
    f.cancel();
    expect(f.busy()).toBe(false);
    expect(f.opacity()).toBe(0);
  });
});

describe('pose easing', () => {
  it('eases from 0 to 1 smoothly and clamps', () => {
    expect(ease(-1)).toBe(0);
    expect(ease(0.5)).toBe(0.5);
    expect(ease(2)).toBe(1);
    expect(ease(NaN)).toBe(0);
  });

  it('blends the eye and turns the short way round', () => {
    const a = { eye: { x: 0, y: 0, z: 0 }, yaw: 3, pitch: 0 };
    const b = { eye: { x: 2, y: 4, z: -2 }, yaw: -3, pitch: -0.5 };
    const h = blendPose(a, b, 0.5);
    expect(h.eye).toEqual({ x: 1, y: 2, z: -1 });
    expect(h.yaw).toBeCloseTo(3 + (2 * Math.PI - 6) / 2);
    expect(h.pitch).toBeCloseTo(-0.25);
    expect(blendPose(a, b, 0)).toEqual(a);
    expect(blendPose(a, b, 1).yaw).toBeCloseTo(-3 + 2 * Math.PI);
  });
});

describe('screen cache', () => {
  it('redraws only when the lines change', () => {
    const c = new ScreenCache();
    const l = [{ text: 'HOLD' }, { text: '1 t', bar: 0.25 }];
    expect(c.changed('hold', l)).toBe(true);
    expect(c.changed('hold', [{ text: 'HOLD' }, { text: '1 t', bar: 0.25 }])).toBe(false);
    expect(c.changed('life', l)).toBe(true);
    expect(c.changed('hold', [{ text: 'HOLD' }, { text: '1 t', bar: 0.26 }])).toBe(true);
    expect(c.changed('hold', [{ text: 'HOLD' }, { text: '1 t', bar: 0.26, warn: true }])).toBe(true);
    c.clear();
    expect(c.changed('life', l)).toBe(true);
  });

  it('keys tell a bar from none and text from text', () => {
    expect(linesKey([{ text: 'a' }])).not.toBe(linesKey([{ text: 'a', bar: 0 }]));
    expect(linesKey([{ text: 'a' }, { text: 'b' }])).not.toBe(linesKey([{ text: 'a b' }]));
    expect(linesKey([{ text: 'a', pics: ['suit1', null] }])).not.toBe(linesKey([{ text: 'a', pics: ['suit2', null] }]));
    expect(linesKey([{ text: 'a', pics: [null] }])).not.toBe(linesKey([{ text: 'a' }]));
  });
});
