import { describe, expect, it } from 'vitest';
import { HER_LESSONS, HER_WARNS, LANDER_LESSONS, LANDER_WARNS, type HerLesson, type LanderLesson, type LanderSeen, type LineId } from '../../src/data/lessons';
import { PLANET_TYPES, type PlanetTypeId } from '../../src/data/planetTypes';
import { NO_PARTS } from '../../src/data/ships';
import type { FlightInput } from '../../src/game/flight';
import { Flying, type FlyingHost } from '../../src/game/flying';
import { crashLine, Instructor, newHerSeen, newLanderSeen, placeHer, seeHer, seeLander } from '../../src/game/instructor';
import { ShipState } from '../../src/game/shipState';
import { ShuttlePilot } from '../../src/game/shuttlePilot';
import { Autopilot } from '../../src/space/guide';
import { bodyOf } from '../../src/space/system';
import { NO_HANDS, Voyage, type Hands } from '../../src/space/voyage';
import { TestPilot } from './testPilot';

const SIZE = 4000, X = 2000, Z = 2000, DT = 1 / 60;
interface Run { said: LineId[]; passed: boolean; failed: LineId | null; s: number }
type Pilot = (f: Flying, h: FlyingHost, seen: LanderSeen, part: number, s: number) => Readonly<FlightInput>;
const IDLE: FlightInput = { engine: false, forward: 0, right: 0, left: 0 };

/** Flies one leg of a lesson over flat ground until it is passed, has to begin again, or `most` s went by. */
function flyLeg(l: LanderLesson, n: number, pilot: Pilot, most = 240): Run {
  const leg = l.legs[n], from = leg.from, t = PLANET_TYPES[from.world.split('-')[0] as PlanetTypeId], state = new ShipState({ x: X, y: 0, z: Z });
  state.become('basic', NO_PARTS());
  const seen = newLanderSeen(), said: LineId[] = [];
  let crashed = false;
  const host: FlyingHost = {
    gravity: t.gravity, air: t.wind > 0, wind: { x: 0, z: 0 }, size: SIZE, solid: (_x, y) => -y, ground: () => 0, cargoKg: () => (from.full ? state.spec.holdKg : 0), clear: () => true, say: () => {},
    tookOff: () => {}, landed: (touch) => (seen.touch = touch.verdict as 'safe'), wrecked: () => (crashed = true), away: () => (seen.away = fly.view.height), arrived: () => {},
  };
  const fly = new Flying(state, host, []), mark = from.mark === null ? null : { x: X, z: Z - from.mark };
  fly.put(X + from.aside, Z, 0, from.up, from.fuel);
  const i = new Instructor(leg, LANDER_WARNS);
  let s = 0;
  for (; s < most && !i.passed && !i.failed && !crashed; s += DT) {
    const k = 0.6 + 0.4 * Math.sin(s * 0.7) * Math.sin(s * 0.23);
    host.wind.x = t.wind * t.windDir[0] * k;
    host.wind.z = t.wind * t.windDir[1] * k;
    fly.step(DT, pilot(fly, host, seen, i.part, s), true);
    i.see(DT, seeLander(fly, host, mark, seen));
    said.push(...i.take().map((o) => o.line));
  }
  return { said, passed: i.passed, failed: crashed ? 'crashDown' : i.failed, s };
}
/** The lines of the parts, as a good flight hears them. */
const good = (l: LanderLesson | HerLesson, n: number) => l.legs[n].parts.map((p) => p.say);

/** As a careful pupil flies each lesson. */
const landing = (): Pilot => {
  let p: ShuttlePilot | null = null;
  return (f, h) => (p ??= new ShuttlePilot('save', f.state, h)).fly(f.flight, f.state, h);
};
const PUPILS: Record<string, () => Pilot> = {
  l1: () => (f) => ({ ...IDLE, engine: f.flight.vy < Math.max(-1.5, Math.min(2, (16 - f.view.height) * 0.4)) }),
  l2: () => {
    const p = new TestPilot({ x: X, z: Z - 150 });
    return (f, h) => {
      const k = p.down(f.flight, h, Math.max(30, f.view.height), 0);
      k.engine = f.flight.vy < Math.max(-1, Math.min(3, (30 - f.view.height) * 0.4));
      return k;
    };
  },
  l3: landing,
  l4: () => (f, h) => new TestPilot({ x: X, z: Z }).up(f.flight, h, f.view.height),
  l5: landing,
};

