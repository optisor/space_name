import { describe, expect, it } from 'vitest';
import { STORY_IDS, STORY_WORK, type StoryId } from '../../src/data/stories';
import { TALKS } from '../../src/data/talk';
import { TALES } from '../../src/data/talk/tales';
import { WORLDS } from '../../src/data/worlds';
import { Contracts, itemOf, openDesk } from '../../src/game/contracts';
import { Crew } from '../../src/game/crew';
import { decodeJourney, encodeJourney } from '../../src/game/journey';
import { newJourney } from '../../src/game/joinGames';
import { Memory } from '../../src/game/memory';
import { Office } from '../../src/game/office';
import { KEEPSAKES } from '../../src/game/roomWall';
import { Talk, type TalkHost } from '../../src/game/talk';
import { guestsNow, healCost, seekersNow } from '../../src/game/talkHost';
import { jobCards, type WorkPictures } from '../../src/game/workCards';
import { gameOf, hostOf, type Game } from './talkWorld';
import { allLicences } from './allLicences';

/** Who has a part in each story. */
const CAST: Record<StoryId, string[]> = { oskar: ['oskar', 'ilse'], pip: ['pip', 'juno', 'nia'], noor: ['noor', 'lena'], rui: ['rui', 'mara'], edda: ['edda', 'amina', 'hal'], viktor: ['viktor', 'nia'] };
const OWN: Record<StoryId, RegExp> = { oskar: /^oskar\./, pip: /^(pip|juno)\.|^lost\.juno/, noor: /^noor\./, rui: /^rui\./, edda: /^edda\./, viktor: /^viktor\.|^nia\.trust/ };
/** A quiet host: what there is of news has no part in this. */
const quiet = (g: Game): TalkHost => ({ ...hostOf(g), news: () => [] });

/** A journey some visits old, in which everybody has said all but the stories. */
function begun(money: number): Game {
  const g = gameOf();
  g.market.money = money;
  for (const f of ['did.land', 'did.done']) g.memory.set(f, 1, 1);
  for (const [id, p] of Object.entries(TALKS)) for (const s of p.scenes) if (!TALES[id]?.scenes.some((k) => k.id === s.id)) g.memory.hear(`${id}:${s.id}`, 5);
  for (let i = 0; i < 4; i++) {
    g.memory.leave();
    g.memory.arrive();
  }
  return g;
}
type Saved = { memory: unknown; contracts: unknown; crew: unknown; money: number };
const save = (g: Game): string => JSON.stringify({ memory: g.memory.toJSON(), contracts: g.contracts.toJSON(), crew: g.crew.toJSON(), money: g.market.money } satisfies Saved);
function load(g: Game, s: string): Game {
  const o = JSON.parse(s) as Saved;
  g.market.money = o.money;
  return Object.assign(g, { memory: Memory.fromJSON(o.memory), contracts: Contracts.fromJSON(o.contracts), crew: Crew.fromJSON(o.crew) });
}
/** The work is done, as if you had been there. */
function doWork(g: Game, story: StoryId): void {
  const j = g.contracts.tale(story)!;
  if (j.work.kind === 'miner') j.miner = 'aboard';
  else j.done = true;
  if (j.work.kind === 'goods' || j.work.kind === 'load') for (let kg = 0; kg < j.work.kg; kg += 50) g.stores.add(itemOf(j.work.good), 50);
}

