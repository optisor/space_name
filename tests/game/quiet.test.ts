import { describe, expect, it } from 'vitest';
import { FAVOURS, WATCH_CALLS } from '../../src/data/secrets/watch';
import { SPOTS } from '../../src/data/people';
import { WORLDS } from '../../src/data/worlds';
import { Contracts } from '../../src/game/contracts';
import { keptFact, licenceFact, Licences, NO_LICENCE } from '../../src/game/licences';
import { Market } from '../../src/game/market';
import { Memory } from '../../src/game/memory';
import { isQuiet, QUIET_DEEDS } from '../../src/game/quiet';
import { Specials, type SpecialOffer } from '../../src/game/special';
import { SpecialRun, WATCH } from '../../src/game/specialRun';
import type { TalkHost } from '../../src/game/talk';
import { deedsOf } from '../../src/game/talk';
import { Voyage } from '../../src/space/voyage';

const box = (over: Partial<SpecialOffer> = {}): SpecialOffer => ({ id: 'q0-1', kind: 'box', client: 'smugglers', way: 'bar', trust: 0, world: 'moon-1001', cr: 6500, time: 10800, seed: 0, twist: true, ...over });
function world() {
  const s = { t: 0 }, contracts = new Contracts(), memory = new Memory(), market = new Market(0.3), special = new Specials(), voyage = new Voyage([], () => 0);
  contracts.stars = 3;
  market.money = 4000;
  memory.arrive();
  memory.set(licenceFact('basic'), 1, 0);
  const licences = new Licences(() => memory, () => s.t);
  const run = new SpecialRun({
    special, contracts, memory, market, voyage, time: () => s.t, worlds: () => WORLDS, loseYou: () => '', gift: () => '', lend: () => null, giveBack: () => {}, hurtOne: () => '', save: () => {},
    keepLicence: (until) => (memory.set(keptFact('basic'), until, s.t), 'Pioneer'),
  });
  const talkHost: TalkHost = { memory, clock: () => s.t, live: () => null, word: (n) => n, news: () => [], refuse: () => null, act: () => {} };
  const talk = () => run.quietTalk(run.quietGuest()[0].who.id, talkHost)!;
  const visit = () => {
    memory.leave();
    memory.arrive();
    s.t += 500;
  };
  /** Says each of these in turn. */
  const say = (...n: number[]) => {
    const t = talk();
    for (const i of n) expect(t.pick(i), t.replies.map((r) => r.text).join('|')).toBe(true);
    return t;
  };
  return { s, memory, market, special, run, licences, talk, visit, say };
}
type W = ReturnType<typeof world>;
/** Taken, flown with, asked about, and answered so. */
const asked = (w: W, seed: number, yes: boolean) => {
  w.run.take(box({ seed }));
  w.run.undocked();
  let c = null;
  for (let i = 0; i < WATCH.after + 2 && !c; i++) c = w.run.radio(1);
  expect(c?.watch).toBe(WATCH_CALLS[seed % WATCH_CALLS.length]);
  return w.run.answer(yes);
};

describe('a quiet word in the bar', () => {
  it('somebody sits there with work, the same one on the same visit, and it is taken only once', () => {
    const w = world(), g = w.run.quietGuest();
    expect(g).toEqual(w.run.quietGuest());
    expect(isQuiet(g[0].who.id)).toBe(true);
    expect(SPOTS.some((p) => p.id === g[0].day[0][1] && p.zone === 'bar')).toBe(true);
    const t = w.say(0, 0);
    expect(t.deeds).toBe(1);
    expect(w.special.jobs).toHaveLength(1);
    expect(w.special.jobs[0].way).toBe('bar');
    // They stay, with nothing more to say about it.
    expect(w.talk().replies).toHaveLength(1);
  });
  it('can be refused, or thought about', () => {
    const w = world();
    w.say(0, 2);
    expect(w.talk().replies.length).toBeGreaterThan(1);
    w.say(0, 1);
    expect(w.special.jobs).toHaveLength(0);
    expect(w.talk().replies).toHaveLength(1);
  });
  it('brings a sealed box sooner or later to who has a star, and never to who has none', () => {
    const kinds = (stars: number) => new Set(Array.from({ length: 60 }, (_, v) => new Specials().quiet(0.3, v, stars, WORLDS)?.kind));
    expect(kinds(1)).toContain('box');
    expect(kinds(0)).not.toContain('box');
  });
});

describe('the station watch', () => {
  it('calls once about a box; every call has an answer that saves you, and one that does not', () => {
    for (const [seed, c] of WATCH_CALLS.entries()) {
      expect(!!c.yes.caught, c.id).not.toBe(!!c.no.caught);
      const w = world();
      expect(asked(w, seed, !c.yes.caught)).toBe((c.yes.caught ? c.no : c.yes).say);
      expect(w.special.jobs[0].end).toBeNull();
      for (let i = 0; i < 300; i++) expect(w.run.radio(1)?.watch).toBeUndefined();
    }
  });
  it('found: the box is gone, a fine that can be paid, and the licence comes back by itself', () => {
    const w = world(), seed = 0;
    asked(w, seed, !!WATCH_CALLS[seed].yes.caught);
    expect(w.licences.has('basic')).toBe(true);
    expect(w.run.news()).toMatch(/watch/);
    expect(w.special.jobs).toHaveLength(0);
    expect(w.market.money).toBe(3000);
    expect(w.licences.has('basic')).toBe(false);
    expect(w.licences.refusal('basic')).not.toBe(NO_LICENCE);
    // Told and paid once.
    expect(w.run.news()).toBe('');
    w.s.t += WATCH.keeps + 1;
    expect(w.licences.has('basic')).toBe(true);
  });
  it('takes no more money than there is', () => {
    const w = world();
    w.market.money = 120;
    asked(w, 0, !!WATCH_CALLS[0].yes.caught);
    w.run.news();
    expect(w.market.money).toBe(0);
  });
  it('there is a way out: a favour owed, asked for later, and a box that pays nothing', () => {
    const w = world();
    asked(w, 0, !!WATCH_CALLS[0].yes.caught);
    w.run.news();
    w.visit();
    w.say(0, 0);
    expect(w.licences.has('basic')).toBe(true);
    expect(w.talk().replies).toHaveLength(1);
    w.visit();
    w.say(0, 0);
    expect(w.special.jobs.map((j) => [j.kind, j.cr])).toEqual([['box', 0]]);
    expect(w.memory.get('owe.favour')).toBe(0);
  });
  it('a favour refused takes the licence for a shorter while', () => {
    const w = world();
    w.memory.set('owe.favour', 1, 0);
    w.visit();
    w.say(0, 1);
    expect(w.licences.has('basic')).toBe(false);
    expect(w.licences.kept('basic')).toBeLessThanOrEqual(WATCH.keeps / 2);
    expect(w.special.jobs).toHaveLength(0);
  });
  it('every favour can be said, and does only what a quiet word can do', () => {
    expect(new Set(FAVOURS.map((f) => f.id)).size).toBe(FAVOURS.length);
    expect(deedsOf({ say: '', do: 'quiet:take' }).every((d) => (QUIET_DEEDS as readonly string[]).includes(d))).toBe(true);
  });
});
