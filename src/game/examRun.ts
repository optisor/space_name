import { FORGIVEN, GROUND, type Step, type Try } from '../data/exams';
import type { LineId } from '../data/lessons';
import type { ShipId } from '../data/ships';
import type { Touch } from './flight';

/** A mistake made: what, which drill teaches it, when, and where on the way flown. */
export interface Mistake { text: string; drill: number; t: number; at: number }
/** A place on the way: m, or km in space; `ground`: the height of what lay below. */
export interface WayPoint { x: number; y: number; z: number; ground: number }
interface Where { x: number; y: number; z: number; ground: number }

/** s a mistake must be over before it counts again; and s between two points of the way. */
const AGAIN = 4, EVERY = 0.5;

/**
 * One exam as it is flown (ship exams design): which step it is at, the mistakes, the surprise and the way flown. It
 * knows numbers only. After `see` and what it is told of, `changed` says that a place, the target or an odd is another now.
 */
export class ExamRun<S extends { pos: Where }> {
  n = 0;
  clock = 0;
  readonly mistakes: Mistake[] = [];
  readonly way: WayPoint[] = [];
  /** Over: passed, or why not. */
  over: { passed: boolean; why: LineId | null; text: string } | null = null;
  changed = false;
  surprised = false;
  private readonly lines: LineId[];
  /** By rule: s it holds, and when it last held. */
  private readonly held = new Map<string, number>();
  private readonly last = new Map<string, number>();
  private sincePoint = Infinity;
  private late = false;
  /** The circle it took off from: coming down there again is nothing. */
  private left: Step['at'] | null = null;

  constructor(readonly t: Try<S>) {
    this.lines = [t.opens];
  }

  get step(): Step | null {
    return this.t.steps[this.n] ?? null;
  }
  /** s left, or null. */
  get remains(): number | null {
    return this.t.time === null ? null : Math.max(0, this.t.time - this.clock);
  }
  take(): LineId[] {
    return this.lines.splice(0);
  }
  /** The line at the top. */
  get goal(): string {
    const s = this.step, left = this.remains;
    if (!s) return '';
    return [s.goal, this.surprised ? this.t.surprise.text : '', left === null ? '' : `${Math.ceil(left)} s left`, `${this.mistakes.length} of ${FORGIVEN} mistakes`].filter(Boolean).join(' · ');
  }

  see(dt: number, s: S): void {
    if (this.over) return;
    this.clock += dt;
    this.sincePoint += dt;
    if (this.sincePoint >= EVERY) this.point(s);
    const step = this.step;
    if (!step) return;
    for (const r of this.t.rules) {
      if (!r.when(s, step)) {
        this.held.set(r.text, 0);
        continue;
      }
      const h = (this.held.get(r.text) ?? 0) + dt;
      this.held.set(r.text, h);
      if (h < (r.hold ?? 0)) continue;
      const fresh = this.clock - (this.last.get(r.text) ?? -Infinity) > AGAIN;
      this.last.set(r.text, this.clock);
      if (fresh) this.mistake(r.text, r.drill, s);
    }
    if (this.over) return;
    if (this.remains === 0 && !this.late) {
      this.late = true;
      this.mistake('Out of time', 1, s);
    }
    if (!this.surprised && this.t.surprise.when(s, this.n)) {
      this.surprised = this.changed = true;
      this.t.surprise.change(this.t);
      this.lines.push(this.t.surprise.line);
    }
    if (step.gate && this.step === step) this.gate(step.gate, s);
  }

  private point(s: S): void {
    this.sincePoint = 0;
    const p = s.pos;
    this.way.push({ x: p.x, y: p.y, z: p.z, ground: p.ground });
  }

  private gate(g: NonNullable<Step['gate']>, s: S): void {
    const p = s.pos, off = Math.hypot(p.x - g.x, p.z - g.z, p.y - p.ground - g.up);
    if (off < g.r) return this.next();
    // Over the line it stands on, and not through it.
    const beyond = -Math.sin(g.yaw) * (p.x - g.x) - Math.cos(g.yaw) * (p.z - g.z);
    if (beyond < g.r) return;
    this.mistake('Missed a gate', 2, s);
    this.next();
  }

  private mistake(text: string, drill: number, s: S | null): void {
    if (s) this.point(s);
    this.mistakes.push({ text, drill, t: this.clock, at: Math.max(0, this.way.length - 1) });
    if (this.mistakes.length > FORGIVEN) this.end('kFour', 'Four mistakes are one too many');
  }

  private next(): void {
    if (this.over) return;
    this.left = this.step?.at ?? null;
    this.n++;
    this.changed = true;
    if (!this.step) this.over = { passed: true, why: null, text: '' };
  }
  private end(why: LineId, text: string): void {
    this.over ??= { passed: false, why, text };
  }

  // ---------- what it is told of ----------

  /** Down on its feet. True when a leg is bent, and has to be made straight. */
  touched(t: Touch, s: S): boolean {
    if (this.over) return false;
    const p = s.pos, step = this.step, on = (c: { x: number; z: number; r: number }) => Math.hypot(c.x - p.x, c.z - p.z) <= c.r, of = GROUND[this.t.craft as ShipId], hard = t.verdict === 'hard';
    if (hard) this.mistake('Touched down too hard: a leg is bent', of.touch, s);
    else if (this.t.soft !== null && t.down > this.t.soft) this.mistake('Too hard for the passengers', of.touch, s);
    if (this.over || !step) return hard;
    if (step.at && on(step.at)) {
      if (step.loads) this.t.odds.full = true;
      this.next();
    } else if (!(this.left && on(this.left))) this.mistake('Landed outside the circle', of.aim, s);
    return hard;
  }
  /** It got away from the world, or over the edge of the land. */
  away(height: number, s: S): void {
    this.point(s);
    if (this.step?.climb && height >= 500) this.next();
    else this.end('vAway', 'You flew away from the landing area');
  }
  crashed(line: LineId, text: string, s: S | null): void {
    if (s) this.point(s);
    this.end(line, text);
  }
  /** She came into orbit of a world, or docked. */
  arrived(at: string, s: S): void {
    if (this.over) return;
    this.point(s);
    if (at === this.step?.to) this.next();
    else this.mistake('Stopped at the wrong place', 1, s);
  }
  dry(): void {
    this.end('xDry', 'You ran out of fuel');
  }
}
