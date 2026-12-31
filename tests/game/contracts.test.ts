import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/core/random';
import { herFrame, ITEM_PRICES, NO_STEPS } from '../../src/data/prices';
import { TUNING as T } from '../../src/data/tuning';
import { WORLDS } from '../../src/data/worlds';
import { bodyOf, makeBodies } from '../../src/space/system';
import { Cargo } from '../../src/game/cargo';
import { Contracts, haveKg, hungAt, itemOf, leastKg, loadsIn, LOAD_KG, openDesk, payShare, profitOf, tripCost, workName, type Client, type Offer, type Work } from '../../src/game/contracts';
import { needsOf } from '../../src/game/contractScreen';
import { jobCards, jobsHtml, type WorkPictures } from '../../src/game/workCards';
import { decodeJourney, encodeJourney } from '../../src/game/journey';
import { newJourney } from '../../src/game/joinGames';
import { CRYO_ICE, ICE, ICE_CRUST, ICY_ROCK, METHANE_ICE, STAINED_ICE } from '../../src/geology/materials';
import type { Buyer } from '../../src/game/shop';
import { Office } from '../../src/game/office';
import { allLicences } from './allLicences';

const C = T.contracts, HOUR = 3600;
const card = (over: Partial<Offer> = {}): Offer => ({ id: '1-0-0', who: 'x', world: 'moon-1001', work: { kind: 'goods', good: 'iron', kg: 5000 }, stars: 0, cr: 300, thing: null, time: 1000, seed: 1, ...over });
function buyerOf(): Buyer {
  const j = newJourney(0.3);
  j.market.money = 0;
  return { market: j.market, licences: allLicences(), fleet: j.fleet, office: Office.owner(j.hull, false), stock: j.stock, her: j.her, hull: j.hull, jets: 0, mules: j.mules, arms: j.arms, locker: j.locker, newPack: () => 99, shed: () => true };
}
const lumps = (c: Cargo, good: Parameters<typeof itemOf>[0], n: number, kg: number) => {
  for (let i = 0; i < n; i++) c.add(itemOf(good), kg);
};
/** Every card of many journeys, over many hours. */
function* cards(): Generator<{ o: Offer; slot: number }> {
  for (let start = 0; start < 6000; start += 211) for (let t = 0; t < 40 * HOUR; t += HOUR) for (const [slot, o] of new Contracts().board(start, t).entries()) if (o) yield { o, slot };
}

