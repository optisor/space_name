import { TUNING as T } from '../data/tuning';

/**
 * The astronaut's poses (equipment design, 6) as joint angles, without Three.js. Angles are radians about each joint's
 * own x axis (positive swings the limb forward, toward the figure's −z front) and, for `out`, about z away from the
 * side. `lie` turns the whole figure onto its back; `breathe` lifts the chest in metres; `flame` is the jet flame's
 * share of its length.
 */
const F = T.figure, O = T.onFoot;
const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export interface PoseInput {
  /** Seconds, for breathing. */
  time: number;
  /** Where in the stride, 0 to 1 (a Gait keeps it). */
  phase: number;
  /** Horizontal speed, m/s. */
  speed: number;
  onGround: boolean;
  jetting: boolean;
  firing: boolean;
  /** The view's pitch, radians up: the firing arm follows it. */
  aim: number;
  /** Something is held in the right or left hand. */
  right: boolean;
  left: boolean;
  dead: boolean;
}

export interface ArmJoints { up: number; out: number; fore: number }
export interface LegJoints { hip: number; knee: number }
export interface Joints {
  lie: number; breathe: number; torso: number; head: number;
  armR: ArmJoints; armL: ArmJoints; legR: LegJoints; legL: LegJoints;
  flame: number;
}

export function newJoints(): Joints {
  return {
    lie: 0, breathe: 0, torso: 0, head: 0, flame: 0,
    armR: { up: 0, out: 0, fore: 0 }, armL: { up: 0, out: 0, fore: 0 }, legR: { hip: 0, knee: 0 }, legL: { hip: 0, knee: 0 },
  };
}

const arm = (a: ArmJoints, up: number, out: number, fore: number) => {
  a.up = up;
  a.out = out;
  a.fore = fore;
};
const leg = (l: LegJoints, hip: number, knee: number) => {
  l.hip = hip;
  l.knee = knee;
};

/** The stride's phase, moved on by the distance walked: one cycle per stride, longer strides when running. */
export class Gait {
  phase = 0;

  step(dt: number, speed: number): number {
    const run = clamp01((speed - O.walk) / (O.run - O.walk));
    const stride = F.stride + (F.runStride - F.stride) * run;
    this.phase = (this.phase + (Math.max(0, speed) * dt) / stride) % 1;
    return this.phase;
  }
}

/** The first-person arms' sway with walking (spec 6): sideways and a bob, as wide as the stride, into `out`. */
export function fpSway(phase: number, moving: number, out: { x: number; y: number }): { x: number; y: number } {
  const m = clamp01(moving);
  out.x = F.fpSway * m * Math.sin(TAU * phase);
  out.y = -F.fpBob * m * Math.abs(Math.cos(TAU * phase));
  return out;
}

/** The joint angles for a moment, written into `out` (nothing is allocated when it is given). */
export function poseJoints(p: PoseInput, out: Joints = newJoints()): Joints {
  const j = out;
  j.lie = 0;
  j.torso = 0;
  j.head = 0;
  j.flame = 0;
  if (p.dead) {
    j.lie = Math.PI / 2;
    j.breathe = 0;
    arm(j.armR, 0, F.deadArms, 0);
    arm(j.armL, 0, F.deadArms, 0);
    leg(j.legR, 0, 0);
    leg(j.legL, 0, 0);
    return j;
  }
  j.breathe = F.breathe * Math.sin((TAU * p.time) / F.breathePeriod);
  // The legs' cycle, as wide as the speed: walking, running, and at rest standing still.
  const moving = p.onGround ? clamp01(p.speed / O.walk) : 0;
  const run = clamp01((p.speed - O.walk) / (O.run - O.walk));
  const swing = (F.legSwing + (F.runLegSwing - F.legSwing) * run) * moving;
  const s = Math.sin(TAU * p.phase), c = Math.cos(TAU * p.phase);
  const bend = F.knee * (swing / F.runLegSwing);
  leg(j.legR, swing * s, -bend * Math.max(0, c));
  leg(j.legL, -swing * s, -bend * Math.max(0, -c));
  j.torso = F.runLean * run * moving;
  if (!p.onGround) {
    if (p.jetting) {
      leg(j.legR, -F.jetLegs, -F.jetLegs);
      leg(j.legL, -F.jetLegs * 0.6, -F.jetLegs);
      j.flame = 1;
    } else {
      leg(j.legR, F.jumpTuck / 2, -F.jumpTuck);
      leg(j.legL, F.jumpTuck / 2, -F.jumpTuck);
    }
  }
  // The arms swing against the legs, hold what they carry forward, and the right one aims while firing.
  const sway = F.armSwing * (swing / F.runLegSwing) * s;
  arm(j.armR, -sway + (p.right ? F.holdUpper : 0), F.restArm, p.right ? F.holdFore : F.restFore);
  arm(j.armL, sway + (p.left ? F.holdUpper : 0), F.restArm, p.left ? F.holdFore : F.restFore);
  if (p.firing && p.right) arm(j.armR, F.fireArm + p.aim, F.restArm / 2, 0);
  return j;
}

/** Lying dead (a body never moves, so one pose serves them all). */
export const DEAD: Readonly<Joints> = poseJoints({
  time: 0, phase: 0, speed: 0, onGround: true, jetting: false, firing: false, aim: 0, right: false, left: false, dead: true,
});
