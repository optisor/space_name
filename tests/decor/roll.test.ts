import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DecorField } from '../../src/decor/field';
import { KIND, KINDS } from '../../src/decor/kinds';
import { Roller, rollRoom, rolls, type RollWorld } from '../../src/decor/roll';
import { BIG, SMALL, type DecorWorld } from '../../src/decor/scatter';
import { H, KIND_AT, R, STRIDE, X, Z, reachOf } from '../../src/decor/shape';
import { REGOLITH } from '../../src/geology/materials';
import { WORLD_LOOKS } from '../../src/render/presets';

const RL = T.decor.roll;
const world = (height: (x: number, z: number) => number = () => 0): DecorWorld => ({
  seed: 5, typeId: 'storm', size: 4000, style: WORLD_LOOKS.storm.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height, landforms: [], deposits: [], palette: [], pads: [],
});
const open = (height: (x: number, z: number) => number = () => 0, wall = Infinity): RollWorld => ({
  solid: (x, y, z) => (x >= wall ? 1 : y - height(x, z) < 0 ? 1 : -1), gravity: 3.8, body: null,
});

/** A field round (1010, 1010) and a rolling rock in it with open ground 5 m round it along +x. */
function rollingRock(w = world()): { f: DecorField; id: number; x: number; z: number; r: number } {
  const f = new DecorField(w);
  f.want(1010, 1010, 0);
  for (const pass of [BIG, SMALL] as const) {
    const { data, ids } = f.liveSquare(50, 50, pass);
    for (let i = 0; i < ids.length; i++) {
      const o = i * STRIDE;
      if (data[o + KIND_AT] !== KIND.rock || !rolls(f, ids[i])) continue;
      const x = data[o + X], z = data[o + Z];
      if (Array.from({ length: 21 }, (_, k) => k * 0.25).every((d) => !f.overlaps(x + d, z, data[o + R], ids[i]))) return { f, id: ids[i], x, z, r: data[o + R] };
    }
  }
  throw new Error('no rolling rock with room in the square');
}