describe('the board', () => {
  it('only shows work that can be done', () => {
    const kinds = new Set<string>(), things = new Set<string>();
    let paid = 0, all = 0;
    for (const { o, slot } of cards()) {
      const w = WORLDS.find((k) => k.id === o.world)!, x = o.work;
      expect(bodyOf(makeBodies(), o.world)).not.toBeNull();
      expect(o.stars).toBe(C.needs[slot]);
      expect(w.stars).toBeLessThanOrEqual(o.stars);
      kinds.add(x.kind);
      all++;
      if (o.thing) {
        paid++;
        things.add(o.thing.kind);
      }
      expect(o.cr).toBeGreaterThan(50);
      expect(o.time).toBeGreaterThanOrEqual(7200);
      if (x.kind !== 'goods') continue;
      const has: readonly string[] = [...w.near, ...w.made, ...(o.stars >= 4 ? w.far : [])];
      expect(has).toContain(x.good);
      // Never less than one whole hold of the mothership as she was built, and only whole ones (the user, 2026-12-25).
      expect(LOAD_KG).toBe(herFrame(NO_STEPS()).hold);
      expect(loadsIn(x.kg)).toBeGreaterThanOrEqual(1);
      expect(o.time).toBeGreaterThanOrEqual(4 * HOUR * loadsIn(x.kg));
    }
    expect([...kinds].sort()).toEqual(['field', 'goods', 'load', 'miner', 'pad']);
    expect([...things].sort()).toEqual(['item', 'machine', 'part']);
    expect(paid / all).toBeGreaterThan(0.03);
    expect(paid / all).toBeLessThan(0.25);
  });

  it('always has one load of common ore for someone with nothing', () => {
    for (let start = 0; start < 6000; start += 97) for (let t = 0; t < 10 * HOUR; t += 900) {
      const c = new Contracts(), o = c.board(start, t)[0]!;
      expect(c.refusal(o)).toBeNull();
      expect(o.thing).toBeNull();
      expect(o.work.kind === 'goods' && ['iron', 'water'].includes(o.work.good) && o.work.kg === LOAD_KG).toBe(true);
      // Another hangs there when it is taken, and when it is given up.
      c.take(o, t);
      expect(c.board(start, t)[0]!.id).not.toBe(o.id);
      c.drop(o.id);
      expect(c.refusal(c.board(start, t)[0]!)).toBeNull();
    }
  });

  it('pays what the work costs and a profit from -25% to +35%, most of them near the middle', () => {
    const r = mulberry32(7), all = Array.from({ length: 20_000 }, () => profitOf(r)), P = C.profit;
    expect(Math.min(...all)).toBeGreaterThanOrEqual(P.least);
    expect(Math.max(...all)).toBeLessThanOrEqual(P.most);
    expect(all.reduce((a, b) => a + b) / all.length).toBeCloseTo(0.05, 2);
    const near = all.filter((v) => v >= -0.05 && v <= 0.15).length / all.length;
    expect(near).toBeGreaterThan(0.64);
    expect(near).toBeLessThan(0.73);
    // A rescue costs the trip alone, so its pay tells the profit.
    const seen: number[] = [];
    for (const { o } of cards()) if (o.work.kind === 'miner' && !o.thing) seen.push(o.cr / tripCost(WORLDS.find((w) => w.id === o.world)!.way, 1) - 1);
    expect(seen.length).toBeGreaterThan(100);
    expect(Math.min(...seen)).toBeGreaterThan(-0.26);
    expect(Math.max(...seen)).toBeLessThan(0.36);
    expect(Math.abs(seen.reduce((a, b) => a + b) / seen.length - 0.05)).toBeLessThan(0.02);
  });

  it('changes about one card in three at a tick, the starter only once somebody has worked', () => {
    let changed = 0, ticks = 0;
    for (let start = 0; start < 40; start++) for (let k = 1; k < 100; k++) for (let slot = 1; slot < 8; slot++) {
      ticks++;
      if (hungAt(start, slot, k * C.turn) !== hungAt(start, slot, (k - 1) * C.turn)) changed++;
      expect(hungAt(start, slot, k * C.turn)).toBe(hungAt(start, slot, (k + 1) * C.turn - 1));
    }
    expect(changed / ticks).toBeGreaterThan(0.3);
    expect(changed / ticks).toBeLessThan(0.4);
    const c = new Contracts(), first = c.board(9, 0)[0]!.id;
    expect(c.board(9, 20 * HOUR)[0]!.id).toBe(first);
    c.parts = 1;
    expect(c.board(9, 20 * HOUR)[0]!.id).not.toBe(first);
  });

  it('lets an opened card be taken though the board has changed, but not twice', () => {
    const c = new Contracts(), to = { buyer: buyerOf(), stores: [] }, o = openDesk(c, 0, to).cards[1]!.offer, later = openDesk(c, 5 * HOUR, to);
    expect(later.take(o.id)).toBeNull();
    expect(later.take(o.id, o)?.id).toBe(o.id);
    c.jobs.length = 0;
    expect(later.take(o.id, o)).toBeNull();
  });

  it('is the same after a reload, and changes with time a few cards at a time', () => {
    const c = new Contracts(), t = 5 * HOUR + 10;
    c.take(c.board(42, t)[1]!, t);
    const again = Contracts.fromJSON(JSON.parse(JSON.stringify(c)));
    expect(again.board(42, t)).toEqual(c.board(42, t));
    expect(c.board(42, t)[1]).toBeNull();
    const ids = (at: number) => new Contracts().board(42, at).map((o) => o!.id);
    expect(ids(t).filter((id, i) => id !== ids(t + C.turn)[i]).length).toBeLessThan(7);
    expect(ids(t).slice(1).filter((id) => ids(t + 3 * HOUR).includes(id))).toEqual([]);
  });

  it('often has more than one card on a world a beginner can take', () => {
    let pairs = 0, all = 0;
    for (let start = 0; start < 6000; start += 53) for (let t = 0; t < 20 * HOUR; t += 2 * HOUR) {
      const w = new Contracts().board(start, t).slice(0, 3).map((o) => o!.world);
      all++;
      if (new Set(w).size < 3) pairs++;
    }
    expect(pairs / all).toBeGreaterThan(0.6);
  });

  it('says what each asks for', () => {
    for (const { o } of cards()) {
      expect(workName(o.work).length).toBeGreaterThan(3);
    }
  });
});

