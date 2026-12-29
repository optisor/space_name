import { describe, expect, it } from 'vitest';
import { OWN_CREW } from '../../src/data/hands';
import { COMMODITY_IDS } from '../../src/data/resources';
import { WORLDS } from '../../src/data/worlds';
import type { PlanetTypeId } from '../../src/data/planetTypes';
import { Crew } from '../../src/game/crew';
import { newJourney } from '../../src/game/joinGames';
import { decodeJourney, encodeJourney } from '../../src/game/journey';
import { realFactor } from '../../src/game/market';
import { goodName, workName } from '../../src/game/contracts';
import { LOOKS_AHEAD, newsNow, trendOf } from '../../src/game/news';
import { STORE_ORES } from '../../src/game/oreNames';
import { theWorld } from '../../src/game/workCards';
import { callsAhead } from '../../src/weather/forecast';
import { spaceCall } from '../../src/weather/space';
import { Weather, WEATHER_NAMES } from '../../src/weather/weather';

const again = (j: ReturnType<typeof newJourney>) => decodeJourney(encodeJourney(j));

describe('what is remembered', () => {
  it('is the same after a reload', () => {
    const j = newJourney(0.4), m = j.memory;
    m.arrive();
    m.write('mara.word bea.bowls=4 oskar.end=2', 100);
    m.add('did.wreck', 1, 120);
    m.hear('bea:first', 130);
    m.left.set('hal', 'first/grow');
    m.lost.push({ name: 'Ada Holm', world: 'ice-1005' }, { name: 'Ben Osei', world: null });
    m.worlds.push('ice-1005', 'moon-1001');
    m.skies.set('ice-1005', { seed: 5, offset: -300 });
    m.leave();
    const k = again(j).memory;
    expect(k.toJSON()).toEqual(m.toJSON());
    k.arrive();
    expect(k.visit).toBe(2);
    expect(k.holds('did.wreck^1 bea.bowls=4 mara.word~1', () => null)).toBe(true);
  });

  it('is empty in a journey from before anybody remembered, whose crew gets names it keeps', () => {
    const j = newJourney(0.4), o = JSON.parse(new TextDecoder().decode(encodeJourney(j)));
    delete o.memory;
    delete o.crew.people;
    const old = decodeJourney(new TextEncoder().encode(JSON.stringify(o)));
    expect(old.memory.visit).toBe(0);
    // Nothing but its licences, for the ships it had (ship looks design).
    expect(old.memory.names().filter((k) => !k.startsWith('fly.'))).toEqual([]);
    expect(old.crew.people).toHaveLength(old.crew.left);
    expect(new Set(old.crew.people.map((p) => p.id)).size).toBe(old.crew.left);
    expect(again(old).crew.people).toEqual(old.crew.people);
  });

  it('is refused when it is broken', () => {
    const j = newJourney(0.4), bytes = (change: (o: Record<string, any>) => void) => {
      const o = JSON.parse(new TextDecoder().decode(encodeJourney(j)));
      change(o);
      return new TextEncoder().encode(JSON.stringify(o));
    };
    for (const change of [
      (o) => (o.memory.facts = { 'a b': [1, 2, 3] }), (o) => (o.memory.facts = { a: [1, null, 3] }), (o) => (o.memory.visit = 'x'), (o) => (o.memory.worlds = [3]), (o) => (o.memory.lost = [{ name: 4, world: null }]),
      (o) => (o.crew.people = []), (o) => (o.crew.people[0].id = 'nobody'), (o) => (o.crew.people[0].hurt = 3),
    ] as ((o: Record<string, any>) => void)[]) expect(() => decodeJourney(bytes(change))).toThrow(/corrupt/);
  });

  it('gives every journey its own first crew', () => {
    const crews = new Set(Array.from({ length: 30 }, (_, i) => Crew.start(() => i + 1, i * 977 + 1).people.map((p) => p.id).join()));
    expect(crews.size).toBeGreaterThan(20);
    for (const c of crews) for (const id of c.split(',')) expect(OWN_CREW.some((h) => h.id === id)).toBe(true);
  });
});

