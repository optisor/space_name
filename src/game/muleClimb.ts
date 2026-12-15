import { TUNING as T } from '../data/tuning';

const G = T.gear;
const RAD = Math.PI / 180;
const HALF_L = G.muleLength / 2;
const TIP = G.muleClimbPitch * RAD;

/**
 * The mule on a climb (mule path design, 3): the share of the climb's way covered, the lift of its footprint's centre
 * over where the climb began (m), its pitch (nose up +, rad) and its front arms' angle up from its forward axis (rad).
 */
export interface ClimbPose {
  along: number;
  lift: number;
  pitch: number;
  arm: number;
}

/** The arms folded forward along the tracks, as they ride while driving. */
export const ARM_FOLD = G.muleArmFold * RAD;

/** Level, where it began, with the arms folded. */
export function restPose(out: ClimbPose): ClimbPose {
  out.along = 0;
  out.lift = 0;
  out.pitch = 0;
  out.arm = ARM_FOLD;
  return out;
}

/**
 * The arms' angle from the body's forward axis at which their tips, from the front axle (muleArmPivot up), rest on
 * ground `rise` m above the tracks (below, for a negative rise); straight up or down at most.
 */
export function armReach(rise: number): number {
  const s = rise >= 0 ? 1 : -1, reach = (Math.abs(rise) - s * G.muleArmPivot) / G.muleArmLength;
  return s * Math.asin(Math.max(-1, Math.min(1, reach)));
}

const smooth = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

/**
 * The pose at share u (0 to 1) of a climb of `rise` m, up for a positive rise and down for a negative one: the arms swing
 * onto the ground past the edge while it drives to the edge (to muleClimbArms); they press as the body tips to
 * muleClimbPitch, its rear track on the ground it leaves (to muleClimbTip); then it comes over, levels and folds the
 * arms. Down is the same, mirrored: nose down, the arms reaching down.
 */
export function climbPose(u: number, rise: number, out: ClimbPose): ClimbPose {
  const s = rise >= 0 ? 1 : -1, reach = armReach(rise), press = s * G.muleArmPress * RAD;
  const a = G.muleClimbArms, b = G.muleClimbTip, wa = G.muleClimbAlongArms, wb = G.muleClimbAlongTip;
  if (u <= a) {
    const k = smooth(u / a);
    out.along = wa * k;
    out.lift = 0;
    out.pitch = 0;
    out.arm = ARM_FOLD + (reach - ARM_FOLD) * k;
  } else if (u <= b) {
    const k = smooth((u - a) / (b - a));
    out.along = wa + (wb - wa) * k;
    out.pitch = s * TIP * k;
    out.lift = s * Math.min(Math.abs(rise), HALF_L * Math.sin(TIP * k));
    out.arm = reach + (press - reach) * k;
  } else {
    const k = smooth((u - b) / (1 - b)), tipped = s * Math.min(Math.abs(rise), HALF_L * Math.sin(TIP));
    out.along = wb + (1 - wb) * k;
    out.pitch = s * TIP * (1 - k);
    out.lift = tipped + (rise - tipped) * k;
    out.arm = press + (ARM_FOLD - press) * k;
  }
  return out;
}
