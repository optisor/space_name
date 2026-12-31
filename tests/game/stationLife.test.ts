import { describe, expect, it } from 'vitest';
import { SIGNS } from '../../src/data/clues';
import { HOMES } from '../../src/data/homes';
import { NAMED, PUPILS, SPOTS } from '../../src/data/people';
import { RESOURCES } from '../../src/data/resources';
import { DESKS, ROOMS } from '../../src/data/station';
import { TUNING as T } from '../../src/data/tuning';
import type { Cargo } from '../../src/game/cargo';
import type { ItemKind } from '../../src/game/mass';
import { Crowd } from '../../src/game/crowd';
import { cluesOf } from '../../src/game/libraryScreen';
import { STORE_ORES } from '../../src/game/oreNames';
import { eat, isFed, StationLife } from '../../src/game/stationLife';
import { Memory } from '../../src/game/memory';
import { guestsNow } from '../../src/game/talkHost';
import { plan } from './crowdWorld';
import { gameOf, type Game } from './talkWorld';

const L = T.stationLife, day = T.market.daySeconds;
const lifeOf = (g: Game = gameOf()) => ({ g, life: new StationLife(g, g.j.surveys, (s) => (g.at += s)) });
const ore = (o: keyof typeof RESOURCES) => ({ kind: 'ore', slot: STORE_ORES.indexOf(o) + 1 }) as const;

/** In lumps of half a tonne. */
const put = (c: Cargo, item: ItemKind, kg: number) => {
  for (let k = 0; k < kg; k += 500) c.add(item, 500);
};

describe('the storehouse', () => {
  it('takes rent by the day for what lies there, from the day there is rent', () => {
    const { g, life } = lifeOf();
    g.at = 5000;
    put(g.station, ore('iron'), 100_000);
    const had = g.market.money;
    life.rent();
    expect(g.market.money).toBe(had);
    expect(life.rentADay).toBeCloseTo(100 * L.rent);
    g.at += day * 3;
    life.rent();
    expect(had - g.market.money).toBeCloseTo(300 * L.rent);
    life.rent();
    expect(had - g.market.money).toBeCloseTo(300 * L.rent);
    expect(life.rentNews()).toContain(`${Math.round(300 * L.rent)} cr`);
    expect(life.rentNews()).toBe('');
  });
  it('costs nothing while it is empty, nor for that time later', () => {
    const { g, life } = lifeOf();
    g.at = 100;
    life.rent();
    g.at += day * 50;
    life.rent();
    put(g.station, ore('iron'), 100_000);
    const had = g.market.money;
    g.at += 30;
    life.rent();
    expect(had - g.market.money).toBeLessThan(2);
  });
  it('does not ask for old time by what lies there now', () => {
    const { g, life } = lifeOf();
    g.at = 100;
    put(g.station, ore('iron'), 1000);
    life.rent();
    g.at += day * 9;
    life.rent();
    put(g.station, ore('iron'), 900_000);
    const had = g.market.money;
    g.at += 1;
    life.rent();
    expect(had - g.market.money).toBeLessThan(3);
  });
  it('sells some of it when you are out of money, never more than there is, and never leaves you in debt', () => {
    const { g, life } = lifeOf();
    g.at = 100;
    put(g.station, ore('iron'), 100_000);
    life.rent();
    g.market.money = 0;
    g.at += day * 4;
    life.rent();
    expect(g.market.money).toBeGreaterThanOrEqual(0);
    expect(g.station.kg()).toBeLessThan(100_000);
    expect(g.station.kg()).toBeGreaterThan(50_000);
    expect(life.rentNews()).toContain('sold');
  });
});

