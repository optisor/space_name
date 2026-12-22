import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DecorField } from '../../src/decor/field';
import { KIND, KINDS } from '../../src/decor/kinds';
import { Roller, rollRoom, rolls, type RollWorld } from '../../src/decor/roll';
import { BIG, SMALL, type DecorWorld } from '../../src/decor/scatter';
import { H, KIND_AT, LIFT, R, STRIDE, X, Y, Z, reachOf } from '../../src/decor/shape';
import { DecorState } from '../../src/decor/state';
import { REGOLITH, SANDSTONE } from '../../src/geology/materials';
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

  it('is pushed by a walker on the ground walking down a 35° slope into it, not by one in the air over its top', () => {
    const slope = (x: number) => -0.7 * (x - 1000);
    const a = rollingRock(world(slope)), w = open(slope), px = a.x - a.r - T.onFoot.radius + 0.01;
    a.f.locate(a.id);
    const top = slope(a.x) + a.f.arr[a.f.off + H];
    // On the ground uphill of it the feet are about at its top (0.7 × its reach plus the walker's).
    const grounded = new Roller();
    grounded.nudge(a.f, w, px, slope(px), a.z, 1, 0, 1.2, 1 / 60);
    expect(grounded.list.map((l) => l.id)).toEqual([a.id]);
    const b = rollingRock(world(slope)), flying = new Roller();
    flying.nudge(b.f, w, px, Math.max(top, slope(px) + 0.8), b.z, 1, 0, 1.2, 1 / 60);
    expect(flying.list).toEqual([]);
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

describe('the rolling cap (mountain decor design, 1)', () => {
  it('lets the rock near the walker roll when the list is full of far rolls, and settles the farthest', () => {
    const t = rollingRock(), { f, id, x, z, r } = t, w = open(), roll = new Roller();
    // Kick RL.max rolling rocks one by one, each from a walker standing just behind it, all well clear of the target.
    for (let si = 46; si <= 54 && roll.list.length < RL.max; si++) for (let sk = 46; sk <= 54 && roll.list.length < RL.max; sk++) for (const pass of [BIG, SMALL] as const) {
      const { data, ids } = f.liveSquare(si, sk, pass);
      for (let i = 0; i < ids.length && roll.list.length < RL.max; i++) {
        const o = i * STRIDE, cx = data[o + X], cz = data[o + Z];
        if (ids[i] === id || Math.hypot(cx - x, cz - z) < 12 || !rolls(f, ids[i])) continue;
        roll.nudge(f, w, cx - data[o + R] - T.onFoot.radius - 0.01, 0, cz, 1, 0, 1.2, 1 / 60);
      }
    }
    expect(roll.list.length).toBe(RL.max);
    const far = roll.list.map((l) => l.id);
    const px = x - r - T.onFoot.radius - 0.01;
    let worst = -1, farthest = 0;
    for (const lid of far) {
      f.locate(lid);
      const d = Math.hypot(f.arr[f.off + X] - px, f.arr[f.off + Z] - z);
      if (d > farthest) { farthest = d; worst = lid; }
    }
    roll.nudge(f, w, px, 0, z, 1, 0, 1.2, 1 / 60);
    expect(roll.list.length).toBe(RL.max);
    expect(roll.list.some((l) => l.id === id)).toBe(true);
    expect(f.isRolling(id)).toBe(true);
    expect(roll.list.some((l) => l.id === worst)).toBe(false);
    expect(f.isRolling(worst)).toBe(false);
    // Every other far roll goes on.
    for (const lid of far) if (lid !== worst) expect(roll.list.some((l) => l.id === lid)).toBe(true);
  });

  it('rolls up to 24 at once, and the scene keeps its own cap of 8 far meshes', () => {
    expect(RL.max).toBe(24);
    expect((RL as { mesh?: number }).mesh).toBe(8);
  });
});

describe('a rolling rock and the walker', () => {
  it('stops at its radius and the walker\'s from the walker, never inside, and the walker does not move', () => {
    const slope = (x: number) => -0.7 * (x - 1000);
    const c = downhillRock(), body = { x: c.x + 20, y: fall(c.x + 20), z: c.z };
    const w: RollWorld = { ...open(fall), body };
    kickDown(c, w);
    c.f.locate(c.id);
    const d = Math.hypot(c.f.arr[c.f.off + X] - body.x, c.f.arr[c.f.off + Z] - body.z);
    expect(d).toBeGreaterThanOrEqual(c.r + T.onFoot.radius - 1e-6);
    expect(d).toBeLessThan(c.r + T.onFoot.radius + 0.06);
    expect(body).toEqual({ x: c.x + 20, y: slope(c.x + 20), z: c.z });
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

/** A 35° slope falling along +x from x 1000 to 1150, then flat at −105 m. */
const fall = (x: number) => -0.7 * (Math.min(1150, x) - 1000);
/** The slope's world, a landing area keeping it bare from about x 1018 to 1420 near z 1010 (no decor in the way down). */
const mountain = (): DecorWorld => ({ ...world(fall), pads: [{ x: 1222, z: 1010, radius: 200 }] });

/** A rolling rock just uphill of the bare ground, with nothing as tall as it (no piece, no wreck) in its way to x 1200. */
function downhillRock(): { f: DecorField; id: number; x: number; z: number; r: number; h: number } {
  const f = new DecorField(mountain()), seen: number[] = [], cands: { id: number; x: number; z: number; r: number; h: number }[] = [];
  f.want(1010, 1010, 0);
  for (let si = 49; si <= 51; si++) for (let sk = 49; sk <= 51; sk++) for (const pass of [BIG, SMALL] as const) {
    const { data, ids } = f.liveSquare(si, sk, pass);
    for (let i = 0; i < ids.length; i++) {
      const o = i * STRIDE;
      if (Math.abs(data[o + Z] - 1010) > 20 || !rolls(f, ids[i])) continue;
      cands.push({ id: ids[i], x: data[o + X], z: data[o + Z], r: data[o + R], h: data[o + H] });
    }
  }
  cands.sort((a, b) => b.x - a.x);
  const clear = (c: (typeof cands)[number]): boolean => {
    for (let px = c.x; px <= 1200; px += 0.25) for (const n of f.near(px, c.z, c.r, seen)) {
      if (n === c.id) continue;
      f.locate(n);
      if (f.arr[f.off + H] >= Math.max(T.decor.step, c.h)) return false;
    }
    return true;
  };
  const c = cands.find(clear);
  if (!c) throw new Error('no rolling rock with a clear way down');
  return { f, ...c };
}

/** Kicks it down the slope and runs the roll (and the field's building) until it stops, two minutes at most. */
function kickDown(c: ReturnType<typeof downhillRock>, w: RollWorld): Roller {
  const roll = new Roller(), stopped: number[] = [], px = c.x - c.r - T.onFoot.radius - 0.01;
  roll.nudge(c.f, w, px, fall(px), c.z, 1, 0, 1.2, 1 / 60);
  expect(roll.list.length).toBe(1);
  for (let i = 0; i < 60 * 120 && roll.list.length; i++) {
    roll.step(c.f, w, 1 / 60, stopped);
    c.f.work(50);
  }
  return roll;
}

describe('a long roll (mountain decor design, 1)', () => {
  it('rolls all the way down a long steep slope and stops where the ground levels out, on the ground', () => {
    const c = downhillRock(), changes: number[][] = [];
    c.f.onChange = (x0, z0, x1, z1) => changes.push([x0, z0, x1, z1]);
    const roll = kickDown(c, open(fall));
    expect(roll.list.length).toBe(0);
    c.f.locate(c.id);
    const x = c.f.arr[c.f.off + X], y = c.f.arr[c.f.off + Y], z = c.f.arr[c.f.off + Z];
    // Down 150 m of slope at up to 8 m/s, then 8² / (2 × 1.14) = 28 m on the flat.
    expect(x).toBeGreaterThan(1160);
    expect(x).toBeLessThan(1200);
    expect(z).toBeCloseTo(c.z, 3);
    expect(y).toBeCloseTo(-105, 3);
    expect(c.f.solidAt(x, y + 0.05, z)).toBe(true);
    expect(c.f.near(c.x, c.z, 0.01, []).includes(c.id)).toBe(false);
    // Two changes, each round one end of the roll, not the box between.
    expect(changes.length).toBe(2);
    for (const [x0, , x1] of changes) expect(x1 - x0).toBeLessThan(2);
  });

  it('rolls on past the edge of the loaded ground on the planet\'s own height, and rests on it', () => {
    const c = downhillRock();
    // Below x 1100 the ground is not loaded (NaN): never dug there, so the planet's height is its ground.
    const w: RollWorld = { solid: (x, y) => (x > 1100 ? NaN : y - fall(x) < 0 ? 1 : -1), gravity: 3.8, body: null };
    const roll = kickDown(c, w);
    expect(roll.list.length).toBe(0);
    c.f.locate(c.id);
    const x = c.f.arr[c.f.off + X], y = c.f.arr[c.f.off + Y], z = c.f.arr[c.f.off + Z];
    expect(x).toBeGreaterThan(1160);
    expect(x).toBeLessThan(1200);
    expect(y).toBeCloseTo(-105, 3);
    expect(c.f.solidAt(x, y + 0.05, z)).toBe(true);
  });

  it('rolls on over loaded ground standing up to 25 cm above the planet\'s height, as the loaded terrain does where a steep slope bends', () => {
    const c = downhillRock();
    // The loaded ground's surface wanders round the planet's height: here bumps 25 cm over it every few metres.
    const bump = (x: number, z: number) => 0.25 * Math.max(0, Math.sin(x * 2.1) * Math.sin(z * 1.7));
    const w: RollWorld = { solid: (x, y, z) => (y - fall(x) - bump(x, z) < 0 ? 1 : -1), gravity: 3.8, body: null };
    const roll = kickDown(c, w);
    expect(roll.list.length).toBe(0);
    c.f.locate(c.id);
    expect(c.f.arr[c.f.off + X]).toBeGreaterThan(1150);
  });

  it('stops against a placed block on unloaded ground', () => {
    const c = downhillRock();
    // A block (solid 1) standing on the unloaded ground at x 1130.
    const w: RollWorld = {
      solid: (x, y) => (x >= 1130 && x < 1131 && y < fall(x) + 2 ? 1 : x > 1100 ? NaN : y - fall(x) < 0 ? 1 : -1), gravity: 3.8, body: null,
    };
    kickDown(c, w);
    c.f.locate(c.id);
    const x = c.f.arr[c.f.off + X];
    expect(x + c.r * 0.95).toBeLessThanOrEqual(1130 + 1e-3);
    expect(x + c.r * 0.95).toBeGreaterThan(1129.9);
  });

  it('rolls round a piece as tall as itself and over a lower one, moving neither', () => {
    const c = downhillRock();
    let low = -1, tall = -1;
    for (let si = 49; si <= 51; si++) for (let sk = 49; sk <= 51; sk++) for (const pass of [BIG, SMALL] as const) {
      const { data, ids } = c.f.liveSquare(si, sk, pass);
      for (let i = 0; i < ids.length; i++) {
        const h = data[i * STRIDE + H];
        if (ids[i] === c.id) continue;
        if (low < 0 && h < c.h) low = ids[i];
        else if (tall < 0 && h >= Math.max(T.decor.step, c.h) && h < 1.4 * c.h) tall = ids[i];
      }
    }
    expect(low).toBeGreaterThanOrEqual(0);
    expect(tall).toBeGreaterThanOrEqual(0);
    c.f.move(low, 1060, c.z, c.f.turnOf(low));
    c.f.move(tall, 1100, c.z, c.f.turnOf(tall));
    kickDown(c, open(fall));
    c.f.locate(c.id);
    expect(c.f.arr[c.f.off + X]).toBeGreaterThan(1150);
    expect(c.f.state.moved.get(low)).toMatchObject({ x: 1060, z: c.z });
    expect(c.f.state.moved.get(tall)).toMatchObject({ x: 1100, z: c.z });
  });
});

describe('a long roll across squares (mountain decor design, 1)', () => {
  it('is saved where it stopped: a reload has it there, on the ground, and nowhere along its way or at home', () => {
    const c = downhillRock();
    kickDown(c, open(fall));
    c.f.locate(c.id);
    const x = c.f.arr[c.f.off + X], z = c.f.arr[c.f.off + Z];
    expect(Math.floor(x / T.decor.square)).toBeGreaterThan(Math.floor(c.x / T.decor.square) + 5);
    const again = new DecorField(mountain(), DecorState.fromJSON(JSON.parse(JSON.stringify(c.f.state))));
    again.want(c.x, c.z, 0);
    again.want(x, z, 0);
    expect(again.locate(c.id)).toBe(true);
    expect(again.arr[again.off + X]).toBeCloseTo(x, 3);
    expect(again.arr[again.off + Y]).toBeCloseTo(fall(x), 3);
    expect(again.near(x, z, 0.01, []).includes(c.id)).toBe(true);
    expect(again.solidAt(x, again.arr[again.off + Y] + 0.05, z)).toBe(true);
    expect(again.near(c.x, c.z, 0.01, []).includes(c.id)).toBe(false);
    expect(again.near(1100, c.z, 2, []).includes(c.id)).toBe(false);
    const si = Math.floor(c.x / T.decor.square), sk = Math.floor(c.z / T.decor.square);
    for (const pass of [BIG, SMALL] as const) expect(Array.from(again.liveSquare(si, sk, pass).ids).includes(c.id)).toBe(false);
  });

  it('keeps a rolling and a rested piece solid however few squares are kept', () => {
    const G = T.decor.game as { keep: number }, keep = G.keep;
    G.keep = 4;
    try {
      const c = downhillRock(), roll = kickDown(c, open(fall));
      expect(roll.list.length).toBe(0);
      c.f.locate(c.id);
      const x = c.f.arr[c.f.off + X], y = c.f.arr[c.f.off + Y], z = c.f.arr[c.f.off + Z];
      expect(x).toBeGreaterThan(1160);
      // The squares round it dropped for others far off: it stays where it is, solid, and nowhere else.
      for (let k = 0; k < 3; k++) {
        c.f.want(3000 + k * 200, 3000, 0);
        c.f.work(1000);
      }
      expect(c.f.indexedAt(x, z)).toBe(false);
      expect(c.f.near(x, z, 0.01, []).includes(c.id)).toBe(true);
      expect(c.f.solidAt(x, y + 0.05, z)).toBe(true);
      expect(c.f.near(c.x, c.z, 0.01, []).includes(c.id)).toBe(false);
    } finally {
      G.keep = keep;
    }
  });
});

/** A 37° slope falling along +x from x 1000 to 1150, then flat. */
const steep = (x: number) => -0.754 * (Math.min(1150, x) - 1000);

/** A rolling rock on the bare 37° slope, and pieces from the squares round it whose height is within [lo, hi) × its own. */
function steepRock(lo: number, hi: number): { c: ReturnType<typeof downhillRock>; others: number[] } {
  const f = new DecorField({ ...world(steep), pads: [{ x: 1222, z: 1010, radius: 200 }] });
  f.want(1010, 1010, 0);
  let c: ReturnType<typeof downhillRock> | null = null;
  const all: { id: number; h: number }[] = [];
  for (let si = 46; si <= 54; si++) for (let sk = 46; sk <= 54; sk++) for (const pass of [BIG, SMALL] as const) {
    const { data, ids } = f.liveSquare(si, sk, pass);
    for (let i = 0; i < ids.length; i++) {
      const o = i * STRIDE;
      all.push({ id: ids[i], h: data[o + H] });
      if (!c && rolls(f, ids[i]) && data[o + H] < T.decor.knee * 0.6 && Math.abs(data[o + Z] - 1010) < 20 && data[o + X] > 1005 && data[o + X] < 1018) {
        c = { f, id: ids[i], x: data[o + X], z: data[o + Z], r: data[o + R], h: data[o + H] };
      }
    }
  }
  if (!c) throw new Error('no rolling rock near the top of the slope');
  const own = c;
  // Every other piece near its way down is moved far off, so only the pieces a test puts there are in its way.
  for (const p of all) {
    if (p.id === own.id || !f.locate(p.id)) continue;
    const px = f.arr[f.off + X], pz = f.arr[f.off + Z];
    if (Math.abs(pz - own.z) < 6 && px > own.x - 2) f.move(p.id, px, pz + 40, f.turnOf(p.id));
  }
  const others = all.filter((p) => p.id !== own.id && p.h >= Math.max(T.decor.step, lo * own.h) && p.h < hi * own.h).map((p) => p.id);
  return { c: own, others };
}

/** Kicks it down the 37° slope and runs the roll until it stops; calls each(x, z) after every step. */
function kickSteep(c: ReturnType<typeof downhillRock>, each: (x: number, z: number) => void = () => {}): Roller {
  const roll = new Roller(), stopped: number[] = [], px = c.x - c.r - T.onFoot.radius - 0.01, w = open(steep);
  roll.nudge(c.f, w, px, steep(px), c.z, 1, 0, 1.2, 1 / 60);
  expect(roll.list.length).toBe(1);
  for (let i = 0; i < 60 * 120 && roll.list.length; i++) {
    roll.step(c.f, w, 1 / 60, stopped);
    c.f.work(50);
    c.f.locate(c.id);
    each(c.f.arr[c.f.off + X], c.f.arr[c.f.off + Z]);
  }
  return roll;
}

describe('a roll through scree (mountain decor design, 1)', () => {
  it('glances off neighbours as tall as itself on a 37° slope and rolls on to the foot, never ending inside one', () => {
    const { c, others } = steepRock(1, 1.4);
    expect(others.length).toBeGreaterThanOrEqual(12);
    const put: { id: number; x: number; z: number; reach: number }[] = [];
    // Twelve of them on and beside the fall line every 8 m, some dead ahead.
    for (let k = 0; k < 12; k++) {
      const id = others[k], x = c.x + 6 + k * 8, z = c.z + [0, 0.3, -0.25, 0, 0.15, -0.4][k % 6];
      c.f.move(id, x, z, c.f.turnOf(id));
      c.f.locate(id);
      put.push({ id, x, z, reach: reachOf(c.f.arr, c.f.off) });
    }
    let inside = 0;
    const roll = kickSteep(c, (x, z) => {
      for (const p of put) if (Math.hypot(x - p.x, z - p.z) < p.reach + c.r - 0.06) inside++;
    });
    expect(roll.list.length).toBe(0);
    c.f.locate(c.id);
    const x = c.f.arr[c.f.off + X];
    expect(x - c.x).toBeGreaterThan(30);
    expect(x).toBeGreaterThan(1150);
    expect(inside).toBe(0);
    // Nothing else is knocked loose.
    for (const p of put) {
      c.f.locate(p.id);
      expect(c.f.arr[c.f.off + X]).toBeCloseTo(p.x, 3);
      expect(c.f.arr[c.f.off + Z]).toBeCloseTo(p.z, 3);
    }
  });

  it('stops against a boulder twice its height dead ahead on the fall line', () => {
    const { c, others } = steepRock(2, 100);
    expect(others.length).toBeGreaterThan(0);
    const id = others[0];
    c.f.move(id, 1080, c.z, c.f.turnOf(id));
    c.f.locate(id);
    const reach = reachOf(c.f.arr, c.f.off);
    const roll = kickSteep(c);
    expect(roll.list.length).toBe(0);
    c.f.locate(c.id);
    const gap = Math.hypot(1080 - c.f.arr[c.f.off + X], c.z - c.f.arr[c.f.off + Z]);
    expect(1080 - c.f.arr[c.f.off + X]).toBeGreaterThan(0);
    expect(gap).toBeGreaterThan(reach + c.r - 1e-3);
    expect(gap).toBeLessThan(reach + c.r + 0.1);
  });
});

describe('concretions on a slope (vent slope fix)', () => {
  it('rolls a concretion on a 30 degree slope as on flat ground: it is never sunk, only its height decides', () => {
    const t = Math.tan((30 * Math.PI) / 180), g = (x: number) => -t * x;
    const w = { ...world(g), site: (x: number) => ({ material: SANDSTONE, slope: 30, height: g(x) }), palette: ['stormpearl'] };
    const f = new DecorField(w);
    f.want(1010, 1010, 0);
    const { data, ids } = f.liveSquare(50, 50, SMALL);
    let seen = 0;
    for (let i = 0; i < ids.length; i++) {
      const o = i * STRIDE;
      if (data[o + KIND_AT] !== KIND.concretion) continue;
      seen++;
      expect(data[o + LIFT]).toBe(0);
      expect(rolls(f, ids[i])).toBe(data[o + H] >= T.decor.step && data[o + H] <= T.decor.knee);
    }
    expect(seen).toBeGreaterThan(0);
  });
});