describe('taking work on', () => {
  it('takes three, with the stars for it', () => {
    const c = new Contracts();
    expect(c.refusal(card({ stars: 1 }))).toBe('Needs 1 star');
    expect(c.take(card({ stars: 1 }), 0)).toBeNull();
    expect(c.take(card(), 0)).not.toBeNull();
    expect(c.take(card(), 0)).toBeNull();
    // Goods may come from anywhere, so where they lie is no matter.
    c.take(card({ id: '2-0-0', world: 'ice-1005' }), 0);
    c.take(card({ id: '3-0-0' }), 0);
    expect(c.jobs).toHaveLength(3);
    expect(c.take(card({ id: '4-0-0' }), 0)).toBeNull();
  });

  it('keeps building and rescue on one world, and goods apart from them', () => {
    const c = new Contracts(), field: Work = { kind: 'field', solar: 1, battery: 1 };
    c.take(card(), 0);
    expect(c.take(card({ id: '2-0-0', world: 'ice-1005', work: field }), 0)).not.toBeNull();
    expect(c.refusal(card({ id: '3-0-0', work: { kind: 'miner' } }))).toBe('Your building and rescue work is on another world');
    expect(c.refusal(card({ id: '3-0-0', world: 'ice-1005', work: { kind: 'miner' } }))).toBeNull();
    // Goods are on your list on every world, the field only on its own.
    expect(c.on('ice-1005').map((j) => j.id)).toEqual(['1-0-0', '2-0-0']);
    expect(c.on('storm-8').map((j) => j.id)).toEqual(['1-0-0']);
    expect(c.on(null)).toEqual([]);
    expect(Contracts.fromJSON(JSON.parse(JSON.stringify(c))).jobs).toEqual(c.jobs);
    c.jobs[0].work = { kind: 'miner' };
    expect(() => Contracts.fromJSON(JSON.parse(JSON.stringify(c)))).toThrow('Contracts are corrupt');
  });

  it('pays all of it on time, then evenly down to a half', () => {
    const j = { due: 1000, time: 1000 };
    expect([0, 1000, 1500, 2000, 99_999].map((t) => payShare(j, t))).toEqual([1, 1, 0.75, 0.5, 0.5]);
  });

  it('fills the next star part by part on time, not late, each star slower than the last, up to five', () => {
    const c = new Contracts(), buyer = buyerOf(), s = new Cargo(Infinity), to = { buyer, stores: [s] };
    lumps(s, 'iron', 300, 1000);
    c.take(card(), 0);
    expect(c.handOver('1-0-0', 999, to)).toEqual({ cr: 300, thing: null, late: false, star: false });
    c.take(card({ id: '1-1-0' }), 0);
    expect(c.handOver('1-1-0', 1500, to)).toEqual({ cr: 225, thing: null, late: true, star: false });
    expect(buyer.market.money).toBe(525);
    expect([c.stars, c.parts]).toEqual([0, 1]);
    const took: number[] = [];
    for (let n = 2, since = 1; c.stars < 5 && n < 100; n++) {
      c.take(card({ id: `1-${n}-0` }), 0);
      since++;
      if (c.handOver(`1-${n}-0`, 0, to)!.star) {
        took.push(since);
        since = 0;
      }
    }
    expect(took).toEqual([...C.parts]);
    took.slice(1).forEach((n, i) => expect(n).toBeGreaterThan(took[i]));
    c.take(card({ id: '1-200-0' }), 0);
    expect(c.handOver('1-200-0', 0, to)).toMatchObject({ late: false, star: false });
    expect([c.stars, c.parts]).toEqual([5, 0]);
  });

  it('takes two parts for giving up, out of the star before if need be, never below nothing', () => {
    const c = new Contracts();
    const drop = (stars: number, parts: number) => {
      Object.assign(c, { stars, parts });
      c.take(card(), 0);
      const said = c.afterDrop();
      expect(c.drop('1-0-0')).toBe(true);
      expect({ stars: c.stars, parts: c.parts }).toEqual(said);
      c['gone'].length = 0;
      return [c.stars, c.parts];
    };
    expect(drop(2, 5)).toEqual([2, 3]);
    expect(drop(2, 2)).toEqual([2, 0]);
    expect(drop(2, 1)).toEqual([1, C.parts[1] - 1]);
    expect(drop(5, 0)).toEqual([4, C.parts[4] - 2]);
    expect(drop(0, 1)).toEqual([0, 0]);
    expect(c.drop('nothing')).toBe(false);
  });
});

