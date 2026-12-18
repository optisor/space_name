import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { ArmInput, MachineArm, type ArmPose, type ArmSite } from '../../src/game/machineArm';
import { ARM_CAPS, MovingShapes, armCapsules, muleIn, withMoving } from '../../src/game/movingShapes';
import type { Solidity } from '../../src/game/player';

const A = T.base.arm, MS = T.gear.muleShape;
const SITE: ArmSite = { foot: { x: 0, y: 0, z: 0 }, into: { x: -1.5, y: 1.8, z: 0 }, restYaw: Math.PI / 2, clear: 2.1 };
const pose = (): ArmPose => ({ yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 });
const FLOOR: Solidity = (_x, y) => (y < 0 ? 1 : -1);

describe('arm capsules', () => {
  it('runs from the shoulder to the elbow, the elbow to the wrist, and the claw down from the wrist', () => {
    const c = new Float64Array(ARM_CAPS * 7);
    // Claw 3 m out along +x (yaw π/2), 1.2 m up: level with the shoulder.
    armCapsules(SITE.foot, Math.PI / 2, 3, A.shoulder, 0, pose(), c, 0);
    expect([c[0], c[1], c[2]]).toEqual([0, A.shoulder, 0]);
    expect(c[6]).toBe(A.solid.upper);
    expect(c[7 + 3]).toBeCloseTo(3, 9);           // the forearm ends at the wrist
    expect(c[14 + 4]).toBeCloseTo(A.shoulder - A.solid.clawDrop, 9);
    expect(Math.hypot(c[3] - c[0], c[4] - c[1], c[5] - c[2])).toBeCloseTo(A.link, 9);
    expect(c[4]).toBeGreaterThan(A.shoulder);     // elbow up
  });

  it("is solid along an arm's beams wherever the arm is now, open beside them, and reuses its arrays", () => {
    const m = new MovingShapes(), arm = new MachineArm(7, 'extractor', SITE);
    m.setArms([arm]);
    const caps = m.caps;
    const mx = (m.caps[7] + m.caps[10]) / 2, my = (m.caps[8] + m.caps[11]) / 2, mz = (m.caps[9] + m.caps[12]) / 2;
    expect(m.solid(mx, my, mz)).toBe(true);
    expect(m.solid(mx, my + 0.5, mz)).toBe(false);
    m.setArms([arm]);
    expect(m.caps).toBe(caps);
  });
});

describe("the mule's shape", () => {
  it('is solid up to its bed floor over the footprint, and at its bed walls above that; the bed is open', () => {
    expect(muleIn(0, 0.3, 0)).toBe(true);
    expect(muleIn(0.69, 0.6, -0.99)).toBe(true);
    expect(muleIn(0, MS.body + 0.1, MS.bedZ)).toBe(false);           // inside the bed
    expect(muleIn(MS.bedW / 2 - 0.05, MS.body + 0.1, MS.bedZ)).toBe(true); // a side wall
    expect(muleIn(0, MS.rim + 0.01, MS.bedZ + MS.bedL / 2 - 0.05)).toBe(false);
    expect(muleIn(0.75, 0.3, 0)).toBe(false);
  });

  it('turns with its heading and is gone once cleared', () => {
    const m = new MovingShapes();
    m.setMule(10, 0, 0, Math.PI / 2); // facing −x: its 2 m length along x
    expect(m.solid(10.9, 0.3, 0)).toBe(true);
    expect(m.solid(10, 0.3, 0.9)).toBe(false);
    m.clearMule();
    expect(m.solid(10.9, 0.3, 0)).toBe(false);
  });

  it("adds the moving shapes over a world's solidity", () => {
    const m = new MovingShapes();
    m.setMule(0, 0, 0, 0);
    expect(withMoving(FLOOR, m)(0, 0.3, 0)).toBe(1);
    expect(withMoving(FLOOR, m)(5, 0.3, 0)).toBe(-1);
  });
});
