import * as THREE from 'three';
import type { HerSeen, LanderSeen, Leg, Lesson, LineId, Part, Warning } from '../data/lessons';
import { cruiseOf, need, type Need } from '../space/guide';
import { posAt, velAt } from '../space/system';
import type { Voyage } from '../space/voyage';
import { enginePush, type Touch } from './flight';
import type { Flying } from './flying';
import { TUNING as T } from '../data/tuning';

/** s between the same warning twice, between any two, and without progress before a reminder. */
export const SAY = { same: 6, any: 2.5, stuck: 20 } as const;
/** A line to say now; an urgent one breaks in on another. */
export interface Said { line: LineId; urgent: boolean }

/**
 * What the instructor makes of a flight (simulator design): which part of the lesson it is in, what is to be said and
 * when, and whether it was passed or has to begin again. It knows numbers only. Without a leg it flies along: only what
 * goes wrong is said.
 */
export class Instructor<S> {
  part = 0;
  passed = false;
  /** What went wrong, when the flight has to begin again. */
  failed: LineId | null = null;
  /** s the part's goal has held. */
  held = 0;
  private readonly out: Said[] = [];
  private clock = 0;
  private lastAny = -Infinity;
  private readonly last = new Map<LineId, number>();
  /** The least there was left to do, and s since it was that much less. */
  private least = Infinity;
  private stuck = 0;

  constructor(private readonly leg: Leg<S, unknown> | null, private readonly warns: readonly Warning<S>[], opens?: LineId) {
    const first = opens ?? leg?.parts[0].say;
    if (first) this.say(first);
  }

  get now(): Part<S> | null {
    return this.leg?.parts[this.part] ?? null;
  }
  /** What is to be said, oldest first; each is given once. */
  take(): Said[] {
    return this.out.splice(0);
  }
  private say(line: LineId, urgent = false): void {
    this.out.push({ line, urgent });
    this.stuck = 0;
  }

  see(dt: number, s: S): void {
    if (this.passed || this.failed) return;
    this.clock += dt;
    this.failed = this.leg?.fails(s) ?? null;
    if (this.failed) return this.say(this.failed, true);
    const p = this.now;
    if (p) {
      this.held = p.done(s) ? this.held + dt : 0;
      if (this.held > (p.hold ?? 0)) return this.next();
    }
    if (this.warn(s) || !p) return;
    const left = p.left(s);
    if (this.least === Infinity || left < this.least - Math.abs(this.least) * 0.03 || this.held > 0) {
      this.least = left;
      this.stuck = 0;
    } else if ((this.stuck += dt) >= SAY.stuck) this.say(p.help);
  }

  private next(): void {
    this.part++;
    this.held = 0;
    this.least = Infinity;
    if (this.now) this.say(this.now.say);
    else this.passed = true;
  }

  /** The worst of what goes wrong now, if it is time to say it. */
  private warn(s: S): boolean {
    for (const w of [...this.warns, ...(this.now?.warns ?? [])]) {
      if (!w.when(s)) continue;
      // Of two at once the worse one is said, and the other waits.
      if (this.clock - (this.last.get(w.line) ?? -Infinity) < SAY.same || this.clock - this.lastAny < SAY.any) return true;
      this.last.set(w.line, this.lastAny = this.clock);
      this.say(w.line, true);
      return true;
    }
    return false;
  }
}

/** Which line tells what broke the ship: whatever was furthest over its limit. */
export function crashLine(t: Touch): LineId {
  const L = T.landing, by: [LineId, number][] = [['crashDown', t.down / L.hardDown], ['crashSide', t.side / L.hardSide], ['crashTilt', t.tilt / L.hardTilt], ['crashSteep', t.slope / L.maxSlope]];
  return by.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

/** What there is to see of a lander, into `out`. */
export function seeLander(f: Flying, w: { gravity: number; cargoKg(): number }, mark: { x: number; z: number } | null, out: LanderSeen): LanderSeen {
  const v = f.view;
  out.up = f.mode === 'up';
  out.height = v.height;
  out.climb = out.up ? v.climb : 0;
  out.side = v.side;
  out.brakes = Math.max(0.2, enginePush(f.flight.spec, w.gravity, w.cargoKg()) - w.gravity);
  out.tilt = out.up ? v.tilt : 0;
  out.slope = v.slope;
  out.fuel = f.flight.fuel;
  out.leave = v.leave;
  out.far = mark ? Math.hypot(mark.x - f.flight.x, mark.z - f.flight.z) : Infinity;
  return out;
}
export const newLanderSeen = (): LanderSeen => ({ up: false, height: 0, climb: 0, side: 0, brakes: 1, tilt: 0, slope: 0, fuel: 1, leave: 0, far: Infinity, touch: null, away: null });

const N = new THREE.Vector3(), R = new THREE.Vector3(), LACK: Need = { dir: new THREE.Vector3(), size: 0 };
const DEG = 180 / Math.PI;
export function seeHer(y: Voyage, out: HerSeen): HerSeen {
  if (y.mode !== 'fly') return out;
  const n = need(y, cruiseOf(y, 'fast'), LACK), c = y.closing(), hit = y.way.hit;
  N.set(0, 0, -1).applyQuaternion(y.q);
  velAt(y.target, y.time, R).sub(y.v);
  out.target = y.target.id;
  out.lacks = n.size;
  out.aim = n.size > 0 ? n.dir.angleTo(N) * DEG : 0;
  out.cross = R.lengthSq() > 1e-12 ? R.angleTo(N) * DEG : 0;
  out.far = posAt(y.target, y.time, R).distanceTo(y.p);
  out.closing = c.speed;
  out.brake = c.brake;
  out.capV = y.target.capV;
  out.onCourse = y.onCourse;
  out.hitIn = hit && hit !== y.target ? y.way.hitIn : Infinity;
  out.fuel = y.fuel;
  return out;
}
export const newHerSeen = (): HerSeen => ({ target: '', aim: 0, cross: 180, lacks: 0, far: 0, closing: 0, brake: Infinity, capV: 1, onCourse: false, hitIn: Infinity, fuel: 700, burnt: 0, at: null });

/** Puts her where a lesson's flight begins. */
export function placeHer(y: Voyage, from: { by: string; free: { km: number; closing: number } | null; target: string }): void {
  const by = y.bodies.find((b) => b.id === from.by)!, to = y.bodies.find((b) => b.id === from.target)!;
  y.fuel = y.frame.tank;
  y.place(by.id);
  y.setTarget(to);
  if (!from.free) return y.leave();
  // From the outside, where nothing lies in between, her nose square to the way there.
  const at = posAt(by, y.time, new THREE.Vector3()), out = at.clone().setY(0).normalize(), v = velAt(by, y.time, new THREE.Vector3()).addScaledVector(out, -from.free.closing);
  const p = at.clone().addScaledVector(out, from.free.km), way = from.free.closing ? out.clone().negate() : new THREE.Vector3(-out.z, 0, out.x);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), way, new THREE.Vector3(0, 1, 0)));
  y.load({ mode: 'fly', at: by.id, target: to.id, fuel: y.fuel, tug: null, p: [p.x, p.y, p.z], v: [v.x, v.y, v.z], q: [q.x, q.y, q.z, q.w], safe: { at: by.id, fuel: y.fuel } }, y.time, null);
}

/** What there is of a lesson in the journey's memory. */
export const factOf = (l: Pick<Lesson, 'id'>): string => `sim.${l.id}`;
