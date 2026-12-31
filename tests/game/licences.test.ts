import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LANDER_LESSONS, type HerSeen, type LanderSeen, type LineId } from '../../src/data/lessons';
import { EXAM_CIRCLE, herWarns, landerWarns, LICENCE_FLIGHTS, type LicenceFlight } from '../../src/data/licenceFlights';
import { PLANET_TYPES } from '../../src/data/planetTypes';
import { herFrame, NO_STEPS } from '../../src/data/prices';
import { HULL_IDS, NO_PARTS, SHIP_IDS, type HullId, type ShipId } from '../../src/data/ships';
import { buyHullOffer, buyRentedOffer, chooseHull, rentLander, takePack, type Desk } from '../../src/game/counter';
import type { FlightInput } from '../../src/game/flight';
import { Fleet } from '../../src/game/fleet';
import { Flying, type FlyingHost } from '../../src/game/flying';
import { factOf, Instructor, newHerSeen, newLanderSeen, placeHer, seeHer, seeLander } from '../../src/game/instructor';
import { newJourney } from '../../src/game/joinGames';
import { decodeJourney, encodeJourney } from '../../src/game/journey';
import { CRAFT, FIRST, giveOld, licenceFact, licenceFirst, Licences, NO_LICENCE } from '../../src/game/licences';
import { Market } from '../../src/game/market';
import { Memory } from '../../src/game/memory';
import { flightLine, Office, PACK_IDS, PACKS } from '../../src/game/office';
import { shipOffer } from '../../src/game/shop';
import { ShipState } from '../../src/game/shipState';
import { Autopilot } from '../../src/space/guide';
import { velAt } from '../../src/space/system';
import { NO_HANDS, Voyage, type Hands } from '../../src/space/voyage';
import { TestPilot } from './testPilot';

/** The middle of the flat land. */
const T_START = 2000;
const DT = 1 / 60, IDLE: FlightInput = { engine: false, forward: 0, right: 0, left: 0 };
interface Run { passed: boolean; failed: LineId | null; said: LineId[]; s: number; part: number }
type Pilot = (f: Flying, h: FlyingHost, seen: LanderSeen, part: number, s: number) => Readonly<FlightInput>;

function flyLander(l: LicenceFlight, pilot: Pilot, most = 300): Run {
  if (l.ship !== 'lander') throw new Error('not a shuttle');
  const leg = l.legs[0], from = leg.from, t = PLANET_TYPES.moon, state = new ShipState({ x: T_START, y: 0, z: T_START });
  state.become(l.craft, NO_PARTS());
  const seen = newLanderSeen(), said: LineId[] = [];
  let crashed = false;
  const host: FlyingHost = {
    gravity: t.gravity, air: false, wind: { x: 0, z: 0 }, size: 4000, solid: (_x, y) => -y, ground: () => 0, cargoKg: () => (from.full ? state.spec.holdKg : 0), clear: () => true, say: () => {},
    tookOff: () => {}, landed: (touch) => (seen.touch = touch.verdict as 'safe'), wrecked: () => (crashed = true), away: () => (seen.away = fly.view.height), arrived: () => {},
  };
  const fly = new Flying(state, host, []), x = from.at?.x ?? T_START, z = from.at?.z ?? T_START;
  const mark = l.exam ? EXAM_CIRCLE : from.mark === null ? null : { x, z: z - from.mark };
  fly.put(x, z, 0, from.up, from.fuel);
  const i = new Instructor(leg, landerWarns(l));
  let s = 0;
  for (; s < most && !i.passed && !i.failed && !crashed; s += DT) {
    fly.step(DT, pilot(fly, host, seen, i.part, s), true);
    i.see(DT, seeLander(fly, host, mark, seen));
    said.push(...i.take().map((o) => o.line));
  }
  return { said, passed: i.passed, failed: crashed ? 'crashDown' : i.failed, s, part: i.part };
}
/** Lands her at a place; `knows`: she is flown as herself, else as if she were the Pioneer. */
const lands = (l: LicenceFlight, knows = true): Pilot => {
  if (l.ship !== 'lander') throw new Error('not a shuttle');
  const from = l.legs[0].from, at = l.exam ? EXAM_CIRCLE : { x: from.at?.x ?? T_START, z: (from.at?.z ?? T_START) - (from.mark ?? 0) };
  let p: TestPilot | null = null;
  return (f, h) => (p ??= new TestPilot(at, knows, h.cargoKg())).down(f.flight, h, f.view.height, 0);
};
/** As a careful pupil flies each lesson: it holds its height until the part asks for the ground. */
const pupil = (l: LicenceFlight): Pilot => {
  const land = lands(l), last = l.legs[0].parts.length - 2;
  return (f, h, seen, part, s) => {
    if (part >= last) return land(f, h, seen, part, s);
    const k = { ...land(f, h, seen, part, s) }, at = l.craft === 'needle' ? 40 : 45;
    // Those who hold a height: tapping early enough for a late engine.
    const vy = f.flight.vy + (l.craft === 'needle' ? (f.flight.throttle * 2 - 0.5) * 1.2 : 0);
    k.engine = vy < Math.max(l.craft === 'bulldog' ? -3 : -4, Math.min(3, (at - f.view.height) * 0.35));
    if (l.craft === 'scout' && part === 0) k.forward = s < 0.4 ? 1 : 0;
    return k;
  };
};