/** Every state a story can come to, by every reply, in every order of people and visits; `from` leads back. */
function walk(story: StoryId, money: number, more: (g: Game) => void = () => {}): { ends: Map<number, number>; stuck: string[]; states: number; fewest: number } {
  const g = begun(money);
  more(g);
  const mine = (id: string) => TALES[id]?.scenes.filter((s) => JSON.stringify(s).includes(`${story === 'viktor' ? 'viktor' : story}.`)).map((s) => s.id) ?? [];
  const scenes = CAST[story].flatMap((id) => mine(id).map((s) => `${id}:${s}`)), topics = new Set(TALES[story].topics?.map((t) => t.ask));
  const key = (): string => {
    const m = g.memory;
    return JSON.stringify([m.names().filter((k) => OWN[story].test(k)).sort().map((k) => [k, m.get(k), m.holds(`${k}~1`, () => null)]), scenes.filter((s) => m.heard(s)), [...m.left].filter(([id]) => CAST[story].includes(id)), g.contracts.tales.map((j) => [j.off, j.done, j.miner]), g.crew.has('pip')]);
  };
  const seen = new Map<string, { s: string; to: Set<string>; end: number }>(), todo: string[] = [];
  const note = (from: string | null): void => {
    const k = key();
    if (!seen.has(k)) {
      seen.set(k, { s: save(g), to: new Set(), end: g.memory.get(`${story}.end`) });
      todo.push(k);
    }
    if (from !== null) seen.get(from)!.to.add(k);
  };
  note(null);
  while (todo.length) {
    const at = todo.pop()!, was = seen.get(at)!.s;
    const back = () => {
      load(g, was);
      // Wealth is not what is asked about here, and what was brought is brought anew.
      g.market.money = money;
      while (g.stores.stacks.length) g.stores.stacks.pop();
      const j = g.contracts.tale(story);
      if (j?.done) doWork(g, story);
      return g;
    };
    if (seen.get(at)!.end && !g.memory.left.size) continue;
    // Another day; and the work, once it is taken on.
    back().memory.leave();
    g.memory.arrive();
    note(at);
    if (back().contracts.tale(story)) {
      doWork(g, story);
      note(at);
    }
    for (const id of CAST[story]) {
      const open = () => new Talk(id, TALKS[id], quiet(back())), t = open();
      const inStory = g.memory.left.has(id), n = t.replies.length;
      if (inStory) note(at);
      for (let i = 0; i < n; i++) {
        const u = open();
        if (u.replies[i].why || (!inStory && !topics.has(u.replies[i].text))) continue;
        expect(u.pick(i)).toBe(true);
        note(at);
      }
    }
    expect(seen.size, story).toBeLessThan(6000);
  }
  // Backwards from the ends.
  const into = new Map<string, string[]>(), good = new Set([...seen].filter(([, v]) => v.end).map(([k]) => k)), ring = [...good];
  for (const [k, v] of seen) for (const t of v.to) into.set(t, [...(into.get(t) ?? []), k]);
  while (ring.length) for (const k of into.get(ring.pop()!) ?? []) if (!good.has(k)) {
    good.add(k);
    ring.push(k);
  }
  const ends = new Map<number, number>();
  let fewest = Infinity;
  for (const v of seen.values()) if (v.end) {
    ends.set(v.end, (ends.get(v.end) ?? 0) + 1);
    load(g, v.s);
    fewest = Math.min(fewest, scenes.filter((s) => g.memory.heard(s)).length);
  }
  return { ends, stuck: [...seen.keys()].filter((k) => !good.has(k)), states: seen.size, fewest };
}

describe.each(STORY_IDS.map((s) => [s]))('the story of %s', (story) => {
  it('can be brought to an end from wherever any choice leads, and to each of its ends', () => {
    const w = walk(story, 5000);
    expect(w.stuck.slice(0, 2)).toEqual([]);
    expect([...w.ends.keys()].sort()).toEqual([1, 2, 3]);
    // Four meetings at least, whichever way.
    expect(w.fewest).toBeGreaterThanOrEqual(4);
    expect(KEEPSAKES[story]).toHaveLength(3);
  }, 60000);

  it('can be finished with an empty purse', () => {
    const w = walk(story, 0);
    expect(w.stuck.slice(0, 2)).toEqual([]);
    expect(w.ends.size).toBeGreaterThan(1);
  }, 60000);
});

