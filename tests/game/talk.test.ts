import { describe, expect, it } from 'vitest';
import { NAMED } from '../../src/data/people';
import { TALKS } from '../../src/data/talk';
import { DID, LOST, NEWS, NOW, PREFIXES, WORDS } from '../../src/data/talk/facts';
import { Memory, readNeed, readSet } from '../../src/game/memory';
import { deedsOf, Talk } from '../../src/game/talk';
import { DEED_NAMES } from '../../src/game/talkHost';
import { allNeeds, allSets, allTexts, gameOf, hostOf, partsOf } from './talkWorld';

const people = Object.entries(TALKS), setSomewhere = new Set(people.flatMap(([, p]) => allSets(p).flatMap((s) => readSet(s).map((k) => k.name))));
const known = (name: string) => name in DID || name in NOW || setSomewhere.has(name) || [LOST, 'hired.', 'left.', ...PREFIXES].some((p) => name.startsWith(p));

describe('what people say, as it is written', () => {
  it('is there for each of the named', () => {
    for (const w of NAMED) expect(TALKS[w.id], w.id).toBeTruthy();
  });

  it.each(people)('%s: no reply leads nowhere, and everything written can be reached', (_, p) => {
    expect(new Set(partsOf(p).map((k) => k.id)).size).toBe(partsOf(p).length);
    for (const k of partsOf(p)) {
      const reached = new Set<string>(), go = (name: string): void => {
        if (name === 'end' || reached.has(name)) return;
        const n = k.nodes[name];
        expect(n, `${k.id}/${name}`).toBeTruthy();
        reached.add(name);
        expect(n.replies?.length ?? 1, `${k.id}/${name}`).toBeLessThanOrEqual(5);
        // Something can always be said that costs and needs nothing.
        if (n.replies) expect(n.replies.some((r) => !r.if && !deedsOf(r).some((d) => !/^(sell|bench|get:|hand:)/.test(d))) || n.replies.length > 1, `${k.id}/${name}`).toBe(true);
        for (const r of n.replies ?? []) {
          expect(r.to, `${k.id}/${name}: ${r.say}`).toBeTruthy();
          go(r.to!);
        }
      };
      go('start');
      expect(Object.keys(k.nodes).filter((x) => !reached.has(x)), k.id).toEqual([]);
    }
  });

  it.each(people)('%s: every name is known, and every word can be filled in', (_, p) => {
    for (const need of allNeeds(p)) for (const t of readNeed(need).flat()) expect(known(t.name), `${need}: ${t.name}`).toBe(true);
    for (const s of p.scenes) if (s.on) expect(known(s.on), s.on).toBe(true);
    for (const text of allTexts(p)) for (const [, w] of text.matchAll(/\{([^}]*)\}/g)) expect(w in WORDS, `${w}: ${text}`).toBe(true);
    for (const [kind, text] of Object.entries(p.news?.says ?? {})) for (const [, w] of text.matchAll(/\{([^}]*)\}/g)) expect(NEWS[kind as keyof typeof NEWS], text).toContain(w);
    for (const k of partsOf(p)) for (const n of Object.values(k.nodes)) for (const r of n.replies ?? []) for (const d of deedsOf(r)) expect(DEED_NAMES.has(d.split(':')[0]), d).toBe(true);
    for (const text of allTexts(p)) {
      expect(text.trim().length, text).toBeGreaterThan(1);
      expect(text).not.toMatch(/ {2}|\?\?|undefined|’/);
    }
    // Something is said to whoever comes, whatever holds.
    expect(p.hellos.filter((h) => typeof h === 'string').length).toBeGreaterThanOrEqual(3);
  });

  it('says nothing twice', () => {
    const seen = new Map<string, string>();
    // Those you began with share two voices; two ways into the same meeting share its nodes.
    for (const [id, p] of people.filter(([k]) => !k.startsWith('own-') || k === 'own-1' || k === 'own-2')) for (const t of [...new Set(partsOf(p).flatMap((k) => Object.values(k.nodes)))].map((n) => n.says).filter((s): s is string => typeof s === 'string' && s.length > 24)) {
      expect(seen.get(t), t).toBeUndefined();
      seen.set(t, id);
    }
  });
});

