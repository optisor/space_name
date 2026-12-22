import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { makeSystem } from '../../src/sky/system';
import { calledAs, calledIn, callsAhead, eclipseAhead, forecastChip, forecastLines } from '../../src/weather/forecast';
import { Weather, devilsNear, isBad, newWeatherNow, type Devil } from '../../src/weather/weather';

const W = T.weather;
const storm = (seed: number) => Weather.of(seed, 'storm')!;

describe('the weather chain (day and night design, 6)', () => {
  it('only worlds with air have weather', () => {
    expect(Weather.of(1, 'moon')).toBeNull();
    expect(Weather.of(1, 'ice')).toBeNull();
    expect(Weather.of(1, 'asteroid')).toBeNull();
    expect(Weather.of(1, 'giant')).not.toBeNull();
  });
  it('is the same for the same seed and clock, in any order asked', () => {
    const a = storm(7), b = storm(7), t = [90000, 10, 40000, 39999];
    const forward = [...t].sort((x, y) => x - y).map((c) => ({ ...a.at(c, newWeatherNow()) }));
    const back = [...t].sort((x, y) => y - x).map((c) => ({ ...b.at(c, newWeatherNow()) })).reverse();
    expect(back).toEqual(forward);
  });
  it('starts fair, never repeats a state, and keeps each within its length', () => {
    for (let seed = 1; seed < 30; seed++) {
      const w = storm(seed);
      expect(w.spell(0).id).toBe('clear');
      for (let n = 1; n < 40; n++) {
        const s = w.spell(n), [lo, hi] = W.states[s.id].mins;
        expect(s.id).not.toBe(w.spell(n - 1).id);
        expect(s.start).toBe(w.spell(n - 1).end);
        expect(s.end - s.start).toBeGreaterThanOrEqual(lo * 60 - 1e-6);
        expect(s.end - s.start).toBeLessThanOrEqual(hi * 60 + 1e-6);
      }
    }
  });
  it('blends: nothing jumps from one second to the next', () => {
    for (const type of ['storm', 'giant'] as const) {
      const w = Weather.of(3, type)!, out = newWeatherNow();
      const keys = ['wind', 'loss', 'murk', 'dust', 'rain', 'devils'] as const;
      let last = { ...w.at(0, out) }, jump = 0;
      for (let t = 1; t < 40000; t++) {
        const now = w.at(t, out);
        for (const k of keys) jump = Math.max(jump, Math.abs(now[k] - last[k]));
        last = { ...now };
      }
      expect(jump).toBeGreaterThan(0);
      expect(jump).toBeLessThan(0.02);
    }
  });
  it('a full dust storm takes 70% of the sun and lets you see about 40 m', () => {
    const w = storm(1);
    w.force = 'duststorm';
    const n = w.at(0, newWeatherNow());
    expect(n.loss).toBeCloseTo(0.7);
    expect(Math.exp(-((n.fog * 40) ** 2))).toBeCloseTo(0.05, 2);
  });
});

describe('dust devils', () => {
  it('move smoothly, come from the seed and the clock, and stay in range', () => {
    const out: Devil[] = [];
    let seen = 0;
    for (let t = 0; t < 400; t += 1) {
      const n = devilsNear(5, 'storm', t, 1, 0, 0, 200, out), at = out.slice(0, n).map((d) => ({ ...d }));
      seen += n;
      for (const d of at) expect(Math.hypot(d.x, d.z)).toBeLessThanOrEqual(200);
      const m = devilsNear(5, 'storm', t + 0.1, 1, 0, 0, 230, out);
      for (const d of at) if (d.strength > 0.1) expect(Math.min(...out.slice(0, m).map((e) => Math.hypot(e.x - d.x, e.z - d.z)))).toBeLessThan(1);
    }
    expect(seen).toBeGreaterThan(100);
    expect(devilsNear(5, 'storm', 10, 0, 0, 0, 200, out)).toBe(0);
  });
});

describe('dust devils as their state comes and goes', () => {
  it('none snaps in or out, and the nearest come first', () => {
    const w = storm(6), now = newWeatherNow(), a: Devil[] = [], b: Devil[] = [];
    let spell = w.spell(1), jump = 0, seen = 0, order = true;
    for (let n = 1; w.spell(n).id !== 'devils'; n++) spell = w.spell(n + 1);
    for (let t = spell.start; t < spell.end + 200; t += 0.5) {
      const na = devilsNear(6, 'storm', t, w.at(t, now).devils, 0, 0, 200, a), nb = devilsNear(6, 'storm', t + 0.1, w.at(t + 0.1, now).devils, 0, 0, 230, b);
      seen += na;
      for (let i = 0; i < na; i++) {
        if (i && a[i].dist < a[i - 1].dist) order = false;
        let left = 0;
        for (let j = 0; j < nb; j++) if (Math.hypot(b[j].x - a[i].x, b[j].z - a[i].z) < 2) left = b[j].strength;
        jump = Math.max(jump, Math.abs(a[i].strength - left));
      }
    }
    expect(seen).toBeGreaterThan(100);
    expect(order).toBe(true);
    expect(jump).toBeLessThan(0.1);
  });
});

