import { HIRES, HURT, handOf, tradeOf, TRADES } from '../data/hands';
import { CLERK, DEALER, NAMED, PUPILS, type Named } from '../data/people';
import { SHIPS } from '../data/ships';
import type { StoryId } from '../data/stories';
import type { WorldFacts } from '../data/worlds';
import type { Cargo } from './cargo';
import { Contracts } from './contracts';
import type { Crew } from './crew';
import { Equipment } from './equipment';
import type { Fleet } from './fleet';
import type { Laws } from './laws';
import type { Market } from './market';
import type { Memory } from './memory';
import { newsNow } from './news';
import type { TalkHost } from './talk';
import { credits } from './trade';
import { theWorld } from './workCards';

/** The journey, as those who talk with you see it. */
export interface TalkGame {
  readonly memory: Memory;
  readonly crew: Crew;
  readonly market: Market;
  readonly contracts: Contracts;
  readonly fleet: Fleet;
  /** Her hold, and your store at the station. */
  readonly stores: Cargo;
  readonly station: Cargo;
  readonly worlds: readonly WorldFacts[];
  /** The council's, if it sits. */
  readonly laws?: Laws;
  clock(): number;
  hour(): number;
  newPack(): number;
  /** The one who goes down is another, or what they can do is. */
  crewChanged(): void;
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'] as const;
const count = (n: number): string => NUMBERS[n] ?? String(n);
const firstName = (name: string): string => name.replace(/^Dr /, '').split(' ')[0];
export const nameOf = (id: string): string => handOf(id)?.name ?? 'Somebody';
const listed = (a: readonly string[]): string => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

/** cr the clinic takes for all who are hurt. */
export function healCost(g: Pick<TalkGame, 'crew' | 'memory'>): number {
  const end = g.memory.get('noor.end'), share = end === 1 ? 0 : end === 2 ? 0.5 : 1;
  return g.crew.hurt().length * HURT.cost * share;
}

/** What the deeds in a conversation need and do. */
interface Deed { refuse(g: TalkGame, of: string): string | null; act(g: TalkGame, of: string): void }
const none = { refuse: () => null, act: () => {} };
const short = (g: TalkGame, cr: number): string | null => (g.market.money + 1e-6 < cr ? `You have ${credits(g.market.money)}` : null);
const DEEDS: Readonly<Record<string, Deed>> = {
  pay: { refuse: (g, of) => short(g, Number(of)), act: (g, of) => (g.market.money -= Number(of)) },
  get: { refuse: () => null, act: (g, of) => (g.market.money += Number(of)) },
  heal: {
    refuse: (g) => (g.crew.hurt().length ? short(g, healCost(g)) : 'Nobody is hurt'),
    act: (g) => {
      const list = g.crew.hurt();
      g.market.money -= healCost(g);
      for (const p of list) p.hurt = 0;
      g.memory.add('did.healed', list.length, g.clock());
      g.crewChanged();
    },
  },
  hire: {
    refuse: (g, of) => (g.crew.has(of) ? 'Of your crew already' : !g.crew.room ? 'No bed is free aboard' : short(g, handOf(of)?.price ?? 0)),
    act: (g, of) => {
      if (!g.crew.join(of, Equipment.start(() => g.newPack()))) return;
      g.market.money -= handOf(of)!.price ?? 0;
      g.memory.add('did.hired', 1, g.clock());
      g.memory.set(`hired.${of}`, 1, g.clock());
    },
  },
  leave: {
    refuse: (g, of) => (g.crew.left < 2 ? 'Then nobody would be left' : g.crew.has(of) ? null : 'Not of your crew'),
    act: (g, of) => {
      const kit = g.crew.leave(of);
      // What they wear is theirs; what is in the bag is yours.
      kit?.backpack()?.moveInto(g.stores, true);
      g.memory.set(`left.${of}`, 1, g.clock());
      g.crewChanged();
    },
  },
  job: { refuse: () => null, act: (g, of) => void g.contracts.takeTale(of as StoryId) },
  hand: {
    refuse: (g, of) => {
      const j = g.contracts.tale(of);
      return j ? Contracts.missing(j, [g.stores, g.station]) : 'It is not your work now';
    },
    act: (g, of) => void g.contracts.handTale(of, [g.stores, g.station]),
  },
  drop: { refuse: () => null, act: (g, of) => g.contracts.dropTale(of) },
  sell: none,
  bench: none,
};
export const DEED_NAMES: ReadonlySet<string> = new Set(Object.keys(DEEDS));

const LIVE: Readonly<Record<string, (g: TalkGame) => number>> = {
  'now.money': (g) => Math.floor(g.market.money), 'now.stars': (g) => g.contracts.stars, 'now.hour': (g) => Math.floor(g.hour()), 'now.visit': (g) => g.memory.visit, 'now.crew': (g) => g.crew.left, 'now.room': (g) => g.crew.room,
  'now.hurt': (g) => g.crew.hurt().length, 'now.bad': (g) => ((g.crew.you?.hurt ?? 0) > 0 ? 1 : 0), 'now.jobs': (g) => g.contracts.jobs.length, 'now.shuttles': (g) => g.fleet.list.filter((s) => !s.wrecked).length,
};
/** A fact of this moment, or null for a name that is none. */
export function liveFact(g: TalkGame, name: string): number | null {
  const f = LIVE[name];
  if (f) return f(g);
  if (name.startsWith('job.')) {
    const j = g.contracts.tale(name.slice(4));
    return !j ? 0 : Contracts.missing(j, [g.stores, g.station]) ? 1 : 2;
  }
  if (name.startsWith('crew.')) return g.crew.has(name.slice(5)) ? 1 : 0;
  if (name.startsWith('hurt.')) return g.crew.hurt().some((p) => p.id === name.slice(5)) ? 1 : 0;
  if (name.startsWith('me.')) return g.crew.you?.id === name.slice(3) ? 1 : 0;
  return null;
}
const WORD: Readonly<Record<string, (g: TalkGame) => string>> = {
  you: (g) => firstName(nameOf(g.crew.you?.id ?? '')), mate: (g) => (g.crew.people[1] ? firstName(nameOf(g.crew.people[1].id)) : 'nobody'), ship: (g) => SHIPS[g.fleet.flying.id].name,
  lost: (g) => firstName(g.memory.lost[g.memory.lost.length - 1]?.name ?? 'your friend'),
  lostworld: (g) => {
    const w = g.memory.lost[g.memory.lost.length - 1]?.world;
    return w ? theWorld(w) : 'a world out there';
  },
  world: (g) => (g.memory.worlds.length ? theWorld(g.memory.worlds[g.memory.worlds.length - 1]) : 'the calm moon'), money: (g) => credits(g.market.money), heal: (g) => credits(healCost(g)),
  hurt: (g) => listed(g.crew.hurt().map((p) => firstName(nameOf(p.id)))), crew: (g) => count(g.crew.left), wrecks: (g) => count(g.memory.get('did.wreck')), stars: (g) => `${count(g.contracts.stars)} star${g.contracts.stars === 1 ? '' : 's'}`,
};

export function talkHost(g: TalkGame): TalkHost {
  const deed = (d: string): [Deed, string] => {
    const [name, of = ''] = d.split(':');
    const k = DEEDS[name];
    if (!k) throw new Error(`No such deed: ${d}`);
    return [k, of];
  };
  return {
    memory: g.memory, clock: () => g.clock(), live: (n) => liveFact(g, n), word: (n) => WORD[n]?.(g) ?? `{${n}}`,
    news: () => newsNow({ market: g.market, clock: g.clock(), worlds: g.worlds, skies: g.memory.skies, cards: g.contracts.board(g.market.start, g.clock(), g.worlds), stars: g.contracts.stars, laws: g.laws }),
    refuse: (d) => {
      const [k, of] = deed(d);
      return k.refuse(g, of);
    },
    act: (d) => {
      const [k, of] = deed(d);
      k.act(g, of);
    },
  };
}

/** Who sits in the bar to be hired, by the place they sit at: one at a time each. */
export function seekersNow(g: TalkGame): { id: string; spot: string }[] {
  const out = new Map<string, string>();
  for (const h of HIRES) {
    if (!h.seeks || out.has(h.seeks.spot) || g.crew.has(h.id) || g.memory.get(`lost.${h.id}`)) continue;
    if (g.memory.holds(h.seeks.if, (n) => liveFact(g, n))) out.set(h.seeks.spot, h.id);
  }
  return [...out].map(([spot, id]) => ({ id, spot }));
}

/** Who stands or sits at the station for you: your crew by the bay's window, those for hire in the bar; `away`: named ones who are not there. */
export function guestsNow(g: TalkGame): { list: { who: Named; day: Named['day'] }[]; away: string[] } {
  const as = (id: string, role: string): Named => {
    const h = handOf(id)!;
    return { ...(NAMED.find((n) => n.id === id) ?? { id, name: h.name, hello: 'Hm?', home: 'homes2', day: [], looks: h.looks }), role };
  };
  const role = (id: string): string => {
    const h = handOf(id)!;
    return h.trade ? `${TRADES[h.trade].name}${h.level === 2 ? ', one of the best' : ''}` : 'Crew';
  };
  return {
    // The one who goes down next is you.
    list: [
      ...g.crew.people.slice(1).map((p, i) => ({ who: as(p.id, handOf(p.id)!.trade ? `${role(p.id)}, of your crew` : 'One of your crew'), day: [[0, `crew-${i + 1}`]] as Named['day'] })),
      // Not in the bar any more: Ilse knows, and it is too soon.
      ...(g.memory.get('oskar.end') === 2 ? [{ who: NAMED.find((n) => n.id === 'oskar')!, day: [[0, 'home'], [9, 'bench-70']] as Named['day'] }] : []),
      ...seekersNow(g).map(({ id, spot }) => ({ who: as(id, `${role(id)}, looks for work`), day: [[2, 'home'], [10, spot]] as Named['day'] })),
      ...(g.laws?.dealer(g.clock()) ? [{ who: DEALER, day: DEALER.day }] : []),
      ...PUPILS.map((who) => ({ who, day: who.day })),
      { who: CLERK, day: CLERK.day },
    ],
    away: NAMED.filter((n) => g.crew.you?.id === n.id || g.memory.get(`lost.${n.id}`) > 0).map((n) => n.id),
  };
}

/** A medic aboard mends the hurt as the journey's time goes by, everybody in turn, themselves too. */
export function mend(crew: Crew, seconds: number): string[] {
  const each = Math.min(...crew.people.map((p) => tradeOf(p.id, 'medic', Infinity))), out: string[] = [];
  let left = Number.isFinite(each) ? Math.max(0, seconds) / each : 0;
  for (const p of crew.people) {
    if (left <= 0) break;
    if (!p.hurt) continue;
    const k = Math.min(p.hurt, left);
    left -= k;
    p.hurt = p.hurt - k < 1e-9 ? 0 : p.hurt - k;
    if (!p.hurt) out.push(p.id);
  }
  return out;
}
