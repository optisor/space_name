import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { ArmInput, MachineArm, type ArmPose, type ArmSite } from '../../src/game/machineArm';
import { ALL_ARMS, ARM_CAPS, MAX_PUSH, MovingShapes, armCapsules, capsPush, muleIn, mulePush, withMoving } from '../../src/game/movingShapes';
import { Player, type Solidity } from '../../src/game/player';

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

describe('pushes from an arm', () => {
  /** A beam along z at chest height through x = 0. */
  const beam = (x: number) => new Float64Array([x, 1.2, -3, x, 1.2, 3, 0.1]);
  const out = { x: 0, z: 0 };

  it('is clear when the beam does not touch the body', () => {
    expect(capsPush(beam(0), 0, 1, 1, 0, 0, out)).toBe('clear');
  });

  it('pushes the body sideways, away from the beam, just clear of it', () => {
    expect(capsPush(beam(0), 0, 1, 0.3, 0, 0, out)).toBe('push');
    expect(out.z).toBeCloseTo(0, 9);
    expect(0.3 + out.x).toBeCloseTo(T.onFoot.radius + 0.1 + 0.01, 6);
  });

  it('is stuck when the beam is straight over or under the axis, or the push is more than MAX_PUSH', () => {
    expect(capsPush(new Float64Array([0, 0.5, 0, 0, 1.5, 0, 0.1]), 0, 1, 0, 0, 0, out)).toBe('stuck');
    expect(capsPush(beam(0), 0, 1, 0.005, 0, 0, out)).toBe('stuck');
    expect(MAX_PUSH).toBe(0.3);
  });

  it("lets you stand under a beam clear of your head, and over one under your feet (final review)", () => {
    const H = T.onFoot.height, along = (x: number, y: number) => new Float64Array([x, y, -3, x, y, 3, 0.1]);
    // 0.05 m over the head, straight over or a little to the side: no touch; 0.05 m into it, straight over: stuck.
    expect(capsPush(along(0, H + 0.15), 0, 1, 0, 0, 0, out)).toBe('clear');
    expect(capsPush(along(0.3, H + 0.15), 0, 1, 0, 0, 0, out)).toBe('clear');
    expect(capsPush(along(0, H + 0.05), 0, 1, 0, 0, 0, out)).toBe('stuck');
    // Just under the feet.
    expect(capsPush(along(0.3, -0.15), 0, 1, 0, 0, 0, out)).toBe('clear');
    // Grazing the head's edge from the side: a short push out.
    expect(capsPush(along(0.4, H + 0.05), 0, 1, 0, 0, 0, out)).toBe('push');
    expect(out.x).toBeLessThan(0);
    expect(out.x).toBeGreaterThan(-0.1);
  });

  it('meets the mule where it is now', () => {
    const m = new MovingShapes();
    m.setMule(0, 0, 0, 0);
    expect(m.capsHitMule(new Float64Array([-2, 0.5, 0, 2, 0.5, 0, 0.1]), 0, 1)).toBe(true);
    expect(m.capsHitMule(new Float64Array([-2, 2, 0, 2, 2, 0, 0.1]), 0, 1)).toBe(false);
  });

  it('can leave one arm out, for the push that arm makes', () => {
    const m = new MovingShapes();
    const arm = new MachineArm(1, 'extractor', SITE);
    m.setArms([arm]);
    const c = m.caps, x = (c[0] + c[3]) / 2, y = (c[1] + c[4]) / 2, z = (c[2] + c[5]) / 2;
    expect(m.solid(x, y, z)).toBe(true);
    m.skipArm = 0;
    expect(m.solid(x, y, z)).toBe(false);
    m.skipArm = -1;
    expect(m.solid(x, y, z)).toBe(true);
    m.skipArm = ALL_ARMS;
    m.setMule(x, 0, z, 0);
    expect(m.solid(x, y, z)).toBe(false);
    expect(m.solid(x, 0.5, z)).toBe(true);
  });

  it('takes a body already in a beam out of it with a shove, so it fits again', () => {
    // At 0.9 m, one of the body's sample heights.
    const c = new Float64Array([0, 0.9, -3, 0, 0.9, 3, 0.1]);
    const s: Solidity = (x, y, z) => (inBeam(c, x, y, z) ? 1 : FLOOR(x, y, z));
    const p = new Player(0.3, 0, 0);
    p.onGround = true;
    expect(p.fits(s)).toBe(false);
    expect(capsPush(c, 0, 1, p.x, p.y, p.z, out)).toBe('push');
    expect(p.shove(FLOOR, out.x, out.z)).toBe(true);
    expect(p.fits(s)).toBe(true);
  });
});

