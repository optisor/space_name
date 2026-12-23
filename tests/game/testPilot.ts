import type { Flight, FlightInput, FlightWorld } from '../../src/game/flight';

/** A careful pilot that only holds keys, as a player does: it flies to a point and sets down, or climbs away. */
export class TestPilot {
  readonly input: FlightInput = { engine: false, forward: 0, right: 0, left: 0 };
  constructor(readonly target: { x: number; z: number }) {}

  private lean(f: Flight, w: FlightWorld, ax: number, az: number, most: number): void {
    const sy = Math.sin(f.yaw), cy = Math.cos(f.yaw), g = w.gravity;
    const cap = (v: number) => Math.max(-most, Math.min(most, Math.atan(v / g)));
    const df = cap(-sy * ax - cy * az) - f.tiltF, dr = cap(cy * ax - sy * az) - f.tiltR;
    this.input.forward = Math.abs(df) > 0.02 ? Math.sign(df) : 0;
    this.input.right = Math.abs(dr) > 0.02 ? Math.sign(dr) : 0;
  }

  down(f: Flight, w: FlightWorld, height: number, windShare: number): FlightInput {
    const dx = this.target.x - f.x, dz = this.target.z - f.z, d = Math.hypot(dx, dz);
    // No faster than half of what it can brake with by leaning.
    const v = Math.min(14, d * 0.14, Math.sqrt(0.36 * w.gravity * d)), k = d > 1e-6 ? v / d : 0;
    const gain = height < 25 ? 0.5 : 0.35;
    this.lean(f, w, (dx * k - f.vx) * gain - w.wind.x * windShare, (dz * k - f.vz) * gain - w.wind.z * windShare, height < 12 ? 0.18 : 0.4);
    // High over a place still far off it waits; over it, it sinks more slowly the lower it is.
    const sink = d > 25 && height < 60 ? 0 : Math.min(11, 1 + Math.max(0, height - 2) * 0.09);
    this.input.engine = f.vy < -sink;
    return this.input;
  }

  up(f: Flight, w: FlightWorld, height: number): FlightInput {
    this.lean(f, w, -f.vx * 0.2, -f.vz * 0.2, 0.2);
    this.input.engine = f.vy < Math.sqrt(22 ** 2 + 2 * w.gravity * Math.max(0, 602 - height));
    return this.input;
  }
}
