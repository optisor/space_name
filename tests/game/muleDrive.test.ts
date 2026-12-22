import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { ARRIVE, PIVOT, Tracks, accel, cornerSpeed, stopReach, topSpeed, turn, turnRate } from '../../src/game/muleDrive';

const G = T.gear;
const DT = 1 / 60;
const RAD = Math.PI / 180;
type Step = { h: number; v: number; x: number; z: number; left: number; right: number; back: boolean };

/**
 * Drives free tracks (no ground) from the origin, facing `heading` (forward is (−sin, −cos)), toward the point (px, pz)
 * for `seconds`, as the mule's drive does: reversing decided (only to a point it must stop on exactly, `hard`), the move
 * planned and made along the heading it turns to (onto the point when it stops there), and committed; standing once
 * there. Every step's state.
 */
function drive(px: number, pz: number, o: { heading?: number; load?: number; seconds?: number; hard?: boolean } = {}): Step[] {
  const t = new Tracks(), load = o.load ?? 0, out: Step[] = [];
  let x = 0, z = 0, h = o.heading ?? 0;
  for (let s = 0; s < (o.seconds ?? 20) - 1e-9; s += DT) {
    const room = Math.hypot(px - x, pz - z);
    if (room <= ARRIVE && t.speed === 0) t.still();
    else {
      const direct = Math.atan2(-(px - x), -(pz - z));
      t.reverse(h, direct, room, o.hard ?? false);
      t.plan(h, direct, DT, topSpeed(load), accel(load), turnRate(load), room, 0);
      const from = h;
      h = t.turnTo;
      if (t.landed) {
        x = px;
        z = pz;
      } else {
        x -= Math.sin(h) * t.dist;
        z -= Math.cos(h) * t.dist;
      }
      t.commit(from, DT);
    }
    out.push({ h, v: t.speed, x, z, left: t.left, right: t.right, back: t.back });
  }
  return out;
}

