import { describe, expect, it } from 'vitest';
import { makeSystem, type StarSystem } from '../../src/sky/system';
import { anySunUp, clockText, dayLengthText, discCover, localHour, nextSunEvent, newSkyNow, skyAt, skyChipText, skyDir, type Vec3 } from '../../src/sky/sky';

/** A plain one-sun system on the equator with the sun on the equator: noon overhead. */
function plain(extra: Partial<StarSystem> = {}): StarSystem {
  return {
    suns: [{ cls: 'G', colour: 0xffffff, brightness: 1, radius: 0.005, offset: 0, dec: 0 }], bodies: [], isMoon: false, belt: false,
    dayLength: 7200, landHour: 0, latitude: 0, sunDec: 0, ...extra,
  };
}
const at = (sys: StarSystem, hour: number) => (hour / 24) * sys.dayLength;

describe('skyDir', () => {
  it('puts hour angle 0, declination 0 straight up on the equator', () => {
    const v = skyDir(0, 0, 0, [0, 0, 0]);
    expect(v[1]).toBeCloseTo(1);
  });
  it('rises in the east (hour angle −90° is +x)', () => {
    const v = skyDir(-Math.PI / 2, 0, 0, [0, 0, 0]);
    expect(v[0]).toBeCloseTo(1);
    expect(v[1]).toBeCloseTo(0);
  });
  it('is a unit vector', () => {
    const v = skyDir(0.7, 0.3, -0.5, [0, 0, 0]);
    expect(Math.hypot(...v)).toBeCloseTo(1);
  });
});

describe('discCover', () => {
  it('is 0 apart, 1 fully covered, 0.5-ish half over', () => {
    expect(discCover(1, 1, 3)).toBe(0);
    expect(discCover(1, 2, 0.5)).toBe(1);
    expect(discCover(1, 1, 0)).toBeCloseTo(1);
    const half = discCover(1, 100, 100); // a huge disc whose edge runs through the sun's middle
    expect(half).toBeGreaterThan(0.45);
    expect(half).toBeLessThan(0.55);
  });
  it('covers a small sun by a smaller moon by the area ratio when inside', () => {
    expect(discCover(1, 0.5, 0)).toBeCloseTo(0.25);
  });
});

