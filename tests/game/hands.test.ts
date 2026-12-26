import { describe, expect, it } from 'vitest';
import { handOf, HIRES, HURT, MOST_CREW, OWN_CREW, tradeOf } from '../../src/data/hands';
import { CLERK, NAMED, SPOTS } from '../../src/data/people';
import { SHIPS } from '../../src/data/ships';
import { TALKS } from '../../src/data/talk';
import { TUNING as T } from '../../src/data/tuning';
import { OFFICE_AT } from '../../src/game/bayPlan';
import { Crowd, spotAt } from '../../src/game/crowd';
import { Flight, NO_FLIGHT_INPUT } from '../../src/game/flight';
import { newJourney } from '../../src/game/joinGames';
import { decodeJourney, encodeJourney } from '../../src/game/journey';
import { readNeed } from '../../src/game/memory';
import { Talk } from '../../src/game/talk';
import { guestsNow, mend, seekersNow } from '../../src/game/talkHost';
import { plan } from './crowdWorld';
import { gameOf, hostOf, type Game } from './talkWorld';

/** Says those words, by how they begin, and until then whatever leads on. */
function ask(g: Game, id: string, ...words: string[]): Talk {
  const t = new Talk(id, TALKS[id], hostOf(g));
  for (const w of words) for (let i = 0; ; i++) {
    expect(i, `${id}: ${w}`).toBeLessThan(12);
    const k = t.replies.findIndex((r) => r.text.startsWith(w));
    const why = t.replies[Math.max(0, k)].why;
    expect(t.pick(Math.max(0, k)), `${id}: ${w}: ${why}`).toBe(true);
    if (k >= 0) break;
  }
  return t;
}
const names = (g: Game) => g.crew.people.map((p) => p.id);

describe('those one can hire', () => {
  it('have a face, words, a trade, a price, and a seat of their own in the bar', () => {
    expect(new Set([...OWN_CREW, ...HIRES].map((h) => h.id)).size).toBe(OWN_CREW.length + HIRES.length);
    for (const h of HIRES) {
      expect(h.trade, h.id).toBeTruthy();
      if (h.seeks) {
        // Whoever you brought home yourself asks for nothing.
        if (h.id !== 'sami') expect(h.price).toBeGreaterThan(100);
        expect(SPOTS.find((s) => s.id === h.seeks!.spot)?.zone).toBe('bar');
        expect(TALKS[h.id], h.id).toBeTruthy();
        readNeed(h.seeks.if ?? '');
      }
    }
    for (const h of OWN_CREW) expect([h.trade, !!TALKS[h.id]]).toEqual([undefined, true]);
    // The better ones cost more.
    const all = HIRES.filter((h) => h.price);
    for (const a of all) for (const b of all) if (a.trade === b.trade && a.level! > b.level!) expect(a.price!).toBeGreaterThan(b.price!);
  });

  it('are three at first, and others come with time and stars, one to a seat', () => {
    const g = gameOf(), here = () => seekersNow(g).map((s) => s.id);
    expect(here()).toEqual(['dov', 'suri', 'wren']);
    g.memory.visit = 4;
    expect(here()).toContain('kit');
    g.contracts.stars = 3;
    g.memory.set('hired.dov', 1, 0);
    g.crew.join('dov', g.crew.kits[0]);
    expect(here().sort()).toEqual(['gus', 'kit', 'suri', 'wren']);
    expect(new Set(seekersNow(g).map((s) => s.spot)).size).toBe(4);
  });

  it('come aboard for their price, with a kit of their own, and it all adds up through a save', () => {
    const g = gameOf();
    g.market.money = 500;
    const before = g.j.gear.packs.length;
    ask(g, 'suri', 'Would you work', 'You are hired');
    expect(g.market.money).toBe(100);
    expect(names(g)).toHaveLength(3);
    expect(names(g)[2]).toBe('suri');
    expect(g.j.gear.packs.length).toBeGreaterThan(before);
    // No money for the next one: it is said, and nothing happens.
    const t = ask(g, 'wren', 'Would you work');
    expect(t.replies[0].why).toMatch(/100 cr/);
    expect(t.pick(0)).toBe(false);
    const k = decodeJourney(encodeJourney(g.j));
    expect(k.crew.people).toEqual(g.crew.people);
    expect(k.crew.kits).toHaveLength(3);
    expect(k.market.money).toBe(100);
  });

  it('go when they are let go, with what they wear; what is in the bag is yours', () => {
    const g = gameOf();
    g.market.money = 400;
    ask(g, 'suri', 'Would you work', 'You are hired');
    g.crew.kits[2].backpack()!.add({ kind: 'ore', slot: 1 }, 40);
    const kg = g.stores.kg();
    ask(g, 'suri', 'I think you should', 'Yes. Thank you');
    expect(names(g)).not.toContain('suri');
    expect(g.stores.kg() - kg).toBeCloseTo(40);
    expect(() => decodeJourney(encodeJourney(g.j))).not.toThrow();
    // They look for work again, and the last of a crew never goes.
    expect(seekersNow(g).map((s) => s.id)).toContain('suri');
    g.crew.leave(names(g)[1]);
    expect(g.crew.leave(names(g)[0])).toBeNull();
  });

  it('never are more than there are beds', () => {
    const g = gameOf();
    g.market.money = 1e5;
    for (const h of HIRES) if (g.crew.room) g.crew.join(h.id, g.crew.kits[0]);
    expect(g.crew.left).toBe(MOST_CREW);
    const left = HIRES.find((h) => h.seeks && !g.crew.has(h.id))!;
    expect(ask(g, left.id, 'Would you work').replies[0].why).toMatch(/bed/);
  });

  it('do not come back when they died', () => {
    const g = gameOf();
    g.memory.set('lost.dov', 1, 0);
    g.memory.set('lost.juno', 1, 0);
    expect(seekersNow(g).map((s) => s.id)).not.toContain('dov');
    expect(guestsNow(g).away).toContain('juno');
  });
});

