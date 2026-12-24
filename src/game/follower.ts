import { TUNING as T } from '../data/tuning';

import { Player, type MoveEnv, type MoveInput, type Solidity } from './player';

const C = T.contracts;
interface P3 { x: number; y: number; z: number }

/** Somebody who walks after you (contracts design, "Rescue"): the player's own legs, with eyes only for where you are. */
export class Follower {
  yaw = 0;
  private readonly body: Player;
  private readonly keys: MoveInput = { forward: 0, strafe: 0, run: false, jump: false, yaw: 0 };
  /** s without getting on; and the way round something, rad, and s it is kept. */
  private slow = 0;
  private side = 0;
  private sideFor = 0;
  /** Seconds without getting on that count as lost. */
  lost = false;

  constructor(x: number, y: number, z: number) {
    this.body = new Player(x, y, z);
  }

  get x(): number { return this.body.x; }
  get y(): number { return this.body.y; }
  get z(): number { return this.body.z; }
  get speed(): number { return Math.hypot(this.body.vx, this.body.vz); }
  get onGround(): boolean { return this.body.onGround; }

  /** Puts them somewhere, standing still. */
  put(x: number, y: number, z: number): void {
    const b = this.body;
    [b.x, b.y, b.z] = [x, y, z];
    b.vx = b.vy = b.vz = 0;
    b.onGround = true;
    this.lost = false;
  }

  /** One step after `to`, or standing (null). */
  step(dt: number, to: P3 | null, env: MoveEnv, solid: Solidity): void {
    const b = this.body, k = this.keys, dx = to ? to.x - b.x : 0, dz = to ? to.z - b.z : 0, d = Math.hypot(dx, dz), go = !!to && d > C.minerGap;
    if (go) {
      this.yaw = Math.atan2(-dx, -dz);
      this.sideFor -= dt;
      if (this.sideFor <= 0) this.side = 0;
    }
    k.forward = go ? 1 : 0;
    k.run = go && d > C.minerRun;
    k.yaw = this.yaw + this.side;
    k.jump = go && this.slow > 0.4 && b.onGround;
    const x = b.x, z = b.z;
    if (b.unstick(solid) !== 'stuck') b.step(dt, k, env, solid);
    // Not getting on: a jump first, then round it by one side and the other.
    if (go && Math.hypot(b.x - x, b.z - z) < 0.8 * dt) this.slow += dt;
    else this.slow = Math.max(0, this.slow - dt * 2);
    if (this.slow > 1.2) {
      this.side = this.side > 0 ? -1.4 : 1.4;
      this.sideFor = 1.5;
      this.slow = 0.3;
      this.lost = true;
    } else if (!go) this.lost = false;
  }
}
