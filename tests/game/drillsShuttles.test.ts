import { describe, expect, it } from 'vitest';
import { DRILLS, type Drill } from '../../src/data/drills';
import { LANDER_WARNS, type LineId } from '../../src/data/lessons';
import { SHIP_IDS } from '../../src/data/ships';
import type { FlightInput } from '../../src/game/flight';
import { Instructor, newLanderSeen, seeLander } from '../../src/game/instructor';
import { across, craftOver, DT, there, world } from './examFlights';

const IDLE: FlightInput = { engine: false, forward: 0, right: 0, left: 0 };
/** Flies a drill over the real land as a careful pupil does, or does nothing. */
async function fly(l: Drill, flies: boolean, most: number) {
  if (l.ship !== 'lander') throw new Error('not a shuttle');
  const leg = l.legs[0], from = leg.from, zone = (await world(from.world)).meta.landingAreas[0], start = from.at ?? { x: zone.x, z: zone.z };
  const seen = newLanderSeen(), i = new Instructor(leg, LANDER_WARNS), said: LineId[] = [];
  let full = from.full, crashed = false;
  const light = from.mark === null ? null : { x: start.x, z: start.z - from.mark };
  const c = await craftOver(from.world, l.craft, { full: () => full, landed: (t) => (seen.touch = t.verdict === 'hard' ? 'hard' : 'safe'), crashed: () => (crashed = true), away: () => (seen.away = c.f.view.height) });
  c.f.put(start.x, start.z, 0, from.up, from.fuel);
  let s = 0, part = -1, high = from.up ?? 0;
  for (; s < most && !i.passed && !i.failed && !crashed; s += DT) {
    const p = i.now!, mark = p.at ?? p.gate ?? light, h = c.f.view.height;
    if (i.part !== part) {
      part = i.part;
      if (p.full) full = true;
      if (!p.gate && !p.at) high = Math.max(h, 25);
    }
    const band = /between (\d+) and (\d+)/.exec(p.goal), at = band ? (Number(band[1]) + Number(band[2])) / 2 : high, here = { x: c.f.flight.x, z: c.f.flight.z };
    let k: FlightInput = IDLE;
    if (flies) {
      c.blow(from.wind ?? 0, true, s);
      if (p.gate) k = across(c.f, c.host, p.gate, p.gate.up, 8, true);
      else if (band) k = across(c.f, c.host, p.at ?? here, at, 4, false);
      else if (p.at) k = c.pilotTo(p.at);
      else if (mark) k = across(c.f, c.host, mark, Math.min(high, 60), 9, false);
      else k = across(c.f, c.host, here, high, 0, false);
      // Holding a key, and letting go of it.
      if (/^(Tilt|Hold a tilt)/.test(p.goal)) k = { ...k, forward: seen.tilt < 18 ? 1 : 0, right: 0 };
      if (/^Come down/.test(p.goal)) k = { ...k, engine: c.f.flight.vy < -3 };
    } else c.blow(from.wind ?? 0, true, s);
    c.f.step(DT, k, true);
    i.see(DT, seeLander(c.f, c.host, mark, seen));
    said.push(...i.take().map((o) => o.line));
  }
  return { passed: i.passed, failed: crashed ? 'crash' : i.failed, part: i.part, s: Math.round(s), said };
}

describe.skipIf(!there)('the shuttles\' drills over their real land', () => {
  for (const id of SHIP_IDS.filter((c) => c !== 'basic')) for (const l of DRILLS[id] as readonly Drill[]) {
    it(`${id} ${l.n}, ${l.name}: a careful pupil passes and hears each part; who does nothing does not`, async () => {
      const r = await fly(l, true, 200);
      expect({ passed: r.passed, failed: r.failed }, JSON.stringify(r)).toEqual({ passed: true, failed: null });
      expect(r.said).toEqual(expect.arrayContaining(l.legs[0].parts.map((p) => p.say)));
      expect((await fly(l, false, 60)).passed).toBe(false);
    }, 60_000);
  }
});