describe('what the rooms do for you', () => {
  it('feeds whoever goes down on the next trip, and only on that', () => {
    const { g, life } = lifeOf();
    g.market.money = 100;
    expect(life.basket().no).toBeUndefined();
    expect(g.market.money).toBe(100 - L.basket);
    expect(isFed(g.memory)).toBe(true);
    expect(life.basket().no).toBe(true);
    // Coming back without having been down keeps it.
    eat(g.memory, 'station', 1);
    expect(isFed(g.memory)).toBe(true);
    eat(g.memory, 'world', 2);
    expect(isFed(g.memory)).toBe(true);
    eat(g.memory, 'station', 3);
    expect(isFed(g.memory)).toBe(false);
  });
  it('wants an ore you can reach, pays more than the trader for it, once', () => {
    const { g, life } = lifeOf(), reach = new Set(g.worlds.filter((w) => w.stars <= g.contracts.stars).flatMap((w) => w.near));
    for (let k = 0; k < 40; k++) {
      g.at = k * L.turn + 10;
      const w = life.wanted()!;
      expect(reach.has(w.ore)).toBe(true);
      expect(w.kg % 1000).toBe(0);
      expect(w.cr).toBeGreaterThan(g.market.quoteFlat(ore(w.ore), w.kg, k * L.turn, STORE_ORES) * 1.2);
      expect(w.done).toBe(false);
    }
    const w = life.wanted()!, had = g.market.money;
    expect(life.bring().no).toBe(true);
    put(g.stores, ore(w.ore), w.kg / 2);
    put(g.station, ore(w.ore), w.kg / 2);
    expect(life.bring().no).toBeUndefined();
    expect(g.market.money).toBe(had + w.cr);
    expect(g.stores.kg() + g.station.kg()).toBeCloseTo(0);
    expect(life.bring().no).toBe(true);
    g.at += L.turn;
    expect(life.wanted()!.done).toBe(false);
  });
  it('tells the class about each world once, while there is school', () => {
    const { g, life } = lifeOf();
    expect(life.tell(10).no).toBe(true);
    g.memory.worlds.push('moon-1', 'ice-1');
    expect(life.tell(20).no).toBe(true);
    expect(life.told).toBe(0);
    const a = life.tell(10), b = life.tell(10);
    expect(a.no ?? b.no).toBeUndefined();
    expect(a.text).not.toBe(b.text);
    expect(life.told).toBe(2);
    expect(life.tell(10).no).toBe(true);
  });
  it('plays in the evening, for a seat’s price and two hours', () => {
    const { g, life } = lifeOf(), had = g.market.money, at = g.at;
    expect(life.show(12).no).toBe(true);
    expect(g.at).toBe(at);
    for (let i = 0; i < 9; i++) {
      const d = life.show(20);
      expect(d.no).toBeUndefined();
      expect(d.text).not.toMatch(/[{}]|undefined/);
    }
    expect(had - g.market.money).toBe(9 * L.ticket);
    expect(g.at - at).toBe(9 * L.showFor);
    g.market.money = 1;
    expect(life.show(20).no).toBe(true);
  });
  it('mends a quarter of a hurt in an hour of warm water', () => {
    const { g, life } = lifeOf();
    g.crew.people[0].hurt = 0.4;
    expect(life.bathe().no).toBeUndefined();
    expect(g.crew.people[0].hurt).toBeCloseTo(0.15);
    life.bathe();
    expect(g.crew.people[0].hurt).toBe(0);
  });
  it('puts a world on the walls for money until the next dawn, and goes on from it', () => {
    const { g, life } = lifeOf(gameOf(undefined, 0)), W = T.stationWalls, had = g.market.money;
    expect(life.world()).toBe('reef');
    expect(life.paint('reef').no).toBe(true);
    expect(life.paint('sky').no).toBeUndefined();
    expect(had - g.market.money).toBe(W.price);
    expect(life.world()).toBe('sky');
    g.market.money = W.price - 1;
    expect(life.paint('forest').no).toBe(true);
    expect(life.world()).toBe('sky');
    // It is kept with the journey, and the day after shows the one that follows it.
    const kept = new StationLife({ ...g, clock: () => g.at, memory: Memory.fromJSON(JSON.parse(JSON.stringify(g.memory.toJSON()))) }, g.j.surveys, () => {});
    expect(kept.world()).toBe('sky');
    g.at += W.daySeconds;
    expect([life.world(), kept.world()]).toEqual(['reef', 'reef']);
  });
  it('opens a home after some talks, or at the end of a story', () => {
    const { g, life } = lifeOf();
    expect(life.friends().size).toBe(0);
    for (let i = 0; i < L.friend; i++) g.memory.hear(`mara.topic${i}`, 1);
    g.memory.set('edda.end', 3, 1);
    expect([...life.friends()].sort()).toEqual(['edda', 'mara']);
    expect(life.tree()).toBe('school');
  });
});

describe('homes, class and library', () => {
  it('gives each of the named one home, in the hall they go to', () => {
    for (const n of NAMED) expect(HOMES.filter((h) => h.who === n.id).map((h) => h.hall), n.id).toEqual([n.home]);
    for (const hall of ['homes1', 'homes2']) expect(HOMES.filter((h) => h.hall === hall)).toHaveLength(8);
  });
  it('has the class at its desks in the morning, the teacher before it, and the house half full in the evening', () => {
    expect(PUPILS).toHaveLength(DESKS.length);
    const c = new Crowd(plan, 2);
    c.guests(guestsNow(gameOf()).list);
    c.settle(10);
    for (const p of PUPILS) expect(c.isAt(p.id, p.day[0][1]), p.id).toBe(true);
    expect(c.isAt('amina', 'school-front')).toBe(true);
    expect(c.isAt('edda', 'garden-beds')).toBe(true);
    expect(c.people.some((p) => p.spot?.zone === 'theatre')).toBe(false);
    c.settle(20);
    expect(c.people.some((p) => p.who?.role === 'In the class' && p.out)).toBe(false);
    expect(c.people.filter((p) => p.spot?.zone === 'theatre').length).toBeGreaterThan(1);
  });
  // In the simulator that is its instructor, a figure of light.
  it('has somebody to meet in most rooms', () => {
    for (const r of ROOMS) if (!r.homes && r.id !== 'room' && r.id !== 'simulator') expect(SPOTS.some((s) => s.zone === r.id), r.id).toBe(true);
  });
  it('knows which ores a rock speaks for', () => {
    for (const s of Object.values(SIGNS)) for (const [m] of s.rocks) expect(cluesOf(m).length).toBeGreaterThan(0);
  });
});
