import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Mule } from '../../src/game/mule';
import type { PathGround } from '../../src/game/mulePath';

// The mule on mined ground (mule path design, 2 and 4): dug 1 m blocks in a flat natural surface, as a player leaves it.

const G = T.gear;
const DT = 1 / 60;
/** The natural surface's height, inside block 0 as on a real world. */
const SURF = 0.82;
type P = { x: number; y: number; z: number };

/** A flat world of 1 m blocks with some dug out, seen as the game's MuleGround sees it: each column's top block. */
class Mined {
  private readonly dug = new Set<string>();
  /** Digs columns x0..x1 × z0..z1 from the surface block down `d` blocks. */
  box(x0: number, x1: number, z0: number, z1: number, d: number): this {
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let j = 0; j < d; j++) this.dug.add(`${x},${-j},${z}`);
    return this;
  }
  readonly solid = (x: number, y: number, z: number): number =>
    y < SURF && !this.dug.has(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`) ? 1 : -1;
  readonly ground: PathGround = {
    height: (x, z) => {
      const ix = Math.floor(x), iz = Math.floor(z);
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
    for (const [name, w, you] of [
      ['small pit', new Mined().box(-9, -6, -2, 1, 3), { x: -5.5, y: -2, z: -0.5 }],
      ['wide pit', new Mined().box(-12, -4, -5, 3, 3), { x: -7.5, y: -2, z: -0.5 }],
    ] as const) {
      const m = new Mule(6.25, SURF, 0.25);
      for (let t = 0; t < 30; t += DT) m.step(DT, you, w.solid, w.ground);
      const d = Math.hypot(m.x - you.x, m.y - you.y, m.z - you.z);
      expect(m.y, name).toBeGreaterThan(SURF - 0.1);
      expect(m.stuck, name).toBe(false);
      expect(d, name).toBeGreaterThan(G.muleFollow + G.muleRimWait);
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
});
