import { MULES, type MuleSpec } from '../data/mules';
import { TUNING as T } from '../data/tuning';

const G = T.gear;
const RAD = Math.PI / 180;
/**
 * How far off its heading the way may be for it to turn while driving (farther, it stops and turns on the spot), and
 * how near straight back a point a short way behind must be for it to reverse there (mule tracks design, 2), rad.
 */
export const PIVOT = G.muleTurnPivot * RAD;
const FULL = G.muleTurnFull * RAD;
/**
 * How far off straight back its point may drift, once it reverses, for it to keep reversing (turning as it goes), rad: a
 * right angle. Past it the point lies ahead of its side, so it stops and turns round for it (mule tracks plan, ruling 8).
 */
export const BACK_HOLD = Math.PI / 2;
// Numeric method, not behaviour: the least share of its rate a nearly lined-up heading turns at, so it lines up exactly
// rather than ever more slowly; and how near its stop point (m) a mule slow enough to stop within a step is there.
const SETTLE = 0.1;
export const ARRIVE = 0.001;

/** An angle wrapped into −π to π. */
export const turn = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** Between the empty value and the value at the cargo limit, by the load's share of the limit (0 to 1). */
const byLoad = (empty: number, full: number, load: number): number => empty + (full - empty) * load;

type Pace = Pick<MuleSpec, 'speed' | 'loaded'>;
/** m/s on the flat: its speed empty down to its loaded one at the cargo limit. */
export const topSpeed = (load: number, m: Pace = MULES.machine): number => byLoad(m.speed, m.loaded, load);
/** m/s² it speeds up and slows down at: from rest to top speed in muleAccel s empty, muleAccelLoaded s at the limit. */
export const accel = (load: number, m?: Pace): number => topSpeed(load, m) / byLoad(G.muleAccel, G.muleAccelLoaded, load);
/** rad/s it turns at, on the spot or driving: muleTurnRate empty down to muleTurnRateLoaded at the limit. */
export const turnRate = (load: number): number => byLoad(G.muleTurnRate, G.muleTurnRateLoaded, load) * RAD;

/** m it must look ahead to stop in time from top speed, one step's move included. */
export function stopReach(load: number, dt: number, m?: Pace): number {
  const v = topSpeed(load, m);
  return (v * v) / (2 * accel(load, m)) + v * dt;
}

/**
 * m/s it may pass a waypoint at where the way turns by `angle` (rad), its top speed being `top`: none past PIVOT (it
 * stops there and turns on the spot), else as fast as it drives turning at the rate that angle asks.
 */
export function cornerSpeed(angle: number, top: number): number {
  const a = Math.abs(angle);
  return a > PIVOT ? 0 : top * (1 - G.muleCurveSlow * Math.min(1, a / FULL));
}

/**
 * The mule's tracks (mule tracks design, 2): its speed, and each step's move worked out without the ground. The mule
 * asks plan() (or brake, pivot) for a move, checks the footprint where it ends, and commit()s it when it can be made.
 * Forward is (−sin heading, −cos heading); a heading that grows turns it left, so the right track runs faster.
 */
export class Tracks {
  /** m/s along its heading: + forward, − reversing. */
  speed = 0;
  /** Reversing to a point a short way behind it. */
  back = false;
  /** Turning on the spot (slowing to a stop first) until it faces the way. */
  spinning = false;
  /** The way a turn on the spot under way goes (+1 left, −1 right; 0 when none), kept while the way is near behind it. */
  spinSide = 0;
  /** m/s each track ran in the last step, left and right as it faces (+ forward); 0 in a step it did not move. */
  left = 0;
  right = 0;
  /** m each track has run in all, for drawing its tread and wheels. */
  runL = 0;
  runR = 0;
  /**
   * The move worked out and not yet made: the heading it turns to, its speed after, how far it goes along that heading
   * (− backward), and whether it then rests on its stop point.
   */
  turnTo = 0;
  next = 0;
  dist = 0;
  landed = false;