describe('the forecast (day and night design, 8)', () => {
  it('is wrong about strength 1 time in 8 and very wrong 1 time in 50', () => {
    let bad = 0, strength = 0, all = 0, wild = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const w = storm(seed);
      for (let n = 1; n < 120; n++) {
        const s = w.spell(n), c = calledAs(w, s);
        all++;
        const very = c === null || (!isBad(s.id) && isBad(c));
        if (very) wild++;
        else if (isBad(s.id)) {
          bad++;
          if (c !== s.id) strength++;
        }
      }
    }
    expect(wild / all).toBeGreaterThan(0.015);
    expect(wild / all).toBeLessThan(0.025);
    expect(strength / bad).toBeGreaterThan(0.105);
    expect(strength / bad).toBeLessThan(0.145);
  });
  it('is off by less the nearer it comes, and always the same way', () => {
    const w = storm(4), s = w.spell(3);
    const off = (ahead: number) => calledIn(w, s, s.start - ahead) - ahead;
    expect(Math.abs(off(3000))).toBeLessThanOrEqual(3000 * W.forecast.timing);
    expect(Math.abs(off(300))).toBeLessThan(Math.abs(off(3000)));
    expect(Math.sign(off(300))).toBe(Math.sign(off(3000)));
    expect(off(0)).toBeCloseTo(0);
  });
  it('the chip warns of called weather within ten minutes, and names it while it blows', () => {
    const sys = makeSystem(2, 'asteroid');
    for (let seed = 1; seed < 60; seed++) {
      const w = storm(seed);
      for (let n = 1; n < 10; n++) {
        const s = w.spell(n);
        if (s.id !== 'duststorm' || calledAs(w, s) !== 'duststorm' || isBad(w.spell(n - 1).id)) continue;
        expect(forecastChip(w, sys, s.start - 240)!.text).toMatch(/^Dust storm in [345] min$/);
        expect(forecastChip(w, sys, s.start + 60)!.text).toMatch(/^Dust storm · changing in /);
        return;
      }
    }
    throw new Error('no dust storm found');
  });
  it('in bad weather the chip still warns of what follows it', () => {
    const sys = makeSystem(2, 'asteroid');
    let n = 0;
    for (let seed = 1; seed < 80; seed++) {
      const w = storm(seed);
      for (let k = 2; k < 20; k++) {
        const s = w.spell(k);
        if (s.id !== 'duststorm' || w.spell(k - 1).id !== 'devils' || calledAs(w, s) !== 'duststorm') continue;
        n++;
        expect(forecastChip(w, sys, s.start - 200)!.text).toMatch(/^Dust devils · dust storm in [345] min$/);
      }
    }
    expect(n).toBeGreaterThan(5);
  });
  it('the page has every sunset and sunrise of its hours', () => {
    const sys = makeSystem(3, 'storm');
    sys.dayLength = 7200;
    const suns = forecastLines(null, sys, 0, 40).filter((l) => /sunset|sunrise/.test(l.text));
    expect(suns.length).toBeGreaterThanOrEqual(3);
  });
  it('eclipses are exact, and the page lists what comes soonest first', () => {
    let sys = makeSystem(1, 'moon');
    let e = null as ReturnType<typeof eclipseAhead>;
    for (let seed = 1; !e; seed++) e = eclipseAhead((sys = makeSystem(seed, 'moon')), 0, 60000);
    const again = eclipseAhead(sys, e.in - 600 > 0 ? e.in - 600 : 0, 900);
    expect(again).not.toBeNull();
    expect(forecastChip(null, sys, Math.max(0, e.in - 300))!.text).toMatch(/^Eclipse/);
    const w = storm(9), calls = callsAhead(w, 0, W.forecast.page);
    expect(calls.map((c) => c.in)).toEqual(calls.map((c) => c.in).sort((a, b) => a - b));
    const lines = forecastLines(w, sys, 0, 8);
    expect(lines.length).toBeLessThanOrEqual(8);
    expect(lines[0].text).toBe('Now: Clear');
  });
});