describe('news', () => {
  const from = (clock: number, stars = 5) => {
    const j = newJourney(0.4), skies = new Map(WORLDS.map((w, i) => [w.id, { seed: i * 31 + 7, offset: 5000 }]));
    j.contracts.stars = stars;
    return { j, skies, clock, worlds: WORLDS, market: j.market, cards: j.contracts.board(j.market.start, clock), stars };
  };

  it('is true of this journey: prices, ore, weather and cards', () => {
    const kinds = new Set<string>();
    for (let k = 0; k < 40; k++) {
      const f = from(k * 4000), day = f.market.day(f.clock), idOf = (ore: string) => COMMODITY_IDS.find((id) => goodName(id).toLowerCase() === ore)!, worldOf = (name: string) => WORLDS.find((w) => theWorld(w.id) === name)!;
      for (const n of newsNow(f)) {
        kinds.add(n.kind);
        const w = n.words, over = w.ore && realFactor(idOf(w.ore), day) - 1;
        if (n.kind === 'high' || n.kind === 'low') {
          expect(Math.round(Math.abs(over as number) * 100)).toBe(Number(w.pct));
          expect((over as number) > 0).toBe(n.kind === 'high');
          const p = f.market.price({ kind: 'ore', slot: STORE_ORES.indexOf(idOf(w.ore)) + 1 }, f.clock, STORE_ORES);
          expect(Math.abs(Number(w.price.replace(/[^\d.]/g, '')) - p)).toBeLessThan(0.6);
        } else if (n.kind === 'near' || n.kind === 'far') expect(worldOf(w.world)[n.kind]).toContain(idOf(w.ore));
        else if (n.kind === 'card') expect(f.cards.some((c) => c && w.work.toLowerCase().includes(workName(c.work).replace(/^A /, '').toLowerCase()))).toBe(true);
        else if (n.kind === 'storm' || n.kind === 'solar' || n.kind === 'fair') {
          const id = worldOf(w.world).id, sky = f.skies.get(id)!, at = f.clock + sky.offset, call = callsAhead(Weather.of(sky.seed, id.split('-')[0] as PlanetTypeId), at, 5400)[0], sun = spaceCall(sky.seed, 'solar', at, 5400);
          if (n.kind === 'storm') expect(WEATHER_NAMES[call.id].toLowerCase()).toBe(w.weather);
          else if (n.kind === 'solar') expect(sun).not.toBeNull();
          else expect([call, sun]).toEqual([undefined, null]);
        }
      }
    }
    for (const k of ['high', 'low', 'rise', 'fall', 'near', 'far', 'card', 'storm', 'fair']) expect(kinds.has(k), k).toBe(true);
  });

  it('sees where prices go, and is seldom wrong', () => {
    let right = 0, wrong = 0;
    for (const id of COMMODITY_IDS) for (let day = 0; day < 1200; day += LOOKS_AHEAD) {
      const t = trendOf(id, day), is = realFactor(id, day + LOOKS_AHEAD) / realFactor(id, day) - 1;
      if (t) t > 0 === is > 0 ? right++ : wrong++;
    }
    expect(right).toBeGreaterThan(200);
    expect(wrong / (right + wrong)).toBeLessThan(0.2);
    expect(wrong).toBeGreaterThan(0);
  });

  it('tells of a price you spoiled yourself, and names worlds as people do', () => {
    const f = from(9000), kg = 4e6;
    f.j.station.add({ kind: 'ore', slot: STORE_ORES.indexOf('iron') + 1 }, kg);
    f.market.sell(f.j.station, 0, 1, f.clock, STORE_ORES);
    expect(newsNow(f)[0].kind).toBe('glut');
    expect(theWorld('moon-1001')).toMatch(/^the [a-z]/);
    expect(theWorld('storm-8')).toMatch(/^Storm world 8|^the /);
  });
});
