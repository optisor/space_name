import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { ArmInput, MachineArm, solveArm, solveAt, type ArmPose, type ArmSite, type Want } from '../../src/game/machineArm';
import { BlockCargo } from '../../src/game/cargo';
import { itemKg } from '../../src/game/mass';
import { ICE, REGOLITH, SAND } from '../../src/geology/materials';
import { Drops, NO_OWNER, type Pickup } from '../../src/voxel/drops';
import { BELT_OWNER, BeltNet } from '../../src/game/belts';
import type { Belt } from '../../src/game/base';

const DT = 1 / 60;
const A = T.base.arm;
const CYCLE = A.reachSeconds + A.gripSeconds + A.swingSeconds;
const far = { x: 500, y: 500, z: 500 };
type Solidity = (x: number, y: number, z: number) => number;
const flat: Solidity = (_x, y) => (y < 0 ? 1 : -1);
/** The post's foot at the origin; the hopper 1.5 m off along −x, 1.8 m up; a carried drop clears a 1.5 m machine. */
const SITE: ArmSite = { foot: { x: 0, y: 0, z: 0 }, into: { x: -1.5, y: 1.8, z: 0 }, restYaw: -Math.PI / 2, clear: 2.1 };
const block = (material: number): Pickup => ({ kind: 'block', material, slot: 0, tonnes: 0 });
const regolith: Want = (d) => (d.kind === 'block' && d.material === REGOLITH ? 0 : -1);
const none: Want = () => -1;

/** Drops (material, x, z) set down on the ground and left to rest, lasting until taken. */
function world(solidity: Solidity, ...at: [number, number, number][]): Drops {
  const drops = new Drops(solidity, 1.6);
  drops.setLife(Infinity);
  drops.put(at.map(([m]) => block(m)), at.map(([, x, z]) => ({ x, y: 0.5, z })));
  for (let i = 0; i < 120; i++) drops.step(DT, far);
  return drops;
}

/** Steps the arms then the drops (as a frame does) for `seconds`; the times (from the start) drops landed. */
function run(drops: Drops, arms: [MachineArm, Want, ArmInput][], seconds: number): number[] {
  const landed: number[] = [];
  let t = 0;
  for (let s = 0; s < seconds - 1e-9; s += DT) {
    t += DT;
    for (const [arm, want, input] of arms) if (arm.step(DT, drops, want, input)) landed.push(t);
    drops.step(DT, far);
  }
  return landed;
}