describe('handing over', () => {
  it('takes goods once, from her hold and the station, and no more than a lump over', () => {
    const c = new Contracts(), buyer = buyerOf(), hold = new Cargo(Infinity), station = new Cargo(Infinity), to = { buyer, stores: [hold, station] };
    lumps(hold, 'iron', 5, 700);
    lumps(station, 'copper', 5, 700);
    c.take(card(), 0);
    c.take(card({ id: '2-0-0' }), 0);
    expect(c.handOver('1-0-0', 0, to)).toBeNull();
    expect(Contracts.missing(c.jobs[0], to.stores)).toBe('1.5 t more to bring');
    expect(hold.kg()).toBeCloseTo(3500);
    lumps(station, 'iron', 10, 900);
    const before = haveKg('iron', to.stores);
    expect(c.handOver('1-0-0', 0, to)).not.toBeNull();
    const took = before - haveKg('iron', to.stores);
    expect(took).toBeGreaterThanOrEqual(5000 - 1e-6);
    expect(took).toBeLessThan(5900);
    expect(haveKg('copper', to.stores)).toBeCloseTo(3500);
    // The same goods do not count for the second.
    expect(haveKg('iron', to.stores)).toBeCloseTo(12_500 - took);
    expect(c.handOver('2-0-0', 0, to)).not.toBeNull();
    expect(c.handOver('2-0-0', 0, to)).toBeNull();
    expect(haveKg('iron', to.stores)).toBeGreaterThanOrEqual(0);
  });

  it('counts clean ice as water, not salt-stained or ammonia ice, at its full weight, and takes it before the ore', () => {
    const c = new Contracts(), hold = new Cargo(Infinity), station = new Cargo(Infinity), to = { buyer: buyerOf(), stores: [hold, station] };
    c.take(card({ work: { kind: 'goods', good: 'water', kg: LOAD_KG } }), 0);
    for (const [m, n] of [[ICE, 200], [ICE_CRUST, 100], [METHANE_ICE, 25], [ICY_ROCK, 25], [STAINED_ICE, 25], [CRYO_ICE, 25]]) for (let i = 0; i < n; i++) hold.add({ kind: 'block', material: m }, 1000);
    lumps(hold, 'water', 60, 1000);
    expect(haveKg('water', to.stores)).toBeCloseTo(360_000);
    expect(haveKg('iron', to.stores)).toBe(0);
    expect(c.handOver('1-0-0', 0, to)).toBeNull();
    for (let i = 0; i < 80; i++) station.add({ kind: 'block', material: ICE }, 1000);
    expect(c.handOver('1-0-0', 0, to)).not.toBeNull();
    // 300 t of ice and 60 t of ore from her hold, the rest from the station; what is not water stays.
    expect(hold.kg()).toBeCloseTo(100_000);
    expect(haveKg('water', to.stores)).toBeCloseTo(40_000);
  });

  it('takes a full hold for a load, though the last lump did not fit, and less for nothing', () => {
    const c = new Contracts(), hold = new Cargo(LOAD_KG), to = { buyer: buyerOf(), stores: [hold] }, work: Work = { kind: 'goods', good: 'cutStone', kg: LOAD_KG };
    c.take(card({ work }), 0);
    while (hold.add(itemOf('cutStone'), 2700));
    expect(hold.kg()).toBeLessThan(LOAD_KG);
    const one = hold.takeAt(0, 5);
    expect(Contracts.missing(c.jobs[0], to.stores)).toMatch(/more to bring$/);
    for (let k = 0; k < one; k += 2700) hold.add(itemOf('cutStone'), 2700);
    expect(c.handOver('1-0-0', 0, to)).not.toBeNull();
    expect(hold.kg()).toBe(0);
    // Two loads, brought in two trips, are not more than was asked.
    expect(leastKg({ kind: 'goods', kg: 2 * LOAD_KG })).toBe(792_000);
    expect(leastKg({ kind: 'goods', kg: 5000 })).toBe(5000);
  });

  it('names whole loads as loads, and a favour or older work by its weight', () => {
    const name = (kg: number) => workName({ kind: 'goods', good: 'water', kg });
    expect([LOAD_KG, 3 * LOAD_KG, 500, 8000].map(name)).toEqual(['1 load of water', '3 loads of water', '500 kg of water', '8 t of water']);
  });

  it('takes a wreck’s load only from someone who was at the wreck', () => {
    const c = new Contracts(), s = new Cargo(Infinity), to = { buyer: buyerOf(), stores: [s] };
    lumps(s, 'silver', 10, 100);
    const j = c.take(card({ work: { kind: 'load', good: 'silver', kg: 600 } }), 0)!;
    expect(c.handOver(j.id, 0, to)).toBeNull();
    j.done = true;
    expect(c.handOver(j.id, 0, to)).not.toBeNull();
    expect(s.kg()).toBeCloseTo(400);
  });

  it('gives a thing on time, and its worth in money late or when it does not fit', () => {
    const work: Work = { kind: 'miner' }, to = { buyer: buyerOf(), stores: [] }, c = new Contracts(), b = to.buyer;
    const run = (thing: Offer['thing'], t: number, cr = 400) => {
      const j = c.take(card({ id: `1-${c.stars}-${Math.floor(Math.random() * 1e6)}`, work, thing, cr }), 0)!;
      j.miner = 'aboard';
      return c.handOver(j.id, t, to)!;
    };
    const solar = b.stock.solar;
    expect(run({ kind: 'machine', id: 'solar', n: 1 }, 0).cr).toBe(0);
    expect(b.stock.solar).toBe(solar + 1);
    run({ kind: 'item', id: 'suit2', n: 1 }, 0);
    expect(b.locker.stacks.some((s) => s.item.kind === 'item' && s.item.id === 'suit2')).toBe(true);
    expect(run({ kind: 'part', id: 'legs' }, 0).thing).not.toBeNull();
    expect(b.fleet.flying.parts.legs).toBe(1);
    expect(b.market.money).toBe(0);
    b.fleet.flying.parts.legs = 3;
    expect(run({ kind: 'part', id: 'legs' }, 0)).toMatchObject({ cr: 400, thing: null, late: false });
    expect(run({ kind: 'machine', id: 'solar', n: 1 }, 2000)).toMatchObject({ cr: 200, thing: null, late: true });
    expect(b.stock.solar).toBe(solar + 1);
    expect(Object.keys(ITEM_PRICES)).toContain('suit2');
  });

  it('pays money for a part when the shuttle that flies is rented: it goes back with what is on it', () => {
    const to = { buyer: buyerOf(), stores: [] }, c = new Contracts(), b = to.buyer;
    b.office.rentIn(b.fleet.flying.n);
    const j = c.take(card({ work: { kind: 'miner' }, thing: { kind: 'part', id: 'legs' }, cr: 400 }), 0)!;
    j.miner = 'aboard';
    expect(c.handOver(j.id, 0, to)).toEqual({ cr: 400, thing: null, late: false, star: false });
    expect([b.fleet.flying.parts.legs, b.market.money]).toEqual([0, 400]);
  });
});

