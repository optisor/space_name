import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { ARM_FOLD, armReach, climbPose, restPose } from '../../src/game/muleClimb';

const G = T.gear;
const HALF_L = G.muleLength / 2;
const TIP = (G.muleClimbPitch * Math.PI) / 180;
const pose = () => ({ along: 0, lift: 0, pitch: 0, arm: 0 });

describe('mule climb pose', () => {
  it('starts and ends level with the arms folded, the end on the new ground', () => {
    expect(restPose(pose())).toEqual({ along: 0, lift: 0, pitch: 0, arm: ARM_FOLD });
    for (const rise of [1, -1, 0.6]) {
      expect(climbPose(0, rise, pose())).toEqual({ along: 0, lift: 0, pitch: 0, arm: ARM_FOLD });
      const q = climbPose(1, rise, pose());
      expect(q.along).toBeCloseTo(1, 9);
      expect(q.lift).toBeCloseTo(rise, 9);
      expect(q.pitch).toBeCloseTo(0, 9);
      expect(q.arm).toBeCloseTo(ARM_FOLD, 9);
    }
  });

  it('rests the arms on the top of a 1 m step as their swing ends, then tips to muleClimbPitch', () => {
    const p = climbPose(G.muleClimbArms, 1, pose());
    expect(G.muleArmPivot + G.muleArmLength * Math.sin(p.arm)).toBeCloseTo(1, 6);
    expect(p.arm).toBeCloseTo(armReach(1), 9);
    expect(p.pitch).toBe(0);
    expect(p.along).toBeCloseTo(G.muleClimbAlongArms, 9);
    expect(climbPose(G.muleClimbTip, 1, pose()).pitch).toBeCloseTo(TIP, 9);
    expect(climbPose(G.muleClimbTip, -1, pose()).pitch).toBeCloseTo(-TIP, 9);
    expect(armReach(-1)).toBeLessThan(0);
  });

  it('keeps the rear track on the ground it leaves until the body comes over, up and down', () => {
    for (const rise of [1, -1]) {
      for (let u = 0; u <= 1 + 1e-9; u += 0.01) {
        const p = climbPose(Math.min(1, u), rise, pose());
        const rear = p.lift - HALF_L * Math.sin(p.pitch);
        expect(rear * Math.sign(rise)).toBeGreaterThan(-1e-9);
        expect(rear * Math.sign(rise)).toBeLessThan(Math.abs(rise) + 1e-9);
        if (u <= G.muleClimbTip) expect(Math.abs(rear)).toBeLessThan(1e-9);
      }
    }
  });
});