describe('the shuttles\' licences (ship looks design)', () => {
  for (const id of SHIP_IDS) {
    const [lesson, exam] = LICENCE_FLIGHTS[id];
    it(`${id}: a careful pupil passes the lesson, and hears each part of it`, () => {
      const r = flyLander(lesson, pupil(lesson));
      expect({ passed: r.passed, failed: r.failed }, `part ${r.part}, ${r.s.toFixed(0)} s: ${r.said.join(' ')}`).toEqual({ passed: true, failed: null });
      expect(r.said).toEqual(expect.arrayContaining(lesson.legs[0].parts.map((p) => p.say)));
      expect(r.s).toBeLessThan(150);
    });
    it(`${id}: who knows her passes the exam, unhelped`, () => {
      const r = flyLander(exam, lands(exam));
      expect({ passed: r.passed, failed: r.failed, said: r.said }, `${r.s.toFixed(0)} s`).toEqual({ passed: true, failed: null, said: ['kExam'] });
    });
    it(`${id}: who does nothing passes neither`, () => {
      for (const l of [lesson, exam]) expect(flyLander(l, () => IDLE, 60).passed).toBe(false);
    });
  }
  it('the Scout can be landed by one who flies her as if she were the Pioneer', () => {
    const l = LICENCE_FLIGHTS.scout[1];
    expect(flyLander(l, lands(l, false)).passed).toBe(true);
  });
});

function flyHer(l: LicenceFlight, hands: (y: Voyage, part: number, seen: HerSeen, s: number) => Hands, most = 1800): Run {
  if (l.ship !== 'her') throw new Error('not a mothership');
  const y = new Voyage([], () => 0, 0, herFrame(NO_STEPS(), l.craft)), leg = l.legs[0], seen = newHerSeen(), i = new Instructor(leg, herWarns(l)), said: LineId[] = [];
  placeHer(y, leg.from);
  let s = 0, failed: LineId | null = null;
  for (; s < most && !i.passed && !i.failed && !failed; s += 0.1) {
    const e = y.step(0.1, hands(y, i.part, seen, s));
    if (e?.kind === 'hit') failed = 'fell';
    if (e?.kind === 'arrived') seen.at = e.at.id;
    i.see(0.1, seeHer(y, seen));
    said.push(...i.take().map((o) => o.line));
  }
  return { said, passed: i.passed, failed: failed ?? i.failed, s, part: i.part };
}
describe('the motherships\' licences', () => {
  for (const id of HULL_IDS) {
    const [lesson, exam] = LICENCE_FLIGHTS[id];
    it(`${id}: a careful pupil passes the lesson, and hears each part of it`, () => {
      const save = new Autopilot('save');
      const r = flyHer(lesson, (y, part, seen) => {
        const say = lesson.legs[0].parts[part].say;
        if (say === 'kOx') return { ...NO_HANDS, back: true };
        if (say === 'kOxIn') return NO_HANDS;
        if (say === 'kCarrierSlide') return { ...NO_HANDS, side: slideHand(y, seen) };
        if (say === 'kFlip') {
          if (!y.flipping) y.flip();
          return NO_HANDS;
        }
        const k = save.look(y);
        // Turning first, with no push; and never too hot.
        if (part === 0) return { ...k, engine: false };
        return id === 'clipper' && y.heat > 0.85 ? { ...k, engine: false } : say === 'kPush' || say === 'kClipperPush' ? { ...k, engine: seen.aim < 6 && !(id === 'clipper' && y.heat > 0.8) } : k;
      });
      expect({ passed: r.passed, failed: r.failed }, `part ${r.part}, ${r.s.toFixed(0)} s: ${r.said.join(' ')}`).toEqual({ passed: true, failed: null });
      expect(r.said).toEqual(expect.arrayContaining(lesson.legs[0].parts.map((p) => p.say)));
    });
    it(`${id}: the exam, unhelped`, () => {
      const save = new Autopilot('save'), r = flyHer(exam, (y) => save.look(y));
      expect({ passed: r.passed, failed: r.failed, said: r.said }, `${r.s.toFixed(0)} s`).toEqual({ passed: true, failed: null, said: ['kHerExam'] });
    });
    it(`${id}: who does nothing passes neither`, () => {
      for (const l of [lesson, exam]) expect(flyHer(l, () => NO_HANDS, 120).passed).toBe(false);
    });
  }
});
/** Which way the side jets must push against the slide. */
function slideHand(y: Voyage, seen: HerSeen): number {
  if (seen.slide < 0.001) return 0;
  const across = y.v.clone().sub(velAt(y.target, y.time, new THREE.Vector3())).dot(new THREE.Vector3(1, 0, 0).applyQuaternion(y.q));
  return across > 0 ? -1 : 1;
}

