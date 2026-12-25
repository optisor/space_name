import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Mule } from '../../src/game/mule';
import { DOWN, PathPlanner, Route, UP, WALK, type PathGround } from '../../src/game/mulePath';

// The mule on mined ground (mule path design, 2 and 4): dug 1 m blocks in a flat natural surface, as a player leaves it.

const G = T.gear;
const DT = 1 / 60;
/** The natural surface's height, inside block 0 as on a real world. */
const SURF = 0.82;
type P = { x: number; y: number; z: number };

/** A flat world of 1 m blocks with some dug out, seen as the game's MuleGround sees it: each column's top block. */
class Mined {
  private readonly dug = new Set<string>();
  /** Columns built up above the surface (a machine, a cover, a wall): their top. */
  private readonly up = new Map<string, number>();
  /** Digs columns x0..x1 × z0..z1 from the surface block down `d` blocks. */
  box(x0: number, x1: number, z0: number, z1: number, d: number): this {
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let j = 0; j < d; j++) this.dug.add(`${x},${-j},${z}`);
    return this;
  }
  /** Builds columns x0..x1 × z0..z1 up to `top`. */
  raise(x0: number, x1: number, z0: number, z1: number, top: number): this {
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) this.up.set(`${x},${z}`, top);
    return this;
  }
  /** Digs a staircase down along −x from x = x0: n steps `tread` m long, `w` blocks either side of z = 0. */
  stairs(x0: number, tread: number, n: number, w = 1): this {
    for (let j = 1; j <= n; j++) this.box(x0 - j * tread, x0 - (j - 1) * tread - 1, -w, w, j);
    return this;
  }
  readonly solid = (x: number, y: number, z: number): number => {
    const top = this.up.get(`${Math.floor(x)},${Math.floor(z)}`);
    if (top !== undefined && y >= SURF) return y < top ? 1 : -1;
    return y < SURF && !this.dug.has(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`) ? 1 : -1;
  };
  readonly ground: PathGround = {
    height: (x, z) => {
      const ix = Math.floor(x), iz = Math.floor(z);
      const top = this.up.get(`${ix},${iz}`);
      if (top !== undefined) return top;
      for (let iy = 0; iy >= -12; iy--) if (!this.dug.has(`${ix},${iy},${iz}`)) return iy === 0 ? SURF : iy + 1;
      return -Infinity;
    },
  };
}

/** Single holes `d` deep dug at random (a fixed seed) in `share` of the blocks of x −14..−3, z −5..5. */
const holes = (share: number, d = 1): Mined => {
  const w = new Mined();
  let s = 12345;
  const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let x = -14; x <= -3; x++) for (let z = -5; z <= 5; z++) if (rnd() < share) w.box(x, x, z, z, d);
  return w;
};

/**
 * A mule 6.25 m east of the origin, facing west, follows you standing at (−20, 0.5) past the dug ground: when it is
 * first within 4.2 m of you, the time it spent turning on the spot, how low it went, and whether it was stuck.
 */
const crossing = (w: Mined, secs = 40) => {
  const m = new Mule(6.25, SURF, 0.25);
  m.heading = Math.PI / 2;
  const you = { x: -20, y: SURF, z: 0.5 };
  let at = NaN, spin = 0, low = Infinity, stuck = false;
  for (let t = 0; t < secs; t += DT) {
    m.step(DT, you, w.solid, w.ground);
    if (m.tracks.spinning) spin += DT;
    low = Math.min(low, m.y);
    stuck ||= m.stuck;
    if (Number.isNaN(at) && Math.hypot(m.x - you.x, m.z - you.z) <= G.muleFollow + 0.2) at = t;
  }
  return { at, spin, low, stuck };
};

describe('the mule on mined ground', () => {
  // A clock that stands still, so the time budget never cuts a step short and runs are deterministic.
  const realClock = Mule.clock;
  beforeEach(() => {
    Mule.clock = () => 0;
  });
  afterEach(() => {
    Mule.clock = realClock;
  });

  // Before the string-pulled routes: flat 5.6 s; the pit 19.1 s (9.3 s turning on the spot), the trench 14.9 s (2.9 s),
  // holes 15.1, 12.2 and 14.8 s (4.4, 2.5 and 4.1 s). After: the pit 6.5 s, the trench 8.6 s, holes 7.2, 8.7 and 7.9 s,
  // none turning on the spot.
  it('drives past a dug pit and a trench in long legs, hardly turning on the spot', () => {
    for (const [name, w, most] of [
      ['flat', new Mined(), 6],
      ['pit 4 × 4, 2 deep', new Mined().box(-6, -3, -2, 1, 2), 7.5],
      ['trench 1 × 14, 2 deep', new Mined().box(-5, -5, -7, 6, 2), 9.5],
    ] as const) {
      const r = crossing(w);
      expect(r.at, name).toBeLessThanOrEqual(most);
      expect(r.spin, name).toBeLessThanOrEqual(0.5);
      expect(r.stuck, name).toBe(false);
      expect(r.low, name).toBeGreaterThan(SURF - 0.1);
    }
  });

  it('crosses a field of single dug holes without zig-zagging round each one', () => {
    for (const [share, most] of [[0.1, 8.5], [0.25, 10], [0.4, 9]] as const) {
      const r = crossing(holes(share));
      expect(r.at, `${share}`).toBeLessThanOrEqual(most);
      expect(r.spin, `${share}`).toBeLessThanOrEqual(0.5);
      expect(r.low, `${share}`).toBeGreaterThan(SURF - 0.1);
      expect(r.stuck, `${share}`).toBe(false);
    }
  });

  it('with you down a pit, it says it is waiting where it rests high on the rim, never "following" far off', () => {
    // You 2.8 m down. In a 4 × 4 pit, standing by its near wall, its route reaches you (a rim cell within 4 m of you in
    // 3D) but it rests the follow distance across from you, 4.9 m off in 3D; in the middle of a 9 × 9 pit no route
    // reaches you.
    for (const [name, w, you, most] of [
      ['small pit', new Mined().box(-9, -6, -2, 1, 3), { x: -5.5, y: -2, z: -0.5 }, G.muleFollow + 2],
      // its near rim 4.5 m across from you and 3 m over you: 5.4 m off in 3D at best
      ['wide pit', new Mined().box(-12, -4, -5, 3, 3), { x: -7.5, y: -2, z: -0.5 }, 7],
    ] as const) {
      const m = new Mule(6.25, SURF, 0.25);
      for (let t = 0; t < 30; t += DT) m.step(DT, you, w.solid, w.ground);
      const d = Math.hypot(m.x - you.x, m.y - you.y, m.z - you.z);
      expect(m.y, name).toBeGreaterThan(SURF - 0.1);
      expect(m.stuck, name).toBe(false);
      // It waits on the rim, as near you as it can come: no cell within the follow distance has open ground to you.
      expect(d, name).toBeLessThan(most);
      expect(m.waiting, name).toBe(true);
      // You climb out and walk off 12 m along the top: it follows, and says so.
      const away = { x: 12, y: SURF, z: 0.5 };
      for (let t = 0; t < 15; t += DT) m.step(DT, away, w.solid, w.ground);
      expect(m.waiting, name).toBe(false);
      expect(Math.hypot(m.x - away.x, m.z - away.z), name).toBeLessThanOrEqual(G.muleFollow + 0.3);
    }
    // You down in a 1 m dip beside it, within muleFollow + muleRimWait in 3D: following, as before.
    const dip = new Mined().box(-1, 1, -1, 1, 1);
    const m = new Mule(4.25, SURF, 0.25);
    for (let t = 0; t < 10; t += DT) m.step(DT, { x: 0.5, y: SURF - 1, z: 0.5 }, dip.solid, dip.ground);
    expect(m.waiting).toBe(false);
  });

  it('drives off a rim it was left at, its centre where the planner\'s cells call the ground undrivable', () => {
    // Stairs going down 3 blocks into a 4 × 5 pit; the mule stands 0.25 m off two of its rims, where it waited for you
    // in the real game, and every cell round it is beside a drop. You are 9 m off along the top.
    const w = new Mined().box(-3, -3, -1, 1, 1).box(-4, -4, -1, 1, 2).box(-5, -5, -1, 1, 3).box(-9, -6, -2, 2, 3);
    const m = new Mule(-4.6, SURF, 2.25);
    const you = { x: 4.5, y: SURF, z: 0.5 };
    for (let t = 0; t < 15; t += DT) m.step(DT, you, w.solid, w.ground);
    expect(m.waiting).toBe(false);
    expect(m.y).toBeGreaterThan(SURF - 0.1);
    expect(Math.hypot(m.x - you.x, m.z - you.z)).toBeLessThanOrEqual(G.muleFollow + 0.3);
  });

  /**
   * A mule at `from` facing `heading` follows you at `you` (moved by `walk`, called every step with the time): when it is
   * first within `near` of you and still there 2 s on, the time it spent turning on the spot and reversing, and whether
   * it was ever stuck or waiting.
   */
  const chase = (w: Mined, from: P, heading: number, you: P, secs: number, opt: { near?: number; jets?: number; at?: (t: number, m: Mule) => void } = {}) => {
    const m = new Mule(from.x, from.y, from.z);
    m.heading = heading;
    if (opt.jets) m.jets.tier = opt.jets;
    let at = NaN, spin = 0, back = 0, stuck = false, waited = 0;
    const near = opt.near ?? G.muleFollow + 0.3;
    for (let t = 0; t < secs; t += DT) {
      opt.at?.(t, m);
      m.step(DT, you, w.solid, w.ground);
      if (m.tracks.spinning) spin += DT;
      if (m.tracks.speed < -1e-6) back += DT;
      stuck ||= m.stuck;
      if (m.waiting) waited += DT;
      const d = Math.hypot(m.x - you.x, m.y - you.y, m.z - you.z);
      if (Number.isNaN(at) && d <= near) at = t;
    }
    return { at, spin, back, stuck, waited, end: Math.hypot(m.x - you.x, m.y - you.y, m.z - you.z), waiting: m.waiting, m };
  };
  const floor = (d: number): number => (d === 0 ? SURF : 1 - d);
  const WEST = Math.PI / 2, EAST = -Math.PI / 2;

  // A stair run (mule path design, 3): four steps down along −x from x = −2, 3 wide, the last running on as a pit 6 m
  // long and 5 wide; from the top 8 m off, to you down in the pit, and back up.
  const run = (tread: number) => {
    const n = 4, bottom = -2 - n * tread;
    return { w: new Mined().stairs(-2, tread, n).box(bottom - 6, bottom - 1, -2, 2, n), bottom, n };
  };
  // Before stair runs (c8750f4) 2 m steps were not climbed at all (it waited at the top, or at the foot) and 3 m steps
  // took 13.7 s down and 16.3 s up. After: 2 m 13.3 s and 16.1 s, 3 m 13.7 s and 16.4 s.
  it('climbs a staircase of 2 m and 3 m steps one step after the next, down and up', () => {
    for (const [tread, down, up] of [[2, 14, 17.5], [3, 14.5, 17.5]] as const) {
      const { w, bottom, n } = run(tread);
      const d = chase(w, { x: 6.25, y: SURF, z: 0.25 }, WEST, { x: bottom - 4.5, y: floor(n), z: 0.5 }, 30);
      const u = chase(w, { x: bottom - 4.75, y: floor(n), z: 0.25 }, EAST, { x: 8.5, y: SURF, z: 0.5 }, 30);
      for (const [name, r, most] of [[`${tread} m down`, d, down], [`${tread} m up`, u, up]] as const) {
        expect(r.at, name).toBeLessThanOrEqual(most);
        expect(r.spin, name).toBeLessThanOrEqual(0.5);
        expect(r.stuck, name).toBe(false);
        expect(r.end, name).toBeLessThanOrEqual(G.muleFollow + 0.3);
      }
    }
  });

  it('waits, never stuck, at a staircase of 1 m steps: shorter than it is, no step to stand on', () => {
    const { w, bottom, n } = run(1);
    for (const r of [
      chase(w, { x: 6.25, y: SURF, z: 0.25 }, WEST, { x: bottom - 4.5, y: floor(n), z: 0.5 }, 30),
      chase(w, { x: bottom - 4.75, y: floor(n), z: 0.25 }, EAST, { x: 8.5, y: SURF, z: 0.5 }, 30),
    ]) {
      expect(r.stuck).toBe(false);
      expect(r.waiting).toBe(true);
      expect(r.spin).toBeLessThanOrEqual(2);
    }
  });

  // Not climbed before. After: 20 s down, 28.4 s up.
  it('climbs a staircase that turns a corner on a 4 × 4 landing, turning on the spot there', () => {
    // two 2 m steps down along −x, the landing, two 2 m steps down along −z, a pit
    const w = new Mined().box(-4, -3, -1, 1, 1).box(-6, -5, -1, 1, 2).box(-10, -7, -2, 1, 3)
      .box(-9, -7, -4, -3, 4).box(-9, -7, -6, -5, 5).box(-11, -5, -12, -7, 6);
    for (const [name, r, most, spin] of [
      ['down', chase(w, { x: 6.25, y: SURF, z: 0.25 }, WEST, { x: -8, y: floor(6), z: -11 }, 40), 21.5, 2],
      ['up', chase(w, { x: -7.75, y: floor(6), z: -9.75 }, 0, { x: 8.5, y: SURF, z: 0.5 }, 40), 30, 0.5],
    ] as const) {
      expect(r.at, name).toBeLessThanOrEqual(most);
      expect(r.spin, name).toBeLessThanOrEqual(spin);
      expect(r.stuck, name).toBe(false);
      expect(r.end, name).toBeLessThanOrEqual(G.muleFollow + 0.3);
    }
  });

  // Before: 15.7 s, 4.1 s turning on the spot, never reversing. After: 10.9 s, 1.8 s turning, 2.7 s backing up; 13.1 s
  // since it reverses to the next waypoint behind only within 1.5 m or where the route turns there (backTo).
  it('backs up from a hole dug just ahead of it as it drives, then goes round', () => {
    const w = new Mined();
    let dug = false;
    const r = chase(w, { x: 6.25, y: SURF, z: 0.25 }, WEST, { x: -20, y: SURF, z: 0.5 }, 20, {
      at: (t, m) => {
        if (dug || t < 2) return;
        dug = true;
        // 3 × 3, 2 deep, its middle 3.5 m ahead, as the session tells it
        const cx = Math.floor(m.x - Math.sin(m.heading) * 3.5), cz = Math.floor(m.z - Math.cos(m.heading) * 3.5);
        w.box(cx - 1, cx + 1, cz - 1, cz + 1, 2);
        const at = [];
        for (let x = cx - 1; x <= cx + 1; x++) for (let z = cz - 1; z <= cz + 1; z++) at.push({ x, z });
        m.groundChanged(at);
      },
    });
    expect(r.at).toBeLessThanOrEqual(13.5);
    expect(r.spin).toBeLessThanOrEqual(2.5);
    expect(r.back).toBeGreaterThan(0.5);
    expect(r.stuck).toBe(false);
  });

  // A hole dug ahead and another just behind it at once (its rim a metre past its tail): the way back is short. It backs
  // what room there is, then turns and goes round: 12.6 s (1.6 s turning) before the fallback to pulling forward from a
  // blocked reverse, 13.7 s (3.9 s) after.
  it('with a hole dug ahead and one behind it at once, pulls forward from the one behind and goes round', () => {
    const w = new Mined();
    let dug = false;
    const r = chase(w, { x: 6.25, y: SURF, z: 0.25 }, WEST, { x: -20, y: SURF, z: 0.5 }, 30, {
      at: (t, m) => {
        if (dug || t < 2) return;
        dug = true;
        const at = [];
        for (const ahead of [3.5, -2.2]) {
          const cx = Math.floor(m.x - Math.sin(m.heading) * ahead), cz = Math.floor(m.z - Math.cos(m.heading) * ahead);
          w.box(cx - 1, cx + 1, cz - 1, cz + 1, 2);
          for (let x = cx - 1; x <= cx + 1; x++) for (let z = cz - 1; z <= cz + 1; z++) at.push({ x, z });
        }
        m.groundChanged(at);
      },
    });
    expect(r.at).toBeLessThanOrEqual(15);
    expect(r.spin).toBeLessThanOrEqual(4.5);
    expect(r.stuck).toBe(false);
    expect(r.m.y).toBeGreaterThan(SURF - 0.1);
  });

  // trench 1 wide with a 1.5 m cover past its end: 7.9 s before, 8.0 s after. Across a 2-wide 1-deep trench: 10.4 s
  // both. Along a 2-wide trench to you: 12.4 s (5.5 s turning) before, 9.3 s (3.2 s) after.
  it('goes round a trench past a cover, across a 2-wide trench, and along one to you', () => {
    for (const [name, w, you, most, spin] of [
      ['trench and cover', new Mined().box(-5, -5, -7, 6, 2).raise(-9, -9, 5, 6, SURF + 1.5), { x: -14, y: SURF, z: 0.5 }, 8.5, 0.5],
      ['2-wide across', new Mined().box(-6, -5, -7, 6, 1), { x: -14, y: SURF, z: 0.5 }, 11, 2.5],
      ['2-wide along', new Mined().box(-24, -3, -1, 0, 1), { x: -18, y: floor(1), z: 0 }, 10, 3.5],
    ] as const) {
      const r = chase(w, { x: 6.25, y: SURF, z: 0.25 }, WEST, you, 20);
      expect(r.at, name).toBeLessThanOrEqual(most);
      expect(r.spin, name).toBeLessThanOrEqual(spin);
      expect(r.stuck, name).toBe(false);
    }
  });

  // A rough mined floor (one block dug, a third of its blocks a second): no landing among its holes, so it waits on the
  // rim near you. Within 4.6 m of you after 6.7 s, 1.1 s of it turning on the spot, before and after.
  it('comes to the rim of a rough mined floor near you, and waits there, never stuck', () => {
    const w = new Mined().box(-12, -3, -4, 3, 1);
    let s = 777;
    const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let x = -12; x <= -3; x++) for (let z = -4; z <= 3; z++) if (rnd() < 0.33) w.box(x, x, z, z, 2);
    const r = chase(w, { x: 6.25, y: SURF, z: 0.25 }, WEST, { x: -8.5, y: w.ground.height(-8.5, 0.5), z: 0.5 }, 30, { near: 4.6 });
    expect(r.at).toBeLessThanOrEqual(8.5);
    expect(r.spin).toBeLessThanOrEqual(1.5);
    expect(r.stuck).toBe(false);
    expect(r.waiting).toBe(true);
  });

  /**
   * You walk a course at `speed` (m/s) from 6 m along −x of the mule's start, resting at each point its seconds, as the
   * browser scenarios walk the player: how long after you stop at the last point it comes within 4.6 m of you in 3D,
   * whether it was ever stuck, and how long it said it was waiting.
   */
  const walked = (w: Mined, course: readonly (readonly [number, number, number])[], speed: number, from = 9.7) => {
    const m = new Mule(from, SURF, 0.3);
    const you = { x: 6.2, y: SURF, z: 0.3 };
    let i = 0, rest = 0, done = NaN, reach = NaN, stuck = false;
    for (let t = 0; t < 80; t += DT) {
      if (i < course.length) {
        const tx = course[i][0] + 0.5, tz = course[i][1] + 0.5, dx = tx - you.x, dz = tz - you.z, d = Math.hypot(dx, dz), go = speed * DT;
        if (d > go) {
          you.x += (dx / d) * go;
          you.z += (dz / d) * go;
        } else {
          you.x = tx;
          you.z = tz;
          rest += DT;
          if (rest >= course[i][2]) {
            i++;
            rest = 0;
            if (i === course.length) done = t;
          }
        }
        you.y = w.ground.height(you.x, you.z);
      }
      m.step(DT, you, w.solid, w.ground);
      stuck ||= m.stuck;
      if (!Number.isNaN(done) && Number.isNaN(reach) && Math.hypot(m.x - you.x, m.y - you.y, m.z - you.z) <= 4.6) reach = t - done;
    }
    return { reach, stuck };
  };

  // The browser's stairs scenario: three 2 m steps down a 3-wide stair into a 4 × 5 pit, you down in it 12 s and back
  // up past the top. On a step the footprint has no room to turn on the spot: before (9fd62b5) it turned toward you
  // on the step below the top and stuck there, never following you back up (and on the third step it found no way
  // back, a route back up being a turn round). After: it goes on down into the pit, turns there, and climbs back up,
  // 12.3 to 13.1 s after you stop. The corner stair likewise (it turned on its lowest step and stuck at one walking
  // speed): 16 to 19 s after.
  it('in a stair too narrow to turn in, goes on down to room to turn and climbs back up after you', () => {
    const stairs = new Mined().box(-4, -3, -1, 1, 1).box(-6, -5, -1, 1, 2).box(-8, -7, -1, 1, 3).box(-12, -9, -2, 2, 4);
    const corner = new Mined().box(-4, -3, -1, 1, 1).box(-6, -5, -1, 1, 2).box(-10, -7, -2, 1, 3)
      .box(-9, -7, -4, -3, 4).box(-9, -7, -6, -5, 5).box(-11, -5, -12, -7, 6);
    for (const speed of [2.2, 2.5, 2.8])
      for (const from of [9.7, 10]) {
        const a = walked(stairs, [[-1, 0, 0], [-11, 0, 12], [-1, 0, 4], [4, 0, 0]], speed, from);
        expect(a.reach, `stairs ${speed} ${from}`).toBeLessThanOrEqual(15);
        expect(a.stuck).toBe(false);
        const b = walked(corner, [[-1, 0, 0], [-8, 0, 0], [-8, -10, 14], [-8, 0, 4], [4, 0, 0]], speed, from);
        expect(b.reach, `corner ${speed} ${from}`).toBeLessThanOrEqual(21);
        expect(b.stuck).toBe(false);
      }
  });

  it('plans from a stair step it cannot turn on down to room to turn, and back up past where it stands', () => {
    const w = new Mined().box(-4, -3, -1, 1, 1).box(-6, -5, -1, 1, 2).box(-8, -7, -1, 1, 3).box(-12, -9, -2, 2, 4);
    const plan = (x: number, face: number) => {
      const p = new PathPlanner();
      p.start(x, 0.25, 4.5, SURF, 0.5, face);
      while (!p.work(w.ground, 1e5, () => true));
      return p.swap(new Route());
    };
    // On the lowest step facing down (−x, axis 1): a climb down, a turn in the pit, three climbs up.
    const r = plan(-7.25, 1);
    expect(r.reached).toBe(true);
    expect(r.locked).toBe(true);
    expect(Array.from(r.kind.subarray(0, r.length))).toEqual([DOWN, WALK, UP, UP, UP, UP, WALK]);
    // Facing up the stair (+x, axis 0) it simply climbs.
    const u = plan(-7.25, 0);
    expect(u.reached).toBe(true);
    expect(Array.from(u.kind.subarray(0, u.length)).filter((k) => k === DOWN)).toEqual([]);
  });

  it('on a smooth hillside, square along an axis at rest, still has room to turn: no narrow place', () => {
    // Rising 0.4 m a metre along x: half a metre within the 1.5 m its turn sweeps, but no step or wall.
    const hill: PathGround = { height: (x) => 0.4 * x };
    const p = new PathPlanner();
    p.start(0.25, 0.25, 0.5, 0, -10, 0);
    while (!p.work(hill, 1e5, () => true));
    const r = p.swap(new Route());
    expect(r.locked).toBe(false);
    expect(r.reached).toBe(true);
  });

  // You walking on past a 1-wide trench, bare and with a cover past its end (the browser's trench1, 16.9 s, has a
  // boulder there): before (9fd62b5), cells on the far side of the trench from you within muleFollow were goals, so it
  // drove to the trench's near rim, then backed from waypoint to waypoint round the trench end, its spin blocked by the
  // cover: bare 11.0 to 12.2 s, with the cover 15.3 to 15.8 s and stuck once in six. After: 6.0 to 6.8 s, 10.7 to 12.3 s.
  it('goes round a trench to you as you walk on past it, not to its near rim first', () => {
    for (const [name, w] of [['bare', new Mined().box(-5, -5, -7, 6, 2)], ['cover', new Mined().box(-5, -5, -7, 6, 2).raise(-11, -9, 5, 6, SURF + 1.5)]] as const)
      for (const speed of [2.2, 2.5, 2.8])
        for (const from of [9.7, 10]) {
          const r = walked(w, [[-1, 0, 0], [-14, 0, 0]], speed, from);
          expect(r.reach, `${name} ${speed} ${from}`).toBeLessThanOrEqual(name === 'bare' ? 7.5 : 12.5);
          expect(r.stuck).toBe(false);
        }
  });
});