describe('rolling (surface decor design, 4)', () => {
  it('rolls only rolling kinds from step to knee height', () => {
    const { f, id } = rollingRock();
    expect(rolls(f, id)).toBe(true);
    let notRolling = 0, tooTall = 0;
    for (let si = 46; si <= 54; si++) for (let sk = 46; sk <= 54; sk++) for (const pass of [BIG, SMALL] as const) {
      const { data, ids } = f.liveSquare(si, sk, pass);
      for (let i = 0; i < ids.length; i++) {
        const o = i * STRIDE, h = data[o + H], kind = KINDS[data[o + KIND_AT]];
        if (!kind.rolls) {
          expect(rolls(f, ids[i])).toBe(false);
          notRolling++;
        } else if (h > T.decor.knee) {
          expect(rolls(f, ids[i])).toBe(false);
          tooTall++;
        }
      }
    }
    expect(notRolling).toBeGreaterThan(0);
    expect(tooTall).toBeGreaterThan(0);
  });

  it('pushes a rock ahead of a walker and lets it roll to a stop on the flat', () => {
    const { f, id, x, z, r } = rollingRock(), w = open(), roll = new Roller(), stopped: number[] = [];
    const px = x - r - T.onFoot.radius - 0.01;
    roll.nudge(f, w, px, 0, z, 1, 0, 1.2, 1 / 60);
    expect(roll.list.map((l) => l.id)).toEqual([id]);
    for (let t = 0; t < RL.time + 1 && roll.list.length; t += 1 / 60) roll.step(f, w, 1 / 60, stopped);
    f.locate(id);
    const moved = f.arr[f.off + X] - x;
    // Pushed 6 cm clear, then from 1.2 m/s slowing at 1.2 m/s²: about 0.66 m on the flat.
    expect(moved).toBeGreaterThan(0.45);
    expect(moved).toBeLessThan(0.85);
    expect(f.state.moved.has(id)).toBe(true);
  });

  it('tells the renderer each step and everyone else once, when it stops', () => {
    const { f, id, x, z, r } = rollingRock(), w = open(), roll = new Roller(), stopped: number[] = [];
    const changes: number[][] = [], steps: number[] = [];
    f.onChange = (x0, z0, x1, z1) => changes.push([x0, z0, x1, z1]);
    f.onRoll = (rid) => steps.push(rid);
    const rev = f.state.revision;
    roll.nudge(f, w, x - r - T.onFoot.radius - 0.01, 0, z, 1, 0, 1.2, 1 / 60);
    let frames = 0;
    for (; frames < 400 && roll.list.length; frames++) {
      roll.step(f, w, 1 / 60, stopped);
      if (roll.list.length) expect(changes).toEqual([]);
    }
    expect(stopped).toEqual([id]);
    expect(steps.length).toBeGreaterThan(10);
    expect(steps.every((s) => s === id)).toBe(true);
    // One change: from where it began to where it stopped; the saved state counts one change.
    expect(changes.length).toBe(1);
    f.locate(id);
    const [x0, , x1] = changes[0];
    expect(x0).toBeLessThanOrEqual(x - r + 1e-4);
    expect(x1).toBeGreaterThanOrEqual(f.arr[f.off + X] + r - 1e-3);
    expect(f.state.revision).toBe(rev + 1);
  });

  it('runs on down a steep slope of a heavy world', () => {
    // Falling 0.6 m a metre along +x: 3.8 × 0.6 × 0.6 = 1.37 m/s² downhill, more than its slowing.
    const slope = (x: number) => -0.6 * (x - 1000);
    const a = rollingRock(world(slope)), w = open(slope), roll = new Roller(), stopped: number[] = [];
    const px = a.x - a.r - T.onFoot.radius - 0.01;
    roll.nudge(a.f, w, px, slope(px), a.z, 1, 0, 1.2, 1 / 60);
    for (let t = 0; t < RL.time + 1 && roll.list.length; t += 1 / 60) roll.step(a.f, w, 1 / 60, stopped);
    a.f.locate(a.id);
    expect(a.f.arr[a.f.off + X] - a.x).toBeGreaterThan(1);
  });

  it('pushes a rock from the ground uphill of it even when the feet are above its top', () => {
    const slope = (x: number) => -1.5 * (x - 1000);
    const a = rollingRock(world(slope)), w = open(slope), roll = new Roller();
    a.f.locate(a.id);
    const top = slope(a.x) + a.f.arr[a.f.off + H], px = a.x - a.r - T.onFoot.radius + 0.02;
    expect(slope(px)).toBeGreaterThanOrEqual(top - 0.1);
    roll.nudge(a.f, w, px, slope(px), a.z, 1, 0, 1.2, 1 / 60);
    expect(roll.list.map((l) => l.id)).toEqual([a.id]);
  });

  it('does not push a rock the walker stands on top of', () => {
    const { f, x, z, id } = rollingRock(), roll = new Roller();
    f.locate(id);
    roll.nudge(f, open(), x - 0.1, f.arr[f.off + H], z, 1, 0, 1.2, 1 / 60);
    expect(roll.list).toEqual([]);
  });

  it('lets a rock that touches a neighbour be pushed away from it, never into one', () => {
    const f = new DecorField(world()), w = open();
    f.want(1010, 1010, 0);
    let away = 0, into = 0;
    for (let si = 46; si <= 54 && !(away && into); si++) for (let sk = 46; sk <= 54 && !(away && into); sk++) for (const pass of [BIG, SMALL] as const) {
      const { data, ids } = f.liveSquare(si, sk, pass);
      for (let i = 0; i < ids.length; i++) {
        const o = i * STRIDE, id = ids[i], x = data[o + X], z = data[o + Z], r = data[o + R];
        if (data[o + KIND_AT] !== KIND.rock || !rolls(f, id)) continue;
        const near = f.near(x, z, r, []).filter((n) => n !== id);
        if (!near.length) continue;
        f.locate(near[0]);
        const nx = f.arr[f.off + X], nz = f.arr[f.off + Z], d = Math.hypot(x - nx, z - nz) || 1, ux = (x - nx) / d, uz = (z - nz) / d;
        // Touching: a step straight away from the neighbour is free of it, and a step straight at it is not.
        if (!f.overlaps(x, z, r, id) || near.length > 1) continue;
        expect(f.overlapsCloser(x, z, x + ux * 0.05, z + uz * 0.05, r, id)).toBe(false);
        expect(f.overlapsCloser(x, z, x - ux * 0.05, z - uz * 0.05, r, id)).toBe(true);
        expect(rollRoom(f, w, id, x + ux * 0.05, z + uz * 0.05, 0, x, z)).toBe(true);
        expect(rollRoom(f, w, id, x - ux * 0.05, z - uz * 0.05, 0, x, z)).toBe(false);
        away++;
      }
    }
    expect(away).toBeGreaterThan(0);
    // A rock clear of its neighbour may not roll into it.
    const { f: g, id, x, z, r } = rollingRock();
    expect(g.overlaps(x, z, r, id)).toBe(false);
    g.locate(id);
    const h = g.arr[g.off + H];
    expect(h).toBeGreaterThan(0);
    const blocker = g.near(x, z, 6, []).find((n) => n !== id);
    if (blocker !== undefined) {
      g.locate(blocker);
      const bx = g.arr[g.off + X], bz = g.arr[g.off + Z], d = Math.hypot(bx - x, bz - z);
      const reach = reachOf(g.arr, g.off), gap = d - r - reach;
      if (gap > 0.02) {
        const k = (gap - 0.01) / d;
        expect(rollRoom(g, open(), id, x + (bx - x) * k, z + (bz - z) * k, 0, x, z)).toBe(true);
        expect(rollRoom(g, open(), id, x + (bx - x) * (gap + 0.05) / d, z + (bz - z) * (gap + 0.05) / d, 0, x, z)).toBe(false);
        into++;
      }
    }
    expect(into).toBeGreaterThan(0);
  });

  it('never rolls into something solid: it stops at a wall', () => {
    const { f, id, x, z, r } = rollingRock(), w = open(() => 0, x + r + 0.1), roll = new Roller(), stopped: number[] = [];
    roll.nudge(f, w, x - r - T.onFoot.radius - 0.01, 0, z, 1, 0, 3, 1 / 60);
    for (let t = 0; t < RL.time + 1 && roll.list.length; t += 1 / 60) roll.step(f, w, 1 / 60, stopped);
    f.locate(id);
    expect(f.arr[f.off + X] + r * 0.95).toBeLessThan(x + r + 0.1);
  });

  it('leaves a rock with no room where it was', () => {
    const { f, id, x, z, r } = rollingRock(), w = open(() => 0, x + r * 0.95 + 0.005), roll = new Roller();
    roll.nudge(f, w, x - r - T.onFoot.radius - 0.01, 0, z, 1, 0, 1.2, 1 / 60);
    expect(roll.list).toEqual([]);
    f.locate(id);
    expect(f.arr[f.off + X]).toBe(x);
  });

  it('keeps its turn a unit quaternion', () => {
    const { f, id, x, z, r } = rollingRock(), w = open(), roll = new Roller(), stopped: number[] = [];
    roll.nudge(f, w, x - r - T.onFoot.radius - 0.01, 0, z, 1, 0, 1.2, 1 / 60);
    for (let i = 0; i < 20; i++) roll.step(f, w, 1 / 60, stopped);
    const q = f.turnOf(id);
    expect(Math.hypot(...q)).toBeCloseTo(1, 6);
  });
});
