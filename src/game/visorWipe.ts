import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';

/**
 * Your own left arm wiping the glass from outside (visor wipe design): it leaves where it hangs in view, the flat hand
 * goes over the glass and back, and it returns to where it was. The arm is in the camera's frame, m; no meshes here.
 */
const F = T.figure, W = T.helmet.wipe;
type At = readonly [number, number];
/** The palm's way over the glass, m right and up of the eye's line: there, and back lower down. */
const WAYS: readonly (readonly At[])[] = [[[-0.27, 0.02], [-0.08, 0.08], [0.1, 0.07], [0.25, 0.03]], [[0.25, 0.03], [0.2, -0.07], [0, -0.08], [-0.27, -0.09]]];
const smooth = (s: number): number => s * s * (3 - 2 * s), clamp = (s: number): number => Math.max(0, Math.min(1, s));
/** S one wipe takes, from the arm leaving to its being back. */
export const WIPE_SECONDS = 2 * W.raise + WAYS.length * W.stroke;

/** Where the palm is on the glass at share k of the strokes. */
function over(k: number): [number, number] {
  const n = Math.min(WAYS.length - 1, Math.floor(k * WAYS.length)), w = WAYS[n], f = smooth(clamp(k * WAYS.length - n)) * (w.length - 1), i = Math.min(w.length - 2, Math.floor(f)), u = f - i;
  const at = (j: number) => w[Math.max(0, Math.min(w.length - 1, j))];
  return [0, 1].map((c) => {
    const a = at(i - 1)[c], b = at(i)[c], d = at(i + 1)[c], e = at(i + 2)[c];
    return b + 0.5 * u * (d - a + u * (2 * a - 5 * b + 4 * d - e + u * (3 * (b - d) + e - a)));
  }) as [number, number];
}
const share = (t: number): number => clamp((t - W.raise) / (WIPE_SECONDS - 2 * W.raise));
const leanOf = (x: number): number => 0.12 + 0.5 * clamp((x + 0.27) / 0.52);
/** How much of the forearm's lean the fingers keep. */
const UPRIGHT = 0.75;

export interface WipePose { hand: THREE.Vector3; along: THREE.Vector3; turn: THREE.Quaternion; /** 0 hanging, 1 on the glass. */ up: number }
export const newWipePose = (): WipePose => ({ hand: new THREE.Vector3(), along: new THREE.Vector3(), turn: new THREE.Quaternion(), up: 0 });
const REST = new THREE.Vector3(-F.fpHand[0], F.fpHand[1], F.fpHand[2]);
const REST_ALONG = REST.clone().sub(new THREE.Vector3(-F.fpElbow[0], F.fpElbow[1], F.fpElbow[2]));
/** From the elbow to the hand. */
export const FOREARM = REST_ALONG.length();
REST_ALONG.normalize();
const AWAY = new THREE.Vector3(0, 0, -1), X = new THREE.Vector3(), Y = new THREE.Vector3(), D = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();

/** Turned so its fingers point along d and its palm away from `back`. */
function facing(d: THREE.Vector3, back: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  X.crossVectors(back, d).normalize();
  return out.setFromRotationMatrix(M.makeBasis(X, Y.crossVectors(d, X), d));
}
const REST_TURN = facing(REST_ALONG, new THREE.Vector3(-0.35, 1, 0), new THREE.Quaternion());

/** The arm t s into a wipe: the hand's middle, which way the forearm points, and how the hand is turned (its fingers along +z, its palm to −y). */
export function wipePose(t: number, out: WipePose): WipePose {
  const up = smooth(clamp(Math.min(t, WIPE_SECONDS - t) / W.raise)), [x, y] = over(share(t));
  out.up = up;
  // Out round the helmet's edge on the way up, not through it.
  out.hand.set(x, y, -W.glass).lerp(REST, 1 - up);
  out.hand.z -= 0.08 * Math.sin(Math.PI * up);
  const lean = leanOf(x);
  D.set(lean, 0.95, 0.2).normalize();
  out.along.copy(REST_ALONG).lerp(D, up).normalize();
  // Flat on the glass, the palm to you, the fingers a little more upright than the arm.
  D.set(lean * UPRIGHT, 1, 0).normalize();
  out.turn.copy(REST_TURN).slerp(facing(D, AWAY, Q), up);
  return out;
}

/** The map of the glass: its size in texels, and how wide it is in screen heights (it is one high). */
export const MAP = { w: 480, h: 192, wide: 2.5 } as const;
/** Half the hand's length on the glass and half its width, and how far before it the dust is pushed, m. */
const HAND = { long: 0.078, wide: 0.032, push: 0.014, middle: 0.03 };
const LANES = 36;

/**
 * What the glove left on the glass. Dust that has settled since the last wipe lies evenly and is not in here; of the
 * older dust the map tells which share still lies at each place, and how much of it is smeared there.
 */
export class WipeMap {
  /** For each texel from the bottom left: the share of the old dust left, and the smear, 0 to 255 each. */
  readonly data = new Uint8Array(MAP.w * MAP.h * 2);
  /** Counts the changes. */
  rev = 0;
  private readonly lanes = new Float32Array(LANES + 1);
  private seed = 11;

  constructor() {
    this.clear();
  }

  clear(): void {
    for (let i = 0; i < this.data.length; i += 2) {
      this.data[i] = 255;
      this.data[i + 1] = 0;
    }
    this.rev++;
  }

