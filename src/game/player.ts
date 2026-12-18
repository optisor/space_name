import { TUNING as T } from '../data/tuning';
import type { BlockPos } from '../voxel/tools';
import type { LoadEffect } from './load';

export type Solidity = (x: number, y: number, z: number) => number;

export interface MoveInput {
  /** −1 to 1 along the view direction (flattened), and to the right. */
  forward: number;
  strafe: number;
  run: boolean;
  /** Space is held. */
  jump: boolean;
  /** Radians; forward is (−sin yaw, −cos yaw), as the camera's. */
  yaw: number;
}

export interface MoveEnv {
  gravity: number;
  /** Gust acceleration now, m/s², in x and z. */
  wind: { x: number; z: number };
  /** Rock overhead: no wind. */
  roofed: boolean;
  /** The ground's own motion under the feet (a belt, solid things), m/s; added to the walk while on the ground. */
  carry?: { x: number; z: number };
}

const O = T.onFoot;
/** What the worn boots and jetpack give the walker (equipment design, 2). */
export interface Kit { stepUp: number; speed: number; jetSeconds: number; jetLift: number }
/** Tier 1 boots and jetpack: the on-foot design's numbers. */
export const BASE_KIT: Readonly<Kit> = { stepUp: O.stepUp, speed: 1, jetSeconds: O.jetSeconds, jetLift: O.jetExtra };
/** Carrying nothing that slows you. */
export const NO_LOAD: Readonly<LoadEffect> = { move: 1, jump: 1, jet: 1, canJump: true, canJet: true, over: false };
/**
 * Heights above the feet sampled for the body, and the ring of points round the axis. The lowest sits 0.12 m up: the
 * feet rest where the inner ring clears the ground, so on a slope the outer ring is that much higher, and a lower
 * sample would count the slope under you as a wall (up to about 43°). Lumps below it are climbed by the feet.
 */
const BODY = [0.12, 0.45, 0.9, 1.35, O.height - 0.01];
/** The same with a sample just above the feet, for stepping up and unsticking (the feet must be clear too). */
const BODY_LOW = [0.01, ...BODY];
const RING = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);
/** Longest move per sub-step, m. */
const SUB = 0.1;
/** Step-up search increment, m. */
const LIFT = 0.05;

/**
 * The astronaut (on-foot design, 4.2): a capsule `height` tall and `radius` wide, moved against the scene's solidity.
 * Solid is > 0; unknown (NaN) counts as solid. x, y, z are the feet.
 */
export class Player {
  vx = 0;
  vy = 0;
  vz = 0;
  onGround = false;
  /** Seconds of jetpack thrust left. */
  jet: number = O.jetSeconds;
  /** Ran empty: no thrust until full again. */
  jetLocked = false;
  /** The jetpack fired this step; the figure draws its flame. */
  jetting = false;
  private stepUp: number = O.stepUp;
  /** Space was pressed while in the air (or the jump has peaked), so holding it fires the jetpack. */
  private jetArmed = false;
  private jumpHeld = false;
  /** Seconds Space has been held in the air without a break. */
  private heldAir = 0;

  constructor(public x: number, public y: number, public z: number) {}

  private static solid(s: Solidity, x: number, y: number, z: number): boolean {
    return !(s(x, y, z) <= 0);
  }

  /** Whether the body at feet (x, y, z) touches anything solid; `low` also samples just above the feet. */
  private blocked(s: Solidity, x: number, y: number, z: number, low = false): boolean {
    for (const h of low ? BODY_LOW : BODY) {
      if (Player.solid(s, x, y + h, z)) return true;
      for (const [c, d] of RING) if (Player.solid(s, x + c * O.radius, y + h, z + d * O.radius)) return true;
    }
    return false;
  }

  /** Whether rising from feet height `from` to `to` carries a body sample into rock (ground the body already rests in does not count). */
  private hitsRoof(s: Solidity, from: number, to: number): boolean {
    for (const h of BODY) {
      if (Player.solid(s, this.x, to + h, this.z) && !Player.solid(s, this.x, from + h, this.z)) return true;
      for (const [c, d] of RING) {
        const x = this.x + c * O.radius, z = this.z + d * O.radius;
        if (Player.solid(s, x, to + h, z) && !Player.solid(s, x, from + h, z)) return true;
      }
    }
    return false;
  }