describe('the lander\'s lessons', () => {
  for (const l of LANDER_LESSONS) l.legs.forEach((_, n) => {
    it(`${l.name}, ${n + 1}: a careful pupil passes, and hears only what to do next`, () => {
      const r = flyLeg(l, n, PUPILS[l.id]());
      expect({ passed: r.passed, failed: r.failed, said: r.said }).toEqual({ passed: true, failed: null, said: good(l, n) });
      expect(r.s).toBeLessThan(150);
    });
    it(`${l.name}, ${n + 1}: one who does nothing does not`, () => {
      const r = flyLeg(l, n, () => IDLE, 60);
      expect(r.passed).toBe(false);
      // On the ground he is told again how to begin; falling, that he is too fast.
      expect(r.said).toContain(l.legs[n].from.up === null ? l.legs[n].parts[0].help[0] : 'sink');
    });
  });
  it('says so when you leave the land instead of climbing', () => {
    const r = flyLeg(LANDER_LESSONS[3], 0, (f) => ({ ...IDLE, engine: f.flight.vy < 1, forward: f.flight.tiltF < 0.7 ? 1 : 0 }), 600);
    expect([r.passed, r.failed]).toEqual([false, 'edge']);
  });
});

describe('one who gets nowhere', () => {
  const hover = (f: Flying, h: number) => f.flight.vy < Math.max(-2, Math.min(3, (h - f.view.height) * 0.4));
  /** Two minutes of the second lesson, flown badly. */
  const SLOW: Record<string, Pilot> = {
    'hovers and goes nowhere': (f) => ({ ...IDLE, engine: hover(f, 25) }),
    'flies past the light, back and forth': (f) => {
      const d = Math.sign(f.flight.z - (Z - 150));
      return { ...IDLE, engine: hover(f, 25), forward: f.flight.tiltF * d < 0.3 ? d : 0 };
    },
    'flies on and on': (f) => ({ ...IDLE, engine: hover(f, 25), forward: f.flight.tiltF < 0.2 ? 1 : 0 }),
  };
  for (const [name, pilot] of Object.entries(SLOW)) it(`${name}: never hears the same words twice in a row, nor much at all`, () => {
    const { said } = flyLeg(LANDER_LESSONS[1], 0, pilot, 120);
    expect(said.filter((l, k) => l === said[k - 1]), said.join(' ')).toEqual([]);
    expect(said.length, said.join(' ')).toBeLessThan(10);
  });
  it('is not told off for flying sideways on the way to the light, but for being low', () => {
    const i = new Instructor(LANDER_LESSONS[1].legs[0], LANDER_WARNS), s: LanderSeen = { ...newLanderSeen(), up: true, height: 25, far: 150, brakes: 3 };
    i.see(DT, s);
    i.see(DT, s);
    i.take();
    i.see(DT, { ...s, height: 9, climb: -1, side: 8 });
    expect(i.take().map((o) => o.line)).toEqual(['l2Low']);
  });
});

