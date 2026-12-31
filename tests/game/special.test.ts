import { describe, expect, it } from 'vitest';
import { CLIENT_IDS, CLIENTS } from '../../src/data/clients';
import { SPECIAL, SPECIAL_KINDS } from '../../src/data/special';
import { TUNING as T } from '../../src/data/tuning';
import { WORLDS } from '../../src/data/worlds';
import { newJourney } from '../../src/game/joinGames';
import { decodeJourney, encodeJourney } from '../../src/game/journey';
import { MOST_TRUST, Specials, type SpecialOffer } from '../../src/game/special';

const S = T.special, HOUR = 3600, all = () => new Specials(SPECIAL_KINDS);
const again = (s: Specials) => Specials.fromJSON(JSON.parse(JSON.stringify(s)), SPECIAL_KINDS);
const offer = (over: Partial<SpecialOffer> = {}): SpecialOffer => ({ id: 'b0-1', kind: 'spin', client: 'rescue', way: 'board', trust: 0, world: null, cr: 1000, time: 100, seed: 1, twist: false, ...over });
/** Does `n` jobs for the rescue service. */
const work = (s: Specials, n: number, from = 100) => {
  const levels: (number | null)[] = [];
  for (let i = 0; i < n; i++) {
    const j = s.take(offer({ id: `b0-${from + i}` }), 0)!;
    j.end = 'won';
    levels.push(s.settle(j.id)!.level);
  }
  return levels;
};

describe('special offers', () => {
  it('fit their client, way, world and trust, and a new journey always finds one it can take', () => {
    const kinds = new Set<string>();
    let twists = 0, n = 0, open = 0, boards = 0;
    for (let start = 0; start < 300; start++) for (let t = 0; t < 6 * HOUR; t += HOUR) {
      const s = all(), b = s.board(start, t, 0, WORLDS);
      boards++;
      expect(b).toHaveLength(S.places);
      const here = b.filter((o) => o !== null);
      expect(new Set(here.map((o) => o.kind)).size).toBe(here.length);
      if (here.some((o) => !s.refusal(o))) open++;
      for (const o of here) {
        const k = SPECIAL[o.kind];
        n++;
        if (o.twist) twists++;
        kinds.add(o.kind);
        expect(o.client).toBe(k.client);
        expect(k.ways).toContain('board');
        expect(CLIENTS[o.client].stars).toBe(0);
        expect(o.trust).toBeLessThanOrEqual(1);
        expect(o.world === null).toBe(!Array.isArray(k.on));
        if (o.world) expect(k.on).toContain(o.world.split('-')[0]);
      }
    }
    expect(open / boards).toBeGreaterThan(0.9);
    expect(twists / n).toBeGreaterThan(0.21);
    expect(twists / n).toBeLessThan(0.29);
    expect(kinds.size).toBeGreaterThanOrEqual(7);
  });

  it('are the same after a reload, and gone once taken', () => {
    const s = all(), t = 5 * HOUR, b = s.board(7, t, 3, WORLDS), i = b.findIndex((o) => o && !s.refusal(o));
    expect(again(s).board(7, t, 3, WORLDS)).toEqual(b);
    expect(s.take(b[i]!, t)).not.toBeNull();
    expect(s.board(7, t, 3, WORLDS)[i]).toBeNull();
    expect(s.board(7, t, 3, WORLDS).some((o) => o?.kind === b[i]!.kind)).toBe(false);
    expect(again(s).jobs).toEqual(s.jobs);
  });

  it('come by radio in some flights only, within their time, and quiet ones not from those who do not know you', () => {
    const s = all();
    let calls = 0;
    for (let f = 0; f < 400; f++) {
      const c = s.call(3, f, 1, WORLDS);
      if (!c) continue;
      calls++;
      expect(c.after).toBeGreaterThanOrEqual(S.callAfter[0]);
      expect(c.after).toBeLessThanOrEqual(S.callAfter[1]);
      expect(SPECIAL[c.offer.kind].ways).toContain('radio');
      expect(s.refusal(c.offer)).toBeNull();
    }
    expect(Math.abs(calls / 400 - S.calls)).toBeLessThan(0.08);
    const c = Array.from({ length: 50 }, (_, f) => s.call(3, f, 1, WORLDS)).find((k) => k)!;
    s.pass(c.offer);
    expect(s.call(3, Number(c.offer.id.split('-')[1]), 1, WORLDS)).toBeNull();
    for (let v = 0; v < 100; v++) expect(s.quiet(3, v, 0, WORLDS)?.client).not.toBe('smugglers');
    expect(Array.from({ length: 100 }, (_, v) => s.quiet(3, v, 1, WORLDS)?.client)).toContain('smugglers');
  });
});