  /** A new wipe: `fresh` dust that lay evenly becomes one with the `old`, and the glove takes it in other lanes. */
  begin(fresh: number, old: number): void {
    const all = fresh + old, d = this.data;
    if (old <= 0) this.clear();
    else for (let i = 0; i < d.length; i += 2) {
      d[i] = Math.round((255 * fresh + d[i] * old) / all);
      d[i + 1] = Math.round((d[i + 1] * old) / all);
    }
    for (let i = 0; i <= LANES; i++) this.lanes[i] = (this.seed = (this.seed * 16807) % 2147483647) / 2147483647;
    this.rev++;
  }

  /** The glove goes from t0 to t1 s of the wipe; `half`: the glass's half height at the hand, m. */
  rub(t0: number, t1: number, half: number): void {
    const from = Math.max(t0, W.raise), to = Math.min(t1, WIPE_SECONDS - W.raise);
    if (to <= from) return;
    // Small steps, so a slow frame leaves no gaps.
    const n = Math.ceil((to - from) * 160);
    for (let i = 1; i <= n; i++) {
      const t = from + ((to - from) * i) / n;
      this.press(over(share(t)), over(share(t - 0.004)), half);
    }
    this.rev++;
  }

  private press(at: At, was: At, half: number): void {
    const lean = leanOf(at[0]) * UPRIGHT, len = Math.hypot(lean, 1), ux = lean / len, uy = 1 / len, going = at[0] >= was[0] ? 1 : -1;
    // How much it moves towards its fingers, −1 to 1: only the end that leads piles dust up.
    const mx = at[0] - was[0], my = at[1] - was[1], along = (mx * ux + my * uy) / Math.max(1e-6, Math.hypot(mx, my));
    // The middle of the flat hand, towards the fingers from the palm.
    const cx = at[0] + ux * HAND.middle, cy = at[1] + uy * HAND.middle, cell = (2 * half) / MAP.h, reach = HAND.long * 1.15 + HAND.wide + HAND.push;
    const col = (x: number) => x / cell + MAP.w / 2, row = (y: number) => y / cell + MAP.h / 2;
    const i0 = Math.max(0, Math.floor(col(cx - reach))), i1 = Math.min(MAP.w - 1, Math.ceil(col(cx + reach))), j0 = Math.max(0, Math.floor(row(cy - reach))), j1 = Math.min(MAP.h - 1, Math.ceil(row(cy + reach)));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5 - MAP.w / 2) * cell - cx, dy = (j + 0.5 - MAP.h / 2) * cell - cy, v = (dx * ux + dy * uy) / HAND.long, across = (dx * uy - dy * ux) * going, end = Math.abs(v);
      if (end > 1.15 || across < -HAND.wide || across > HAND.wide + HAND.push) continue;
      const k = (i + j * MAP.w) * 2, l = clamp(v * 0.5 + 0.5) * LANES, m = Math.min(LANES - 1, Math.floor(l)), lane = this.lanes[m] + (this.lanes[m + 1] - this.lanes[m]) * smooth(l - m);
      // Everything fades over a few texels: under the hand, before it, and past its ends.
      const under = smooth(clamp((1.02 - end) / 0.12)) * smooth(clamp((HAND.wide - Math.abs(across)) / (4 * cell)));
      const past = smooth(clamp(1 - Math.abs(end - 1.02) / 0.13)) * clamp(1 + 2.5 * Math.sign(v) * along), ahead = across > 0 ? smooth(clamp(1 - Math.abs(across - HAND.wide) / HAND.push)) * smooth(clamp((1.1 - end) / 0.15)) : 0;
      const pushed = 255 * (0.35 + 0.4 * lane) * Math.max(past * smooth(clamp((HAND.wide + HAND.push - across) / HAND.push)), ahead);
      this.data[k] = Math.min(this.data[k], 255 * (1 - under * (0.96 - W.leaves * lane * lane)));
      const lies = this.data[k + 1] + (255 * W.smudge * clamp((lane - 0.55) / 0.45) - this.data[k + 1]) * under;
      this.data[k + 1] = Math.max(lies, pushed);
    }
  }
}
/** Half the glass's height where the hand is, m, for a camera's fov in degrees. */
export const glassHalf = (fov: number): number => Math.tan((fov * Math.PI) / 360) * W.glass;

/** The dust a wipe works on: what settled since the last one, and what that one left (see Helmet). */
export interface Dusty { dust: number; old: number }

/** When the character wipes: as soon as the glass is dusty, though not again at once, and when you ask. */
export class Wiper {
  /** S into the wipe, null when the arm hangs. */
  t: number | null = null;
  readonly map = new WipeMap();
  private since: number = W.gap;

  /** `can`: you look out through the glass with the arms in view. A wipe begun is ended either way. True when it began by itself. */
  step(dt: number, d: Dusty, can: boolean, half: number): boolean {
    if (this.t !== null) {
      const next = this.t + dt;
      this.map.rub(this.t, next, half);
      this.t = next < WIPE_SECONDS ? next : null;
      return false;
    }
    this.since += dt;
    if (!can || d.dust < W.at || this.since < W.gap) return false;
    return this.start(d);
  }

  /** Wipes now; false while one is under way. */
  start(d: Dusty): boolean {
    if (this.t !== null) return false;
    this.map.begin(d.dust, d.old);
    d.old = Math.min(1, d.dust + d.old);
    d.dust = this.since = this.t = 0;
    return true;
  }

  /** The arm hangs again; `clean`: so is the glass. */
  reset(clean: boolean): void {
    this.t = null;
    if (!clean) return;
    this.since = W.gap;
    this.map.clear();
  }
}
