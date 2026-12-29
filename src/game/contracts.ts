import { mulberry32 } from '../core/random';
import { ITEMS, isItemId, type ItemId } from '../data/items';
import { BUILD_KINDS, BUILD_NAMES, WATER_ORE, type BuildKind } from '../data/modules';
import { ITEM_PRICES, MACHINE_PRICES } from '../data/prices';
import { RESOURCES } from '../data/resources';
import { STORY_IDS, STORY_WORK, type StoryId } from '../data/stories';
import { HULLS, PART_IDS, partCost, PARTS, SHIPS, type PartId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import { FIRST_LOADS, WORLDS, type Good, type WorldFacts } from '../data/worlds';
import { BRICK, CUT_STONE, GLASS, ICE, ICE_CRUST } from '../geology/materials';
import type { Cargo } from './cargo';
import { isLaser, put } from './equipment';
import { Market } from './market';
import type { ItemKind } from './mass';
import { STORE_ORES } from './oreNames';
import type { Buyer } from './shop';

const C = T.contracts;
export const MOST_STARS = 5;
/** kg of one load: the mothership's whole hold as she was built, whatever was bought for her since. No goods contract asks for less. */
export const LOAD_KG = T.voyage.hold;
/** How many whole loads that is, or 0 when it is not in loads: a favour, or work taken before there were any. */
export const loadsIn = (kg: number): number => (kg >= LOAD_KG && kg % LOAD_KG === 0 ? kg / LOAD_KG : 0);
/** "1 load", "3 loads", or "500 kg" for what is not in loads. */
export const loadText = (kg: number): string => {
  const n = loadsIn(kg);
  return n ? `${n} load${n > 1 ? 's' : ''}` : amount(kg);
};
/** kg that must be there before goods can be handed over. */
export const leastKg = (w: { kind: string; kg: number }): number => (w.kind === 'goods' && loadsIn(w.kg) ? w.kg * (1 - C.short) : w.kg);

/** What is asked for (contracts design). */
export type Work =
  | { kind: 'goods'; good: Good; kg: number }
  | { kind: 'field'; solar: number; battery: number }
  | { kind: 'pad'; size: number; lamps: number }
  | { kind: 'load'; good: Good; kg: number }
  | { kind: 'miner' };
/** A thing given instead of money. */
export type Thing = { kind: 'item'; id: ItemId; n: number } | { kind: 'machine'; id: BuildKind; n: number } | { kind: 'part'; id: PartId };
/** A card: `cr` is what it pays on time, or, with a `thing`, what that is worth. */
export interface Offer { id: string; who: string; world: string; work: Work; stars: number; cr: number; thing: Thing | null; time: number; seed: number }
/** Where a miner is: at the place, walking after you, on the mule, in the shuttle, aboard the mothership. */
export type MinerIs = 'waits' | 'walks' | 'rides' | 'shuttle' | 'aboard';
/** Work taken on. */
export interface Job extends Offer {
  /** The journey's clock when its time is up. */
  due: number;
  /** The marked place, once the world was seen; and whether what waits there was put there. */
  at: { x: number; z: number } | null;
  put: boolean;
  /** The building stands, or the wreck was reached. */
  done: boolean;
  miner: MinerIs;
  /** Asked for by a person whose story it belongs to: no time, no star, no pay (station design). */
  story?: StoryId;
  /** Given back to them: it stays as it is until you take it up again. */
  off?: boolean;
}

/** What a good is in the stores aboard and at the station. */
/** Whether it is tied to a place on its world. Goods are not: whoever asks for them does not care where they come from. */
export const hasPlace = (w: Work): boolean => w.kind !== 'goods';
const MADE: Partial<Record<Good, number>> = { brick: BRICK, glass: GLASS, cutStone: CUT_STONE };
export function itemOf(good: Good, ores: readonly string[] = STORE_ORES): ItemKind {
  const m = MADE[good];
  return m ? { kind: 'block', material: m } : { kind: 'ore', slot: ores.indexOf(good) + 1 };
}
export const goodName = (g: Good): string => ({ brick: 'Bricks', glass: 'Glass', cutStone: 'Cut stone' } as Partial<Record<Good, string>>)[g] ?? RESOURCES[g].name.replace(/ \(.*/, '');
const isGood = (v: unknown): v is Good => typeof v === 'string' && (Object.hasOwn(MADE, v) || Object.hasOwn(RESOURCES, v));

/** What is asked, in a few words: "20 t iron". */
export function workName(w: Work): string {
  switch (w.kind) {
    case 'goods': return `${loadText(w.kg)} of ${goodName(w.good).toLowerCase()}`;
    case 'field': return 'Solar field';
    case 'pad': return 'Lit pad';
    case 'load': return "A wreck's cargo";
    case 'miner': return 'A stranded miner';
  }
}
/** What a job is called on your lists. */
export const jobName = (j: Pick<Job, 'work' | 'story'>): string => {
  const n = j.story ? STORY_WORK[j.story].name : workName(j.work);
  return n.charAt(0).toUpperCase() + n.slice(1);
};
export const amount = (kg: number): string => (kg < 1000 ? `${Math.round(kg)} kg` : `${Number((kg / 1000).toFixed(1))} t`);
export function thingName(t: Thing): string {
  if (t.kind === 'part') return `${PARTS[t.id].name}, one step`;
  return `${t.kind === 'item' ? ITEMS[t.id].name : BUILD_NAMES[t.id]}${t.n > 1 ? ` × ${t.n}` : ''}`;
}
/** "2 h 05 min", "12 min". */
export function timeText(s: number): string {
  const m = Math.max(0, Math.ceil(s / 60));
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`;
}

// ---------- the cards ----------

const WHO: Partial<Record<Good, string>> = {
  iron: 'Iron works', nickel: 'Iron works', chromium: 'Iron works', aluminium: 'Hull makers', titanium: 'Hull makers', copper: 'Wire makers', gold: 'Wire makers', silver: 'Wire makers',
  water: 'Water sellers', potash: 'Farmers', ammonia: 'Farmers', sulfur: 'Farmers', salts: 'Farmers', methane: 'Fuel makers', helium3: 'Fuel makers', uranium: 'Fuel makers',
  brick: 'Builders', glass: 'Glass house', cutStone: 'Builders', ionsalt: 'Fuel makers', ree: 'Lamp makers',
};
const PART_WORTH = PART_IDS.flatMap((id) => PARTS[id].cost.slice(0, 1).map((cr) => ({ thing: { kind: 'part', id } as Thing, cr })));
/** Every thing there is to be paid in, with its worth. */
const THINGS: readonly { thing: Thing; cr: number }[] = [
  ...PART_WORTH,
  ...(Object.keys(ITEM_PRICES) as ItemId[]).filter((id) => ITEMS[id].tier > 1 || id === 'fuel').map((id) => ({ thing: { kind: 'item', id, n: 1 } as Thing, cr: ITEM_PRICES[id] })),
  ...BUILD_KINDS.filter((k) => MACHINE_PRICES[k].n === 1).map((id) => ({ thing: { kind: 'machine', id, n: 1 } as Thing, cr: MACHINE_PRICES[id].cr })),
];
const priceOf = (k: BuildKind, n: number) => (MACHINE_PRICES[k].cr / MACHINE_PRICES[k].n) * n;

/** The tick at which what hangs in a place now was hung: each has a chance of its own to change at every tick. */
export function hungAt(start: number, slot: number, clock: number): number {
  const now = Math.floor(Math.max(0, clock) / C.turn);
  // Within 60 ticks one all but always fell; past them it counts as hung at the last of them.
  for (let t = now; t > 0; t--) if (t % 60 === 0 || mulberry32((Math.imul(start + 3, 0x9e3779b1) ^ Math.imul(t + 1, 0x85ebca6b) ^ Math.imul(slot + 11, 0xc2b2ae35)) >>> 0)() < C.change) return t;
  return 0;
}

/** Of a normal distribution round `middle`, `spread` its standard deviation, drawn again until it lies in the range. */
export function profitOf(r: () => number): number {
  const P = C.profit;
  for (let i = 0; i < 50; i++) {
    const v = P.middle + P.spread * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(Math.PI * 2 * r());
    if (v >= P.least && v <= P.most) return v;
  }
  return P.middle;
}
/** cr a trip to a world and back costs one who rents: her, the cheapest lander, her fuel and `landings` of its tanks (contract board design). */
export const tripCost = (way: number, landings: number): number =>
  HULLS.standard.rent + SHIPS.basic.rent + (C.trip.fuel + C.trip.perKm * way) * T.office.fuel + landings * T.office.play.tanksPerLoad * T.office.tank;

/** The card hung in place `slot` of the board at the tick `turn`; `n` counts how many were taken from there since. */
export function cardAt(start: number, slot: number, turn: number, n: number, worlds: readonly WorldFacts[]): Offer | null {
  const seed = (Math.imul(start + 1, 0x9e3779b1) ^ Math.imul(turn + 1, 0x85ebca6b) ^ Math.imul(slot + 1 + n * 97, 0xc2b2ae35)) >>> 0, r = mulberry32(seed);
  const pick = <V>(l: readonly V[]): V => l[Math.min(l.length - 1, Math.floor(r() * l.length))];
  const stars = C.needs[slot], first = slot === 0;
  const open = worlds.filter((w) => w.stars <= stars);
  if (!open.length) return null;
  // Most work lies on one world at a time: the same for every place, whatever it asks for.
  const era = mulberry32((Math.imul(start + 7, 0x9e3779b1) ^ Math.imul(Math.floor((turn * C.turn) / C.busy) + 1, 0x2c1b3c6d)) >>> 0), pickEra = <V>(l: readonly V[]) => l[Math.min(l.length - 1, Math.floor(era() * l.length))];
  const starters = worlds.filter((w) => w.stars === 0), hub = pickEra(starters.length ? starters : open);
  let world = r() < 0.5 && open.includes(hub) ? hub : pick(open), work: Work;
  const loadsOf = (good: Good): number => (MADE[good] ? C.made : C.loads[RESOURCES[good].tier])[stars];
  const load = (good: Good): Work => ({ kind: 'goods', good, kg: loadsOf(good) * LOAD_KG });
  const loads = FIRST_LOADS.filter(([id]) => worlds.some((w) => w.id === id));
  if (first && loads.length) {
    const [id, good] = pick(loads.filter(([k]) => k === hub.id).length && r() < 0.7 ? loads.filter(([k]) => k === hub.id) : loads);
    world = worlds.find((w) => w.id === id)!;
    work = load(good);
  } else {
    // The three places for beginners have one of each kind; the others whatever comes.
    const k = slot === 1 ? 0.9 : slot === 2 ? 0.5 : r();
    if (k < 0.45) work = load(pick<Good>([...world.near, ...(stars >= 4 ? world.far : []), ...world.made].filter((g) => loadsOf(g) > 0)));
    else if (k < 0.72) work = r() < 0.55 ? { kind: 'field', solar: C.solar[stars], battery: C.battery[stars] } : { kind: 'pad', size: C.pad[stars], lamps: C.lamps[stars] };
    else if (r() < 0.5) work = { kind: 'miner' };
    else work = { kind: 'load', good: pick<Good>(['copper', 'silver', 'titanium', 'gold', 'pgm', 'tin']), kg: Math.round((C.wreck[stars] * (0.8 + r() * 0.4)) / 50) * 50 };
  }
  // The day's price before anything was sold, on the day the card was hung.
  const clock = turn * C.turn, worth = (good: Good, kg: number) => new Market(start).quoteFlat(itemOf(good), kg, clock, STORE_ORES);
  // What it costs to do: the trip, and what is handed over. The pay is that and a profit, which may be none.
  const kg = work.kind === 'goods' ? work.kg : 0;
  let cost = tripCost(world.way, Math.max(1, kg / SHIPS.basic.holdKg));
  if (work.kind === 'goods' || work.kind === 'load') cost += worth(work.good, work.kg);
  else if (work.kind === 'field') cost += priceOf('solar', work.solar) + priceOf('battery', work.battery);
  else if (work.kind === 'pad') cost += priceOf('polelamp', work.lamps) + priceOf('solar', 1) + priceOf('battery', 1);
  // Of its own number, so that what is asked for never hangs on what is paid.
  let cr = Math.round(cost * (1 + profitOf(mulberry32(seed ^ 0x3c6ef372))));
  let thing: Thing | null = null;
  if (!first && r() < C.thing) {
    const fit = THINGS.filter((t) => t.cr >= cr * 0.8 && t.cr <= cr * 1.25);
    if (fit.length) ({ thing, cr } = pick(fit));
  }
  const who = work.kind === 'goods' ? WHO[work.good] ?? 'Collectors' : work.kind === 'miner' ? 'Doctors' : work.kind === 'load' ? 'Haulers' : 'Builders';
  return { id: `t${slot}-${turn}-${n}`, who, world: world.id, work, stars, cr, thing, time: C.time + C.perKm * world.way + C.perStar * stars + (work.kind === 'goods' ? C.perLoad * loadsIn(work.kg) : 0), seed };
}

/** The tick in a card's name; −1 in one from before the board changed by ticks. */
const tickOf = (id: string): number => (id.startsWith('t') ? Number(id.split('-')[1]) : -1);

// ---------- what was taken on ----------

/** s of a journey nobody will reach: work without a time. */
const NO_HURRY = 1e12;

/** Everything handing work over may touch; all of it is the journey's. */
export interface Client { buyer: Buyer; stores: readonly Cargo[] }
/** `star`: it filled one up. */
export interface Paid { cr: number; thing: Thing | null; late: boolean; star: boolean }
/** What people think of you: whole stars, and the parts the next one has (contracts design). */
export interface Standing { stars: number; parts: number }
/** Contracts on time the next star takes, or 0 with all of them. */
export const partsOf = (stars: number): number => C.parts[stars] ?? 0;

const bad = () => new Error('Contracts are corrupt');
const num = (v: unknown, lo = 0, hi = Infinity): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) throw bad();
  return v;
};
const whole = (v: unknown, lo = 0, hi = Infinity): number => {
  if (!Number.isInteger(v)) throw bad();
  return num(v, lo, hi);
};

/** The work of a journey: its stars, what it has taken on, and which cards are gone from the board. It knows no picture. */
export class Contracts {
  stars = 0;
  /** How much of the next star is filled: always less than `partsOf(stars)`, and 0 with all of them. */
  parts = 0;
  jobs: Job[] = [];
  /** The work of people's stories: apart from the board's, so neither its three places nor its one world count for it. */
  tales: Job[] = [];
  /** Cards taken off the board whose turn is not over. */
  private gone: string[] = [];

  /** The board now: a card or nothing in each place. `start`: the market's first day, which makes each journey's cards its own. */
  board(start: number, clock: number, worlds: readonly WorldFacts[] = WORLDS): (Offer | null)[] {
    return C.needs.map((_, slot) => {
      // The starter card hangs until somebody has done their first work (Viktor speaks of it).
      const turn = slot === 0 && !this.stars && !this.parts ? 0 : hungAt(start, slot, clock), n = this.gone.filter((id) => id.startsWith(`t${slot}-${turn}-`)).length;
      // The first place is never empty; the others wait for their next turn.
      return n && slot > 0 ? null : cardAt(start, slot, turn, n, worlds);
    });
  }

  /** Why a card cannot be taken, or null. */
  refusal(o: Offer): string | null {
    if (this.stars < o.stars) return `Needs ${o.stars} star${o.stars > 1 ? 's' : ''}`;
    if (this.jobs.length >= C.most) return `You have ${C.most} already`;
    if (hasPlace(o.work) && this.jobs.some((j) => hasPlace(j.work) && j.world !== o.world)) return 'Your building and rescue work is on another world';
    return null;
  }

  take(o: Offer, clock: number): Job | null {
    if (this.refusal(o) || this.jobs.some((j) => j.id === o.id) || this.gone.includes(o.id)) return null;
    const j: Job = { ...structuredClone(o), due: clock + o.time, at: null, put: false, done: false, miner: 'waits' };
    this.jobs.push(j);
    // A card hangs for 60 ticks at most: only those can still matter.
    this.gone = [...this.gone.filter((id) => tickOf(id) === 0 || tickOf(id) >= Math.floor(clock / C.turn) - 60), o.id];
    return j;
  }

  /** What giving work up leaves: some parts fewer, out of the star before when the next one has too few. */
  afterDrop(): Standing {
    let { stars, parts } = this;
    parts -= C.giveUp;
    while (parts < 0 && stars > 0) parts += partsOf(--stars);
    return { stars, parts: Math.max(0, parts) };
  }

  /** Gives work up, at that price. */
  drop(id: string): boolean {
    const i = this.jobs.findIndex((j) => j.id === id);
    if (i < 0) return false;
    this.jobs.splice(i, 1);
    Object.assign(this, this.afterDrop());
    return true;
  }

  /** Why work cannot be handed over at the station now, or null. */
  static missing(j: Job, stores: readonly Cargo[]): string | null {
    const w = j.work;
    if (w.kind === 'goods' || w.kind === 'load') {
      if (w.kind === 'load' && !j.done) return 'The wreck was not found yet';
      const kg = haveKg(w.good, stores);
      return kg + 1e-6 >= leastKg(w) ? null : `${amount(Math.max(1, w.kg - kg))} more to bring`;
    }
    if (w.kind === 'miner') return j.miner === 'aboard' ? null : 'The miner is not aboard';
    return j.done ? null : 'It is not built yet';
  }

  /** Hands work over: the goods go, the pay comes, on time a part of the next star with it. Null, changing nothing, when it is not done. */
  handOver(id: string, clock: number, to: Client): Paid | null {
    const j = this.jobs.find((k) => k.id === id);
    if (!j || Contracts.missing(j, to.stores)) return null;
    if (j.work.kind === 'goods' || j.work.kind === 'load') takeKg(j.work.good, j.work.kg, to.stores);
    const late = clock > j.due, thing = late ? null : j.thing, given = thing !== null && give(thing, j.cr, to.buyer);
    const cr = given ? 0 : Math.round(j.cr * payShare(j, clock));
    to.buyer.market.money += cr;
    this.jobs.splice(this.jobs.indexOf(j), 1);
    const star = !late && this.credit();
    return { cr, thing: given ? thing : null, late, star };
  }

  /** Other work that counts as one on time: a part of the next star; true when it filled it. */
  credit(): boolean {
    if (this.stars >= MOST_STARS || ++this.parts < partsOf(this.stars)) return false;
    this.stars++;
    this.parts = 0;
    return true;
  }

  /** A story's work, while it is yours. */
  tale(story: string): Job | null {
    return this.tales.find((j) => j.story === story && !j.off) ?? null;
  }
  /** Takes up a story's work, as it was left if you had it before. */
  takeTale(story: StoryId): Job {
    let j = this.tales.find((k) => k.story === story);
    if (!j) {
      const w = STORY_WORK[story];
      j = { id: `s-${story}`, who: w.who, world: w.world, work: structuredClone(w.work), stars: 0, cr: 0, thing: null, time: NO_HURRY, seed: w.seed, due: NO_HURRY, at: null, put: false, done: false, miner: 'waits', story };
      this.tales.push(j);
    }
    delete j.off;
    return j;
  }
  /** Gives it back, at no price. */
  dropTale(story: string): void {
    const j = this.tale(story);
    if (j) j.off = true;
  }
  /** Hands it over: the goods go, and that is all. False, changing nothing, when it is not done. */
  handTale(story: string, stores: readonly Cargo[]): boolean {
    const j = this.tale(story);
    if (!j || Contracts.missing(j, stores)) return false;
    if (j.work.kind === 'goods' || j.work.kind === 'load') takeKg(j.work.good, j.work.kg, stores);
    this.tales.splice(this.tales.indexOf(j), 1);
    return true;
  }
  /** Whether what waits for some work on a world is still to be kept there. */
  keeps(id: string): boolean {
    return this.jobs.some((j) => j.id === id) || this.tales.some((j) => j.id === id);
  }

  /** All that is yours to do on a world, the board's first; goods may come from any. */
  on(world: string | null): Job[] {
    return [...this.jobs, ...this.tales.filter((j) => !j.off)].filter((j) => j.world === world || (world !== null && !j.story && !hasPlace(j.work)));
  }

  toJSON(): unknown {
    return { stars: this.stars, parts: this.parts, jobs: this.jobs, gone: this.gone, tales: this.tales };
  }

  /** Rebuilds it, checking every field; a save from before there was any work has none. */
  static fromJSON(v: unknown): Contracts {
    const c = new Contracts();
    if (v === undefined) return c;
    const o = v as { stars?: unknown; parts?: unknown; jobs?: unknown; gone?: unknown; tales?: unknown } | null;
    if (!o || typeof o !== 'object' || !Array.isArray(o.jobs) || !Array.isArray(o.gone) || o.jobs.length > C.most) throw bad();
    c.stars = whole(o.stars, 0, MOST_STARS);
    // From when every contract gave a whole star: the next one is empty.
    c.parts = whole(o.parts ?? 0, 0, Math.max(0, partsOf(c.stars) - 1));
    c.jobs = o.jobs.map(jobOf);
    // A journey from before the stories has none.
    if (o.tales !== undefined) {
      if (!Array.isArray(o.tales)) throw bad();
      c.tales = o.tales.map(taleOf);
      if (new Set(c.tales.map((j) => j.id)).size !== c.tales.length) throw bad();
    }
    if (new Set(c.jobs.map((j) => j.id)).size !== c.jobs.length || new Set(c.jobs.filter((j) => hasPlace(j.work)).map((j) => j.world)).size > 1) throw bad();
    c.gone = o.gone.map(cardId);
    return c;
  }
}

/** 1 while there is time, then evenly down to a half over as long again. */
export const payShare = (j: Pick<Job, 'due' | 'time'>, clock: number): number => 1 - 0.5 * Math.min(1, Math.max(0, clock - j.due) / j.time);

/** Blocks that are water to whoever asks for it. Salt-stained and ammonia ice are not (the user, 2026-12-25). */
const WATER_BLOCKS: ReadonlySet<number> = new Set([ICE, ICE_CRUST]);
/** Whether an item counts as a good: for water also clean ice, at its full weight. */
const counts = (item: ItemKind, good: Good, it: ItemKind): boolean => same(item, it) || (good === WATER_ORE && item.kind === 'block' && WATER_BLOCKS.has(item.material));
/** kg of a good in some stores; `ores`: how they number ore. */
export function haveKg(good: Good, stores: readonly Cargo[], ores: readonly string[] = STORE_ORES): number {
  const it = itemOf(good, ores);
  let kg = 0;
  for (const s of stores.flatMap((c) => c.stacks)) if (counts(s.item, good, it)) kg += s.kg;
  return kg;
}
const same = (a: ItemKind, b: ItemKind) => (a.kind === 'ore' ? b.kind === 'ore' && a.slot === b.slot : a.kind === 'block' && b.kind === 'block' && a.material === b.material);

/** Takes a good out of the stores, the first ones first, in whole lumps: less than one lump over what is asked. Ice goes before water ore, which sells for more. */
export function takeKg(good: Good, kg: number, stores: readonly Cargo[], ores: readonly string[] = STORE_ORES): void {
  const it = itemOf(good, ores);
  let left = kg;
  for (const c of stores) while (left > 1e-6) {
    const ice = c.stacks.findIndex((s) => counts(s.item, good, it) && !same(s.item, it)), i = ice >= 0 ? ice : c.stacks.findIndex((s) => same(s.item, it));
    if (i < 0) break;
    const s = c.stacks[i];
    left -= c.takeAt(i, Math.min(s.count, Math.ceil(left / (s.kg / s.count) - 1e-6)));
  }
}

/** Gives a thing; false, giving nothing, when the shuttle that flies cannot take the part. */
function give(t: Thing, worth: number, b: Buyer): boolean {
  if (t.kind === 'machine') b.stock[t.id] += t.n;
  else if (t.kind === 'item') {
    for (let i = 0; i < t.n; i++) put(b.locker, t.id === 'pack' ? { id: t.id, pack: b.newPack() } : isLaser(t.id) ? { id: t.id, pack: null } : t.id === 'charge' ? { id: t.id, count: 1 } : { id: t.id });
  } else {
    const s = b.fleet.flying, cost = partCost(s.id, t.id, s.parts[t.id]);
    // A dear later step is not given for the worth of a first one.
    // Nor onto a rented one: it would go back to the office with it.
    if (s.wrecked || b.office.isRented(s.n) || cost === null || cost > worth * 1.5) return false;
    s.parts[t.id]++;
  }
  return true;
}

// ---------- reading a save ----------

const cardId = (v: unknown): string => {
  if (typeof v !== 'string' || !/^t?\d+-\d+-\d+$/.test(v)) throw bad();
  return v;
};
function workOf(v: unknown): Work {
  const w = v as Record<string, unknown> | null;
  switch (w?.kind) {
    case 'goods': case 'load':
      if (!isGood(w.good)) throw bad();
      return { kind: w.kind, good: w.good, kg: num(w.kg, 1) };
    case 'field': return { kind: 'field', solar: whole(w.solar, 1), battery: whole(w.battery, 1) };
    case 'pad': return { kind: 'pad', size: whole(w.size, 2, 40), lamps: whole(w.lamps, 1) };
    case 'miner': return { kind: 'miner' };
    default: throw bad();
  }
}
function thingOf(v: unknown): Thing | null {
  if (v === null) return null;
  const t = v as Record<string, unknown>;
  if (t.kind === 'item' && isItemId(t.id)) return { kind: 'item', id: t.id, n: whole(t.n, 1) };
  if (t.kind === 'machine' && (BUILD_KINDS as readonly unknown[]).includes(t.id)) return { kind: 'machine', id: t.id as BuildKind, n: whole(t.n, 1) };
  if (t.kind === 'part' && (PART_IDS as readonly unknown[]).includes(t.id)) return { kind: 'part', id: t.id as PartId };
  throw bad();
}
const MINER: readonly unknown[] = ['waits', 'walks', 'rides', 'shuttle', 'aboard'] satisfies MinerIs[];
function taleOf(v: unknown): Job {
  const o = v as { story?: unknown; off?: unknown } | null, story = STORY_IDS.find((s) => s === o?.story);
  if (!story) throw bad();
  return { ...jobOf(v, `s-${story}`), story, ...(o!.off === true ? { off: true } : {}) };
}
/** `id`: the one it must have, or none for a card's. */
function jobOf(v: unknown, id?: unknown): Job {
  const o = v as Record<string, unknown> | null;
  if (!o || typeof o !== 'object' || typeof o.who !== 'string' || typeof o.world !== 'string' || typeof o.put !== 'boolean' || typeof o.done !== 'boolean' || !MINER.includes(o.miner)) throw bad();
  const at = o.at as { x?: unknown; z?: unknown } | null;
  return {
    id: typeof id === 'string' && o.id === id ? id : cardId(o.id), who: o.who, world: o.world, work: workOf(o.work), stars: whole(o.stars, 0, MOST_STARS), cr: num(o.cr), thing: thingOf(o.thing), time: num(o.time, 1), seed: num(o.seed),
    due: num(o.due), at: at === null ? null : { x: num(at.x, -Infinity), z: num(at.z, -Infinity) }, put: o.put, done: o.done, miner: o.miner as MinerIs,
  };
}

// ---------- the desk ----------

/** Where work is given out: the board now, a person later. */
export interface WorkDesk extends Standing {
  /** What each place of the board shows, and why it cannot be taken now, or null. */
  cards: ({ offer: Offer; why: string | null } | null)[];
  /** What was taken on, its pay as it stands, the seconds left (less than 0: late), and what is missing, or null. */
  jobs: { job: Job; missing: string | null; left: number; cr: number }[];
  /** The work of people's stories, and what is missing. */
  tales: { job: Job; missing: string | null }[];
  /** `seen`: the card as it was opened, which may be taken though the board has changed since. */
  take(id: string, seen?: Offer): Job | null;
  handOver(id: string): Paid | null;
  drop(id: string): boolean;
}
export function openDesk(c: Contracts, clock: number, to: Client, worlds?: readonly WorldFacts[]): WorkDesk {
  const offers = c.board(to.buyer.market.start, clock, worlds);
  return {
    stars: c.stars, parts: c.parts, cards: offers.map((offer) => offer && { offer, why: c.refusal(offer) }),
    jobs: c.jobs.map((job) => ({ job, missing: Contracts.missing(job, to.stores), left: job.due - clock, cr: Math.round(job.cr * payShare(job, clock)) })),
    tales: c.tales.filter((job) => !job.off).map((job) => ({ job, missing: Contracts.missing(job, to.stores) })),
    take: (id, seen) => {
      const o = offers.find((k) => k?.id === id) ?? (seen?.id === id ? seen : undefined);
      return o ? c.take(o, clock) : null;
    },
    handOver: (id) => c.handOver(id, clock, to), drop: (id) => c.drop(id),
  };
}