describe('a machine arm', () => {
  it('a fresh arm with nothing to take keeps its claw at its rest height', () => {
    const drops = world(flat);
    const arm = new MachineArm(7, 'extractor', SITE), input = new ArmInput();
    const rest = A.shoulder + A.rest[1];
    expect(arm.claw.y).toBeCloseTo(rest, 9);
    let low = Infinity;
    for (let s = 0; s < 2; s += DT) {
      arm.step(DT, drops, none, input);
      low = Math.min(low, arm.claw.y);
    }
    expect(low).toBeGreaterThanOrEqual(rest - 1e-9);
  });

  it('a long-legged site never lifts the claw past the arm\'s stretch at the far reach', () => {
    const site: ArmSite = { ...SITE, clear: 4.7 };
    const drops = world(flat, [REGOLITH, 4.9, 0]);
    const arm = new MachineArm(7, 'extractor', site), input = new ArmInput();
    const stretch = 2 * A.link;
    let worst = 0, landed = false;
    for (let s = 0; s < 6; s += DT) {
      if (arm.step(DT, drops, regolith, input)) landed = true;
      drops.step(DT, far);
      worst = Math.max(worst, Math.hypot(arm.claw.x, arm.claw.z, arm.claw.y - A.shoulder));
    }
    expect(landed).toBe(true);
    expect(worst).toBeLessThanOrEqual(stretch);
  });

  it('takes the nearest wanted drop within 5 m into its input in about 2.5 s, and leaves unwanted and far ones', () => {
    expect(CYCLE).toBeCloseTo(2.5, 9);
    const drops = world(flat, [REGOLITH, 3, 0], [ICE, 2, 1], [REGOLITH, 5.5, 0]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    const times = run(drops, [[arm, regolith, input]], 12);
    expect(times).toHaveLength(1);
    expect(times[0]).toBeGreaterThanOrEqual(CYCLE);
    expect(times[0]).toBeLessThanOrEqual(CYCLE + 3 * DT);
    expect(input.put.count(REGOLITH)).toBe(1);
    expect(drops.items.map((d) => [d.material, d.x])).toEqual([[ICE, 2], [REGOLITH, 5.5]]);
    expect(arm.phase).toBe('rest');
    expect(arm.target).toBeNull();
  });

  it('leaves a drop down a shaft or behind a wall, and still takes one in the open', () => {
    // A 3 m shaft beside the post, and a wall of placed blocks 3 m high between the post and a drop.
    const ground: Solidity = (x, y, z) => {
      if (Math.abs(x - 2) < 0.5 && Math.abs(z + 2) < 0.5) return y < -3 ? 1 : -1;
      if (x > 1.5 && x < 2.5 && Math.abs(z) < 1 && y < 3) return 1;
      return y < 0 ? 1 : -1;
    };
    const drops = world(ground, [REGOLITH, 2, -2], [REGOLITH, 3.5, 0], [REGOLITH, 1, 3]);
    const [shaft, walled] = drops.items;
    expect(shaft.y).toBeLessThan(-2.5);
    expect(walled.y).toBeLessThan(0.2);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    expect(run(drops, [[arm, regolith, input]], 12)).toHaveLength(1);
    expect(drops.items).toEqual([shaft, walled]);
    expect(A.below).toBeGreaterThan(0);
    expect(A.below).toBeLessThan(3);
  });

  it('takes a drop behind a hump the straight line from its shoulder would hit, since it lifts over it', () => {
    // A 1.4 m hump 1-2 m out; the drop 3.5 m out. The shoulder-to-drop line dips under 1.4 m there, the lift-across-down path does not.
    const ground: Solidity = (x, y) => (x > 1 && x < 2 ? y < 1.4 : y < 0) ? 1 : -1;
    const drops = world(ground, [REGOLITH, 3.5, 0]);
    const d = drops.items[0];
    expect(drops.groundBetween(0, A.shoulder, 0, d.x, d.y + A.over, d.z)).toBe(true);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    expect(run(drops, [[arm, regolith, input]], 6)).toHaveLength(1);
    expect(drops.items).toHaveLength(0);
  });

  it('still leaves a drop in a narrow shaft whose walls rise above the height it swings across at', () => {
    const wall = 3;
    expect(wall).toBeGreaterThan(SITE.clear + A.lift);
    const ground: Solidity = (x, y, z) => {
      const e = Math.max(Math.abs(x - 3), Math.abs(z));
      if (e < 0.5) return y < -1 ? 1 : -1;
      if (e < 1.5) return y < wall ? 1 : -1;
      return y < 0 ? 1 : -1;
    };
    const drops = world(ground, [REGOLITH, 3, 0]);
    expect(drops.items[0].y).toBeGreaterThan(-A.below);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    expect(run(drops, [[arm, regolith, input]], 6)).toHaveLength(0);
    expect(drops.items).toHaveLength(1);
  });

  it('still leaves a drop behind a wall taller than the height it swings across at', () => {
    const wall = 3;
    expect(wall).toBeGreaterThan(SITE.clear + A.lift);
    const ground: Solidity = (x, y) => (x > 1.5 && x < 2 ? y < wall : y < 0) ? 1 : -1;
    const drops = world(ground, [REGOLITH, 3.5, 0]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    expect(run(drops, [[arm, regolith, input]], 6)).toHaveLength(0);
    expect(drops.items).toHaveLength(1);
  });

  it('says whether it reaches a drop as it would take one: within 5 m, `below` and its stretch, and (given the drops) no ground in the way', () => {
    // As above: a 3 m shaft, a 3 m wall in front of a drop, and a drop in the open; and one 5.5 m out.
    const ground: Solidity = (x, y, z) => {
      if (Math.abs(x - 2) < 0.5 && Math.abs(z + 2) < 0.5) return y < -3 ? 1 : -1;
      if (x > 1.5 && x < 2.5 && Math.abs(z) < 1 && y < 3) return 1;
      return y < 0 ? 1 : -1;
    };
    const drops = world(ground, [REGOLITH, 2, -2], [REGOLITH, 3.5, 0], [REGOLITH, 1, 3], [REGOLITH, 5.5, 0]);
    const [shaft, walled, open, past] = drops.items, arm = new MachineArm(7, 'builder', SITE);
    expect([shaft, walled, open, past].map((d) => arm.reaches(d))).toEqual([false, true, true, false]);
    expect([shaft, walled, open, past].map((d) => arm.reaches(d, drops))).toEqual([false, false, true, false]);
    // `below` under the foot, and the stretch from the shoulder (a point high up at the edge of its reach).
    const at = (x: number, y: number) => ({ ...open, x, y, z: 0 });
    expect([arm.reaches(at(3, -A.below)), arm.reaches(at(3, -A.below - 0.01))]).toEqual([true, false]);
    expect([arm.reaches(at(4.9, 0)), arm.reaches(at(4.9, 4))]).toEqual([true, false]);
    // And it takes just the one it says it reaches.
    expect(run(drops, [[arm, regolith, new ArmInput()]], 12)).toHaveLength(1);
    expect(drops.items).toEqual([shaft, walled, past]);
  });

  it('takes the best-ranked wanted drop before a nearer one, then the next straight from the hopper', () => {
    const drops = world(flat, [SAND, 1.5, 0], [REGOLITH, 4, 0]);
    const rank: Want = (d) => (d.material === REGOLITH ? 0 : d.material === SAND ? 1 : -1);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    run(drops, [[arm, rank, input]], 0.1);
    expect(arm.target?.material).toBe(REGOLITH);
    const times = run(drops, [[arm, rank, input]], 6);
    expect(times).toHaveLength(2);
    expect(times[1] - times[0]).toBeLessThanOrEqual(CYCLE + 3 * DT);
    expect([input.put.count(REGOLITH), input.put.count(SAND)]).toEqual([1, 1]);
  });

  it('never sends two arms for one drop, and sends each for its own when there are two', () => {
    const one = world(flat, [REGOLITH, 1, 0]);
    const a = new MachineArm(1, 'builder', SITE), b = new MachineArm(2, 'extractor', { ...SITE, foot: { x: 2, y: 0, z: 0 } });
    const ia = new ArmInput(), ib = new ArmInput();
    run(one, [[a, regolith, ia], [b, regolith, ib]], 0.1);
    expect([a.phase, b.phase].sort()).toEqual(['reach', 'rest']);
    run(one, [[a, regolith, ia], [b, regolith, ib]], 5);
    expect(ia.count() + ib.count()).toBe(1);
    expect(one.items).toHaveLength(0);
    const two = world(flat, [REGOLITH, 1, 0], [REGOLITH, 1, 1]);
    const c = new MachineArm(1, 'builder', SITE), e = new MachineArm(2, 'extractor', { ...SITE, foot: { x: 2, y: 0, z: 0 } });
    const ic = new ArmInput(), ie = new ArmInput();
    run(two, [[c, regolith, ic], [e, regolith, ie]], 0.1);
    expect(c.target!.id).not.toBe(e.target!.id);
    run(two, [[c, regolith, ic], [e, regolith, ie]], 5);
    expect([ic.count(), ie.count()]).toEqual([1, 1]);
  });

  it('goes back empty when you pick its drop up first (F), and folds over its post', () => {
    const drops = world(flat, [REGOLITH, 3, 0]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    run(drops, [[arm, regolith, input]], 0.5);
    expect(arm.phase).toBe('reach');
    const id = arm.target!.id;
    expect(drops.owner(id)).toBe(7);
    expect(drops.take(id)).not.toBeNull();
    expect(drops.owner(id)).toBe(NO_OWNER);
    run(drops, [[arm, regolith, input]], DT);
    expect([arm.phase, arm.target]).toEqual(['fold', null]);
    run(drops, [[arm, regolith, input]], 3);
    expect(arm.phase).toBe('rest');
    expect(input.count()).toBe(0);
    expect(arm.claw.x).toBeCloseTo(Math.sin(SITE.restYaw) * A.rest[0], 9);
    expect(arm.claw.y).toBeCloseTo(A.shoulder + A.rest[1], 9);
    expect(arm.claw.z).toBeCloseTo(Math.cos(SITE.restYaw) * A.rest[0], 9);
  });

  it('goes back empty when the ground under its drop changes', () => {
    const w = { hole: false };
    const holed: Solidity = (x, y, z) => ((w.hole && Math.abs(x - 3) < 1 && Math.abs(z) < 1 ? y < -3 : y < 0) ? 1 : -1);
    const drops = world(holed, [REGOLITH, 3, 0]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    run(drops, [[arm, regolith, input]], 0.5);
    const d = arm.target!;
    w.hole = true;
    drops.groundChanged();
    run(drops, [[arm, regolith, input]], 2 * DT);
    expect(arm.phase).toBe('fold');
    expect(drops.owner(d.id)).toBe(NO_OWNER);
    expect(d.resting).toBe(false);
  });

  it('goes back empty when its machine no longer wants the drop as it would grip', () => {
    let wanted = true;
    const want: Want = (d) => (wanted && d.material === REGOLITH ? 0 : -1);
    const drops = world(flat, [REGOLITH, 3, 0]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    run(drops, [[arm, want, input]], 0.5);
    const d = arm.target!;
    wanted = false;
    run(drops, [[arm, want, input]], 0.9);
    expect(arm.phase).toBe('fold');
    expect([drops.owner(d.id), d.held ?? false, d.resting, input.count()]).toEqual([NO_OWNER, false, true, 0]);
  });

  it('carries the drop in its claw, saved as input while it rides, and lets it fall if its machine goes', () => {
    const drops = world(flat, [REGOLITH, 3, 0]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    run(drops, [[arm, regolith, input]], A.reachSeconds + A.gripSeconds + 0.6);
    expect(arm.phase).toBe('swing');
    expect(arm.grip).toBe(1);
    const d = arm.target!;
    expect(d.held).toBe(true);
    expect([d.x, d.y + A.over, d.z].map((v, i) => v - [arm.claw.x, arm.claw.y, arm.claw.z][i]).every((v) => Math.abs(v) < 1e-9)).toBe(true);
    expect(drops.saved()).toEqual([]);
    expect([input.put.count(REGOLITH), input.count()]).toEqual([0, 1]);
    expect(ArmInput.fromJSON(JSON.parse(JSON.stringify(input.toJSON()))).put.count(REGOLITH)).toBe(1);
    expect(drops.aimed({ x: d.x - 2, y: d.y, z: d.z }, { x: 1, y: 0, z: 0 }, 5)).toBeNull();
    arm.release(drops, input);
    expect([d.held, drops.owner(d.id), input.count(), arm.phase]).toEqual([false, NO_OWNER, 0, 'rest']);
    run(drops, [[arm, none, input]], 3);
    expect(d.resting).toBe(true);
    expect(d.y).toBeLessThan(0.2);
  });

  it('turns a drop with its claw while it grips and carries it, and lets it turn on its own again once let go', () => {
    const drops = world(flat, [REGOLITH, 3, 1]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    run(drops, [[arm, regolith, input]], A.reachSeconds + DT);
    expect(arm.phase).toBe('grip');
    const d = arm.target!, off = d.spin - arm.yaw;
    let gripped = 0, swung = 0;
    while (arm.phase === 'grip' || arm.phase === 'swing') {
      if (arm.phase === 'grip') gripped++;
      else swung++;
      // Within the one frame's turn the drops give a lying drop after the arm has set it.
      expect(Math.abs(d.spin - arm.yaw - off)).toBeLessThan(T.blockDig.dropSpin * DT * 1.01);
      if (arm.phase === 'swing' && swung === 30) break;
      run(drops, [[arm, regolith, input]], DT);
    }
    expect([gripped > 10, swung]).toEqual([true, 30]);
    arm.release(drops, input);
    const s = d.spin;
    run(drops, [[arm, none, input]], 1);
    expect(d.spin).toBeGreaterThan(s);
  });

  it('lands nothing when the drop in its claw is gone by the time it lets go', () => {
    const drops = world(flat, [REGOLITH, 3, 0]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    run(drops, [[arm, regolith, input]], A.reachSeconds + A.gripSeconds + 0.3);
    expect([arm.phase, input.count()]).toEqual(['swing', 1]);
    expect(drops.take(arm.target!.id)).not.toBeNull();
    expect(run(drops, [[arm, regolith, input]], 2)).toEqual([]);
    expect([input.count(), input.put.count(REGOLITH), arm.target]).toEqual([0, 0, null]);
  });

  it('keeps to 2.5 s a drop over several drops, whatever the frame time', () => {
    for (const dt of [0.07, 0.09, 1 / 30, 0.11]) {
      const drops = world(flat, [REGOLITH, 2, 0], [REGOLITH, 2, 1], [REGOLITH, 2, -1], [REGOLITH, 3, 0], [REGOLITH, 3, 1]);
      const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput(), landed: number[] = [];
      let t = 0;
      for (let i = 0; i < 16 / dt; i++) {
        t += dt;
        if (arm.step(dt, drops, regolith, input)) landed.push(t);
        drops.step(dt, far);
      }
      expect(landed).toHaveLength(5);
      landed.forEach((l, k) => expect(Math.abs(l - landed[0] - k * CYCLE)).toBeLessThan(dt));
    }
  });

  it('eases its claw open and shut, never snapping it in one frame', () => {
    const drops = world(flat, [REGOLITH, 2, 0], [REGOLITH, 3, 1], [REGOLITH, 2.5, -2]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput();
    const most = (1.5 * DT) / Math.min(A.gripSeconds, A.reachSeconds, A.foldSeconds) + 1e-9;
    let g = arm.grip, worst = 0, cut = false, jump = 0;
    const c = { ...arm.claw };
    for (let i = 0; i < 12 / DT; i++) {
      arm.step(DT, drops, regolith, input);
      drops.step(DT, far);
      worst = Math.max(worst, Math.abs(arm.grip - g));
      g = arm.grip;
      // The claw itself moves on smoothly too, never jumping between frames.
      jump = Math.max(jump, Math.hypot(arm.claw.x - c.x, arm.claw.y - c.y, arm.claw.z - c.z));
      Object.assign(c, arm.claw);
      // The third drop taken from it half way through the grip: it folds back from a half-shut claw.
      if (!cut && drops.items.length === 1 && arm.phase === 'grip' && arm.t > A.gripSeconds / 2) {
        cut = true;
        drops.take(arm.target!.id);
      }
    }
    expect(cut).toBe(true);
    expect(input.put.count(REGOLITH)).toBe(2);
    expect(worst).toBeGreaterThan(0);
    expect(worst).toBeLessThanOrEqual(most);
    expect(jump).toBeLessThan(0.3);
  });

  it('tells where its claw will be dt ahead without moving it, and gets there', () => {
    const drops = world(flat, [REGOLITH, 3, 0]), arm = new MachineArm(7, 'extractor', SITE), input = new ArmInput();
    for (let s = 0; s < 0.5; s += DT) arm.step(DT, drops, regolith, input);
    const p = { x: 0, y: 0, z: 0, yaw: 0, r: 0, h: 0, grip: 0 }, before = { ...arm.claw };
    arm.ahead(DT, p);
    expect(arm.claw).toEqual(before);
    arm.step(DT, drops, regolith, input);
    expect(arm.claw.x).toBeCloseTo(p.x, 9);
    expect(arm.claw.y).toBeCloseTo(p.y, 9);
    expect(arm.claw.z).toBeCloseTo(p.z, 9);
  });

  it('solves the same joints from a claw point as from the arm', () => {
    const arm = new MachineArm(7, 'extractor', SITE), a: ArmPose = { yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 }, b = { ...a };
    solveArm(arm, a);
    solveAt(SITE.foot, arm.claw.x, arm.claw.y, arm.claw.z, arm.yaw, arm.grip, b);
    expect(b).toEqual(a);
  });

  it('works out joints that put the wrist on the claw with the claw hanging down, folded over its post at rest', () => {
    const drops = world(flat, [REGOLITH, 4, 2]);
    const arm = new MachineArm(7, 'builder', SITE), input = new ArmInput(), L = A.link;
    const p: ArmPose = { yaw: 0, upper: 0, fore: 0, wrist: 0, grip: 0 };
    const check = () => {
      expect(solveArm(arm, p)).toBe(p);
      const out = L * Math.cos(p.upper) + L * Math.cos(p.upper + p.fore);
      expect(SITE.foot.x + Math.sin(p.yaw) * out).toBeCloseTo(arm.claw.x, 9);
      expect(SITE.foot.z + Math.cos(p.yaw) * out).toBeCloseTo(arm.claw.z, 9);
      expect(SITE.foot.y + A.shoulder + L * Math.sin(p.upper) + L * Math.sin(p.upper + p.fore)).toBeCloseTo(arm.claw.y, 9);
      expect(p.upper + p.fore + p.wrist).toBeCloseTo(-Math.PI / 2, 9);
      expect(p.grip).toBe(arm.grip);
    };
    check();
    expect(p.upper).toBeGreaterThan(Math.PI / 2); // folded: the elbow back past upright, over the post
    for (let i = 0; i < 6; i++) {
      run(drops, [[arm, regolith, input]], 0.45);
      check();
    }
  });
});

describe('a storage arm handing a block out (storage units, ruling 7)', () => {
  const rego = { kind: 'block' as const, material: REGOLITH }, kg = itemKg(rego);
  /** A store holding `n` regolith. */
  const stocked = (n: number): ArmInput => {
    const s = new ArmInput(new BlockCargo(T.base.storage.kg));
    for (let i = 0; i < n; i++) s.put.add(rego, kg);
    return s;
  };
  /** A tray (another machine's hopper point) within reach of the post. */
  const TRAY = { x: 2, y: 1.8, z: 1.5 };
  /** A spot on the flat ground within reach: the claw stops `over` and half a drop above it. */
  const SPOT = { x: 2.5, y: A.over + T.blockDig.dropSize / 2, z: -1 };

  it('takes a block out of its store and lands it in the tray in 2.5 s, then folds', () => {
    const drops = world(flat), store = stocked(2), tray = new ArmInput();
    const arm = new MachineArm(9, 'storage', SITE);
    expect(arm.handing).toBeNull();
    expect(arm.handOut(drops, store, REGOLITH, TRAY, tray)).toBe(true);
    expect(arm.handing).toBe('tray');
    let t = 0, at = -1, foldedAfter = '';
    while (t < CYCLE + 1) {
      t += DT;
      arm.step(DT, drops, none, store);
      drops.step(DT, far);
      if (at < 0 && tray.put.count(REGOLITH) === 1) {
        at = t;
        foldedAfter = arm.phase;
      }
    }
    expect(Math.abs(at - CYCLE)).toBeLessThanOrEqual(DT + 1e-9);
    expect(foldedAfter).toBe('fold');
    expect([tray.put.count(REGOLITH), tray.count()]).toEqual([1, 1]);
    expect(store.put.count(REGOLITH)).toBe(1);
    expect(store.inKg()).toBeCloseTo(kg, 6);
    expect(drops.items).toHaveLength(0);
    expect([arm.handing, arm.target]).toEqual([null, null]);
    run(drops, [[arm, none, store]], 1.5);
    expect(arm.phase).toBe('rest');
  });

  it('carries the block in its claw, riding on the tray\'s input, while it swings', () => {
    const drops = world(flat), store = stocked(2), tray = new ArmInput();
    const arm = new MachineArm(9, 'storage', SITE);
    arm.handOut(drops, store, REGOLITH, TRAY, tray);
    run(drops, [[arm, none, store]], A.reachSeconds + A.gripSeconds + 0.6);
    expect(arm.phase).toBe('swing');
    const d = arm.target!;
    expect([d.held, d.kind, d.material, d.tonnes, drops.owner(d.id)]).toEqual([true, 'block', REGOLITH, 0, 9]);
    expect(Math.hypot(d.x - arm.claw.x, d.y + A.over - arm.claw.y, d.z - arm.claw.z)).toBeLessThan(1e-9);
    expect([tray.count(), tray.put.count(REGOLITH)]).toEqual([1, 0]);
    expect([store.put.count(REGOLITH), store.inKg()]).toEqual([1, 2 * kg]);
  });

  it('lets the block go onto a ground spot, where it rests unclaimed, gone from the store', () => {
    const drops = world(flat), store = stocked(2);
    const arm = new MachineArm(9, 'storage', SITE);
    expect(arm.handOut(drops, store, REGOLITH, SPOT, null)).toBe(true);
    expect(arm.handing).toBe('spot');
    run(drops, [[arm, none, store]], CYCLE + 1);
    expect(drops.items).toHaveLength(1);
    const d = drops.items[0];
    expect([d.held ?? false, d.resting, drops.owner(d.id)]).toEqual([false, true, NO_OWNER]);
    expect(Math.hypot(d.x - SPOT.x, d.z - SPOT.z)).toBeLessThan(0.5);
    expect(d.y).toBeLessThan(0.2);
    expect(store.put.count(REGOLITH)).toBe(1);
    expect(store.inKg()).toBeCloseTo(kg, 6);
    expect(arm.handing).toBeNull();
  });

  it('refuses a hand-out while it reaches for a gathered drop, or for a material its store lacks', () => {
    const drops = world(flat, [REGOLITH, 3, 0]), store = stocked(1);
    const arm = new MachineArm(9, 'storage', SITE);
    expect(arm.handOut(drops, store, SAND, TRAY, new ArmInput())).toBe(false);
    expect(arm.handing).toBeNull();
    run(drops, [[arm, regolith, store]], 0.5);
    expect(arm.phase).toBe('reach');
    expect(arm.handOut(drops, store, REGOLITH, TRAY, new ArmInput())).toBe(false);
    expect(arm.handing).toBeNull();
    expect(store.put.count(REGOLITH)).toBe(1);
  });

  it('never gathers during a hand-out', () => {
    const drops = world(flat, [REGOLITH, 3, 0]), store = stocked(1);
    const arm = new MachineArm(9, 'storage', SITE);
    expect(arm.handOut(drops, store, REGOLITH, SPOT, null)).toBe(true);
    const lying = drops.items[0];
    for (let t = 0; t < CYCLE - 0.1; t += DT) {
      arm.step(DT, drops, regolith, store);
      drops.step(DT, far);
      expect(drops.owner(lying.id)).toBe(NO_OWNER);
    }
  });

  it('lets the block fall if its unit goes mid-swing: nothing rides on the tray, nothing stays lent', () => {
    const drops = world(flat), store = stocked(2), tray = new ArmInput();
    const arm = new MachineArm(9, 'storage', SITE);
    arm.handOut(drops, store, REGOLITH, TRAY, tray);
    run(drops, [[arm, none, store]], A.reachSeconds + A.gripSeconds + 0.6);
    expect(arm.phase).toBe('swing');
    const d = arm.target!;
    arm.release(drops, store);
    expect([d.held, drops.owner(d.id), arm.phase, arm.target, arm.handing]).toEqual([false, NO_OWNER, 'rest', null, null]);
    expect(tray.count()).toBe(0);
    expect(store.put.count(REGOLITH)).toBe(1);
    expect(store.inKg()).toBeCloseTo(kg, 6);
    run(drops, [[arm, none, store]], 3);
    expect(d.resting).toBe(true);
    expect(d.y).toBeLessThan(0.2);
  });

  it('folds back empty when its store no longer holds the block as it would grip', () => {
    const drops = world(flat), store = stocked(1), tray = new ArmInput();
    const arm = new MachineArm(9, 'storage', SITE);
    arm.handOut(drops, store, REGOLITH, TRAY, tray);
    run(drops, [[arm, none, store]], 0.5);
    expect(store.put.take(REGOLITH)).toBe(true);
    run(drops, [[arm, none, store]], 0.6);
    expect([arm.phase, arm.handing, arm.target, drops.items.length, tray.count(), store.inKg()]).toEqual(['fold', null, null, 0, 0, 0]);
  });

  it('saves a block on its way to the tray once: in the store, not on the tray, though the tray counts it', () => {
    const drops = world(flat), store = stocked(2), tray = new ArmInput();
    const arm = new MachineArm(9, 'storage', SITE);
    arm.handOut(drops, store, REGOLITH, TRAY, tray);
    run(drops, [[arm, none, store]], A.reachSeconds + A.gripSeconds + 0.6);
    expect(arm.phase).toBe('swing');
    const load = (i: ArmInput) => ArmInput.fromJSON(JSON.parse(JSON.stringify(i.toJSON()))).put.count(REGOLITH);
    expect([load(store), load(tray)]).toEqual([2, 0]);
    expect(load(store) + load(tray)).toBe(2);
    expect([tray.count(), tray.inKg()]).toEqual([1, kg]);
  });

  it('folds back empty when its destination goes while it reaches, and lets the block fall when it goes mid-swing', () => {
    const drops = world(flat), store = stocked(2), tray = new ArmInput();
    const arm = new MachineArm(9, 'storage', SITE);
    arm.cancelHandOut(drops); // no hand-out: nothing happens
    expect([arm.phase, arm.handing]).toEqual(['rest', null]);
    arm.handOut(drops, store, REGOLITH, TRAY, tray);
    run(drops, [[arm, none, store]], 0.5);
    arm.cancelHandOut(drops);
    expect([arm.phase, arm.handing, arm.target, drops.items.length, store.put.count(REGOLITH), store.inKg()]).toEqual(['fold', null, null, 0, 2, 2 * kg]);
    run(drops, [[arm, none, store]], 1.5);
    expect(arm.handOut(drops, store, REGOLITH, TRAY, tray)).toBe(true);
    run(drops, [[arm, none, store]], A.reachSeconds + A.gripSeconds + 0.6);
    expect(arm.phase).toBe('swing');
    const d = arm.target!;
    arm.cancelHandOut(drops);
    expect([d.held, drops.owner(d.id), arm.phase, arm.handing, arm.target]).toEqual([false, NO_OWNER, 'fold', null, null]);
    expect([tray.count(), store.put.count(REGOLITH), store.inKg()]).toEqual([0, 1, kg]);
    run(drops, [[arm, none, store]], 3);
    expect([d.resting, drops.owner(d.id), drops.items.length]).toEqual([true, NO_OWNER, 1]);
    expect(d.y).toBeLessThan(0.2);
  });

  it('gives a hand-out up cleanly if its unit goes while it reaches or grips', () => {
    for (const at of [0.5, A.reachSeconds + A.gripSeconds / 2]) {
      const drops = world(flat), store = stocked(2), tray = new ArmInput();
      const arm = new MachineArm(9, 'storage', SITE);
      arm.handOut(drops, store, REGOLITH, TRAY, tray);
      run(drops, [[arm, none, store]], at);
      expect(arm.phase).toBe(at < A.reachSeconds ? 'reach' : 'grip');
      const d = arm.target;
      arm.release(drops, store);
      expect([arm.phase, arm.handing, arm.target, tray.count()]).toEqual(['rest', null, null, 0]);
      if (d) {
        expect([d.held, drops.owner(d.id)]).toEqual([false, NO_OWNER]);
        expect([store.put.count(REGOLITH), store.inKg()]).toEqual([1, kg]);
      } else {
        expect(drops.items).toHaveLength(0);
        expect([store.put.count(REGOLITH), store.inKg()]).toEqual([2, 2 * kg]);
      }
    }
  });

  it('refuses a hand-out while another is under way, and while it carries a gathered drop', () => {
    const drops = world(flat, [REGOLITH, 3, 0]), store = stocked(2);
    const arm = new MachineArm(9, 'storage', SITE);
    expect(arm.handOut(drops, store, REGOLITH, SPOT, null)).toBe(true);
    expect(arm.handOut(drops, store, REGOLITH, TRAY, new ArmInput())).toBe(false);
    expect(arm.handing).toBe('spot');
    const other = new MachineArm(10, 'storage', { ...SITE, foot: { x: 0, y: 0, z: 1 } });
    run(drops, [[other, regolith, store]], A.reachSeconds + A.gripSeconds + 0.3);
    expect(other.phase).toBe('swing');
    expect(other.handOut(drops, store, REGOLITH, TRAY, new ArmInput())).toBe(false);
    expect(other.handing).toBeNull();
  });

  it('saves the block it carries out as still in its store', () => {
    const drops = world(flat), store = stocked(2);
    const arm = new MachineArm(9, 'storage', SITE);
    arm.handOut(drops, store, REGOLITH, SPOT, null);
    run(drops, [[arm, none, store]], A.reachSeconds + A.gripSeconds + 0.3);
    expect(arm.phase).toBe('swing');
    expect(store.put.count(REGOLITH)).toBe(1);
    expect(ArmInput.fromJSON(JSON.parse(JSON.stringify(store.toJSON()))).put.count(REGOLITH)).toBe(2);
  });
});

describe('an arm and a belt (conveyor belts, 8)', () => {
  const rego = { kind: 'block' as const, material: REGOLITH }, kg = itemKg(rego);
  const stocked = (n: number): ArmInput => {
    const s = new ArmInput(new BlockCargo(T.base.storage.kg));
    for (let i = 0; i < n; i++) s.put.add(rego, kg);
    return s;
  };
  /** A 3 m run along +x from (1, 0, 0): its start 1.5 m off the post, its end 3.5 m off, both in reach. */
  const run3 = (): Belt[] => [1, 2, 3].map((x, i) => ({ id: 100 + i, x, y: 0, z: 0, dir: 1, fromKit: true, floor: 0 }));
  /** Steps the belts, then the arm, then the drops, as the base's arms do, for `seconds`. */
  const go = (net: BeltNet, drops: Drops, arm: MachineArm, want: Want, input: ArmInput, seconds: number, each?: () => void) => {
    for (let s = 0; s < seconds - 1e-9; s += DT) {
      net.step(DT, drops);
      arm.step(DT, drops, want, input);
      drops.step(DT, far);
      each?.();
    }
  };

  it('puts a block from its store onto a free start in a cycle, which then carries it, and folds', () => {
    const drops = world(flat), net = new BeltNet(), store = stocked(2), arm = new MachineArm(9, 'storage', SITE);
    net.load(run3(), drops);
    expect(arm.handOutToBelt(drops, store, REGOLITH, 0, net)).toBe(true);
    expect(arm.handing).toBe('belt');
    let on = -1, t = 0;
    go(net, drops, arm, none, store, CYCLE + 0.5, () => {
      t += DT;
      if (on < 0 && net.taken(0)) on = t;
    });
    expect(Math.abs(on - CYCLE)).toBeLessThanOrEqual(DT + 1e-9);
    expect(drops.items).toHaveLength(1);
    const d = drops.items[0];
    expect([d.held, drops.owner(d.id), d.material]).toEqual([true, BELT_OWNER, REGOLITH]);
    expect([store.put.count(REGOLITH), store.inKg()]).toEqual([1, kg]);
    expect([arm.handing, arm.target, arm.phase]).toEqual([null, null, 'fold']);
    go(net, drops, arm, none, store, 3);
    expect(net.endRider(2)).toBe(d);
  });

  it('holds the block over a taken start until it is free, then puts it on', () => {
    const drops = world(flat), net = new BeltNet(), store = stocked(2), arm = new MachineArm(9, 'storage', SITE);
    net.load(run3(), drops);
    const first = drops.putHeld('block', SAND, 0, 0, { x: 1.5, y: 0.5, z: 0.5 }, 5);
    // The start is taken just before the arm arrives; it rides off in 1 s.
    arm.handOutToBelt(drops, store, REGOLITH, 0, net);
    go(net, drops, arm, none, store, CYCLE - 0.2);
    expect(net.accept(first, 0, 5)).toBe(true);
    go(net, drops, arm, none, store, 0.4);
    expect([arm.handing, arm.phase, net.taken(0)]).toEqual(['belt', 'swing', true]);
    const held = arm.target!;
    expect(Math.hypot(held.x - arm.claw.x, held.z - arm.claw.z)).toBeLessThan(1e-9);
    go(net, drops, arm, none, store, 1);
    expect(arm.handing).toBeNull();
    expect(drops.owner(held.id)).toBe(BELT_OWNER);
    expect(store.put.count(REGOLITH)).toBe(1);
  });

  it(`puts the block back in its store and folds after ${T.belts.putWait} s over a start that stays taken`, () => {
    const drops = world(flat), net = new BeltNet(), store = stocked(2), arm = new MachineArm(9, 'storage', SITE);
    // One metre: start and end, so what is on it never leaves.
    net.load([{ id: 1, x: 1, y: 0, z: 0, dir: 1, fromKit: true, floor: 0 }], drops);
    const first = drops.putHeld('block', SAND, 0, 0, { x: 1.5, y: 0.5, z: 0.5 }, 5);
    net.accept(first, 0, 5);
    arm.handOutToBelt(drops, store, REGOLITH, 0, net);
    go(net, drops, arm, none, store, CYCLE + T.belts.putWait - 0.1);
    expect([arm.handing, store.put.count(REGOLITH)]).toEqual(['belt', 1]);
    go(net, drops, arm, none, store, 0.2);
    expect([arm.handing, arm.phase, arm.target]).toEqual([null, 'fold', null]);
    expect([store.put.count(REGOLITH), store.inKg()]).toEqual([2, 2 * kg]);
    expect(drops.items).toEqual([first]);
  });

  it("takes the rider waiting on an end into its input: off the belt at the grip, landed after the swing", () => {
    const drops = world(flat), net = new BeltNet(), input = new ArmInput(), arm = new MachineArm(4, 'builder', SITE);
    net.load(run3(), drops);
    const d = drops.putHeld('block', REGOLITH, 0, 0, { x: 1.5, y: 0.5, z: 0.5 }, 5);
    net.accept(d, 0, 5);
    go(net, drops, arm, none, input, 2.5);
    expect(net.endRider(2)).toBe(d);
    expect(arm.takeFromBelt(drops, net, 2, input)).toBe(true);
    expect(arm.takeFromBelt(drops, net, 2, input)).toBe(false);
    go(net, drops, arm, regolith, input, A.reachSeconds + A.gripSeconds / 2);
    expect([arm.phase, drops.owner(d.id), net.endRider(2)]).toEqual(['grip', BELT_OWNER, d]);
    go(net, drops, arm, regolith, input, A.gripSeconds / 2 + 0.1);
    expect([arm.phase, drops.owner(d.id), net.endRider(2), input.count()]).toEqual(['swing', 4, null, 1]);
    go(net, drops, arm, regolith, input, A.swingSeconds);
    expect([input.put.count(REGOLITH), drops.items.length]).toEqual([1, 0]);
  });

  it('leaves a rider it no longer wants at the grip, or one gone before it gets there, and folds', () => {
    const drops = world(flat), net = new BeltNet(), input = new ArmInput(), arm = new MachineArm(4, 'builder', SITE);
    net.load(run3(), drops);
    const d = drops.putHeld('block', REGOLITH, 0, 0, { x: 3.5, y: 0.5, z: 0.5 }, 5);
    net.accept(d, 0, 5);
    go(net, drops, arm, none, input, 2.5);
    arm.takeFromBelt(drops, net, 2, input);
    go(net, drops, arm, none, input, A.reachSeconds + A.gripSeconds + 0.1);
    expect([arm.phase, drops.owner(d.id), net.endRider(2), input.count()]).toEqual(['fold', BELT_OWNER, d, 0]);
    go(net, drops, arm, none, input, 2);
    arm.takeFromBelt(drops, net, 2, input);
    go(net, drops, arm, regolith, input, 0.3);
    net.release(d, 6);
    go(net, drops, arm, regolith, input, DT);
    expect([arm.phase, arm.target, drops.owner(d.id)]).toEqual(['fold', null, 6]);
  });
});

describe('an arm-fed input', () => {
  it('keeps what rides in a claw apart until it lands, and saves it as put in', () => {
    const inp = new ArmInput(), item = { kind: 'block', material: REGOLITH } as const, kg = itemKg(item);
    inp.ride(3, item, kg);
    expect([inp.count(), inp.put.count(REGOLITH)]).toEqual([1, 0]);
    expect(ArmInput.fromJSON(JSON.parse(JSON.stringify(inp.toJSON()))).put.count(REGOLITH)).toBe(1);
    expect(inp.land(3)).toBe(true);
    expect(inp.land(3)).toBe(false);
    expect([inp.count(), inp.put.count(REGOLITH)]).toEqual([1, 1]);
    inp.ride(4, item, kg);
    inp.unride(4);
    expect(inp.count()).toBe(1);
    expect(() => ArmInput.fromJSON({ v: 9 })).toThrow();
  });
});

describe('ArmInput lent items (storage units)', () => {
  const item = { kind: 'block' as const, material: REGOLITH };
  const store = () => new ArmInput(new BlockCargo(10000));

  it('counts a lent item in inKg and toJSON, taking nothing from put', () => {
    const input = store();
    input.put.add(item, 1000);
    input.lend(1, item, 500);
    expect(input.put.kg()).toBe(1000);
    expect(input.inKg()).toBe(1500);
    expect(input.toJSON().stacks[0].kg).toBe(1500);
    input.ride(2, item, 200);
    expect(input.inKg()).toBe(1700);
  });

  it('forgets a lent item once unlent, and puts it back when restored', () => {
    const input = store();
    input.lend(1, item, 500);
    input.unlend(1);
    expect(input.inKg()).toBe(0);
    input.lend(1, item, 500);
    input.restore(1);
    expect(input.put.kg()).toBe(500);
    expect(input.put.count(REGOLITH)).toBe(1);
    expect(input.inKg()).toBe(500);
    input.restore(1);
    expect(input.put.kg()).toBe(500);
  });

  it('keeps room in its store for what rides in and what is lent, so a move on the screen cannot crowd out a claw', () => {
    const input = store();
    input.put.add(item, 6000);
    input.ride(1, item, 2000);
    input.lend(2, item, 1000);
    expect(input.put.free()).toBe(1000);
    expect(input.put.fits(1000)).toBe(true);
    expect(input.put.fits(1500)).toBe(false);
    expect(input.put.add(item, 1500)).toBe(false);
    // The claw's block still lands, and a failed hand-out still goes back.
    expect(input.land(1)).toBe(true);
    input.restore(2);
    expect(input.put.kg()).toBe(9000);
    expect(input.put.free()).toBe(1000);
  });
});
