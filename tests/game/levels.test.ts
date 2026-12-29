import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { blobToPlanet } from '../../src/blob/planetBlob';
import { coughAt, LEVELS, warnsOf, type Circle, type Level } from '../../src/data/levels';
import type { LineId } from '../../src/data/lessons';
import { PLANET_TYPES, type PlanetTypeId } from '../../src/data/planetTypes';
import { NO_PARTS } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import type { FlightInput } from '../../src/game/flight';
import { Flying, type FlyingHost } from '../../src/game/flying';
import { Instructor, newLanderSeen, seeLander } from '../../src/game/instructor';
import { scoreOf, type Landing } from '../../src/game/levelScore';
import { ShipState } from '../../src/game/shipState';
import { ShuttlePilot } from '../../src/game/shuttlePilot';
import type { PlanetData } from '../../src/planetgen/generate';
import { gustAt } from '../../src/weather/weather';

const DT = 1 / 60, file = (w: string) => `planets/${w}.planet`, there = existsSync(file('moon-1001'));
const worlds = new Map<string, Promise<PlanetData>>();
const world = (w: string) => worlds.get(w) ?? worlds.set(w, blobToPlanet(new Uint8Array(readFileSync(file(w))))).get(w)!;
const IDLE: FlightInput = { engine: false, forward: 0, right: 0, left: 0 };

/** Flies a level over its real land until it is passed, fails or crashes; `flies`: by the autopilot, else nobody does. */
async function fly(l: Level, flies: boolean, most = 400, share = 0.75) {
  const p = await world(l.legs[0].from.world), t = PLANET_TYPES[p.meta.typeId as PlanetTypeId], leg = l.legs[0], from = leg.from, h = (x: number, z: number) => p.heights.height(x, z);
  const state = new ShipState({ x: from.at!.x, y: 0, z: from.at!.z }), seen = newLanderSeen(), said: LineId[] = [], landings: Landing[] = [];
  state.become(l.lander, NO_PARTS());
  let full = from.full, crash = '', mark: Circle | null = leg.parts[0].at!;
  const host: FlyingHost = {
    gravity: t.gravity, air: l.weather !== null, wind: { x: 0, z: 0 }, size: p.meta.size, solid: (x, y, z) => h(x, z) - y, ground: h, cargoKg: () => (full ? state.spec.holdKg : 0), clear: () => true, say: () => {},
    tookOff: () => {}, wrecked: (q) => (crash = JSON.stringify(q)), away: () => (seen.away = f.view.height), arrived: () => {},
    landed: (q) => {
      seen.touch = q.verdict as 'safe';
      if (mark) landings.push({ down: q.down, off: Math.hypot(f.flight.x - mark.x, f.flight.z - mark.z), r: mark.r });
    },
  };
  const f = new Flying(state, host, []), i = new Instructor(leg, warnsOf(l.rank));
  f.put(from.at!.x, from.at!.z, 0, from.up, from.fuel);
  let pilot: ShuttlePilot | null = null, part = -1, s = 0;
  for (; s < most && !i.passed && !i.failed && !crash; s += DT) {
    if (i.part !== part) {
      part = i.part;
      mark = i.now!.at ?? null;
      full ||= !!i.now!.full;
      seen.touch = null;
      state.leg = { kind: 'ground' };
      pilot = new ShuttlePilot('save', state, host);
      if (mark) {
        // Where it is flattest, the nearer to the middle the better.
        let best = { x: mark.x, z: mark.z }, least = Infinity;
        for (let r = 0; r <= mark.r * share; r += 0.5) for (let a = 0; a < 6.28; a += 0.4) {
          const x = mark.x + Math.cos(a) * r, z = mark.z + Math.sin(a) * r, o = state.spec.footOut * 0.71, q = [h(x + o, z + o), h(x - o, z + o), h(x - o, z - o), h(x + o, z - o)], rough = Math.max(...q) - Math.min(...q) + r * 0.05;
          if (rough < least) [least, best] = [rough, { x, z }];
        }
        pilot.goal = best;
        (pilot as unknown as { looked: boolean }).looked = true;
      }
    }
    const g = (l.wind / T.flight.wind) * (l.steady ? 0.85 + 0.15 * gustAt(s) : gustAt(s));
    host.wind.x = t.windDir[0] * g;
    host.wind.z = t.windDir[1] * g;
    const k = flies ? { ...pilot!.fly(f.flight, state, host) } : IDLE;
    if (l.coughs && coughAt(s)) k.engine = false;
    f.step(DT, k, true);
    i.see(DT, seeLander(f, host, mark, seen));
    said.push(...i.take().map((o) => o.line));
  }
  return { passed: i.passed, why: crash || i.failed || '', said, s: Math.round(s), fuel: +f.flight.fuel.toFixed(2), result: landings.length ? scoreOf(landings) : null };
}

describe.skipIf(!there)('the twenty levels over their real land', () => {
  for (const l of LEVELS) {
    it(`${l.n}. ${l.name}: a good pilot passes, and hears only the tasks`, async () => {
      const r = await fly(l, true);
      if (process.env.SHOW) console.log(l.n, l.name, JSON.stringify(r));
      expect({ passed: r.passed, why: r.why }, JSON.stringify(r)).toEqual({ passed: true, why: '' });
      // It brakes later than a person would, and takes its time on the asteroid.
      expect(r.said.filter((x) => x !== 'sink' && x !== 'vHelp')).toEqual(l.legs[0].parts.map((p) => p.say));
      expect(r.said.length).toBeLessThan(5);
    });
    it(`${l.n}. ${l.name}: all three stars can be had`, async () => {
      const r = await fly(l, true, 400, 0.27);
      expect(r.result?.stars, JSON.stringify(r)).toBe(3);
      if (l.legs[0].from.fuel < 1 && l.n !== 16) expect(r.fuel).toBeLessThan(l.legs[0].from.fuel * 0.6);
    });
    it(`${l.n}. ${l.name}: one who does nothing does not`, async () => expect((await fly(l, false, 90)).passed).toBe(false));
  }
});
