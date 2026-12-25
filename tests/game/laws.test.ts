import { describe, expect, it } from 'vitest';
import type { CommodityId } from '../../src/data/resources';
import { TUNING as T } from '../../src/data/tuning';
import { Cargo } from '../../src/game/cargo';
import { Laws, lawAbout, lawName, licenceCost, limitOf, rankOf, type Law, type LawKind } from '../../src/game/laws';
import { Market } from '../../src/game/market';
import { Memory } from '../../src/game/memory';
import { STORE_ORES } from '../../src/game/oreNames';
import { waresIn } from '../../src/game/trade';

const L = T.laws, ore = (id: CommodityId) => ({ kind: 'ore', slot: STORE_ORES.indexOf(id) + 1 }) as const;
function council(start = 300) {
  const m = new Memory(), market = new Market(start), laws = new Laws(m, market);
  market.rules = laws;
  laws.begin(0);
  return { m, market, laws };
}
const load = (id: CommodityId, t: number, lump = 500) => {
  const c = new Cargo(Infinity);
  for (let k = 0; k < t * 1000; k += lump) c.add(ore(id), lump);
  return c;
};
/** The first moment, over many journeys, that a law of a kind holds. */
function find(kind: LawKind, more: (l: Law) => boolean = () => true) {
  for (let s = 0; s < 200; s++) for (let t = 1, g = council(s * 21); t < 40; t++) {
    const l = g.laws.inForce(t * L.turn + 5).find((k) => k.kind === kind && more(k));
    if (l) return { ...g, l, clock: t * L.turn + 5 };
  }
  throw new Error(`never a ${kind}`);
}

describe('the council', () => {
  it('has no laws until it sits, and begins with a tax', () => {
    const laws = new Laws(new Memory(), new Market(0));
    expect(laws.inForce(1e6)).toEqual([]);
    expect(laws.bill(1e6)).toBeNull();
    laws.begin(1e6);
    expect(laws.inForce(1e6).map((l) => l.kind)).toEqual(['tax']);
  });
  it('is the same again from the same journey, however it was asked', () => {
    const a = council(), b = council();
    for (let t = 0; t < 60; t++) a.laws.inForce(t * L.turn);
    for (let t = 59; t >= 0; t--) expect(b.laws.inForce(t * L.turn)).toEqual(a.laws.inForce(t * L.turn));
  });
  it('keeps to its own rules over many turns: one tax, one law for an ore, not too many, each seven votes', () => {
    for (let s = 0; s < 30; s++) {
      const { laws } = council(s * 40), kinds = new Set<string>();
      for (let t = 0; t < 120; t++) {
        const list = laws.inForce(t * L.turn), b = laws.bill(t * L.turn)!, ores = list.flatMap((l) => l.ore ?? []);
        expect(list.filter((l) => l.kind === 'tax').length).toBeLessThan(2);
        expect(list.filter((l) => l.kind !== 'tax').length).toBeLessThanOrEqual(L.most);
        expect(new Set(ores).size).toBe(ores.length);
        expect(b.yes + b.no + b.unsure).toBe(7);
        for (const l of [...list, b.law]) {
          expect(`${lawName(l)} ${lawAbout(l, laws)}`).not.toMatch(/undefined|null|NaN|Infinity/);
          kinds.add(l.kind);
        }
      }
      expect(kinds.size).toBeGreaterThan(4);
    }
  });
  it('gives rights with stars, and a vote that decides', () => {
    expect([0, 1, 2, 3, 4, 5].map(rankOf)).toEqual([0, 0, 1, 1, 2, 2]);
    let turned = 0;
    for (let s = 0; s < 60; s++) {
      const yes = council(s * 30), no = council(s * 30), b = yes.laws.bill(0)!;
      expect(yes.laws.vote(true, 1, 0)).toContain('stars');
      expect(yes.laws.vote(true, 2, 0)).toBeNull();
      expect(no.laws.vote(false, 2, 0)).toBeNull();
      const has = (g: typeof yes) => JSON.stringify(g.laws.inForce(L.turn));
      if (has(yes) !== has(no)) turned++;
      if (b.yes + 1 + b.unsure > b.no) expect(has(yes)).not.toBe(JSON.stringify(yes.laws.inForce(0)));
    }
    expect(turned).toBeGreaterThan(20);
  });
  it('lets a citizen bring one law a turn, and remembers it', () => {
    const { laws, m, market } = council(), [first] = laws.proposals(10, ['iron']);
    expect(first.kind).toBe('tax');
    const gold = laws.proposals(10, ['gold']).find((l) => l.kind === 'support')!;
    expect(laws.propose(gold, 3, 10)).toContain('stars');
    expect(laws.propose(gold, 4, 10)).toBeNull();
    expect(laws.propose(first, 4, 10)).not.toBeNull();
    const again = new Laws(Memory.fromJSON(JSON.parse(JSON.stringify(m))), market), b = again.bill(L.turn + 1)!;
    expect(b.mine).toBe(true);
    expect(b.law).toMatchObject({ kind: 'support', ore: 'gold' });
  });
});

