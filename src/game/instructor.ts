import * as THREE from 'three';
import type { HerFrom, HerSeen, LanderSeen, Leg, Lesson, LineId, Part, Warning } from '../data/lessons';
import { cruiseOf, need, type Need } from '../space/guide';
import { posAt, velAt } from '../space/system';
import type { Voyage } from '../space/voyage';
import { enginePush, type Touch } from './flight';
import type { Flying } from './flying';
import { TUNING as T } from '../data/tuning';

/**
 * s before a warning is said again, between any two, and without progress before a hint; `same` and `stuck` double each
 * time. After `calm` s without it a warning is new again.
 */
export const SAY = { same: 8, any: 2.5, stuck: 20, calm: 30 } as const;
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
  /** By warning: when it was last said, when it last held, and how often it was said. */
  private readonly told = new Map<LineId, { at: number; held: number; n: number }>();
  /** The least there was left to do, and s since it was that much less. */
  private least = Infinity;
  private stuck = 0;
  /** Hints given in this part, and the last of them. */
  private hints = 0;
  private hinted: LineId | null = null;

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
    const p = this.now;
    this.failed = this.leg?.fails(s) ?? p?.fails?.(s) ?? null;
    if (this.failed) return this.say(this.failed, true);
    if (p) {
      this.held = p.done(s) ? this.held + dt : 0;
      if (this.held > (p.hold ?? 0)) return this.next();
    }
    if (this.warn(s) || !p) return;
    const left = p.left(s);
    if (this.least === Infinity || left < this.least - Math.abs(this.least) * 0.03 || this.held > 0) {
      this.least = left;
      this.stuck = 0;
    } else if ((this.stuck += dt) >= SAY.stuck * 2 ** this.hints) this.hint(p, s, left);
  }
  /** The first hint that fits and was not the last one: the same words never come twice in a row. */
  private hint(p: Part<S>, s: S, left: number): void {
    const fit = p.help.filter((h) => typeof h === 'string' || h.when(s)).map((h) => (typeof h === 'string' ? h : h.line)).find((l) => l !== this.hinted);
    if (!fit) return;
    this.hints++;
    this.hinted = fit;
    // From here on, getting nearer than now is progress.
    this.least = left;
    this.say(fit);
  }

  private next(): void {
    this.part++;
    this.held = 0;
    this.least = Infinity;
    this.hints = 0;
    this.hinted = null;
    if (this.now) this.say(this.now.say);
    else this.passed = true;
  }

  /** The worst of what goes wrong now, if it is time to say it. */
  private warn(s: S): boolean {
    const p = this.now;
    for (const w of [...this.warns, ...(p?.warns ?? [])]) {
      if (p?.quiet?.includes(w.line) || !w.when(s)) continue;
      const t = this.told.get(w.line) ?? { at: -Infinity, held: -Infinity, n: 0 };
      if (this.clock - t.held > SAY.calm) t.n = 0;
      t.held = this.clock;
      this.told.set(w.line, t);
      // Of two at once the worse one is said, and the other waits; but not for one that has had its say.
      const since = this.clock - t.at;
      if (t.n && since >= SAY.same && (!w.or || since < SAY.same * 2 ** (t.n - 1))) continue;
      if ((t.n && since < SAY.same) || this.clock - this.lastAny < SAY.any) return true;
      this.say(t.n % 2 ? w.or! : w.line, true);
      t.n++;
      t.at = this.lastAny = this.clock;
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
  out.load = Math.hypot(f.flight.load.f, f.flight.load.r);
  const p = out.pos, g = f.flight;
  p.x = g.x;
  p.y = g.y;
  p.z = g.z;
  p.ground = g.y - v.height;
  return out;
}
export const newLanderSeen = (): LanderSeen => ({ up: false, height: 0, climb: 0, side: 0, brakes: 1, tilt: 0, slope: 0, fuel: 1, leave: 0, far: Infinity, load: 0, touch: null, away: null, pos: { x: 0, y: 0, z: 0, ground: 0 } });

const N = new THREE.Vector3(), R = new THREE.Vector3(), A = new THREE.Vector3(), LACK: Need = { dir: new THREE.Vector3(), size: 0 };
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
  out.hot = y.hot;
  // What is left of how she moves against it once the way there is taken off.
  A.subVectors(posAt(y.target, y.time, R), y.p).normalize();
  velAt(y.target, y.time, R).sub(y.v);
  out.slide = R.addScaledVector(A, -R.dot(A)).length();
  out.far = posAt(y.target, y.time, R).distanceTo(y.p);
  out.closing = c.speed;
  out.brake = c.brake;
  out.capV = y.target.capV;
  out.onCourse = y.onCourse;
  out.hitIn = hit && hit !== y.target ? y.way.hitIn : Infinity;
  out.fuel = y.fuel;
  out.speed = velAt(y.target, y.time, R).distanceTo(y.v);
  out.cap = y.target.cap;
  out.leaves = y.home !== null;
  out.burning = y.burning;
  out.tail = y.tail;
  out.heat = y.heat;
  out.pos.x = y.p.x;
  out.pos.y = y.p.y;
  out.pos.z = y.p.z;
  return out;
}
export const newHerSeen = (): HerSeen => ({ target: '', aim: 0, cross: 180, lacks: 0, far: 0, closing: 0, brake: Infinity, capV: 1, onCourse: false, hitIn: Infinity, slide: 0, hot: false, fuel: 700, burnt: 0, speed: 0, cap: 0, leaves: false, burning: false, tail: 0, heat: 0, pos: { x: 0, y: 0, z: 0, ground: 0 }, at: null });

/** Puts her where a lesson's flight begins. */
export function placeHer(y: Voyage, from: HerFrom): void {
  if (from.time !== undefined) y.time = from.time;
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
export const factOf = (l: Pick<Lesson, 'id'>): string => (l.id.startsWith('fly.') ? l.id : `sim.${l.id}`);