describe('skyAt', () => {
  it('has the sun highest at noon and below the horizon at midnight', () => {
    const sys = plain();
    const noon = skyAt(sys, at(sys, 12));
    expect(noon.suns[0].height).toBeCloseTo(1, 3);
    expect(noon.solar).toBeCloseTo(1, 3);
    const night = skyAt(sys, at(sys, 0));
    expect(night.suns[0].height).toBeLessThan(0);
    expect(night.solar).toBe(0);
    expect(night.suns[0].light).toBe(0);
  });
  it('starts at the landing hour', () => {
    const sys = plain({ landHour: 8 });
    expect(localHour(sys, 0)).toBeCloseTo(8);
    expect(localHour(sys, sys.dayLength / 2)).toBeCloseTo(20);
  });
  it('shows the fixed parent full at midnight and new at noon, with its lit side to the sun', () => {
    const sys = plain({
      isMoon: true, belt: false,
      bodies: [{ kind: 'banded', radius: 0.15, albedo: 0.5, colours: [0, 0, 0], rings: false, fixed: { ha: 0, dec: 0.3 }, period: 0, phase0: 0, tilt: 0, node0: 0, nodeDays: 1 }],
    });
    const mid = skyAt(sys, at(sys, 0)), noon = skyAt(sys, at(sys, 12)), eve = skyAt(sys, at(sys, 18));
    expect(mid.bodies[0].lit).toBeGreaterThan(0.95);
    expect(noon.bodies[0].lit).toBeLessThan(0.05);
    expect(eve.bodies[0].lit).toBeGreaterThan(0.4);
    expect(eve.bodies[0].lit).toBeLessThan(0.6);
    // The parent does not move.
    expect(mid.bodies[0].dir).toEqual(noon.bodies[0].dir);
    // A full parent lights the night; a bare sky gives only starlight.
    expect(mid.night).toBeGreaterThan(skyAt(plain(), at(plain(), 0)).night * 5);
  });
  it('dims a sun by the share a body covers', () => {
    // The parent sits exactly where the sun is at noon: a total eclipse at noon.
    const sys = plain({
      isMoon: true, belt: false,
      bodies: [{ kind: 'rocky', radius: 0.1, albedo: 0.3, colours: [0, 0, 0], rings: false, fixed: { ha: 0, dec: 0 }, period: 0, phase0: 0, tilt: 0, node0: 0, nodeDays: 1 }],
    });
    const noon = skyAt(sys, at(sys, 12));
    expect(noon.suns[0].covered).toBe(1);
    expect(noon.solar).toBe(0);
    const later = skyAt(sys, at(sys, 14));
    expect(later.suns[0].covered).toBe(0);
  });
  it('adds a second sun\'s light to the solar share, at most 1', () => {
    const sys = plain();
    sys.suns.push({ cls: 'K', colour: 0xffd8a8, brightness: 0.5, radius: 0.003, offset: 0.4, dec: 0 });
    const s = skyAt(sys, at(sys, 12));
    expect(s.suns.length).toBe(2);
    expect(s.solar).toBe(1);
    const afternoon = skyAt(sys, at(sys, 15));
    expect(afternoon.suns[1].height).toBeGreaterThan(0);
    expect(afternoon.solar).toBeGreaterThan(afternoon.suns[0].height);
  });
  it('keeps the chip on the sun while only a second sun is up', () => {
    const sys = plain();
    sys.suns.push({ cls: 'K', colour: 0xffd8a8, brightness: 0.5, radius: 0.003, offset: 0.7, dec: 0 });
    let found = -1;
    for (let h = 0; h < 24; h += 0.05) {
      const n = skyAt(sys, at(sys, h));
      if (n.suns[0].height <= 0 && n.suns[1].height > 0) { found = h; break; }
    }
    expect(found).toBeGreaterThan(0);
    const t = at(sys, found), n = skyAt(sys, t);
    expect(anySunUp(n)).toBe(true);
    expect(skyChipText(sys, t, n)).toMatch(/^☀/);
  });
  it('reuses out without allocating new arrays', () => {
    const sys = makeSystem(42, 'storm');
    const out = newSkyNow(sys);
    const suns = out.suns, dir = out.suns[0].dir;
    skyAt(sys, 100, out);
    expect(out.suns).toBe(suns);
    expect(out.suns[0].dir).toBe(dir);
  });
  it('is the same for the same system and clock', () => {
    const sys = makeSystem(9, 'giant');
    expect(skyAt(sys, 4321)).toEqual(skyAt(sys, 4321));
  });
});

describe('clock text', () => {
  it('formats the local hour', () => {
    expect(clockText(0)).toBe('00:00');
    expect(clockText(14.5)).toBe('14:30');
    expect(clockText(23.999)).toBe('23:59');
  });
  it('finds the next sunset in the afternoon and sunrise at night', () => {
    const sys = plain();
    const pm = nextSunEvent(sys, at(sys, 15))!;
    expect(pm.kind).toBe('sunset');
    expect(Math.abs(pm.in - at(sys, 3))).toBeLessThanOrEqual(sys.dayLength / 720); // within one search step
    expect(nextSunEvent(sys, at(sys, 22))!.kind).toBe('sunrise');
  });
  it('writes the chip and the day length', () => {
    const sys = plain();
    const t = at(sys, 15);
    expect(skyChipText(sys, t, skyAt(sys, t))).toBe('☀ 15:00 · sunset in 15 min');
    const n = at(sys, 22);
    expect(skyChipText(sys, n, skyAt(sys, n))).toMatch(/^☾ 22:00 · sunrise in \d+ min$/);
    expect(dayLengthText(sys)).toBe('Day: 2 h 0 min');
  });
});