describe('the save', () => {
  it('keeps work in every state, and reads the same again', () => {
    const j = newJourney(0.3), c = j.contracts, states: Work[] = [{ kind: 'miner' }, { kind: 'pad', size: 6, lamps: 4 }, { kind: 'load', good: 'gold', kg: 600 }];
    c.stars = 3;
    c.parts = 4;
    states.forEach((work, i) => c.take(card({ id: `${i}-4-0`, work, thing: i ? null : { kind: 'part', id: 'hold' } }), 500));
    for (const miner of ['waits', 'walks', 'rides', 'shuttle', 'aboard'] as const) for (const done of [false, true]) {
      Object.assign(c.jobs[0], { miner, at: { x: 100, z: 200.5 }, put: true });
      c.jobs[1].done = done;
      expect(JSON.stringify(decodeJourney(encodeJourney(j)).contracts)).toBe(JSON.stringify(c));
    }
  });

  it('gives an older journey an empty record, and refuses a broken one', () => {
    const j = newJourney(0.3), o = JSON.parse(new TextDecoder().decode(encodeJourney(j)));
    delete o.contracts;
    const old = decodeJourney(new TextEncoder().encode(JSON.stringify(o)));
    expect(old.contracts.jobs).toEqual([]);
    expect(old.contracts.stars).toBe(0);
    // From when a contract gave a whole star: they stay, the next one is empty.
    const before = Contracts.fromJSON({ stars: 3, jobs: [], gone: [] });
    expect([before.stars, before.parts]).toEqual([3, 0]);
    for (const bad of [null, { stars: 0, parts: C.parts[0], jobs: [], gone: [] }, { stars: 5, parts: 1, jobs: [], gone: [] }, { stars: 9, jobs: [], gone: [] }, { stars: 1, jobs: [{}], gone: [] }, { stars: 1, jobs: [], gone: ['x'] }]) expect(() => Contracts.fromJSON(bad)).toThrow('Contracts are corrupt');
  });
});

