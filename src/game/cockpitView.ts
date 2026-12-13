import type { Vec3 } from '../voxel/solidity';
import type { ScreenLine } from './screens';

/**
 * The pure parts of being aboard (cockpit design, 1 and 3): the fade to black when boarding or stepping out, the eased
 * camera pose between the seat and a focused screen, and which screens need redrawing.
 */

/** A camera pose: world eye, yaw and pitch (radians, YXZ order). */
export interface Pose { eye: Vec3; yaw: number; pitch: number }

/**
 * The view fading to black over `seconds`, then back in over as long. `step` returns true once, on the frame the view
 * is fully black, which is when the owner swaps what is shown.
 */
export class Fade {
  private phase: 'out' | 'in' | null = null;
  private t = 0;

  constructor(private readonly seconds: number) {}

  /** A fade is running (out or back in). */
  busy(): boolean {
    return this.phase !== null;
  }

  /** The view is going dark (before the swap). */
  closing(): boolean {
    return this.phase === 'out';
  }

  /** Starts fading out; false (and nothing changes) when a fade is already running. */
  start(): boolean {
    if (this.phase) return false;
    this.phase = 'out';
    this.t = 0;
    return true;
  }

  cancel(): void {
    this.phase = null;
    this.t = 0;
  }

  step(dt: number): boolean {
    if (!this.phase) return false;
    this.t += Math.max(0, dt);
    if (this.t < this.seconds) return false;
    if (this.phase === 'out') {
      this.phase = 'in';
      this.t = 0;
      return true;
    }
    this.cancel();
    return false;
  }

  /** The black's opacity, 0 to 1. */
  opacity(): number {
    if (!this.phase) return 0;
    const k = this.seconds > 0 ? Math.min(1, this.t / this.seconds) : 1;
    return this.phase === 'out' ? k : 1 - k;
  }
}

/** Smoothstep of a share clamped to 0 to 1. */
export function ease(k: number): number {
  const t = Math.max(0, Math.min(1, Number.isFinite(k) ? k : 0));
  return t * t * (3 - 2 * t);
}

/** The pose a share `k` of the way from `a` to `b`; yaw turns the short way round. */
export function blendPose(a: Pose, b: Pose, k: number): Pose {
  let dy = b.yaw - a.yaw;
  dy -= 2 * Math.PI * Math.round(dy / (2 * Math.PI));
  return {
    eye: { x: a.eye.x + (b.eye.x - a.eye.x) * k, y: a.eye.y + (b.eye.y - a.eye.y) * k, z: a.eye.z + (b.eye.z - a.eye.z) * k },
    yaw: a.yaw + dy * k,
    pitch: a.pitch + (b.pitch - a.pitch) * k,
  };
}

/** A screen's lines as one string: equal strings draw the same picture (bars to a thousandth). */
export function linesKey(lines: readonly ScreenLine[]): string {
  return lines.map((l) => `${l.text}\u0001${l.bar === undefined ? '' : l.bar.toFixed(3)}\u0001${l.warn ? 1 : 0}\u0001${l.pics ? l.pics.map((p) => p ?? '-').join(',') : ''}`).join('\u0002');
}

/** Remembers what each screen last showed, so a screen is redrawn only when its lines changed. */
export class ScreenCache<Id extends string = string> {
  private readonly shown = new Map<Id, string>();

  /** True (and remembered) when the lines differ from those last shown on this screen. */
  changed(id: Id, lines: readonly ScreenLine[]): boolean {
    const k = linesKey(lines);
    if (this.shown.get(id) === k) return false;
    this.shown.set(id, k);
    return true;
  }

  clear(): void {
    this.shown.clear();
  }
}