describe('a conversation', () => {
  it('can be walked through every reply of everybody, over many visits, and always ended', () => {
    // Each pass picks the reply least chosen so far, with a journey in which things happen between the visits.
    const texts = new Set<string>();
    for (const [id, p] of people) {
      const chosen = new Map<string, number>();
      for (let run = 0; run < 10; run++) {
        const g = gameOf(undefined, run * 7000);
        g.market.money = run % 3 ? 40000 : 0;
        for (let visit = 0; visit < 14; visit++) {
          const m = g.memory, now = g.at;
          if (visit % 3 === 1) {
            for (const [k, v] of Object.entries({ 'did.land': 1, 'did.wreck': 1, 'did.death': 1, 'did.hurt': 1, 'did.sold': 900, 'did.ship': 1, 'did.done': 1, 'did.dropped': 1, 'did.late': 1 })) if ((run + k.length) % 2) m.add(k, v, now);
            m.most('did.sale', 700 * visit, now);
            m.worlds.push(...['moon-1001', 'ice-1005', 'storm-8', 'giant-7'].slice(m.worlds.length, m.worlds.length + 1));
            m.set('did.worlds', m.worlds.length, now);
            for (const w of m.worlds) m.add(`on.${w.split('-')[0]}`, 1, now);
            m.lost.push({ name: 'Ada Holm', world: 'storm-8' });
            g.crew.people[0].hurt = 1;
            g.contracts.stars = Math.min(5, visit >> 1);
          }
          const t = new Talk(id, p, hostOf(g));
          let steps = 0;
          while (!t.over) {
            expect(t.text.length, id).toBeGreaterThan(1);
            expect(t.text, id).not.toMatch(/[{}]/);
            texts.add(t.text);
            expect(t.replies.length, `${id}: ${t.text}`).toBeGreaterThan(0);
            expect(t.replies.length, `${id}: ${t.text}`).toBeLessThanOrEqual(4);
            const open = t.replies.map((r, i) => ({ r, i })).filter((o) => !o.r.why);
            expect(open.length, `${id}: ${t.text}`).toBeGreaterThan(0);
            const key = (s: string) => `${t.text}|${s}`, k = open.reduce((a, b) => ((chosen.get(key(b.r.text)) ?? 0) < (chosen.get(key(a.r.text)) ?? 0) ? b : a));
            chosen.set(key(k.r.text), (chosen.get(key(k.r.text)) ?? 0) + 1);
            g.at += 5;
            expect(t.pick(k.i)).toBe(true);
            expect(++steps, id).toBeLessThan(120);
          }
          expect(Number.isFinite(g.market.money) && g.market.money >= 0).toBe(true);
          m.leave();
          g.at += 1800;
          m.arrive();
        }
      }
    }
    expect(texts.size).toBeGreaterThan(700);
  });

  it('greets you once a visit, and otherwise the next time you come', () => {
    const g = gameOf(), t = () => new Talk('bea', TALKS.bea, hostOf(g));
    let k = t();
    while (!k.over) k.pick(k.replies.length - 1);
    const again = t().text, more = t().text;
    expect(TALKS.bea.again).toContain(again);
    expect(more).not.toBe(again);
    g.memory.leave();
    g.at += 100;
    g.memory.arrive();
    k = t();
    expect(TALKS.bea.again).not.toContain(k.text);
  });

  it('goes on where it was left in the middle, and does nothing twice', () => {
    const g = gameOf(), first = new Talk('mara', TALKS.mara, hostOf(g));
    first.pick(1);
    const at = first.text, j = JSON.parse(JSON.stringify(g.memory.toJSON()));
    expect(new Talk('mara', TALKS.mara, hostOf(g)).text).toBe(at);
    // After a reload too.
    const h = gameOf();
    Object.assign(h, { memory: Memory.fromJSON(j) });
    expect(new Talk('mara', TALKS.mara, hostOf(h)).text).toBe(at);
  });

  it('remembers an answer, and what happened since, before anything else', () => {
    const g = gameOf();
    g.market.money = 50;
    const say = (id: string, ...picks: string[]) => {
      const t = new Talk(id, TALKS[id], hostOf(g));
      for (const p of picks) {
        const i = t.replies.findIndex((r) => r.text.startsWith(p));
        expect(i, `${p} of ${t.replies.map((r) => r.text)}`).toBeGreaterThanOrEqual(0);
        t.pick(i);
      }
      return t;
    };
    say('bea', '"I have made', 'Real onions', 'A bowl', 'I dug', 'I have to go');
    expect(g.memory.get('bea.heat')).toBe(3);
    expect(g.memory.get('bea.bowls')).toBe(1);
    g.memory.leave();
    g.at += 3000;
    g.memory.arrive();
    expect(say('bea').text).toMatch(/gloves on already/);
    g.memory.leave();
    g.memory.lost.push({ name: 'Dr Ada Holm', world: 'moon-1001' });
    g.memory.add('did.death', 1, (g.at += 3000));
    g.memory.arrive();
    expect(say('bea').text).toMatch(/for Ada/);
    // Once for each time.
    say('bea', 'Thank you', 'I have to go');
    expect(say('bea').text).not.toMatch(/for Ada/);
  });

  it('gives a capital only to what it fills in at the start of a sentence', () => {
    const g = gameOf(), say = (says: string) => new Talk('x', { scenes: [], hellos: [says], again: [says], topics: [], bye: ['.'] }, { ...hostOf(g), word: () => 'the ice moon' }).text;
    expect(say('{world}. Good ... day. See {world}! {world}? You ... {world}.')).toBe('The ice moon. Good ... day. See the ice moon! The ice moon? You ... the ice moon.');
  });

  it('takes money only when there is enough, and says so', () => {
    const g = gameOf();
    g.market.money = 3;
    const t = new Talk('hal', TALKS.hal, hostOf(g));
    t.pick(0);
    t.pick(0);
    t.pick(0);
    t.pick(t.replies.findIndex((r) => r.text.startsWith('I will take one')));
    expect(t.replies[0].why).toMatch(/3 cr/);
    expect(t.pick(0)).toBe(false);
    g.market.money = 10;
    const u = new Talk('hal', TALKS.hal, hostOf(g));
    expect(u.pick(0)).toBe(true);
    expect(g.market.money).toBe(6);
  });

  it('knows whether a need holds', () => {
    const m = new Memory(), live = () => null;
    m.arrive();
    m.set('a.b', 2, 10);
    const yes = (n: string) => m.holds(n, live);
    expect([yes('a.b'), yes('!a.b'), yes('a.b>=2'), yes('a.b<2'), yes('a.b=2'), yes('x|a.b'), yes('x a.b'), yes('a.b~1'), yes('a.b^0')]).toEqual([true, false, true, false, true, true, false, false, true]);
    m.leave();
    m.arrive();
    m.arrive();
    expect([m.visit, yes('a.b~1'), yes('a.b^0'), yes('a.b^1'), yes('x~1'), yes('x^3')]).toEqual([2, true, false, true, false, false]);
    expect(() => readNeed('a >> b')).toThrow();
    expect(() => Memory.fromJSON({ visit: 1 })).toThrow();
    expect(Memory.fromJSON(undefined).visit).toBe(0);
  });
});
