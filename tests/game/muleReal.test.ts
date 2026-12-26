import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Mule } from '../../src/game/mule';
import type { PathGround } from '../../src/game/mulePath';

// The mule where a player really digs (mule path design, 2 and 3): beside the lander and the builder, in the ground a
// hand laser leaves, as seen in the browser on 2026-12-26.

const G = T.gear;
const DT = 1 / 60;
/** The natural surface's height, inside block 0 as on a real world. */
const SURF = 0.82;
type P = { x: number; y: number; z: number };
type Box = { x0: number; x1: number; z0: number; z1: number; top: number };

/**
 * A flat world of 1 m blocks, some dug out, with machines standing on it as boxes of any size: solid to the mule's
 * steering up to their top, and with the ground they stand over a wall to its planner (MuleGround's covers).
 */
class Site {
  private readonly dug = new Set<string>();
  private readonly solids: Box[] = [];
  private readonly covers: Box[] = [];
  /** Digs columns x0..x1 × z0..z1 from the surface block down `d` blocks. */
  box(x0: number, x1: number, z0: number, z1: number, d: number): this {
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let j = 0; j < d; j++) this.dug.add(`${x},${-j},${z}`);
    return this;
  }
  /** A machine over x0..x1 × z0..z1 (m), `h` m tall: solid, and a wall to the planner. */
  machine(x0: number, x1: number, z0: number, z1: number, h = 1.5): this {
    this.solids.push({ x0, x1, z0, z1, top: SURF + h });
    return this.cover(x0, x1, z0, z1);
  }
  /** Ground a machine stands over, a wall to the planner, that is not solid (between the lander's legs). */
  cover(x0: number, x1: number, z0: number, z1: number): this {
    this.covers.push({ x0, x1, z0, z1, top: SURF });
    return this;
  }
  private static inside(list: Box[], x: number, z: number): Box | null {
    for (const b of list) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return b;
    return null;
  }
  readonly solid = (x: number, y: number, z: number): number => {
    const b = Site.inside(this.solids, x, z);
    if (b && y >= SURF - 0.01 && y < b.top) return 1;
    return y < SURF && !this.dug.has(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`) ? 1 : -1;
  };
  readonly ground: PathGround = {
    height: (x, z) => {
      if (Site.inside(this.covers, x, z)) return Infinity;
      const ix = Math.floor(x), iz = Math.floor(z);
      for (let iy = 0; iy >= -12; iy--) if (!this.dug.has(`${ix},${iy},${iz}`)) return iy === 0 ? SURF : iy + 1;
      return -Infinity;
    },
  };
}

/** The base at a new landing, as stand=1 sets it down (moon-1001), about where you stand: the lander and the builder. */
const landing = (): Site => new Site()
  // The lander: the ground under it a wall to the planner from z −0.5, its legs and body solid from z −1, south of you.
  .cover(-1.5, 3, -5, -0.5)
  .machine(-1.5, 3, -5, -1, 2)
  // The builder, north of you.
  .machine(-0.25, 2.25, 2.3, 3.75, 1);

/** You walk along `pts` at 2.5 m/s (pausing `pause` s at each); your height is the ground's under you. */
function walker(w: Site, pts: readonly (readonly [number, number, number])[]) {
  const you: P = { x: pts[0][0], y: SURF, z: pts[0][1] };
  let i = 1, wait = pts[0][2];
  return {
    you,
    done: () => i >= pts.length && wait <= 0,
    step(dt: number) {
      if (wait > 0) wait -= dt;
      else if (i < pts.length) {
        const [tx, tz, p] = pts[i], dx = tx - you.x, dz = tz - you.z, d = Math.hypot(dx, dz), s = 2.5 * dt;
        if (d <= s) {
          you.x = tx;
          you.z = tz;
          i++;
          wait = p;
        } else {
          you.x += (dx / d) * s;
          you.z += (dz / d) * s;
        }
      }
      const g = w.ground.height(you.x, you.z);
      if (Number.isFinite(g)) you.y = g;
    },
  };
}

/**
 * Runs the mule after you: how long after you stopped it was last more than muleFollow + 1.5 m from you, and the time
 * it showed stuck.
 */
function follow(w: Site, m: Mule, pts: readonly (readonly [number, number, number])[], secs: number) {
  const walk = walker(w, pts);
  let stopped = NaN, last = NaN, stuck = 0, spin = 0;
  for (let t = 0; t < secs; t += DT) {
    walk.step(DT);
    m.step(DT, walk.you, w.solid, w.ground);
    if (walk.done() && Number.isNaN(stopped)) stopped = t;
    if (m.stuck) stuck += DT;
    if (m.tracks.spinning) spin += DT;
    if (Math.hypot(m.x - walk.you.x, m.z - walk.you.z) > G.muleFollow + 1.5) last = t;
  }
  return { reach: Number.isNaN(last) ? 0 : Math.max(0, last - stopped), stuck, spin, at: [m.x, m.z] };
}

describe('the mule where you really dig', () => {
  // A clock that stands still, so the time budget never cuts a step short and runs are deterministic.
  const realClock = Mule.clock;
  beforeEach(() => {
    Mule.clock = () => 0;
  });
  afterEach(() => {
    Mule.clock = realClock;
  });

  // Seen in the browser (2026-12-26): you dig a 3 × 3 pit beside the lander, the mule following you in between the lander
  // and the builder, where it cannot turn round; you cross the pit and walk on. Its route goes back past the builder: it
  // turned toward it, was refused, and crept forward on a back-off way into the corner by the pit, stuck for good
  // (in the browser 10 s or more, then never or 22 s to reach you). It reverses out to the waypoint instead.
  it('wedged between the lander, the builder and your pit, facing the pit, reverses out and follows you round', () => {
    const w = landing().box(-5, -3, -1, 1, 2).box(-2, -2, -1, 1, 1);
    const m = new Mule(3.6, SURF, 0.4);
    m.heading = (135 * Math.PI) / 180;
    const r = follow(w, m, [[-0.5, 0.5, 0], [-3.5, 0.5, 6], [-11.5, 0.5, 0]], 40);
    expect(r.stuck).toBe(0);
    // 11.8 s after you stop (round the builder, the pit in the way); before, it never came.
    expect(r.reach).toBeLessThanOrEqual(13);
  });

  // Seen in the browser (2026-12-26): you dig a stair of 2 m steps three deep with no room at its foot, go down it and
  // come back up and away. It followed you down the first step, where it can neither turn round nor climb back up
  // facing down (a 2 m step is short of a fresh climb's run-up), and waited there for good. It now never climbs down
  // where it could not come back up: it waits on top for you, and follows you once you are back up.
  it('never follows you down a stair it could not come back up, and follows you when you come back', () => {
    const w = new Site().box(-2, -1, 0, 2, 1).box(-4, -3, 0, 2, 2).box(-6, -5, 0, 2, 3);
    const m = new Mule(0.5, SURF, 0.8);
    m.heading = (93 * Math.PI) / 180;
    const walk = walker(w, [[-5.5, 1.5, 12], [-2.5, 1.5, 0], [0.5, 1.5, 0], [8.5, 1.5, 0]]);
    let stopped = NaN, last = NaN, waited = false, low = Infinity;
    for (let t = 0; t < 30; t += DT) {
      walk.step(DT);
      m.step(DT, walk.you, w.solid, w.ground);
      low = Math.min(low, m.y);
      // You down the stair: it waits on top, beside it, as near you as it can come.
      if (t > 10 && t < 12) waited ||= m.waiting;
      if (walk.done() && Number.isNaN(stopped)) stopped = t;
      if (Math.hypot(m.x - walk.you.x, m.z - walk.you.z) > G.muleFollow + 1.5) last = t;
    }
    expect(low).toBeGreaterThan(SURF - 0.1);
    expect(waited).toBe(true);
    expect(m.stuck).toBe(false);
    expect(Math.max(0, last - stopped)).toBeLessThanOrEqual(3);
  });

  // Review (2026-12-26): a deep stair you can leave must still be followed. Ten 2 m steps 3 wide, down into a room: the
  // way out is ten climbs back up, deeper than the trap check looked, and a check cut short there must not read "no".
  it('follows down a leavable 2 m stair of 10 steps', () => {
    const w = new Site();
    for (let s = 1; s <= 10; s++) w.box(-2 * s, -2 * s + 1, 0, 2, s);
    w.box(-28, -21, -3, 5, 10);
    const m = new Mule(1.5, SURF, 1.5);
    m.heading = Math.PI / 2;
    const walk = walker(w, [[0.5, 1.5, 0], [-24.5, 1.5, 0]]);
    let low = Infinity;
    for (let t = 0; t < 60; t += DT) {
      walk.step(DT);
      m.step(DT, walk.you, w.solid, w.ground);
      low = Math.min(low, m.y);
    }
    expect(low).toBeLessThan(-8);
    expect(m.stuck).toBe(false);
    expect(Math.hypot(m.x - walk.you.x, m.z - walk.you.z)).toBeLessThanOrEqual(G.muleFollow + 1.5);
  });

  // Review (2026-12-26), the last leg (3dd20a1): in the channel by the builder, facing along it, you go off round the
  // builder's far side. The route's last waypoint ends behind it where it cannot turn round: it reverses to it.
  it('reverses to a last waypoint behind it it cannot turn round to face, and comes to you', () => {
    const w = landing().box(-5, -3, -1, 1, 2).box(-2, -2, -1, 1, 1);
    const m = new Mule(1, SURF, 1.3);
    m.heading = Math.PI / 2;
    const r = follow(w, m, [[8.5, 5.5, 0]], 20);
    expect(r.stuck).toBe(0);
    expect(Math.hypot(r.at[0] - 8.5, r.at[1] - 5.5)).toBeLessThanOrEqual(G.muleFollow + 1.5);
  });

  // Review (2026-12-26): backed in between the lander's legs and the builder, reversing to a waypoint a short hop behind
  // it, every way back is blocked. It waited there for good; it now gives the reverse up and turns to the waypoint.
  it('with every way back to its waypoint blocked, turns to it instead of waiting', () => {
    const w = landing().box(-5, -3, -1, 1, 2).box(-2, -2, -1, 1, 1);
    const m = new Mule(1.5, SURF, 1.2);
    m.heading = Math.PI;
    const r = follow(w, m, [[-4.5, 0.5, 0]], 30);
    expect(r.stuck).toBe(0);
    expect(r.reach).toBeLessThanOrEqual(20);
  });
});
