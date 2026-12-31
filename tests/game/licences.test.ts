import { describe, expect, it } from 'vitest';
import { craftOf, DRILLS, formerly } from '../../src/data/drills';
import { EXAMS } from '../../src/data/exams';
import { NO_STEPS } from '../../src/data/prices';
import { HULL_IDS, SHIP_IDS, type ShipId } from '../../src/data/ships';
import { buyHullOffer, buyRentedOffer, chooseHull, rentLander, takePack, type Desk } from '../../src/game/counter';
import { Fleet } from '../../src/game/fleet';
import { hasPicture } from '../../src/game/drillPictures';
import { factOf } from '../../src/game/instructor';
import { newJourney } from '../../src/game/joinGames';
import { decodeJourney, encodeJourney } from '../../src/game/journey';
import { CRAFT, FIRST, giveOld, licenceFact, licenceFirst, Licences, NO_LICENCE, type Craft } from '../../src/game/licences';
import { Market } from '../../src/game/market';
import { Memory } from '../../src/game/memory';
import { flightLine, Office, PACK_IDS, PACKS } from '../../src/game/office';
import { shipOffer } from '../../src/game/shop';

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
  it('has drills and an exam for each of eleven ships, none of them the same', () => {
    const ids = CRAFT.flatMap((c) => DRILLS[c].map(factOf));
    expect(new Set([...ids, ...CRAFT.map(licenceFact)]).size).toBe(10 + 27 + 11);
    for (const c of CRAFT) {
      expect(DRILLS[c].length, c).toBeGreaterThanOrEqual(3);
      expect(EXAMS[c].craft).toBe(c);
      for (const l of DRILLS[c]) expect([craftOf(l), hasPicture(l.id)], l.id).toEqual([c, true]);
      expect(hasPicture(c), c).toBe(true);
    }
    expect(new Set(CRAFT.map((c) => EXAMS[c].does)).size).toBe(11);
  });
  it('the one lesson each ship had counts as the drills it was made of', () => {
    const was = (c: Craft) => DRILLS[c].filter((l) => formerly(l) === `fly.${c}.lesson`).map((l) => l.n);
    expect(CRAFT.map(was)).toEqual([[1, 2, 3], [1], [1], [1], [1], [1], [1, 3], [1], [1], [1], [1]]);
  });
});
