import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { breathCue } from '../../src/game/breathing';
import { Helmet, Sway, airTemp, coldOf, effortOf, sunSeen, type HelmetInput } from '../../src/game/helmet';

const H = T.helmet;
const still: HelmetInput = { speed: 0, jetting: false, digging: false, load: 0, hurt: false, oxygen: 1, suffocating: 0, cold: 0, dust: 0, rain: 0, inside: false };
const run = { ...still, speed: T.onFoot.run };
/** Steps `s` seconds and tells the least and most fog of the last ten, and the breaths begun in them. */
function live(h: Helmet, i: HelmetInput, s: number): { low: number; high: number; breaths: { gain: number; period: number }[] } {
  let low = 1, high = 0;
  const breaths: { gain: number; period: number }[] = [], dt = 1 / 60;
  for (let t = 0; t < s; t += dt) {
    h.step(dt, i);
    if (t < s - 10) continue;
    low = Math.min(low, h.fog);
    high = Math.max(high, h.fog);
    if (h.started) breaths.push(h.started);
  }
  return { low, high, breaths };
}

describe('the breath on the glass', () => {
  it('comes and goes with each breath, faintly at rest', () => {
    const r = live(new Helmet(), still, 40);
    expect(r.high).toBeGreaterThan(0.1);
    expect(r.high).toBeLessThan(0.45);
    expect(r.low).toBeLessThan(r.high * 0.4);
    expect(r.breaths.length).toBeGreaterThanOrEqual(2);
    expect(r.breaths.length).toBeLessThanOrEqual(3);
  });

  it('is thicker, quicker and louder after running, and settles again', () => {
    const h = new Helmet(), calm = live(h, still, 30), hard = live(h, run, 40);
    expect(hard.high).toBeGreaterThan(calm.high * 1.15);
    expect(hard.breaths.length).toBeGreaterThan(calm.breaths.length);
    expect(hard.breaths[0].gain).toBeGreaterThan(calm.breaths[0].gain * 2);
    expect(live(h, still, 70).high).toBeLessThan(calm.high * 1.1);
  });

  it('is thicker and slower to clear in the cold', () => {
    const warm = live(new Helmet(), still, 40), cold = live(new Helmet(), { ...still, cold: 1 }, 40);
    expect(cold.high).toBeGreaterThan(warm.high * 1.2);
    expect(cold.low).toBeGreaterThan(warm.low);
  });

  it('never hides the view, even at the worst', () => {
    const r = live(new Helmet(), { ...run, digging: true, load: 1, hurt: true, cold: 1 }, 90);
    expect(r.high).toBeLessThan(0.75);
  });

  it('without air it breathes as suffocation does', () => {
    const h = new Helmet(), r = live(h, { ...still, oxygen: 0, suffocating: 0.5 }, 30);
    expect(r.breaths[0]).toEqual(breathCue(0.5));
  });
});

describe('effort', () => {
  it('rises from standing to walking, running and digging, and with thin air', () => {
    const walk = effortOf({ ...still, speed: T.onFoot.walk });
    expect(effortOf(still)).toBe(0);
    expect(walk).toBeCloseTo(H.effort.walk);
    expect(effortOf(run)).toBeCloseTo(H.effort.run);
    expect(effortOf({ ...still, digging: true })).toBeCloseTo(H.effort.dig);
    expect(effortOf({ ...still, oxygen: 0.01 })).toBeCloseTo(H.effort.thin);
    expect(effortOf({ ...run, digging: true, jetting: true, hurt: true })).toBe(1);
  });
});

describe('frost and dust', () => {
  it('frost creeps in outside in the cold and melts inside', () => {
    const h = new Helmet();
    live(h, { ...still, cold: 1 }, H.frost.grow / 2);
    expect(h.frost).toBeCloseTo(0.5, 1);
    live(h, { ...still, cold: 1, inside: true }, H.frost.melt);
    expect(h.frost).toBe(0);
  });

  it('dust gathers with broken blocks and storms, rain washes it, and it is gone soon after going inside', () => {
    const h = new Helmet();
    h.broke(30);
    expect(h.dust).toBeCloseTo(30 * H.dust.block);
    h.broke(1000);
    expect(h.dust).toBe(1);
    live(h, { ...still, rain: 1 }, 10);
    expect(h.dust).toBeCloseTo(1 - 10 * H.dust.wash, 1);
    live(h, { ...still, inside: true }, H.dust.inside);
    expect(h.dust).toBe(0);
    live(h, { ...still, dust: 1 }, 10);
    expect(h.dust).toBeGreaterThan(0.1);
  });

  it('a hot world never freezes, an ice world always does, and a moon only at night', () => {
    expect(coldOf(airTemp(45, 0, true))).toBe(0);
    expect(coldOf(airTemp(-160, 1, false))).toBeGreaterThan(0.5);
    expect(coldOf(airTemp(-25, 1, false))).toBe(0);
    expect(coldOf(airTemp(-25, 0, false))).toBeGreaterThan(0.5);
  });
});

describe('the sun on the glass', () => {
  const eye = { x: 0, y: 10, z: 0 }, low: [number, number, number] = [Math.cos(0.2), Math.sin(0.2), 0];
  it('is hidden by a wall near by, a hill farther off, and the ground at night', () => {
    expect(sunSeen(eye, low, () => 0, () => 0)).toBe(true);
    expect(sunSeen(eye, low, (x) => (x > 4 && x < 6 ? 1 : 0), () => 0)).toBe(false);
    expect(sunSeen(eye, low, () => 0, (x) => (x > 40 ? 60 : 0))).toBe(false);
    // A mountain far off, and a ridge no wider than a house at that distance.
    expect(sunSeen(eye, low, () => 0, (x) => (x > 600 && x < 900 ? 220 : 0))).toBe(false);
    expect(sunSeen(eye, low, () => 0, (x) => (x > 1500 && x < 1525 ? 400 : 0))).toBe(false);
    expect(sunSeen(eye, low, () => 0, (x) => (x > 600 && x < 900 ? 100 : 0))).toBe(true);
    expect(sunSeen(eye, [1, -0.1, 0], () => 0, () => 0)).toBe(false);
  });
});

describe('the sway of the readings', () => {
  it('follows a turn, never past its most, comes back, and takes the short way round', () => {
    const s = new Sway();
    s.step(0.016, Math.PI - 0.01, 0);
    s.step(0.016, -Math.PI + 0.01, 0);
    expect(Math.abs(s.x)).toBeLessThan(H.sway.most * 0.2);
    for (let i = 1; i < 60; i++) s.step(0.016, i * 0.5, 0);
    expect(s.x).toBeGreaterThan(H.sway.most * 0.9);
    expect(s.x).toBeLessThanOrEqual(H.sway.most);
    for (let i = 0; i < 90; i++) s.step(0.016, 59 * 0.5, 0);
    expect(Math.abs(s.x)).toBeLessThan(0.1);
  });
});