describe('special jobs', () => {
  it('are two at most, never two of a kind, and need trust', () => {
    const s = all();
    expect(s.refusal(offer({ trust: 1 }))).toMatch('trust 1');
    expect(s.take(offer(), 0)).not.toBeNull();
    expect(s.take(offer({ id: 'b1-1' }), 0)).toBeNull();
    expect(s.take(offer({ id: 'b1-1', kind: 'race', client: 'company' }), 0)).not.toBeNull();
    expect(s.take(offer({ id: 'b2-1', kind: 'derelict', client: 'science' }), 0)).toBeNull();
  });

  it('are settled once, when they are over', () => {
    const s = all(), j = s.take(offer(), 0)!;
    expect(s.settle(j.id)).toBeNull();
    j.end = 'won';
    expect(s.settle(j.id, 0.5)).toMatchObject({ cr: 500 });
    expect(s.settle(j.id)).toBeNull();
    expect(s.take(offer(), 0)).toBeNull();
  });

  it('are lost when their time is up, those without a time never', () => {
    const s = all(), a = s.take(offer(), 0)!, b = s.take(offer({ id: 'b1-1', kind: 'derelict', client: 'science', time: null }), 0)!;
    expect(s.tick(100)).toEqual([]);
    expect(s.tick(101)).toEqual([a]);
    expect(s.tick(1e9)).toEqual([]);
    expect(b.end).toBeNull();
  });

  it('fill the trust of their own client step by step, and nobody else’s', () => {
    const s = all(), levels = work(s, 15);
    expect(levels.filter((l) => l !== null)).toEqual([1, 2, 3, 4, 5]);
    expect(levels.indexOf(2)).toBe(2);
    expect(s.level('rescue')).toBe(MOST_TRUST);
    expect(work(s, 1, 200)).toEqual([null]);
    for (const c of CLIENT_IDS) if (c !== 'rescue') expect(s.level(c)).toBe(0);
    expect(again(s).level('rescue')).toBe(MOST_TRUST);
  });

  it('lose a part of the next step when lost or given up, never a step', () => {
    const s = all();
    work(s, 2);
    expect(s.next('rescue')).toEqual({ parts: 1, of: 2 });
    for (let i = 0; i < 2; i++) {
      s.take(offer({ id: `b3-${i}` }), 0);
      expect(s.drop(`b3-${i}`)).toBe(true);
      expect([s.level('rescue'), s.next('rescue').parts]).toEqual([1, 0]);
    }
    expect(s.drop('nothing')).toBe(false);
  });
});

describe('the save', () => {
  it('keeps a job in any state, and refuses nonsense', () => {
    const s = all(), j = s.take(offer({ world: 'moon-1001', twist: true }), 5)!;
    Object.assign(j, { stage: 3, at: { x: 1, z: -2 }, facts: { air: 12.5 }, end: 'won' });
    expect(again(s).jobs).toEqual([j]);
    for (const over of [{ kind: 'x' }, { client: 'x' }, { stage: -1 }, { facts: { a: 'b' } }, { at: {} }, { end: 'maybe' }, { id: '1' }]) {
      expect(() => Specials.fromJSON({ trust: {}, gone: [], jobs: [{ ...j, ...over }] })).toThrow('Special contracts are corrupt');
    }
  });

  it('is part of the journey, and a journey from before has none', () => {
    const r = newJourney(0.4);
    r.special.take(offer(), 0);
    const bytes = encodeJourney(r), old = JSON.parse(new TextDecoder().decode(bytes));
    expect(decodeJourney(bytes).special.jobs).toEqual(r.special.jobs);
    delete old.special;
    expect(decodeJourney(new TextEncoder().encode(JSON.stringify(old))).special.jobs).toEqual([]);
  });
});