const memory = (...ids: string[]) => {
  const m = new Memory();
  for (const id of ids) m.set(licenceFact(id as ShipId), 1, 0);
  return m;
};
const desk = (m: Memory): Desk => {
  const market = new Market(0), office = Office.start(1);
  market.money = 1e6;
  office.paid = false;
  return { market, office, fleet: Fleet.start(), licences: new Licences(() => m), her: NO_STEPS(), hull: 'standard', shed: () => true };
};

describe('no licence, no ship', () => {
  it('nothing is rented or sold without one, alone or in a package, and everything with them', () => {
    const d = desk(memory('basic', 'standard')), all = desk(memory(...CRAFT));
    for (const id of SHIP_IDS) {
      const no = id === 'basic' ? null : NO_LICENCE;
      expect([rentLander({ ...d, hull: 'carrier' }, id).why, shipOffer({ ...d, hull: 'carrier' }, id).why], id).toEqual([no, no]);
      expect(rentLander({ ...all, hull: 'carrier' }, id).why, id).toBeNull();
    }
    for (const id of HULL_IDS.filter((h) => h !== 'standard')) {
      expect([chooseHull(d, id).why, buyHullOffer(d, id).why], id).toEqual([NO_LICENCE, NO_LICENCE]);
      expect([chooseHull(all, id).why, buyHullOffer(all, id).why], id).toEqual([null, null]);
    }
    expect(rentLander(d, 'scout').buy()).toBe(false);
    for (const p of PACK_IDS.filter((k) => k !== 'start')) {
      expect(takePack(d, p).why, p).toBe(NO_LICENCE);
      expect(takePack(all, p).why, p).toBeNull();
      // One ship of it missing is enough.
      const without = CRAFT.filter((c) => c !== PACKS[p].landers[0]);
      expect(takePack(desk(memory(...without)), p).why, p).toBe(NO_LICENCE);
    }
  });
  it('a rented one is not bought without it either', () => {
    expect(buyRentedOffer(desk(memory()), 1).why).toBe(NO_LICENCE);
    expect(buyRentedOffer(desk(memory('basic')), 1).why).toBeNull();
  });
});

describe('a new journey and an old one', () => {
  it('begins with none; the first shuttle comes first, then the mothership, then the way is open', () => {
    const j = newJourney(), l = new Licences(() => j.memory);
    expect(CRAFT.filter((c) => l.has(c))).toEqual([]);
    expect(l.missing(j.hull, j.fleet)).toBe('basic');
    j.memory.set(licenceFact('basic'), 1, 0);
    expect(l.missing(j.hull, j.fleet)).toBe('standard');
    expect(flightLine(j.office, 0, licenceFirst('standard'))).toEqual({ text: 'First: your Mothership licence, in the simulator', paid: false });
    j.memory.set(licenceFact('standard'), 1, 0);
    expect(l.missing(j.hull, j.fleet)).toBeNull();
    // The first flight is paid for.
    expect([j.office.paid, flightLine(j.office, 0).paid]).toEqual([true, true]);
  });
  it('is saved with what it has', () => {
    const j = newJourney();
    j.memory.set(licenceFact('basic'), 1, 5);
    const l = new Licences(() => decodeJourney(encodeJourney(j)).memory);
    expect(CRAFT.filter((c) => l.has(c))).toEqual(['basic']);
    expect(decodeJourney(encodeJourney(j)).memory.get(FIRST)).toBe(1);
  });
  it('one from before has those of the first two and of all it owns or rents, and its new start is long over', () => {
    const j = newJourney();
    j.memory = new Memory();
    j.fleet.take('hauler', 9);
    j.hull = 'freighter';
    j.office.own = 'carrier';
    const m = decodeJourney(encodeJourney(j)).memory, l = new Licences(() => m);
    expect(CRAFT.filter((c) => l.has(c)).sort()).toEqual(['basic', 'carrier', 'freighter', 'hauler', 'standard']);
    expect(m.get(FIRST)).toBe(0);
    // Given once: a ship rented later brings none.
    j.fleet.take('scout', 9);
    giveOld(m, j.fleet, []);
    expect(l.has('scout')).toBe(false);
  });
  it('has a lesson and an exam for each of eleven ships, apart from the ten lessons', () => {
    const ids = CRAFT.flatMap((c) => LICENCE_FLIGHTS[c].map(factOf));
    expect(new Set([...ids, ...LANDER_LESSONS.map(factOf)]).size).toBe(22 + 5);
    expect((LICENCE_FLIGHTS.ox[1] as { craft: HullId }).craft).toBe('ox');
  });
});
