import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { breathCue } from '../../src/game/breathing';

const B = T.onFoot.breath;

describe('breathCue', () => {
  it('starts quiet and slow and ends loud and fast', () => {
    expect(breathCue(0)).toEqual({ gain: B.minGain, period: B.slowPeriod });
    expect(breathCue(1)).toEqual({ gain: B.maxGain, period: B.fastPeriod });
  });

  it('rises in between', () => {
    const c = breathCue(0.5);
    expect(c.gain).toBeCloseTo((B.minGain + B.maxGain) / 2, 6);
    expect(c.period).toBeCloseTo((B.slowPeriod + B.fastPeriod) / 2, 6);
  });

  it('holds outside 0 to 1, and NaN reads as the start', () => {
    expect(breathCue(-1)).toEqual(breathCue(0));
    expect(breathCue(3)).toEqual(breathCue(1));
    expect(breathCue(NaN)).toEqual(breathCue(0));
  });
});
