import { TUNING as T } from '../data/tuning';
import { breathCue } from './breathing';

const H = T.helmet;
const B = T.onFoot.breath;
const clamp = (v: number): number => (v > 0 ? Math.min(1, v) : 0);
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** What the wearer does and where, each frame. */
export interface HelmetInput {
  /** m/s along the ground, 0 in the air. */
  speed: number;
  jetting: boolean;
  digging: boolean;
  /** The suit's load against its limit. */
  load: number;
  hurt: boolean;
  /** The tank, 0 to 1, and how far suffocation has gone, 0 to 1 (0 with air left). */
  oxygen: number;
  suffocating: number;
  /** 0 to 1: see coldOf. */
  cold: number;
  /** Dust in the air and rain, 0 to 1, where nothing keeps them off. */
  dust: number;
  rain: number;
  /** In the ship or in a room with air: the glass is wiped and warm. */
  inside: boolean;
}

/** °C where you stand: the world's own, warmer in the sun and colder without it, much more so where no air evens it out. */
export function airTemp(worldC: number, sun: number, hasAir: boolean): number {
  return worldC + H.cold.sun[hasAir ? 1 : 0] * (2 * clamp(sun) - 1);
}
/** How cold that is for the glass, 0 to 1. */
export const coldOf = (celsius: number): number => clamp((H.cold.from - celsius) / (H.cold.from - H.cold.to));

/** How hard the wearer works, 0 to 1. */
export function effortOf(i: HelmetInput): number {
  const E = H.effort, walk = T.onFoot.walk, run = T.onFoot.run;
  const legs = i.speed <= walk ? (E.walk * i.speed) / walk : mix(E.walk, E.run, clamp((i.speed - walk) / (run - walk)));
  const sum = legs + (i.jetting ? E.jet : 0) + (i.digging ? E.dig : 0) + E.load * clamp(i.load) * clamp(i.speed / walk) + (i.hurt ? E.hurt : 0);
  return clamp(Math.max(sum, i.oxygen < T.onFoot.lowOxygen / 2 ? E.thin : 0));
}

/**
 * The inside of the helmet (helmet design), apart from any picture: the breath and how much of it the glass holds, dust
 * and frost. Breathing out fogs the glass low down, more of it when out of breath and in the cold, and it dries again.
 */
export class Helmet {
  /** How out of breath, 0 to 1: it follows the work slowly. */
  effort = 0;
  /** How far through a breath, 0 to 1. */
  phase = 0;
  fog = 0;
  frost = 0;
  /** Dust that settled evenly since the glass was last wiped, and what lay on it then: the wipe's map tells where of that. */
  dust = 0;
  old = 0;
  /** A breath that began in the last step: how loud and how long; null when none did. */
  started: { gain: number; period: number } | null = null;
  private period: number = H.breath.calm;

  step(dt: number, i: HelmetInput): void {
    const want = effortOf(i);
    this.effort += (want - this.effort) * (1 - Math.exp(-dt / (want > this.effort ? H.effort.up : H.effort.down)));
    this.started = null;
    this.phase += dt / this.period;
    if (this.phase >= 1) {
      this.phase %= 1;
      this.started = this.cue(i.suffocating);
      this.period = this.started.period;
    }
    const out = (this.phase - B.inhale - 0.05) / B.exhale, blown = out > 0 && out < 1 ? Math.sin(out * Math.PI) : 0;
    const F = H.fog, most = mix(F.calm, F.work, this.effort) + F.cold * i.cold;
    this.fog += blown * most * F.feed * (1 - this.fog) * Math.sqrt(H.breath.calm / this.period) * dt;
    this.fog = clamp(this.fog * Math.exp(-dt / mix(F.dry, F.dryCold, i.cold)));
    const ice = i.inside ? 0 : i.cold;
    this.frost += Math.sign(ice - this.frost) * Math.min(Math.abs(ice - this.frost), dt / (ice > this.frost ? H.frost.grow : H.frost.melt));
    const off = i.inside ? dt / H.dust.inside : H.dust.wash * i.rain * dt;
    this.dust = clamp(this.dust + (i.inside ? 0 : H.dust.storm * i.dust * dt) - off);
    this.old = clamp(this.old - off);
  }

  /** Blocks broke near by. */
  broke(blocks: number): void {
    this.dust = clamp(this.dust + H.dust.block * blocks);
  }

  /** Clean and dry, at rest: a new wearer, or a new visit. */
  reset(): void {
    this.effort = this.phase = this.fog = this.frost = this.dust = this.old = 0;
    this.period = H.breath.calm;
    this.started = null;
  }

  private cue(suffocating: number): { gain: number; period: number } {
    if (suffocating > 0) return breathCue(suffocating);
    const G = H.breath;
    return { gain: mix(G.gain[0], G.gain[1], this.effort), period: mix(G.calm, G.work, this.effort) };
  }
}

/** Whether nothing of the ground stands between the eye and the sun: looked at near by in full, farther by its height, out to the hills on the horizon. */
export function sunSeen(eye: { x: number; y: number; z: number }, dir: readonly [number, number, number], solid: (x: number, y: number, z: number) => number, height: (x: number, z: number) => number): boolean {
  if (dir[1] <= 0) return false;
  for (let d = 1; d <= H.glare.reach; d += Math.max(1, Math.min(H.glare.step, d * 0.06))) {
    const x = eye.x + dir[0] * d, y = eye.y + dir[1] * d, z = eye.z + dir[2] * d;
    if (d < 12 ? solid(x, y, z) > 0 : y < height(x, z)) return false;
  }
  return true;
}

/** How far the readings lag behind the turn of the head, px at 1080 lines. */
export class Sway {
  x = 0;
  y = 0;
  private yaw = NaN;
  private pitch = NaN;

  step(dt: number, yaw: number, pitch: number): void {
    const S = H.sway, deg = 180 / Math.PI;
    if (dt > 0 && Number.isFinite(this.yaw)) {
      const turn = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)), k = 1 - Math.exp(-S.back * dt), cap = (v: number) => Math.max(-S.most, Math.min(S.most, v));
      this.x += (cap(((turn * deg) / dt) * S.turn) - this.x) * k;
      this.y += (cap((((pitch - this.pitch) * deg) / dt) * S.turn) - this.y) * k;
    }
    this.yaw = yaw;
    this.pitch = pitch;
  }
}