describe('what goes wrong in the lander', () => {
  const over = (o: Partial<LanderSeen>): LanderSeen => ({ ...newLanderSeen(), up: true, height: 60, climb: -1, brakes: 3, ...o });
  const hears = (s: LanderSeen) => {
    const i = new Instructor<LanderSeen>(null, LANDER_WARNS, 'freeLander');
    i.take();
    i.see(DT, s);
    return i.take().map((o) => o.line);
  };
  it.each<[LineId, Partial<LanderSeen>]>([
    ['sink', { height: 20, climb: -15 }], ['side', { height: 10, side: 4 }], ['tilt', { height: 5, tilt: 18 }], ['over', { height: 300, tilt: 55 }], ['steep', { height: 12, slope: 28 }], ['tankLow', { fuel: 0.1 }], ['tankOut', { fuel: 0 }],
  ])('%s', (line, s) => expect(hears(over(s))).toEqual([line]));
  it('is quiet when all is well', () => expect(hears(over({ height: 8, climb: -2, side: 1, tilt: 5, slope: 6 }))).toEqual([]));
  /** What is heard, and when, while it stays as `s` tells. */
  const hearing = (i: Instructor<LanderSeen>, most: number, s: (t: number) => LanderSeen) => {
    const at: [number, LineId][] = [];
    for (let t = 0; t < most; t += 0.1) {
      i.see(0.1, s(t));
      for (const o of i.take()) at.push([Math.round(t), o.line]);
    }
    return at;
  };
  const free = () => {
    const i = new Instructor<LanderSeen>(null, LANDER_WARNS, 'freeLander');
    i.take();
    return i;
  };
  it('is said in other words the next time, and ever more seldom while it lasts', () => {
    expect(hearing(free(), 60, () => over({ height: 20, climb: -15 }))).toEqual([[0, 'sink'], [8, 'sink2'], [24, 'sink'], [56, 'sink2']]);
  });
  it('is new again once it was well for a while', () => {
    const h = hearing(free(), 60, (t) => over(t < 1 || t > 40 ? { height: 20, climb: -15 } : {}));
    expect(h.slice(0, 2)).toEqual([[0, 'sink'], [40, 'sink']]);
  });
  it('low fuel is said once, and does not silence the rest', () => {
    expect(hearing(free(), 40, (t) => over(t > 20 ? { fuel: 0.1, tilt: 55 } : { fuel: 0.1 })).slice(0, 2)).toEqual([[0, 'tankLow'], [20, 'over']]);
  });
  it('names what broke the ship', () => {
    const t = { down: 1, side: 0, tilt: 0, slope: 0, verdict: 'wreck' as const };
    expect([crashLine({ ...t, down: 9 }), crashLine({ ...t, side: 7 }), crashLine({ ...t, tilt: 40 }), crashLine({ ...t, slope: 30 })]).toEqual(['crashDown', 'crashSide', 'crashTilt', 'crashSteep']);
  });
});

// ---------- the mothership ----------

/** `hands` flies her, given the voyage and the part of the lesson. */
function flyHer(l: HerLesson, hands: (y: Voyage, part: number) => Hands, most = 1500): Run & { burnt: number } {
  const y = new Voyage([], () => 0, 0), leg = l.legs[0], seen = newHerSeen();
  placeHer(y, leg.from);
  const i = new Instructor(leg, HER_WARNS), said: LineId[] = [], full = y.fuel;
  let s = 0, failed: LineId | null = null;
  for (; s < most && !i.passed && !i.failed && !failed; s += 0.1) {
    const e = y.step(0.1, hands(y, i.part));
    if (e?.kind === 'hit') failed = 'fell';
    if (e?.kind === 'arrived') seen.at = e.at.id;
    seen.burnt = full - (e?.kind === 'arrived' ? y.safe.fuel : y.fuel);
    i.see(0.1, seeHer(y, seen));
    said.push(...i.take().map((o) => o.line));
  }
  return { said, passed: i.passed, failed: failed ?? i.failed, s, burnt: seen.burnt };
}

describe('the mothership\'s lessons', () => {
  for (const l of HER_LESSONS) {
    it(`${l.name}: a careful pupil passes, and hears only what to do next`, () => {
      const save = new Autopilot('save');
      const r = flyHer(l, (y, part) => {
        if (l.id === 'h2' && part === 0) y.setTarget(bodyOf(y.bodies, 'moon-1001')!);
        if (l.id === 'h3' && part === 0) {
          if (!y.flipping) y.flip();
          return NO_HANDS;
        }
        return save.look(y);
      });
      expect({ passed: r.passed, failed: r.failed, said: r.said }, `${r.s.toFixed(0)} s, ${r.burnt.toFixed(0)} t`).toEqual({ passed: true, failed: null, said: good(l, 0) });
    });
    it(`${l.name}: one who does nothing does not`, () => {
      const r = flyHer(l, () => NO_HANDS, 100);
      expect(r.passed).toBe(false);
      expect(r.said.length).toBeGreaterThan(1);
      expect(r.said.filter((k, n) => k === r.said[n - 1]), r.said.join(' ')).toEqual([]);
    });
  }
  it('says nothing of the worlds passed over while a target is chosen', () => {
    const i = new Instructor(HER_LESSONS[1].legs[0], HER_WARNS);
    i.take();
    i.see(DT, { ...newHerSeen(), target: 'giant-1004', closing: -0.3, aim: 90 });
    expect(i.take()).toEqual([]);
  });
  it('saving fuel is not passed at full speed', () => {
    const fast = new Autopilot('fast'), r = flyHer(HER_LESSONS[4], (y) => fast.look(y));
    expect([r.passed, r.failed]).toEqual([false, 'h5Spent']);
  });
});
