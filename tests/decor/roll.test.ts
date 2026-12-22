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
  for (const [si, sk] of [[50, 50], [49, 50], [51, 50], [50, 49], [50, 51]]) for (const pass of [BIG, SMALL] as const) {
    const { data, ids } = f.liveSquare(si, sk, pass);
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
    // Pushed 6 cm clear, then from 1.2 m/s slowing at 0.3 × 3.8 = 1.14 m/s²: about 0.69 m on the flat.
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

  it('gathers speed down ground steeper than it holds on', () => {
    // Falling 0.6 m a metre along +x (31°): 3.8 × (0.714 sin θ − 0.3 cos θ) = 0.42 m/s² on the storm world.
    const slope = (x: number) => -0.6 * (x - 1000);
    const a = rollingRock(world(slope)), w = open(slope), roll = new Roller(), stopped: number[] = [];
    const px = a.x - a.r - T.onFoot.radius - 0.01;
    roll.nudge(a.f, w, px, slope(px), a.z, 1, 0, 1.2, 1 / 60);
    for (let i = 0; i < 60; i++) roll.step(a.f, w, 1 / 60, stopped);
    expect(roll.list.length).toBe(1);
    expect(Math.hypot(roll.list[0].vx, roll.list[0].vz)).toBeGreaterThan(1.5);
    a.f.locate(a.id);
    expect(a.f.arr[a.f.off + X] - a.x).toBeGreaterThan(1.2);
  });

  it('slows to a stop on gentle ground it holds on', () => {
    // 15°: 3.8 × (0.714 sin θ − 0.3 cos θ) = −0.40 m/s², so from 1.2 m/s about 1.8 m.
    const t = Math.tan((15 * Math.PI) / 180), slope = (x: number) => -t * (x - 1000);
    const a = rollingRock(world(slope)), w = open(slope), roll = new Roller(), stopped: number[] = [];
    const px = a.x - a.r - T.onFoot.radius - 0.01;
    roll.nudge(a.f, w, px, slope(px), a.z, 1, 0, 1.2, 1 / 60);
    for (let i = 0; i < 600 && roll.list.length; i++) roll.step(a.f, w, 1 / 60, stopped);
    expect(roll.list.length).toBe(0);
    a.f.locate(a.id);
    const moved = a.f.arr[a.f.off + X] - a.x;
    expect(moved).toBeGreaterThan(1.2);
    expect(moved).toBeLessThan(2.6);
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
    const { f, id, x, z, r } = rollingRock(), w = open();
    f.locate(id);
    const own = f.arr[f.off + H];
    let knee = -1;
    for (let si = 46; si <= 54 && knee < 0; si++) for (let sk = 46; sk <= 54 && knee < 0; sk++) {
      const { data, ids } = f.liveSquare(si, sk, BIG);
      for (let i = 0; i < ids.length; i++) if (ids[i] !== id && data[i * STRIDE + H] >= Math.max(T.decor.step, own)) { knee = ids[i]; break; }
    }
    expect(knee).toBeGreaterThanOrEqual(0);
    f.locate(knee);
    const reach = reachOf(f.arr, f.off), q = f.turnOf(knee);
    // The neighbour touches the rock's +x side, overlapping it by 5 cm.
    f.move(knee, x + r + reach - 0.05, z, q);
    expect(f.overlaps(x, z, r, id)).toBe(true);
    expect(rollRoom(f, w, id, x - 0.05, z, 0, x, z)).toBe(true);
    expect(rollRoom(f, w, id, x + 0.05, z, 0, x, z)).toBe(false);
    // Clear of it, a step that meets it is refused too.
    f.move(knee, x + r + reach + 0.1, z, q);
    expect(rollRoom(f, w, id, x + 0.05, z, 0, x, z)).toBe(true);
    expect(rollRoom(f, w, id, x + 0.3, z, 0, x, z)).toBe(false);
  });

  it('rolls over a piece lower than itself but not one as tall or taller (mountain decor design, 1)', () => {
    const { f, id, x, z, r } = rollingRock(), w = open();
    f.locate(id);
    const own = f.arr[f.off + H];
    let lower = -1, taller = -1;
    for (let si = 46; si <= 54; si++) for (let sk = 46; sk <= 54; sk++) for (const pass of [BIG, SMALL] as const) {
      const { data, ids } = f.liveSquare(si, sk, pass);
      for (let i = 0; i < ids.length; i++) {
        const h = data[i * STRIDE + H];
        if (ids[i] === id) continue;
        if (lower < 0 && h < own) lower = ids[i];
        else if (taller < 0 && h >= Math.max(T.decor.step, own)) taller = ids[i];
      }
    }
    expect(lower).toBeGreaterThanOrEqual(0);
    expect(taller).toBeGreaterThanOrEqual(0);
    const put = (n: number, ax: number) => {
      f.locate(n);
      const q = f.turnOf(n), reach = reachOf(f.arr, f.off);
      f.move(n, ax + r + reach + 0.1, z, q);
    };
    // The neighbour stands 10 cm clear of the rock's side; a 30 cm step towards it meets it.
    put(lower, x);
    expect(rollRoom(f, w, id, x + 0.3, z, 0, x, z)).toBe(true);
    f.move(lower, x + 100, z + 100, f.turnOf(lower));
    put(taller, x);
    expect(rollRoom(f, w, id, x + 0.3, z, 0, x, z)).toBe(false);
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

describe('a piece broken while it rolls', () => {
  it('is gone for good: not solid, not found, not breakable twice, and the roll ends', () => {
    const { f, id, x, z, r } = rollingRock(), w = open(), roll = new Roller(), stopped: number[] = [];
    roll.nudge(f, w, x - r - T.onFoot.radius - 0.01, 0, z, 1, 0, 1.2, 1 / 60);
    roll.step(f, w, 1 / 60, stopped);
    expect(f.isRolling(id)).toBe(true);
    f.locate(id);
    const bx = f.arr[f.off + X], bz = f.arr[f.off + Z], y = f.arr[f.off + 1] + 0.05;
    expect(f.breakGroup(id).length).toBeGreaterThan(0);
    expect(f.isRolling(id)).toBe(false);
    for (let i = 0; i < 5; i++) roll.step(f, w, 1 / 60, stopped);
    expect(roll.list.length).toBe(0);
    expect(f.near(bx, bz, 1, []).includes(id)).toBe(false);
    expect(f.solidAt(bx, y, bz)).toBe(false);
    expect(f.blast(bx, y, bz, 1, []).includes(id)).toBe(false);
    expect(f.breakGroup(id).length).toBe(0);
  });
});