describe('the mule nudges', () => {
  const out = { x: 0, z: 0 }, R = T.onFoot.radius, G = T.gear;

  it('pushes a body at its side straight out sideways', () => {
    // Facing −z; a body 0.9 m to its right (+x) overlaps 0.15 m.
    expect(mulePush(0, 0, 0, 0, 0.9, 0, 0, 1 / 60, out)).toBe('push');
    expect(0.9 + out.x).toBeCloseTo(G.muleWidth / 2 + R + 0.01, 6);
    expect(out.z).toBeCloseTo(0, 9);
  });

  it('pushes a body at its nose ahead, and slides it off sideways', () => {
    expect(mulePush(0, 0, 0, 0, 0.1, 0, -1.3, 1 / 60, out)).toBe('push');
    expect(out.z).toBeLessThan(0);
    expect(out.x).toBeCloseTo(G.muleNudge / 60, 6);
  });

  it('leaves a body standing on it, or clear of it, alone', () => {
    expect(mulePush(0, 0, 0, 0, 0, T.gear.muleShape.body, 0.2, 1 / 60, out)).toBe('clear');
    expect(mulePush(0, 0, 0, 0, 2, 0, 0, 1 / 60, out)).toBe('clear');
  });

  it('knows who stands on it, and when an arm is in its way', () => {
    const m = new MovingShapes(), MS = T.gear.muleShape;
    m.setMule(0, 0, 0, 0);
    expect(m.onMule(0, MS.body, MS.bedZ)).toBe(true);
    expect(m.onMule(0, 0, 3)).toBe(false);
    m.setArms([]);
    expect(m.muleHitsArms(0, 0, 0, 0)).toBe(false);
  });

  it('meets an arm folded at rest over its post, and not one 5 m off; and keeps where it is', () => {
    const m = new MovingShapes(), arm = new MachineArm(1, 'extractor', SITE), f = SITE.foot;
    expect(arm.claw.y).toBeCloseTo(f.y + A.shoulder + A.rest[1], 9);
    m.setArms([arm]);
    m.setMule(9, 0, 9, 1);
    // Folded, the claw hangs to 1.3 m and the shoulder is at 1.2 m: a mule on the post's own floor (rim 0.94 m) passes
    // under; one 0.5 m higher meets the claw, there but not 5 m off.
    expect(m.muleHitsArms(f.x, f.y, f.z, 0)).toBe(false);
    expect(m.muleHitsArms(f.x, f.y + 0.5, f.z, 0)).toBe(true);
    expect(m.muleHitsArms(f.x + 5, f.y + 0.5, f.z, 0)).toBe(false);
    expect([m.mule.on, m.mule.x, m.mule.z, m.mule.c]).toEqual([true, 9, 9, Math.cos(1)]);
  });
});

describe('a mule caught in an arm (final review)', () => {
  it('drives out of it, never further in, and never into one from clear', () => {
    const m = new MovingShapes();
    // A beam 0.1 m thick along x at 0.5 m over the floor, across a mule facing −z.
    m.caps = new Float64Array([-2, 0.5, 0, 2, 0.5, 0, 0.1]);
    m.capCount = 1;
    expect(m.muleArmDepth(0, 0, 1.2, 0)).toBe(0);
    expect(m.muleArmDepth(0, 0, 0.5, 0)).toBeGreaterThan(m.muleArmDepth(0, 0, 0.53, 0));
    // Caught at z 0.5: out (+z) goes, in (−z) does not; clear of it, any move goes.
    expect(m.muleArmBlocks(0, 0, 0.5, 0, 0, 0, 0.53, 0)).toBe(false);
    expect(m.muleArmBlocks(0, 0, 0.5, 0, 0, 0, 0.47, 0)).toBe(true);
    expect(m.muleArmBlocks(0, 0, 0.5, 0, 0, 0, 1.2, 0)).toBe(false);
    // From clear, no move into it.
    expect(m.muleArmBlocks(0, 0, 1.2, 0, 0, 0, 1.05, 0)).toBe(true);
    expect(m.muleArmBlocks(0, 0, 1.2, 0, 0, 0, 1.3, 0)).toBe(false);
  });
});

/** Whether (x, y, z) is in capsule 0 of `c` (a straight beam along z). */
function inBeam(c: Float64Array, x: number, y: number, z: number): boolean {
  return z >= c[2] && z <= c[5] && (x - c[0]) ** 2 + (y - c[1]) ** 2 < c[6] * c[6];
}