describe('a card, opened', () => {
  const pics = { blocks: {}, ores: { iron: 'iron.png' }, items: {}, builds: { solar: 'solar.png', battery: 'battery.png', polelamp: 'lamp.png' }, wreck: 'wreck.png', miner: 'miner.png', pad: 'pad.png' } as unknown as WorkPictures;
  it('says for every kind what is needed, with a picture, and how much of it you have', () => {
    const h = { pictures: pics, have: () => 2500, machines: () => 1 };
    expect(needsOf({ kind: 'goods', good: 'iron', kg: 5000 }, h)).toEqual([{ picture: 'iron.png', text: '5 t of iron', have: 'You have 2.5 t', share: 0.5 }]);
    expect(needsOf({ kind: 'goods', good: 'iron', kg: LOAD_KG }, h)[0].text).toBe('1 load of iron, 400 t');
    expect(needsOf({ kind: 'field', solar: 4, battery: 1 }, h).map((n) => [n.picture, n.share])).toEqual([['solar.png', 0.25], ['battery.png', 1]]);
    for (const { o } of cards()) for (const n of needsOf(o.work, h)) expect(`${n.text}${n.have}`).not.toMatch(/undefined|NaN/);
  });
});

describe('your work on the screens', () => {
  it('shows a picture, what is missing and the time left, and the world only where it matters', () => {
    const c = new Contracts(), pics = { blocks: {}, ores: { iron: 'iron.png' }, items: {}, builds: { solar: 'solar.png' }, wreck: 'wreck.png', miner: 'miner.png', pad: 'pad.png' } as unknown as WorkPictures;
    c.take(card({ time: 3600 }), 0);
    c.take(card({ id: '1-1-0', work: { kind: 'miner' }, time: 60 }), 0);
    const hold = new Cargo(1e6), at = (clock: number) => jobCards(openDesk(c, clock, { buyer: buyerOf(), stores: [hold] } as unknown as Client), pics);
    expect(at(0)).toMatchObject([{ picture: 'iron.png', world: '', time: '1 h 00 min left', state: 'open' }, { picture: 'miner.png', world: 'Calm moon', name: 'A stranded miner', state: 'open' }]);
    lumps(hold, 'iron', 10, 500);
    expect(at(120)).toMatchObject([{ line: 'Ready to hand over', state: 'ready' }, { time: 'Late', state: 'late' }]);
    expect(jobsHtml(at(120))).toContain('iron.png');
  });
});