describe('the crew', () => {
  it('changes who goes down, each with their own kit, dose and hurt', () => {
    const g = gameOf(), c = g.crew;
    c.join('dov', c.kits[0]);
    c.people[2].hurt = 0.5;
    const kits = [...c.kits], doses = [...c.doses], people = [...c.people];
    c.lead(2);
    expect(c.people).toEqual([people[2], people[0], people[1]]);
    expect(c.kits[0]).toBe(kits[2]);
    expect(c.doses[0]).toBe(doses[2]);
    c.lead(0);
    c.lead(9);
    expect(c.you).toBe(people[2]);
    c.die({ x: 0, y: 0, z: 0 });
    expect(c.people).toEqual([people[0], people[1]]);
    expect([c.kits.length, c.doses.length]).toEqual([2, 2]);
  });

  it('is mended at the clinic for money, all at once', () => {
    const g = gameOf();
    g.market.money = 1000;
    g.crew.people.forEach((p) => (p.hurt = 1));
    ask(g, 'noor', 'Somebody is hurt', 'Please do');
    expect(g.crew.hurt()).toEqual([]);
    expect(g.market.money).toBe(1000 - 2 * HURT.cost);
    expect(g.memory.get('did.healed')).toBe(2);
    // By night the nurse does it.
    g.crew.people[1].hurt = 1;
    ask(g, 'lena', 'Somebody is hurt', 'Please do');
    expect(g.market.money).toBe(1000 - 3 * HURT.cost);
    expect(new Talk('noor', TALKS.noor, hostOf(g)).replies.some((r) => r.text.startsWith('Somebody is hurt'))).toBe(false);
  });

  it('is mended by a medic for nothing, one after the other, themselves too, and by nobody else', () => {
    const c = newJourney(0.3).crew;
    c.people.forEach((p) => (p.hurt = 1));
    expect(mend(c, 1e6)).toEqual([]);
    c.join('wren', c.kits[0]);
    c.people[2].hurt = 1;
    expect(mend(c, 5400)).toEqual([]);
    expect(c.people.map((p) => p.hurt)).toEqual([0.5, 1, 1]);
    expect(mend(c, 5400)).toEqual([c.people[0].id]);
    expect(mend(c, 3 * 10800)).toHaveLength(2);
    // In small steps it takes as long.
    c.people[0].hurt = 1;
    let t = 0;
    for (; c.people[0].hurt > 0; t++) mend(c, 1);
    expect(Math.abs(t - 10800)).toBeLessThan(3);
    // The better one is twice as fast.
    c.join('sol', c.kits[0]);
    c.people[0].hurt = 1;
    mend(c, 5400);
    expect(c.people[0].hurt).toBe(0);
  });

  it('does better by its trades, and only by its own', () => {
    expect([tradeOf('dov', 'miner', 1), tradeOf('gus', 'miner', 1), tradeOf('dov', 'digger', 1), tradeOf('own-1', 'miner', 1), tradeOf(undefined, 'pilot', 0)]).toEqual([1.25, 1.4, 1, 1, 0]);
    expect(tradeOf('imke', 'digger', 1)).toBeGreaterThan(tradeOf('suri', 'digger', 1));
    expect(tradeOf('juno', 'pilot', 0)).toBeLessThan(T.flight.steady);
  });

  it('flies steadier with a pilot, less than with bought steering help, and not at all without', () => {
    const world = { gravity: 1.6, air: false, wind: { x: 0, z: 0 }, solid: () => -1, ground: () => -1000 };
    const lean = (help: number, steady = false) => {
      const f = new Flight({ ...SHIPS.basic, steady });
      f.landed = false;
      f.y = 500;
      f.tiltR = 0.4;
      f.help = help;
      for (let i = 0; i < 100; i++) f.step(0.02, NO_FLIGHT_INPUT, world, 0);
      return f.tiltR;
    };
    const none = lean(0), kit = lean(tradeOf('kit', 'pilot', 0)), juno = lean(tradeOf('juno', 'pilot', 0)), bought = lean(0, true);
    expect(none).toBeCloseTo(0.4, 5);
    expect(kit).toBeLessThan(none - 0.1);
    expect(juno).toBeLessThan(kit);
    expect(bought).toBeLessThan(juno);
  });
});