describe('laws at the trader', () => {
  it('takes the tax, and says the price without it', () => {
    const { market, laws } = council(), plain = new Market(300), a = load('copper', 10), b = load('copper', 10), w = waresIn([a], market, 5)[0], cr = market.sell(a, 0, Infinity, 5, STORE_ORES);
    expect(laws.inForce(5)[0].n).toBe(10);
    expect(cr).toBeCloseTo(plain.sell(b, 0, Infinity, 5, STORE_ORES) * 0.9);
    expect(w.all).toBeCloseTo(cr);
  });
  it('holds a price at its cap until selling takes it lower, the same in one go as in many', () => {
    const { market, laws, l, clock } = find('cap'), cap = laws.capOf(l), one = load(l.ore!, 2000), many = load(l.ore!, 2000, 5000), other = new Market(market.start);
    other.rules = laws;
    expect(market.price(ore(l.ore!), clock, STORE_ORES)).toBeCloseTo(cap);
    const all = market.quote(ore(l.ore!), 2e6, clock, STORE_ORES);
    expect(all).toBeLessThan(cap * 2000);
    expect(market.sell(one, 0, Infinity, clock, STORE_ORES)).toBeCloseTo(all, 4);
    let sum = 0;
    while (many.stacks.length) sum += other.sell(many, 0, 7, clock, STORE_ORES);
    expect(sum).toBeCloseTo(all, 4);
  });
  it('buys no more than the limit, and what is over it goes to the bar', () => {
    const { market, laws, l, clock } = find('limit'), max = limitOf(l.ore!), c = load(l.ore!, max + 3);
    expect(market.worthOf([c], clock, STORE_ORES)).toBeCloseTo(market.quote(ore(l.ore!), max * 1000, clock, STORE_ORES));
    expect(laws.barred([c], clock)).toEqual([]);
    expect(laws.over([c], clock)).toBe(true);
    expect(laws.over([load(l.ore!, 1)], clock)).toBe(false);
    market.sell(c, 0, Infinity, clock, STORE_ORES);
    expect(c.kg()).toBeCloseTo(3000);
    expect(waresIn([c], market, clock)).toEqual([]);
    expect(laws.barred([c], clock)).toMatchObject([{ ore: l.ore, why: 'limit', kg: 3000 }]);
  });
  it('asks a licence once, and pays the supported price', () => {
    const { market, laws, l, clock } = find('licence'), c = load(l.ore!, 5);
    expect(waresIn([c], market, clock)).toEqual([]);
    market.money = 100;
    expect(laws.buyLicence(l.ore!, clock)).toContain('costs');
    market.money = licenceCost(l.ore!);
    expect(laws.buyLicence(l.ore!, clock)).toBeNull();
    expect(market.money).toBe(0);
    expect(market.sell(c, 0, Infinity, clock, STORE_ORES)).toBeGreaterThan(0);
    const s = find('support'), tax = 1 - (s.laws.inForce(s.clock).find((k) => k.kind === 'tax')?.n ?? 0) / 100;
    expect(s.market.price(ore(s.l.ore!), s.clock, STORE_ORES)).toBeCloseTo(s.market.quoteFlat(ore(s.l.ore!), 1000, s.clock, STORE_ORES) * L.support * tax);
  });
});

describe('breaking the law', () => {
  it('pays for less, is seen now and then, and never leaves a debt', () => {
    let caught = 0, n = 0;
    for (let s = 0; s < 12; s++) {
      const { market, laws, l, clock } = find('licence', (k) => k.from > 0), at = clock;
      market.money = 50;
      (market as { start: number }).start = s * 21 + market.start;
      const c = load(l.ore!, 2), had = market.money, d = laws.deal(l.ore!, Infinity, [c], at);
      expect(c.empty()).toBe(true);
      expect(market.money).toBeGreaterThanOrEqual(0);
      n++;
      if (d.caught) {
        caught++;
        expect(laws.dealer(at)).toBe(false);
        expect(market.money).toBeLessThanOrEqual(had);
      } else expect(market.money).toBeGreaterThan(had);
    }
    expect(caught).toBeLessThan(n);
  });
  it('fines a duty not kept when the log is read, once', () => {
    const { market, laws, m, clock } = find('well');
    let fines = 0;
    for (let v = 1; v < 40; v++) {
      m.visit = v;
      market.money = 5000;
      laws.landed({ hurt: false, spare: true }, clock);
      expect(laws.check(clock)).toBe('');
      laws.landed({ hurt: true, spare: true }, clock);
      if (laws.check(clock)) fines++, expect(market.money).toBe(5000 - L.dutyFine);
      expect(laws.check(clock)).toBe('');
    }
    expect(fines).toBeGreaterThan(8);
    expect(fines).toBeLessThan(32);
    expect(laws.duties(clock)).toContain('must not be hurt');
  });
});
