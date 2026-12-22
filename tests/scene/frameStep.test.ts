import { describe, expect, it } from 'vitest';
import { frameStep } from '../../src/scene/planetScene';

describe('the step between frames', () => {
  it('never runs back, though the first frame after an opening can be stamped before it, and is capped', () => {
    expect(frameStep(2000, 12_000)).toBe(0);
    expect(frameStep(1016, 1000)).toBeCloseTo(0.016);
    expect(frameStep(9000, 1000)).toBe(0.1);
  });
});
