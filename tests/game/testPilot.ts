import { enginePush, type Flight, type FlightInput, type FlightWorld } from '../../src/game/flight';
import { falls } from '../../src/game/shuttlePilot';

/** A careful pilot that only holds keys, as a player does: it flies to a point and sets down, or climbs away. */
export class TestPilot {
  readonly input: FlightInput = { engine: false, forward: 0, right: 0, left: 0 };
  /** `knows`: it has learned its ship's habit; without, it flies every ship as if she were the Pioneer. */
  constructor(readonly target: { x: number; z: number }, readonly knows = true, private readonly cargoKg = 0) {}

  private lean(f: Flight, w: FlightWorld, ax: number, az: number, most: number): void {
    const sy = Math.sin(f.yaw), cy = Math.cos(f.yaw), g = w.gravity;
    if (this.knows) {
      ax -= -sy * f.load.pullF + cy * f.load.pullR;
      az -= -cy * f.load.pullF - sy * f.load.pullR;
    }
    const cap = (v: number) => Math.max(-most, Math.min(most, Math.atan(v / g)));
    const df = cap(-sy * ax - cy * az) - f.tiltF, dr = cap(cy * ax - sy * az) - f.tiltR;
    if (this.knows && f.spec.habit.keeps) {
      // Lean her, then lean her back in time.
      const key = (d: number, spin: number) => {
        const off = Math.max(-0.5, Math.min(0.5, d * 1.5)) - spin;
        return Math.abs(off) > 0.05 ? Math.sign(off) : 0;
      };
      this.input.forward = key(df, f.spinF);
      this.input.right = key(dr, f.spinR);
      return;
    }
    this.input.forward = Math.abs(df) > 0.02 ? Math.sign(df) : 0;
    this.input.right = Math.abs(dr) > 0.02 ? Math.sign(dr) : 0;
  }

  private vy(f: Flight, w: FlightWorld): number {
    return this.knows ? falls(f, enginePush(f.spec, w.gravity, this.cargoKg), w.gravity) : f.vy;
  }

  down(f: Flight, w: FlightWorld, height: number, windShare: number): FlightInput {
    const dx = this.target.x - f.x, dz = this.target.z - f.z, d = Math.hypot(dx, dz);
    // No faster than half of what it can brake with by leaning.
    const v = Math.min(14, d * 0.14, Math.sqrt(0.36 * w.gravity * d)), k = d > 1e-6 ? v / d : 0;
    const gain = height < 25 ? 0.5 : 0.35;
    this.lean(f, w, (dx * k - f.vx) * gain - w.wind.x * windShare, (dz * k - f.vz) * gain - w.wind.z * windShare, height < 12 ? 0.18 : 0.4);
    // High over a place still far off it waits; over it, it sinks more slowly the lower it is.
    const sink = d > 25 && height < 60 ? 0 : Math.min(11, 1 + Math.max(0, height - 2) * 0.09);
    this.input.engine = this.vy(f, w) < -sink;
    return this.input;
  }

  up(f: Flight, w: FlightWorld, height: number): FlightInput {
    this.lean(f, w, -f.vx * 0.2, -f.vz * 0.2, 0.2);
    this.input.engine = f.vy < Math.sqrt(22 ** 2 + 2 * w.gravity * Math.max(0, 602 - height));
    return this.input;
  }
}