  /**
   * Whether it is to reverse to a point `room` m off whose way is `direct`, facing `heading`. Only a point it must stop on
   * exactly (`hard`: a climb's start, an escape spot) is reversed to; one it follows (you, a waypoint) it turns on the
   * spot to face, however near. A hard point is reversed to when within muleReverse and within PIVOT of straight back,
   * and it is neither driving forward nor turning on the spot (a turn round under way is finished, never swapped for a
   * reverse that would turn it back); once reversing, while the point stays within muleReverse and muleReverseHold and
   * less than BACK_HOLD off straight back, so a point hovering about muleReverse does not swap it between the two each
   * step. A turn on the spot ends when it swaps. With `wide` (a waypoint of its route behind it: a hole dug ahead) it
   * reverses to a point anywhere in its back half (begun and kept within the same BACK_HOLD: begun only 5° inside it, a
   * waypoint just behind its side after a hole was dug ahead became a 4.7 s turn on the spot, measured), turning as it
   * goes, rather than turn round for it and back again:
   * also while it still brakes from driving on (a turn on the spot under way is finished first, so plans made one after
   * another as you dig never swap it between the two).
   */
  reverse(heading: number, direct: number, room: number, hard: boolean, wide = false): boolean {
    const off = Math.abs(turn(direct - heading - Math.PI)), was = this.back;
    this.back = !hard
      ? false
      : was
      ? room <= G.muleReverse + G.muleReverseHold && off < BACK_HOLD
      : wide
      ? room <= G.muleReverse && !this.spinning && off < BACK_HOLD
      : room <= G.muleReverse && this.speed <= 0 && !this.spinning && off < PIVOT;
    if (this.back !== was) this.stopSpin();
    return this.back;
  }

  /**
   * Works out this step's move toward the way `want`, facing `heading` (facing away from the way while reversing). More
   * than PIVOT off, it slows to a stop at `a`, turning at `rate` as it slows, and turns on the spot until it faces the
   * way: the way it started turning, while the way stays within PIVOT of straight behind it (so a point that swings
   * from one side of straight back to the other does not turn it back and forth). Within that it turns while driving, at a share of `rate` in proportion to how far off it is (all of it from
   * muleTurnFull off), at `top` less muleCurveSlow of it at the full rate (reversing: muleReverseSpeed of `top`, turning
   * as it goes up to a right angle off, the farthest it keeps reversing to). Its speed changes by at most a × dt and is
   * no more than lets it slow to `exit` within `room` m after this step's move. Coming to a stop (exit 0) it never goes
   * past `room`; within ARRIVE of it and slow enough to stop in a step, it goes the rest of the way and stops (landed).
   * The move covers `run` s (dt, or more in a step making up the time of steps cut short): it goes that long at its new
   * speed, but turns and changes speed by dt's worth only, so a made-up step never snaps it round or jerks it.
   */
  plan(heading: number, want: number, dt: number, top: number, a: number, rate: number, room: number, exit: number, run = dt): void {
    const face = this.back ? turn(want + Math.PI) : want, e = turn(face - heading), most = rate * dt, dv = a * dt;
    // A side is kept only by a turn on the spot already under way.
    if (!this.spinning) this.spinSide = 0;
    // Reversing, it turns as it goes for as long as it reverses (the point less than a right angle off straight back),
    // so it never swaps between backing and stopping to spin; forward, past PIVOT it stops and turns on the spot.
    if (Math.abs(e) > (this.back ? BACK_HOLD : PIVOT)) this.spinning = true;
    let step: number, target: number, left = e;
    if (this.spinning) {
      // The other way round is kept while the way lies near behind it.
      if (this.spinSide !== 0 && Math.sign(e) !== this.spinSide && Math.abs(e) > Math.PI - PIVOT) left = e + 2 * Math.PI * this.spinSide;
      step = Math.sign(left) * Math.min(Math.abs(left), most);
      this.spinSide = Math.sign(left);
      target = 0;
    } else {
      step = Math.sign(e) * Math.min(Math.abs(e), most * Math.max(SETTLE, Math.min(1, Math.abs(e) / FULL)));
      const cap = top * (this.back ? G.muleReverseSpeed : 1 - (G.muleCurveSlow * Math.abs(step)) / most);
      // The fastest it may go and still slow to `exit` within `room` after this step's move: v·run + (v² − exit²)/2a ≤ room.
      const ar = a * run, stop = -ar + Math.sqrt(ar * ar + 2 * a * Math.max(0, room) + exit * exit);
      target = (this.back ? -1 : 1) * Math.min(cap, stop);
    }
    const lands = Math.abs(step) >= Math.abs(left);
    this.turnTo = lands ? face : heading + step;
    if (lands) this.stopSpin();
    let v = Math.max(this.speed - dv, Math.min(this.speed + dv, target)), d = v * run;
    this.landed = false;
    if (exit === 0) {
      if (!this.spinning && room <= ARRIVE && Math.abs(this.speed) <= dv) {
        d = (this.back ? -1 : 1) * Math.max(0, room);
        v = 0;
        this.landed = true;
      } else if (Math.abs(d) > room) {
        d = Math.sign(d) * Math.max(0, room);
        v = d / run;
      }
    }
    this.next = v;
    this.dist = d;
  }

