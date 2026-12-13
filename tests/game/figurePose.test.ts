import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DEAD, Gait, fpSway, poseJoints, type PoseInput } from '../../src/game/figurePose';

const F = T.figure, O = T.onFoot;
const base: PoseInput = { time: 0, phase: 0, speed: 0, onGround: true, jetting: false, firing: false, aim: 0, right: false, left: false, dead: false };
const maxHip = (speed: number) => {
  let m = 0;
  for (let k = 0; k < 40; k++) m = Math.max(m, Math.abs(poseJoints({ ...base, speed, phase: k / 40 }).legR.hip));
  return m;
};

describe('figure poses', () => {
  it('stands still breathing', () => {
    const a = poseJoints({ ...base, time: F.breathePeriod / 4 }), b = poseJoints({ ...base, time: (3 * F.breathePeriod) / 4 });
    expect(a.legR.hip).toBe(0);
    expect(a.armR.up).toBe(0);
    expect(a.breathe).toBeCloseTo(F.breathe, 9);
    expect(b.breathe).toBeCloseTo(-F.breathe, 9);
  });

  it('swings the legs against each other, wider running than walking', () => {
    const w = poseJoints({ ...base, speed: O.walk, phase: 0.25 });
    expect(w.legR.hip).toBeCloseTo(F.legSwing, 9);
    expect(w.legL.hip).toBeCloseTo(-F.legSwing, 9);
    expect(w.armR.up).toBeLessThan(0); // the right arm swings back as the right leg comes forward
    expect(maxHip(O.run)).toBeCloseTo(F.runLegSwing, 2);
    expect(maxHip(O.walk / 2)).toBeCloseTo(F.legSwing / 2, 2);
  });

  it('holds items forward and raises the right arm to the aim while firing', () => {
    const h = poseJoints({ ...base, right: true });
    expect(h.armR).toMatchObject({ up: F.holdUpper, fore: F.holdFore });
    const f = poseJoints({ ...base, right: true, firing: true, aim: 0.3 });
    expect(f.armR.up).toBeCloseTo(F.fireArm + 0.3, 9);
    expect(f.armR.fore).toBe(0);
    expect(poseJoints({ ...base, firing: true }).armR.up).toBe(0); // nothing in hand: nothing to raise
  });

  it('tucks the knees in a jump and hangs the legs under the jetpack, with a flame', () => {
    const j = poseJoints({ ...base, onGround: false });
    expect(j.legR.knee).toBeCloseTo(-F.jumpTuck, 9);
    expect(j.flame).toBe(0);
    const p = poseJoints({ ...base, onGround: false, jetting: true });
    expect(p.flame).toBe(1);
    expect(p.legR.hip).toBeLessThan(0);
  });

  it('lies dead on its back', () => {
    expect(poseJoints({ ...base, dead: true, speed: 5 }).lie).toBeCloseTo(Math.PI / 2, 9);
    expect(DEAD.lie).toBeCloseTo(Math.PI / 2, 9);
    expect(DEAD.legR.hip).toBe(0);
  });

  it('keeps one stride per cycle, longer running', () => {
    const g = new Gait();
    for (let i = 0; i < 100; i++) g.step(F.stride / O.walk / 100, O.walk);
    expect(Math.min(g.phase, 1 - g.phase)).toBeLessThan(1e-6);
    const r = new Gait();
    r.step(F.runStride / O.run / 2, O.run);
    expect(r.phase).toBeCloseTo(0.5, 6);
  });

  it('sways the first-person arms with the stride, still when standing', () => {
    const o = { x: 1, y: 1 };
    const still = fpSway(0.25, 0, o);
    expect(Math.abs(still.x) + Math.abs(still.y)).toBe(0);
    expect(fpSway(0.25, 1, o).x).toBeCloseTo(F.fpSway, 9);
    expect(fpSway(0, 1, o).y).toBeCloseTo(-F.fpBob, 9);
    expect(fpSway(0.25, 3, o).x).toBeCloseTo(F.fpSway, 9); // no wider than a full stride
  });
});