describe('at the station', () => {
  it('the flight office’s clerk is always at the counter', () => {
    const g = gameOf();
    expect(guestsNow(g).list.find((x) => x.who.id === CLERK.id)?.day).toEqual([[0, 'office-counter']]);
    const spot = SPOTS.find((s) => s.id === 'office-counter')!, at = spotAt(spot), to = spotAt(spot, ...spot.to);
    expect(spot).toMatchObject({ zone: 'bay', doing: 'stand', own: 'clerk' });
    // Close behind the counter's back edge (its top is 1 m deep), clear of it, in its middle, facing the hall's door.
    const back = OFFICE_AT.z - 0.5;
    expect(back - at.z).toBeGreaterThan(0.27);
    expect(back - at.z).toBeLessThan(0.4);
    expect(at.x).toBeCloseTo(OFFICE_AT.x, 5);
    expect([to.x - at.x, Math.sign(to.z - at.z)]).toEqual([0, 1]);
  });

  it('your crew stand by the window, those for hire sit in the bar, and Juno is in one place only', () => {
    const g = gameOf(), c = new Crowd(plan, 3), show = () => {
      const l = guestsNow(g);
      c.guests(l.list, l.away);
    };
    show();
    c.settle(13);
    expect(c.people.filter((p) => p.out && p.spot?.zone === 'bar' && p.spot.id.startsWith('seek')).map((p) => p.who!.id).sort()).toEqual(['dov', 'suri', 'wren']);
    expect(c.people.filter((p) => p.spot?.id.startsWith('crew')).map((p) => p.who!.id)).toEqual([names(g)[1]]);
    // Hired, they walk over to the bay, and nobody is there twice.
    g.crew.join('dov', g.crew.kits[0]);
    g.crew.join('juno', g.crew.kits[0]);
    show();
    for (let t = 0; t < 240; t += 0.1) c.step(0.1, 13, null);
    expect(c.isAt('dov', 'crew-2')).toBe(true);
    expect(c.isAt('juno', 'crew-3')).toBe(true);
    expect(c.people.filter((p) => p.who?.id === 'juno')).toHaveLength(1);
    // Whoever goes down next is you; the dead are nowhere.
    g.crew.lead(3);
    g.memory.set('lost.pip', 1, 0);
    show();
    c.settle(13);
    expect(c.people.find((p) => p.who?.id === 'juno')!.out).toBe(false);
    expect(c.people.find((p) => p.who?.id === 'pip')!.out).toBe(false);
    expect(NAMED).toHaveLength(15);
    expect(handOf('juno')!.name).toBe('Juno Reyes');
  });
});
