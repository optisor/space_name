import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { Dose } from '../../src/game/dose';
import { makeSystem } from '../../src/sky/system';
import { forecastChip, forecastLines } from '../../src/weather/forecast';
import { eruptionOf, frostOf, geyserAt, spaceAt, spaceCall, spaceSpell, type SpaceKind } from '../../src/weather/space';

const S = T.space, KINDS: SpaceKind[] = ['solar', 'meteors'];

describe('space weather (day and night design, 9)', () => {
  it('comes about as often as set, inside its own stretch, never in the first', () => {
    for (const kind of KINDS) {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++) {
        expect(spaceSpell(seed, kind, 0)).toBeNull();
        for (let i = 1; i <= 20; i++) {
          const s = spaceSpell(seed, kind, i);
          if (!s) continue;
          n++;
          expect(s.start).toBeGreaterThanOrEqual(i * S[kind].every);
          expect(s.end).toBeLessThanOrEqual((i + 1) * S[kind].every);
        }
      }
      expect(Math.abs(n / 4000 - S[kind].chance)).toBeLessThan(0.03);
    }
  });
  it('rises, holds and falls', () => {
    let s = null, seed = 0;
    while (!s) s = spaceSpell(++seed, 'solar', 1);
    expect(spaceAt(seed, 'solar', s.start - 1)).toBe(0);
    expect(spaceAt(seed, 'solar', s.start + S.solar.ramp / 2)).toBeCloseTo(0.5);
    expect(spaceAt(seed, 'solar', (s.start + s.end) / 2)).toBe(1);
    expect(spaceAt(seed, 'solar', s.end + 1)).toBe(0);
  });
  it('is mostly called ahead, the nearer the closer, and once in a while missed or made up', () => {
    let real = 0, missed = 0, none = 0, made = 0;
    for (let seed = 1; seed <= 3000; seed++) {
      const s = spaceSpell(seed, 'solar', 1);
      if (s) {
        real++;
        const call = spaceCall(seed, 'solar', s.start - 300, 500);
        if (call === null) missed++;
        else expect(Math.abs(call - 300)).toBeLessThanOrEqual(300 * T.weather.forecast.timing + 1e-6);
      } else {
        none++; // the next stretch's real one is never called this near
        if (spaceCall(seed, 'solar', S.solar.every, S.solar.every * 0.74) !== null) made++;
      }
    }
    for (const share of [missed / real, made / none]) {
      expect(share).toBeGreaterThan(0.008);
      expect(share).toBeLessThan(0.035);
    }
  });
  it('geysers blow now and then, each to its own rhythm', () => {
    const G = S.geyser;
    let on = 0;
    const seen = new Set<number>();
    for (let t = 0; t < 6000; t++) {
      if (geyserAt(3, 40, -25, t) > 0) {
        on++;
        seen.add(eruptionOf(3, 40, -25, t));
      }
    }
    expect(on / 6000).toBeGreaterThan(G.blow / G.every[1] / 1.5);
    expect(on / 6000).toBeLessThan((G.blow / G.every[0]) * 1.5);
    expect(seen.size).toBeGreaterThan(6);
    let differ = 0;
    for (let t = 0; t < 3000; t += 10) if (geyserAt(3, 40, -25, t) > 0 !== geyserAt(3, 90, 12, t) > 0) differ++;
    expect(differ).toBeGreaterThan(10);
  });
});

describe('the radiation dose (day and night design, 9)', () => {
  const run = (d: Dose, s: number, k: number) => {
    const out: string[] = [];
    for (let t = 0; t < s; t++) {
      const e = d.step(1, k);
      if (e) out.push(e);
    }
    return out;
  };
  it('builds in the open with warnings on the way, then the slow death', () => {
    const d = new Dose();
    expect(run(d, S.dose.full + 2, 1)).toEqual(['half', 'high', 'limit']);
    expect(run(d, S.dose.sicken + 5, 1)).toEqual(['sick', 'dying', 'dead']);
    expect(d.share).toBe(S.dose.most);
  });
  it('fades under cover, and falling back under the limit ends the sickness', () => {
    const d = new Dose();
    run(d, S.dose.full * 1.1, 1);
    expect(d.sick).toBeGreaterThan(0);
    expect(run(d, S.dose.fade * 0.2, 0)).toEqual(['safe']);
    expect(d.share).toBeLessThan(1);
    expect(d.sick).toBe(0);
  });
  it('never kills anyone who gets under cover, however late', () => {
    const d = new Dose();
    run(d, S.dose.full + S.dose.sicken - 5, 1);
    expect(d.sick).toBeGreaterThan(S.dose.sicken * 0.9);
    expect(run(d, S.dose.fade, 0)).toEqual(['safe']);
  });
  it('is saved, and a bad record is no dose', () => {
    const d = new Dose();
    run(d, 100, 1);
    expect(Dose.fromJSON(JSON.parse(JSON.stringify(d.toJSON())))).toEqual(d);
    expect(run(Dose.fromJSON({ share: 1.1, sick: 9999 }), 3, 1)).toEqual(['dead']);
    for (const bad of [undefined, null, 3, {}, { share: -1, sick: 0 }, { share: NaN, sick: 0 }]) expect(Dose.fromJSON(bad).share).toBe(0);
  });
});

describe('the forecast of space weather', () => {
  const sys = makeSystem(2, 'moon');
  it('puts a solar storm before all else, and warns of it 5 to 10 minutes ahead', () => {
    expect(forecastChip(null, sys, 100, { seed: 1, force: 'solar' })).toEqual({ text: 'Solar storm: get under cover', warn: true });
    expect(forecastLines(null, sys, 100, 8, { seed: 1, force: 'solar' })[0]).toMatchObject({ text: expect.stringMatching(/solar storm/), warn: true });
    let found = 0;
    for (let seed = 1; seed < 60; seed++) {
      const s = spaceSpell(seed, 'solar', 1);
      if (!s || spaceCall(seed, 'solar', s.start - 300, 500) === null) continue;
      found++;
      expect(forecastChip(null, sys, s.start - 300, { seed })!.text).toMatch(/^Solar storm in [3-7] min$/);
    }
    expect(found).toBeGreaterThan(5);
  });
});

describe('frost round a geyser', () => {
  it('settles while it blows, never jumps, fades, and is worked out from the clock alone', () => {
    let last = frostOf(3, 40, 90, 0), most = 0;
    for (let t = 0.5; t < 1500; t += 0.5) {
      const w = frostOf(3, 40, 90, t);
      expect(Math.abs(w - last)).toBeLessThan(0.02);
      last = w;
      most = Math.max(most, w);
    }
    expect(most).toBeGreaterThan(0.95);
  });
});