  /** Whether there is ground just under the feet (the centre or the inner ring). */
  private grounded(s: Solidity, x: number, y: number, z: number): boolean {
    const r = O.radius * 0.7, below = y - 0.04;
    if (Player.solid(s, x, below, z)) return true;
    for (const [c, d] of RING) if (Player.solid(s, x + c * r, below, z + d * r)) return true;
    return false;
  }

  /** One step of `dt` seconds; `load` scales walking, running, jumping and the jetpack (gear design, 4). */
  step(dt: number, input: MoveInput, env: MoveEnv, s: Solidity, load: Readonly<LoadEffect> = NO_LOAD, kit: Readonly<Kit> = BASE_KIT): void {
    this.stepUp = kit.stepUp;
    if (this.jet > kit.jetSeconds) this.jet = kit.jetSeconds;
    // Horizontal velocity follows the keys: fully on the ground, airControl in the air.
    const fx = -Math.sin(input.yaw), fz = -Math.cos(input.yaw), rx = Math.cos(input.yaw), rz = -Math.sin(input.yaw);
    let wx = fx * input.forward + rx * input.strafe, wz = fz * input.forward + rz * input.strafe;
    const len = Math.hypot(wx, wz);
    // Over the limit there is no running: a slow walk only.
    const speed = (input.run && !load.over ? O.run : O.walk) * kit.speed * load.move;
    if (len > 1e-9) {
      wx = (wx / len) * speed;
      wz = (wz / len) * speed;
    }
    const k = Math.min(1, O.accel * (this.onGround ? 1 : O.airControl) * dt);
    this.vx += (wx - this.vx) * k;
    this.vz += (wz - this.vz) * k;
    // Wind pushes under open sky while walking or in the air; standing still, the feet hold.
    if (!env.roofed && (!this.onGround || len > 1e-9)) {
      this.vx += env.wind.x * O.windShare * dt;
      this.vz += env.wind.z * O.windShare * dt;
    }

    // Jump on a fresh press on the ground; the jetpack while Space is held in the air once armed.
    const pressed = input.jump && !this.jumpHeld;
    this.jumpHeld = input.jump;
    if (pressed && this.onGround && load.canJump) {
      this.vy = O.jumpSpeed * load.jump;
      this.onGround = false;
      this.jetArmed = false;
    } else if (pressed && !this.onGround) this.jetArmed = true;
    this.heldAir = input.jump && !this.onGround ? this.heldAir + dt : 0;
    if (!this.onGround && input.jump && (this.vy <= 0 || this.heldAir >= O.jetHold)) this.jetArmed = true;
    this.vy -= env.gravity * dt;
    this.jetting = false;
    if (input.jump && !this.onGround && this.jetArmed && !this.jetLocked && this.jet > 0 && load.canJet && kit.jetSeconds > 0) {
      const burn = Math.min(dt, this.jet);
      // The load weakens the lift beyond gravity, not the part that holds you up.
      this.vy += (env.gravity + kit.jetLift * load.jet) * burn;
      this.jet -= burn;
      this.jetting = burn > 0;
      if (this.jet <= 1e-9) {
        this.jet = 0;
        this.jetLocked = true;
      }
    }
    if (this.onGround && this.jet < kit.jetSeconds) {
      this.jet = Math.min(kit.jetSeconds, this.jet + (kit.jetSeconds / O.jetRecharge) * dt);
      if (this.jet >= kit.jetSeconds) this.jetLocked = false;
    }
    if (!input.jump) this.jetArmed = this.jetArmed && !this.onGround;

    // Move in sub-steps: horizontal with step-up and sliding, then vertical.
    const cx = this.onGround && env.carry ? env.carry.x : 0, cz = this.onGround && env.carry ? env.carry.z : 0;
    const dist = Math.max(Math.hypot(this.vx + cx, this.vz + cz) * dt, Math.abs(this.vy) * dt);
    const n = Math.min(50, Math.max(1, Math.ceil(dist / SUB)));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const walking = this.onGround && this.vy <= 0;
      this.moveFlat(s, (this.vx + cx) * h, (this.vz + cz) * h);
      if (walking) this.snapDown(s);
      this.moveUp(s, this.vy * h);
    }
    if (this.onGround && !this.supported(s, this.x, this.y, this.z)) this.onGround = false;
  }

  /** Standing: ground under the feet, or the body's ring resting on a rim (the centre over a hole). */
  private supported(s: Solidity, x: number, y: number, z: number): boolean {
    return this.grounded(s, x, y, z) || this.blocked(s, x, y - 0.04, z);
  }

  /** Follows the ground down by at most stepDown, so descending slopes do not make a walker airborne. */
  /** Whether rock touches the feet (the centre or the inner ring) at height y. */
  private feetIn(s: Solidity, y: number): boolean {
    return this.grounded(s, this.x, y + 0.04, this.z);
  }

  /**
   * Where feet that are grounded at y come to rest: the lowest height at which they clear the rock, found to a fraction
   * of a millimetre. It depends only on the ground, not on y, so a player standing still stays at one height instead of
   * sinking under gravity and popping back out in steps (which showed as a jitter).
   */
  private settle(s: Solidity, y: number): number {
    let lo: number, hi: number;
    if (this.feetIn(s, y)) {
      // In the ground: climb out in steps, at most 0.8 m.
      hi = y;
      for (let j = 0; j < 40 && this.feetIn(s, hi); j++) hi += 0.02;
      lo = hi - 0.02;
    } else {
      // Clear, with ground within 0.04 m below.
      lo = y - 0.04;
      hi = y;
    }
    for (let k = 0; k < 12; k++) {
      const mid = (lo + hi) / 2;
      if (this.feetIn(s, mid)) lo = mid;
      else hi = mid;
    }
    return hi;
  }

  private snapDown(s: Solidity): void {
    if (this.supported(s, this.x, this.y, this.z)) return;
    for (let k = 1; k * LIFT <= O.stepDown + 1e-9; k++) {
      const y = this.y - (k * Math.round(LIFT * 100)) / 100;
      if (this.grounded(s, this.x, y, this.z)) {
        this.y = this.settle(s, y);
        return;
      }
    }
  }

  private moveFlat(s: Solidity, dx: number, dz: number): void {
    if (dx === 0 && dz === 0) return;
    if (this.tryFlat(s, dx, dz)) return;
    if (dx !== 0 && this.tryFlat(s, dx, 0)) return;
    if (dz !== 0 && this.tryFlat(s, 0, dz)) return;
    // Blocked both ways: stop against the wall.
    this.vx = 0;
    this.vz = 0;
  }

  /** How far up the body must step to stand at (x, z): 0 when it fits as it is, −1 when no step-up (on the ground) will do. */
  private fitLift(s: Solidity, x: number, z: number): number {
    if (!this.blocked(s, x, this.y, z)) return 0;
    if (!this.onGround) return -1;
    for (let k = 1; k * LIFT <= this.stepUp + 1e-9; k++) {
      const lift = (k * Math.round(LIFT * 100)) / 100;
      if (!this.blocked(s, x, this.y + lift, z, true) && !this.blocked(s, this.x, this.y + lift, this.z, true)) return lift;
    }
    return -1;
  }

  private tryFlat(s: Solidity, dx: number, dz: number): boolean {
    const x = this.x + dx, z = this.z + dz, lift = this.fitLift(s, x, z);
    if (lift < 0) return false;
    this.x = x;
    this.z = z;
    this.y += lift;
    return true;
  }

  private moveUp(s: Solidity, dy: number): void {
    if (dy === 0) return;
    const y = this.y + dy;
    if (dy < 0) {
      if (this.grounded(s, this.x, y, this.z)) {
        // Land, or keep standing: the feet rest on the surface itself, the same height every frame.
        this.y = this.settle(s, y);
        this.vy = 0;
        this.onGround = true;
        return;
      }
      if (this.blocked(s, this.x, y, this.z)) {
        // The ring came down on a rim (the centre over a hole): stand on it, so jumping and recharging work.
        this.vy = 0;
        this.onGround = true;
        return;
      }
      this.y = y;
      return;
    }
    if (this.hitsRoof(s, this.y, y)) {
      this.vy = 0;
      return;
    }
    this.y = y;
    this.onGround = false;
  }

  /**
   * A platform's move (mines stage 4): the feet rest on a lift cage's floor, which moves dy this frame, so the player
   * moves with it, before `step`. Going up the player moves first and then the floor, going down the floor first, so
   * neither passes through the other. Standing on it, the player stays on the ground.
   */
  carry(dy: number): void {
    if (!Number.isFinite(dy) || dy === 0) return;
    this.y += dy;
    if (this.vy < 0) this.vy = 0;
  }

  /** A sudden push, e.g. from a blast. */
  push(vx: number, vy: number, vz: number): void {
    this.vx += vx;
    this.vy += vy;
    this.vz += vz;
    if (vy > 0) this.onGround = false;
  }

  /**
   * Moves up out of rock: 'ok' when the body is free, 'moved' when lifted (at most unstickMax), 'stuck' when there is
   * no room. Free means the body samples clear rock (standing on a slope grazes the feet ring, and is free); once
   * stuck, the lift goes on until the feet are clear too.
   */
  unstick(s: Solidity): 'ok' | 'moved' | 'stuck' {
    if (!this.blocked(s, this.x, this.y, this.z)) return 'ok';
    for (let k = 1; k * LIFT <= O.unstickMax + 1e-9; k++) {
      const y = this.y + (k * Math.round(LIFT * 100)) / 100;
      if (!this.blocked(s, this.x, y, this.z, true)) {
        this.y = y;
        this.vy = 0;
        return 'moved';
      }
    }
    return 'stuck';
  }

  /** Whether the body touches nothing solid where it stands. Changes nothing. */
  fits(s: Solidity): boolean {
    return !this.blocked(s, this.x, this.y, this.z);
  }

  /** Whether the body fits moved by (dx, dz), stepping up an edge when on the ground. Changes nothing. */
  room(s: Solidity, dx: number, dz: number): boolean {
    return this.fitLift(s, this.x + dx, this.z + dz) >= 0;
  }

  /** How many of the body's sample points at feet (x, y, z) are in something solid. */
  private depth(s: Solidity, x: number, y: number, z: number): number {
    let n = 0;
    for (const h of BODY) {
      if (Player.solid(s, x, y + h, z)) n++;
      for (const [c, d] of RING) if (Player.solid(s, x + c * O.radius, y + h, z + d * O.radius)) n++;
    }
    return n;
  }

  /**
   * One step against `all` (solid things: the still world and the moving shapes), as `step`. A body already in a moving
   * thing (in `all`, clear of `still`) steps against `still` instead, but keeps a move across only when it heads out:
   * the body is in fewer sample points where it ends, or a radius further along. It can step out, never in or through.
   */
  stepLeaving(
    dt: number, input: MoveInput, env: MoveEnv, still: Solidity, all: Solidity, load: Readonly<LoadEffect> = NO_LOAD, kit: Readonly<Kit> = BASE_KIT,
  ): void {
    if (this.fits(all) || !this.fits(still)) {
      this.step(dt, input, env, all, load, kit);
      return;
    }
    const x0 = this.x, y0 = this.y, z0 = this.z, before = this.depth(all, x0, y0, z0);
    this.step(dt, input, env, still, load, kit);
    // A move across is kept on the way out: shallower where it ends, or a body's width further along it.
    const dx = this.x - x0, dz = this.z - z0, d = Math.hypot(dx, dz);
    const out = d < 1e-9 || this.depth(all, this.x, y0, this.z) < before
      || this.depth(all, this.x + (dx / d) * O.radius, y0, this.z + (dz / d) * O.radius) < before;
    if (!out) {
      this.x = x0;
      this.z = z0;
      this.vx = this.vz = 0;
    }
    // A move up or down that alone takes it deeper in is refused too.
    if (this.y !== y0 && this.depth(all, this.x, this.y, this.z) > this.depth(all, this.x, y0, this.z)) {
      this.y = y0;
      this.vy = 0;
    }
  }

  /**
   * A push (solid things): moves the body by (dx, dz) in steps of at most SUB, stepping up edges on the ground; true
   * when it got all the way. Stops at the first step with no room, so it never ends in anything solid.
   */
  shove(s: Solidity, dx: number, dz: number): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SUB));
    for (let i = 0; i < n; i++) if (!this.tryFlat(s, dx / n, dz / n)) return false;
    if (this.onGround) this.snapDown(s);
    return true;
  }

  /** Whether a 1 m block would overlap the capsule (placing refuses it). */
  overlaps(b: BlockPos): boolean {
    const nx = Math.max(b.x, Math.min(b.x + 1, this.x)), nz = Math.max(b.z, Math.min(b.z + 1, this.z));
    if (Math.hypot(this.x - nx, this.z - nz) >= O.radius) return false;
    return b.y < this.y + O.height && b.y + 1 > this.y;
  }

  /** The eye point. */
  eye(): { x: number; y: number; z: number } {
    return { x: this.x, y: this.y + O.eye, z: this.z };
  }
}
