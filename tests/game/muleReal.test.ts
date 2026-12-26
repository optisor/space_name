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

/**
 * Whether the footprint at (x, z) facing `hd` overlaps a machine of landing() (the lander's legs, the builder): a place
 * the mule cannot be (its footprint's samples may miss a corner poking in between them), left out of the sweep.
 */
function inMachine(x: number, z: number, hd: number): boolean {
  const fx = -Math.sin(hd), fz = -Math.cos(hd), rx = Math.cos(hd), rz = -Math.sin(hd), L = G.muleLength / 2, W = G.muleWidth / 2;
  const rect = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [x + fx * a * L + rx * b * W, z + fz * a * L + rz * b * W]);
  for (const [x0, x1, z0, z1] of [[-1.5, 3, -5, -1], [-0.25, 2.25, 2.3, 3.75]]) {
    const box = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const apart = [[1, 0], [0, 1], [fx, fz], [rx, rz]].some(([ax, az]) => {
      const a = rect.map(([px, pz]) => px * ax + pz * az), b = box.map(([px, pz]) => px * ax + pz * az);
      return Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a);
    });
    if (!apart) return true;
  }
  return false;
}

/** The channel sweep's result for the mule started at (mx, mz) facing hd, you standing at (px, pz): 40 s. */
function channelRun(pit: boolean, mx: number, mz: number, hd: number, px: number, pz: number, jets = 0) {
  const w = landing();
  if (pit) w.box(-5, -3, -1, 1, 2).box(-2, -2, -1, 1, 1);
  const m = new Mule(mx, SURF, mz);
  m.heading = (hd * Math.PI) / 180;
  m.jets.tier = jets;
  const you = { x: px, y: w.ground.height(px, pz), z: pz };
  let last = 0, stuck = false;
  for (let t = 0; t < 40; t += DT) {
    m.step(DT, you, w.solid, w.ground);
    stuck ||= m.stuck;
    if (Math.hypot(m.x - px, m.z - pz) > G.muleFollow + 1.5) last = t;
  }
  const far = Math.hypot(m.x - px, m.z - pz) > G.muleFollow + 1.5;
  return { stuck, far, reach: far ? Infinity : last, said: m.stuck || m.waiting };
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

  // Found by the channel sweep (2026-12-26). Facing out of the channel east, you 11 m west: the way to you straight back
  // 7 m, it could not turn round, and would not reverse more than muleReverse: stuck for good. It reverses out.
  it('in the channel facing away from you, reverses the length of it rather than stay stuck', () => {
    const r = channelRun(false, 1.5, 1.25, 270, -9.5, 0.5);
    expect(r.stuck).toBe(false);
    expect(r.reach).toBeLessThanOrEqual(12);
  });

  // Found by the channel sweep: you a few metres behind it (its route's last leg is you), it crept away along a
  // back-off way at 0.15 m/s, "Mule stuck" for 25 s. It reverses toward you.
  it('in the channel with you just behind it, reverses toward you rather than creep away', () => {
    const r = channelRun(false, 2.5, 1.25, 90, 9.5, 0.5);
    expect(r.stuck).toBe(false);
    expect(r.reach).toBeLessThanOrEqual(10);
  });

  // Found by the channel sweep: planned from where it cannot turn (a locked start), its first waypoint behind it, it
  // ground round a few degrees a second for 10 s before it could turn. It reverses from the start.
  it('planned from where it cannot turn, reverses to a first waypoint behind it at once', () => {
    const r = channelRun(true, 0.5, 1.25, 90, 7.5, -6.5);
    expect(r.stuck).toBe(false);
    expect(r.reach).toBeLessThanOrEqual(10);
  });

  // Seen in the browser on a slow page (2026-12-26): stopped beside the lander's legs square along them, where it cannot
  // turn and the cells along them are too near the lander for the planner, it found no way off and said "Can't reach
  // you" for good, spinning, an empty route. It leaves the start any way when none lies along its axis.
  it('stopped square beside the lander\'s legs, finds a way off and follows you', () => {
    const w = landing();
    const m = new Mule(1.58, SURF, -0.06);
    m.heading = (89 * Math.PI) / 180;
    const r = follow(w, m, [[-0.5, 0.5, 0], [-10, 0.5, 0]], 20);
    expect(m.waiting).toBe(false);
    expect(r.stuck).toBe(0);
    expect(r.reach).toBeLessThanOrEqual(6);
  });

  // Review (2026-12-26): reversing the length of the channel toward you while you walk on. The reverse is kept as you
  // move (it was keyed to where you stood: it dropped, braked and began again every 0.5 m you walked).
  it('reversing out of the channel toward you as you walk on, keeps reversing without stopping', () => {
    const w = landing();
    const m = new Mule(1.5, SURF, 1.25);
    m.heading = (270 * Math.PI) / 180;
    const walk = walker(w, [[-4, 0.5, 0], [-16, 0.5, 0]]);
    let starts = 0, was = 0, backed = 0;
    for (let t = 0; t < 16; t += DT) {
      walk.step(DT);
      const x = m.x, z = m.z;
      m.step(DT, walk.you, w.solid, w.ground);
      const v = m.tracks.speed;
      if (v < 0 && was >= 0) starts++;
      if (v < 0) backed += Math.hypot(m.x - x, m.z - z);
      was = v;
    }
    // Out past the lander's legs (2.5 m and more) in one reverse, then round after you.
    expect(backed).toBeGreaterThan(2.5);
    expect(starts).toBeLessThanOrEqual(1);
    expect(m.stuck).toBe(false);
    expect(Math.hypot(m.x - walk.you.x, m.z - walk.you.z)).toBeLessThanOrEqual(G.muleFollow + 1.5);
  });

  // Review: a long reverse never takes it over a drop behind it. Your pit across the channel's west end, you beyond
  // it: it backs toward the pit and stops at its rim (or goes round), never down into it.
  it('reversing out of the channel toward a pit behind it, stops at the rim', () => {
    const w = landing().box(-3, -2, -1, 2, 2);
    const m = new Mule(1.5, SURF, 1.25);
    m.heading = (270 * Math.PI) / 180;
    let low = Infinity;
    for (let t = 0; t < 30; t += DT) {
      m.step(DT, { x: -9.5, y: SURF, z: 0.5 }, w.solid, w.ground);
      low = Math.min(low, m.y);
    }
    expect(low).toBeGreaterThan(SURF - 0.1);
  });

  // Review: on open ground a turn refused by a boulder beside it is no narrow place. It backs up or takes a side way as
  // before (df12678), and never reverses all the way to a waypoint behind it.
  it('on open ground, a boulder blocking its turn round, does not reverse the long way to you', () => {
    const w = new Site().machine(-1.7, -1.2, -1.3, -0.4, 1);
    const m = new Mule(0, SURF, 0);
    m.heading = Math.PI / 2;
    let run = 0, most = 0;
    for (let t = 0; t < 20; t += DT) {
      const x = m.x, z = m.z;
      m.step(DT, { x: 10, y: SURF, z: 0 }, w.solid, w.ground);
      run = m.tracks.speed < 0 ? run + Math.hypot(m.x - x, m.z - z) : 0;
      most = Math.max(most, run);
    }
    expect(most).toBeLessThanOrEqual(G.muleReverse);
    expect(Math.hypot(m.x - 10, m.z)).toBeLessThanOrEqual(G.muleFollow + 1.5);
  });

  // The channel by the lander and the builder, where you dig near your landing (2026-12-26): the mule started anywhere
  // in it (0.5 m apart, 8 headings), with and without your pit beside it, you standing at five places round the base.
  // Before: 48 runs of 1470 showed "Mule stuck" (24 for good), 69 took over 15 s. Causes: a waypoint (or you) behind it
  // where it could not turn round, more than muleReverse off, it never reversed to (crept away along a back-off way, or
  // ground round a few degrees a second); planned from where it could not turn, its route straight back it would not
  // take. One start nose in to the builder's corner, where its footprint's corners sweep the builder at every turn,
  // still says it is stuck: with jets it jumps out.
  it('started anywhere in the channel by the lander and the builder, comes to you', () => {
    const spots = [[-9.5, 0.5], [1, 8.5], [9.5, 0.5], [7.5, -6.5], [-6.5, 6.5]] as const;
    let n = 0, stuck = 0, far = 0, slow = 0, worst = 0;
    const bad: string[] = [];
    for (const pit of [false, true])
      for (let mx = 0; mx <= 3.5; mx += 0.5) for (let mz = -0.25; mz <= 1.75; mz += 0.5) for (let hd = 0; hd < 360; hd += 45) {
        // Only where it can stand: on drivable ground, its footprint clear (its own check, and no machine inside it).
        const probe = new Mule(mx, SURF, mz), w = landing();
        probe.heading = (hd * Math.PI) / 180;
        if (pit) w.box(-5, -3, -1, 1, 2).box(-2, -2, -1, 1, 1);
        if (!Number.isFinite(w.ground.height(mx, mz)) || !(probe as unknown as { passable(s: typeof w.solid, x: number, z: number, h: number): boolean }).passable(w.solid, mx, mz, probe.heading) || inMachine(mx, mz, probe.heading)) continue;
        for (const [px, pz] of spots) {
          const r = channelRun(pit, mx, mz, hd, px, pz);
          n++;
          if (r.stuck) stuck++;
          if (r.reach > 15) slow++;
          if (r.far) {
            far++;
            // Never reaching you, it says so; with jets it comes to you.
            const jet = channelRun(pit, mx, mz, hd, px, pz, 1);
            bad.push(`${pit} ${mx} ${mz} ${hd} → ${px} ${pz}: says ${r.said}, with jets far ${jet.far}`);
          } else worst = Math.max(worst, r.reach);
        }
      }
    // 2026-12-26: n 1470, stuck 1, far 1, slow 9 (reversing out only where it truly cannot turn: 6 when it reversed
    // after any refused turn, which changed following on open ground).
    expect(n).toBeGreaterThan(1400);
    expect(stuck).toBeLessThanOrEqual(1);
    expect(far).toBeLessThanOrEqual(1);
    expect(slow).toBeLessThanOrEqual(10);
    expect(worst).toBeLessThanOrEqual(30);
    if (bad.length) console.log('channel sweep: never came', bad);
    for (const b of bad) expect(b).toMatch(/says true, with jets far false$/);
  }, 120000);
});
