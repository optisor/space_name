import { describe, expect, it } from 'vitest';
import { loadEffect, suitLimitKg } from '../../src/game/load';
import { TUNING } from '../../src/data/tuning';

describe('suit load', () => {
  it('limits the load by gravity', () => {
    expect(suitLimitKg(1.6)).toBeCloseTo(250, 6);
    expect(suitLimitKg(7)).toBeCloseTo(57.1, 1);
    expect(suitLimitKg(0.6)).toBeCloseTo(666.7, 1);
    expect(suitLimitKg(0)).toBe(Infinity);
  });

  const g = 1.6; // limit 250 kg

  it('has no effect up to 60% of the limit', () => {
    for (const kg of [0, 150]) {
      const e = loadEffect(kg, g);
      expect(e).toEqual({ move: 1, jump: 1, jet: 1, canJump: true, canJet: true, over: false });
    }
  });

  it('eases off between 60% and the limit', () => {
    expect(loadEffect(200, g).move).toBeCloseTo(0.75, 9);
    expect(loadEffect(200, g).jump).toBeCloseTo(0.75, 9);
    expect(loadEffect(200, g).jet).toBeCloseTo(0.75, 9);
    const full = loadEffect(250, g);
    expect(full.move).toBeCloseTo(0.5, 9);
    expect(full.canJump && full.canJet && !full.over).toBe(true);
  });

  it('slows to a walk and forbids jumping and the jetpack past the limit', () => {
    const e = loadEffect(275, g);
    expect(e.over).toBe(true);
    expect(e.move).toBe(TUNING.gear.overLimitWalk);
    expect(e.canJump).toBe(false);
    expect(e.canJet).toBe(false);
  });

  it('is unaffected at zero gravity', () => {
    expect(loadEffect(5000, 0).over).toBe(false);
    expect(loadEffect(5000, 0).move).toBe(1);
  });
});