describe('what a story changes', () => {
  it('goes on without Juno, and with a full crew', () => {
    const w = walk('pip', 5000, (g) => {
      g.memory.set('lost.juno', 1, 1);
      while (g.crew.room) g.crew.join(['dov', 'suri', 'wren', 'gus', 'kit'].find((id) => !g.crew.has(id))!, g.crew.kits[0]);
    });
    expect(w.stuck).toEqual([]);
    // No bed for Pip.
    expect([...w.ends.keys()].sort()).toEqual([2, 3]);
  }, 60000);

  it('frees the clinic, moves Oskar out of the bar, and brings Sami to it', () => {
    const g = begun(0);
    g.crew.people[0].hurt = 1;
    expect(healCost(g)).toBe(120);
    g.memory.set('noor.end', 2, 1);
    expect(healCost(g)).toBe(60);
    g.memory.set('noor.end', 1, 1);
    expect(healCost(g)).toBe(0);
    expect(guestsNow(g).list.some((l) => l.who.id === 'oskar')).toBe(false);
    g.memory.set('oskar.end', 2, 1);
    expect(guestsNow(g).list.find((l) => l.who.id === 'oskar')!.day.at(-1)![1]).toBe('bench-70');
    expect(seekersNow(g).some((s) => s.id === 'sami')).toBe(false);
    g.memory.set('viktor.v2', 1, 1);
    expect(seekersNow(g)).toContainEqual({ id: 'sami', spot: 'seek-5' });
  });

  it('says again what waits for ore, when the ore was sold in the middle of it', () => {
    const g = begun(100), t = () => new Talk('rui', TALKS.rui, quiet(g));
    for (const s of ['r1', 'r3']) g.memory.hear(`rui:${s}`, 5);
    g.contracts.takeTale('rui');
    doWork(g, 'rui');
    const first = t().text;
    expect(first).toMatch(/nickel aboard/);
    const kept = g.stores.stacks.splice(0);
    expect(t().text).not.toBe(first);
    g.stores.stacks.push(...kept);
    const u = t();
    expect(u.text).toBe(first);
    expect(u.pick(0)).toBe(true);
    expect(g.stores.kg()).toBe(0);
    expect(g.contracts.tales).toEqual([]);
  });
});

describe('the work of a story', () => {
  const pics = { blocks: {}, ores: {}, items: {}, builds: {}, wreck: 'w', miner: 'm', pad: 'p' } as unknown as WorkPictures;

  it('lies on worlds there are, in ore they have', () => {
    for (const s of STORY_IDS) {
      const w = STORY_WORK[s], world = WORLDS.find((k) => k.id === w.world)!;
      expect(world, s).toBeTruthy();
      if (w.work.kind === 'goods') expect(world.near).toContain(w.work.good);
    }
  });

  it('is apart from the board: no place, no world, no star, no time', () => {
    const j = newJourney(0.3), c = j.contracts, offer = (n: number) => ({ id: `${n}-0-0`, who: 'x', world: 'moon-1001', work: { kind: 'pad', size: 6, lamps: 4 } as const, stars: 0, cr: 100, thing: null, time: 1000, seed: n });
    for (const s of STORY_IDS) c.takeTale(s);
    for (let i = 0; i < 3; i++) expect(c.take(offer(i), 0)).not.toBeNull();
    expect(c.on('moon-1001')).toHaveLength(5);
    expect(c.on('ice-1005').map((k) => k.story)).toEqual(['noor']);
    const desk = openDesk(c, 1e8, { buyer: { licences: allLicences(), market: j.market, fleet: j.fleet, office: Office.owner(j.hull, false), stock: j.stock, her: j.her, hull: j.hull, jets: 0, mules: j.mules, arms: j.arms, locker: j.locker, newPack: () => 9, shed: () => true }, stores: [j.stores, j.station] });
    expect(desk.jobs).toHaveLength(3);
    const cards = jobCards(desk, pics).slice(3);
    expect(cards).toHaveLength(6);
    for (const k of cards) expect(k.time).toBe('No hurry');
    c.dropTale('noor');
    expect([c.stars, c.on('ice-1005').length, c.keeps('s-noor')]).toEqual([0, 0, true]);
  });

  it('is saved with what was done of it, given back or not; a journey from before has none', () => {
    const j = newJourney(0.3), c = j.contracts, o = c.takeTale('oskar');
    Object.assign(o, { at: { x: 5, z: 6 }, put: true, done: true });
    c.takeTale('viktor').miner = 'aboard';
    c.dropTale('oskar');
    const back = decodeJourney(encodeJourney(j)).contracts;
    expect(back.tale('oskar')).toBeNull();
    expect(back.takeTale('oskar')).toMatchObject({ at: { x: 5, z: 6 }, put: true, done: true });
    expect(Contracts.missing(back.tale('viktor')!, [])).toBeNull();
    expect(back.tales).toHaveLength(2);
    const { tales: _, ...old } = JSON.parse(JSON.stringify(c.toJSON()));
    expect(Contracts.fromJSON(old).tales).toEqual([]);
    for (const wrong of [{ ...c.tales[0], story: 'nobody' }, { ...c.tales[0], id: '1-2-3x' }]) expect(() => Contracts.fromJSON({ ...old, tales: [wrong] })).toThrow();
    expect(() => Contracts.fromJSON({ ...old, tales: [c.tales[0], c.tales[0]] })).toThrow();
  });
});