describe('mule tracks', () => {
  it('turns, speeds up and looks ahead by its load: 45°/s and 1 s to 4.5 m/s empty, 25°/s and 2 s to 2.25 m/s at the limit', () => {
    expect(turnRate(0)).toBeCloseTo(45 * RAD, 12);
    expect(turnRate(1)).toBeCloseTo(25 * RAD, 12);
    expect(topSpeed(0)).toBe(4.5);
    expect(topSpeed(1)).toBe(2.25);
    expect(accel(0)).toBeCloseTo(4.5, 12);
    expect(accel(1)).toBeCloseTo(1.125, 12);
    expect(stopReach(0, DT)).toBeCloseTo(2.25 + 4.5 * DT, 12);
    expect(stopReach(1, DT)).toBeCloseTo(2.25 + 2.25 * DT, 12);
    expect(PIVOT).toBeCloseTo(45 * RAD, 12);
  });

  it('turns round on the spot at a steady rate: a half turn in 4 s empty and 7.2 s at the limit, its tracks opposite', () => {
    for (const [load, secs] of [[0, 4], [1, 7.2]] as const) {
      // Facing −z; the point is 30 m behind it (+z), too far to reverse to.
      const steps = drive(0, 30, { load, seconds: secs + 1 });
      const rate = turnRate(load);
      let h = 0, spun = 0;
      for (const s of steps) {
        const d = Math.abs(turn(s.h - h));
        expect(d).toBeLessThanOrEqual(rate * DT + 1e-12);
        if (d > 0 && s.x === 0 && s.z === 0) {
          spun++;
          expect(s.v).toBe(0);
          expect(s.left).toBeCloseTo(-s.right, 12);
          expect(Math.abs(s.right)).toBeGreaterThan(0);
          expect(Math.abs(s.right)).toBeLessThanOrEqual((rate * G.muleGauge) / 2 + 1e-12);
        }
        h = s.h;
      }
      expect(spun * DT).toBeCloseTo(secs, 1);
      expect(Math.abs(turn(steps[steps.length - 1].h - Math.PI))).toBeLessThan(1e-12);
    }
  });

  it('lines up on the spot at its rate, landing exactly on the heading asked', () => {
    const t = new Tracks(), rate = turnRate(0);
    let h = 0, n = 0;
    while (h !== 1 && n++ < 1000) {
      t.pivot(h, 1, DT, rate);
      expect(t.dist).toBe(0);
      expect(Math.abs(t.turnTo - h)).toBeLessThanOrEqual(rate * DT + 1e-12);
      const from = h;
      h = t.turnTo;
      t.commit(from, DT);
    }
    expect(h).toBe(1);
    expect(n * DT).toBeCloseTo(1 / rate, 1);
  });

  it('pulls away to full speed in 1 s empty and 2 s at the limit, its speed changing by at most accel × dt', () => {
    for (const [load, secs] of [[0, 1], [1, 2]] as const) {
      // The point straight ahead (−z), far off.
      const steps = drive(0, -40, { load, seconds: 3 });
      const a = accel(load), top = topSpeed(load);
      let v = 0, full = -1;
      steps.forEach((s, i) => {
        expect(Math.abs(s.v - v)).toBeLessThanOrEqual(a * DT + 1e-12);
        // Straight ahead: both tracks run forward at its speed.
        expect(s.left).toBeCloseTo(s.v, 12);
        expect(s.right).toBeCloseTo(s.v, 12);
        if (full < 0 && s.v >= top - 1e-12) full = (i + 1) * DT;
        v = s.v;
      });
      expect(full).toBeCloseTo(secs, 1);
    }
  });

  it('slows in time and stops on the point, never past it, empty and loaded', () => {
    for (const load of [0, 1]) {
      const steps = drive(0, -5, { load, seconds: 10 });
      const a = accel(load);
      let v = 0;
      for (const s of steps) {
        expect(s.z).toBeGreaterThanOrEqual(-5);
        expect(Math.abs(s.v - v)).toBeLessThanOrEqual(a * DT + 1e-12);
        v = s.v;
      }
      const end = steps[steps.length - 1];
      expect([end.x, end.z, end.v]).toEqual([0, -5, 0]);
    }
  });

  it('curves within 45°: at a rate in proportion, full at muleTurnFull at half speed, the outer track faster; past 45° it stops and turns on the spot', () => {
    const t = new Tracks(), top = topSpeed(0), a = accel(0), rate = turnRate(0);
    let h = 0;
    const hold = (off: number, steps: number) => {
      for (let i = 0; i < steps; i++) {
        t.plan(h, h + off * RAD, DT, top, a, rate, Infinity, 0);
        const from = h;
        h = t.turnTo;
        t.commit(from, DT);
      }
    };
    // Always 20° to its left: a steady curve, a heading that grows turning it left, so the right track is the outer one.
    hold(20, 300);
    const share = 20 / G.muleTurnFull;
    expect(t.speed).toBeCloseTo(top * (1 - G.muleCurveSlow * share), 9);
    expect(t.right - t.left).toBeCloseTo(rate * share * G.muleGauge, 9);
    expect(t.left).toBeGreaterThan(0);
    // 40° off: the full rate, at half speed.
    hold(40, 300);
    expect(t.speed).toBeCloseTo(top * (1 - G.muleCurveSlow), 9);
    expect(t.right - t.left).toBeCloseTo(rate * G.muleGauge, 9);
    // 60° off: it slows to a stop and turns on the spot.
    hold(60, 120);
    expect(t.speed).toBe(0);
    expect(t.spinning).toBe(true);
    expect(t.left).toBeCloseTo(-t.right, 12);
  });

  it('passes a waypoint at the speed its turn allows: full straight on, half at muleTurnFull and over, none past 45°', () => {
    expect(cornerSpeed(0, 2)).toBe(2);
    expect(cornerSpeed(15 * RAD, 2)).toBeCloseTo(2 * (1 - G.muleCurveSlow * (15 / G.muleTurnFull)), 12);
    expect(cornerSpeed(-40 * RAD, 2)).toBeCloseTo(2 * (1 - G.muleCurveSlow), 12);
    expect(cornerSpeed(50 * RAD, 2)).toBe(0);
  });

  it('turns round on the spot for a point it follows 2 m behind it, never reversing to it', () => {
    for (const z of [0.5, 2, 5]) {
      const round = drive(0, z, { seconds: 15 });
      expect(round.every((s) => !s.back && s.v >= 0)).toBe(true);
      // It turns where it stands, then drives.
      for (const s of round) if (Math.abs(turn(s.h - Math.PI)) > 1e-9) expect([s.x, s.z]).toEqual([0, 0]);
      expect(Math.max(...round.map((s) => Math.abs(turn(s.h))))).toBeCloseTo(Math.PI, 9);
      expect(round[round.length - 1].z).toBeCloseTo(z, 9);
    }
  });

  it('reverses to a point 2 m behind that it must stop on exactly, at no more than half speed without turning, and turns round for one 5 m behind', () => {
    const back = drive(0, 2, { seconds: 10, hard: true });
    for (const s of back) {
      expect(Math.abs(turn(s.h))).toBeLessThan(1e-12);
      expect(s.v).toBeLessThanOrEqual(0);
      expect(s.v).toBeGreaterThanOrEqual(-G.muleReverseSpeed * topSpeed(0) - 1e-12);
    }
    expect(back.some((s) => s.back && s.v < 0)).toBe(true);
    const end = back[back.length - 1];
    expect([end.x, end.z]).toEqual([0, 2]);
    const round = drive(0, 5, { seconds: 15, hard: true });
    expect(round.every((s) => !s.back && s.v >= 0)).toBe(true);
    expect(Math.max(...round.map((s) => Math.abs(turn(s.h))))).toBeCloseTo(Math.PI, 9);
    expect(round[round.length - 1].z).toBeCloseTo(5, 9);
  });

  it('turning round for a point behind it that swings either side of straight back, keeps turning the way it started', () => {
    const t = new Tracks(), top = topSpeed(0), a = accel(0), rate = turnRate(0);
    let h = 0, turnSign = 0;
    // 5 m behind where it first faced, 10° either side of straight back by turns each step (you shuffling behind it).
    for (let i = 0; i < 300; i++) {
      const direct = Math.PI + (i % 2 === 0 ? 10 : -10) * RAD;
      t.reverse(h, direct, 5, false);
      t.plan(h, direct, DT, top, a, rate, 5, 0);
      const from = h;
      h = t.turnTo;
      t.commit(from, DT);
      expect(t.back).toBe(false);
      // On the spot, its heading only ever turns one way.
      const d = t.speed === 0 ? Math.sign(turn(h - from)) : 0;
      if (d !== 0 && turnSign !== 0) expect(d).toBe(turnSign);
      if (d !== 0) turnSign = d;
    }
    expect(turnSign).not.toBe(0);
    expect(Math.abs(turn(h - Math.PI))).toBeLessThan(20 * RAD);
  });

  it('keeps reversing, turning as it goes, while the point drifts from 30° to 70° off straight behind: never stopping to spin', () => {
    const t = new Tracks(), top = topSpeed(0), a = accel(0), rate = turnRate(0);
    let h = 0, moving = false;
    // 2 m off, its offset from straight behind (seen from where it faces) growing evenly over 2 s.
    for (let i = 0; i < 120; i++) {
      const off = (30 + (40 * i) / 119) * RAD, direct = h + Math.PI + off;
      expect(t.reverse(h, direct, 2, true)).toBe(true);
      t.plan(h, direct, DT, top, a, rate, 2, 0);
      expect(t.spinning).toBe(false);
      expect(Math.abs(turn(t.turnTo - h))).toBeLessThanOrEqual(rate * DT + 1e-12);
      const from = h;
      h = t.turnTo;
      t.commit(from, DT);
      if (t.speed < 0) moving = true;
      // Once under way backward it keeps going backward: no stop for a turn on the spot.
      if (moving) expect(t.speed).toBeLessThan(0);
    }
    expect(moving).toBe(true);
    // Past a right angle off straight back it no longer reverses: it turns round for it.
    expect(t.reverse(h, h + Math.PI + 95 * RAD, 2, true)).toBe(false);
  });

  it('keeps reversing while the point hovers about muleReverse behind it: no heading shimmer, no tread flicker', () => {
    const t = new Tracks(), top = topSpeed(0), a = accel(0), rate = turnRate(0);
    let h = 0, sign = 0, flips = 0, turnSign = 0, slowest = 0;
    for (let i = 0; i < 240; i++) {
      // 20° off straight behind it, its distance swinging either side of muleReverse each step.
      const room = G.muleReverse + (i % 2 === 0 ? -0.02 : 0.02), direct = h + Math.PI + 20 * RAD;
      t.reverse(h, direct, room, true);
      t.plan(h, direct, DT, top, a, rate, room, 0);
      const from = h;
      h = t.turnTo;
      t.commit(from, DT);
      // Its heading only ever turns one way.
      const d = Math.sign(turn(h - from));
      if (d !== 0 && turnSign !== 0) expect(d).toBe(turnSign);
      if (d !== 0) turnSign = d;
      // The tread runs one way.
      const s = Math.sign(t.left + t.right);
      if (s !== 0 && sign !== 0 && s !== sign) flips++;
      if (s !== 0) sign = s;
      slowest = Math.min(slowest, t.speed);
    }
    expect(flips).toBe(0);
    expect(slowest).toBeCloseTo(-G.muleReverseSpeed * top, 9);
  });

  it('driving on when its point drops behind it, turns round one way rather than wobbling into a reverse', () => {
    const t = new Tracks(), top = topSpeed(0), a = accel(0), rate = turnRate(0);
    let h = 0, turnSign = 0;
    // Creeping forward, its point 30° off straight behind it, 2.5 m off: it brakes and turns, stopping in a tenth of a
    // second, when the point is still within PIVOT of straight behind.
    t.speed = 0.2;
    const direct = Math.PI + 30 * RAD;
    for (let i = 0; i < 300; i++) {
      t.reverse(h, direct, 2.5, true);
      t.plan(h, direct, DT, top, a, rate, 2.5, 0);
      const from = h;
      h = t.turnTo;
      t.commit(from, DT);
      const d = Math.sign(turn(h - from));
      if (d !== 0 && turnSign !== 0) expect(d).toBe(turnSign);
      if (d !== 0) turnSign = d;
    }
    expect(Math.abs(turn(h - direct))).toBeLessThan(1e-9);
  });

  it('in a step making up cut steps, moves on that time but turns and changes speed by its own step only', () => {
    const t = new Tracks(), top = topSpeed(0), a = accel(0), rate = turnRate(0);
    t.speed = 1;
    // 20° off, far from any stop: a curve; the move covers three steps' time.
    t.plan(0, 20 * RAD, DT, top, a, rate, Infinity, 0, 3 * DT);
    expect(t.next).toBeCloseTo(1 + a * DT, 12);
    expect(Math.abs(t.turnTo)).toBeLessThanOrEqual(rate * DT + 1e-12);
    expect(t.dist).toBeCloseTo(t.next * 3 * DT, 12);
    t.brake(0, DT, a, 3 * DT);
    expect(t.next).toBeCloseTo(1 - a * DT, 12);
    expect(t.dist).toBeCloseTo(t.next * 3 * DT, 12);
  });

  it("counts each track's run, rolls both alike on a climb, brakes without turning, and stands when halted or still", () => {
    const t = new Tracks();
    t.roll(0.05, DT);
    expect([t.runL, t.runR]).toEqual([0.05, 0.05]);
    expect(t.left).toBeCloseTo(0.05 / DT, 12);
    expect(t.right).toBeCloseTo(0.05 / DT, 12);
    t.speed = 1.5;
    t.still();
    expect([t.left, t.right, t.speed]).toEqual([0, 0, 1.5]);
    t.brake(1, DT, 2);
    expect(t.turnTo).toBe(1);
    expect(t.next).toBeCloseTo(1.5 - 2 * DT, 12);
    t.speed = 0.02;
    t.brake(1, DT, 2);
    expect(t.next).toBe(0);
    t.halt();
    expect([t.left, t.right, t.speed]).toEqual([0, 0, 0]);
    expect([t.runL, t.runR]).toEqual([0.05, 0.05]);
  });
});
