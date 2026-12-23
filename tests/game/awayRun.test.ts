import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { AwayRun, type AwayWork } from '../../src/game/awayRun';

const world = (busyUntil = Infinity) => {
  const w = { t: 0, power: 0, work: 0, steps: 0 };
  const run: AwayWork = {
    sun: () => 1,
    power: (dt) => {
      w.t += dt;
      w.power += dt;
    },
    work: (dt) => {
      w.work += dt;
      w.steps++;
    },
    sign: () => String(Math.min(w.t, busyUntil)),
  };
  return { w, run };
};

describe('a base alone (flight design, part 3)', () => {
  it('gets every second it missed, in the steps it takes when you stand there', () => {
    const { w, run } = world(), r = new AwayRun(), site = { at: 100 };
    r.begin(site, site.at);
    r.go(3700, Infinity, run);
    expect(site.at).toBe(3700);
    expect(w.power).toBeCloseTo(3600, 6);
    expect(w.work).toBeCloseTo(3600, 6);
    expect(w.steps).toBeGreaterThanOrEqual(3600 / T.away.step - 1);
  });
  it('stops when its share of the picture is used, and goes on in the next', () => {
    const { w, run } = world(), r = new AwayRun(), site = { at: 0 };
    r.begin(site, 0);
    let clock = 0, pictures = 0;
    while (site.at < 60 && pictures < 10000) {
      const until = clock + 5;
      r.go(60, until, run, () => (clock += 1));
      pictures++;
    }
    expect(pictures).toBeGreaterThan(5);
    expect(w.power).toBeCloseTo(60, 6);
  });
  it('skips a quiet base ahead: its power runs on, its arms only look now and then', () => {
    const { w, run } = world(30), r = new AwayRun(), site = { at: 0 };
    r.begin(site, 0);
    r.go(8 * 3600, Infinity, run);
    expect(w.power).toBeCloseTo(8 * 3600, 3);
    expect(w.work).toBeGreaterThan(60);
    expect(w.work).toBeLessThan(8 * 3600 * 0.15);
  });
});