  /** Slows to a stop at `a` along `heading`, not turning, by dt's worth, its move covering `run` s (see plan). */
  brake(heading: number, dt: number, a: number, run = dt): void {
    const dv = a * dt;
    this.turnTo = heading;
    this.next = this.speed > 0 ? Math.max(0, this.speed - dv) : Math.min(0, this.speed + dv);
    this.dist = this.next * run;
    this.landed = false;
    this.stopSpin();
  }

  /**
   * Backs straight up along `heading`, not turning (a three-point turn making room), at muleReverseSpeed of `top`,
   * easing in at `a` and coming to rest `room` m back, its move covering `run` s (see plan); with `forward`, pulls
   * straight ahead instead (no room behind). A turn on the spot under way ends.
   */
  backStraight(heading: number, dt: number, top: number, a: number, room: number, run = dt, forward = false): void {
    const was = this.back;
    this.back = !forward;
    this.stopSpin();
    this.plan(heading, forward ? heading : heading + Math.PI, dt, top, a, 0, room, 0, run);
    this.back = was;
    this.turnTo = heading;
  }

  /** Turns on the spot toward `want` at `rate` (lining up for a climb), landing on it exactly. */
  pivot(heading: number, want: number, dt: number, rate: number): void {
    const e = turn(want - heading), most = rate * dt;
    this.turnTo = Math.abs(e) <= most ? want : heading + Math.sign(e) * most;
    this.next = 0;
    this.dist = 0;
    this.landed = false;
  }

  /** The planned move without its turn: straight on along `heading`. */
  straightOn(heading: number): void {
    this.turnTo = heading;
    this.landed = false;
  }

  /** The planned turn without its move: on the spot to `to`, stopping. */
  onTheSpot(to: number): void {
    this.turnTo = to;
    this.next = 0;
    this.dist = 0;
    this.landed = false;
  }

  /** The planned move made, from heading `from`, over the dt it covered: its speed kept, each track's speed and run counted. */
  commit(from: number, dt: number): void {
    const half = (turn(this.turnTo - from) / dt) * (G.muleGauge / 2), v = this.dist / dt;
    this.speed = this.next;
    this.left = v - half;
    this.right = v + half;
    this.runL += this.left * dt;
    this.runR += this.right * dt;
  }

  /** A step it did not move in: the tracks stand; its speed is kept. */
  still(): void {
    this.left = 0;
    this.right = 0;
  }

  /** Stopped dead (falling, buried, blocked): no speed, the tracks stand. */
  halt(): void {
    this.speed = 0;
    this.back = false;
    this.stopSpin();
    this.left = 0;
    this.right = 0;
  }

  /** A turn on the spot ends (or is dropped): the next starts whichever way is nearer. */
  stopSpin(): void {
    this.spinning = false;
    this.spinSide = 0;
  }

  /** Both tracks run `ds` m over dt (along a climb's path). */
  roll(ds: number, dt: number): void {
    this.left = ds / dt;
    this.right = ds / dt;
    this.runL += ds;
    this.runR += ds;
  }
}
