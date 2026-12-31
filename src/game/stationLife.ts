import { hash3 } from '../core/random';
import { HOMES } from '../data/homes';
import { RESOURCES, type CommodityId } from '../data/resources';
import { TUNING as T } from '../data/tuning';
import { goodName, haveKg, takeKg } from './contracts';
import type { Surveys } from './groundSurvey';
import type { Memory } from './memory';
import { newsNow } from './news';
import { STORE_ORES } from './oreNames';
import { stationDay, worldOn } from './stationPlan';
import { WALL_WORLDS, WORLD_IDS, type WallWorld } from '../data/walls';
import type { TalkGame } from './talkHost';
import { credits, raise } from './trade';
import { theWorld } from './workCards';

const L = T.stationLife;
/** What the machine deck asks for: so much of an ore, what it pays, and s until it asks for something else. */
export interface Wanted { ore: CommodityId; kg: number; cr: number; have: number; left: number; done: boolean }
/** What came of something done in a room: the words, and whether it was refused. */
export interface Did { text: string; no?: true }
const no = (text: string): Did => ({ text, no: true });

/** What the class makes of a world, by its kind. */
const TOLD: Readonly<Record<string, string>> = {
  moon: 'Nine hands go up at once. “If it is so quiet, can you hear yourself blink?”',
  ice: 'They all go “brrr” together. Then one of them asks if a moon can melt when you are nice to it.',
  asteroid: '“So if you jump, do you come back?” Nobody writes for a while. Everybody is jumping.',
  storm: 'You do the wind. They do the wind. Somebody’s drawing is behind the shelf now.',
  giant: 'You say how heavy your arms were. All nine lift their arms very, very slowly.',
};
const SHOWS = [
  'Two people played one piano. They did not agree, and it was better for it.', 'A play about a door that will not open. In the end it was a window.', 'Somebody sang the names of all the shuttles that ever docked here. People knew the words.',
  'A film from Earth, with rain in it. Nobody spoke while it rained.', 'A man with one joke. He told it for two hours, and it got better.', 'The school played “The Landing”. The shuttle was a box. The box got a big hand.',
] as const;
const RUMOURS: Readonly<Record<string, string>> = {
  high: 'Somebody beside you whispers: “{ore} is dear just now, {price}.”', low: 'Somebody beside you whispers: “Keep your {ore}. Nobody pays for it now.”', rise: 'Somebody behind you whispers: “Wait with your {ore}. It will go up.”', fall: 'Somebody behind you whispers: “Sell your {ore} soon.”',
  storm: 'Somebody beside you whispers: “{weather} on {world}, {when}.”', near: 'Somebody behind you whispers: “There is {ore} on {world}, and not deep.”', far: 'Somebody behind you whispers: “There is {ore} on {world}, if you know where.”', fair: 'Somebody beside you whispers: “Good weather on {world}.”',
};

/** What there is to do in the station's rooms, on a journey as it is (station rooms design). */
export class StationLife {
  /** `pass`: time goes by; `book`: cr of rent paid, and of ore sold for it, that was not spoken of yet. */
  constructor(private readonly g: TalkGame, private readonly surveys: Surveys, private readonly pass: (s: number) => void, private readonly book = { paid: 0, sold: 0 }) {}

  // ---------- the storehouse ----------

  /** cr a day for what lies there now. */
  get rentADay(): number {
    return (this.g.station.kg() / 1000) * L.rent;
  }
  /**
   * Takes the rent since it was last looked at, for what lies there, in whole credits. Short of money, enough of it is
   * sold; what cannot be paid even so is let go. A journey from before there was rent owes nothing for that time.
   */
  rent(): void {
    const { memory: m, market, station } = this.g, clock = this.g.clock(), since = m.get('rent.at');
    if (since === clock) return;
    m.set('rent.at', clock, clock);
    if (!since || clock < since || !this.rentADay) return;
    const due = m.get('rent.due') + ((clock - since) / T.market.daySeconds) * this.rentADay, cr = Math.floor(due);
    m.set('rent.due', due - cr, clock);
    if (!cr) return;
    if (market.money < cr) this.book.sold += raise(cr, [station], market, clock) ?? 0;
    const paid = Math.min(cr, market.money);
    market.money -= paid;
    this.book.paid += paid;
  }
  /** What to say of the rent when you come in; '' when there was none to speak of. */
  rentNews(): string {
    const { paid, sold } = this.book;
    this.book.paid = this.book.sold = 0;
    return paid < 1 ? '' : `Storehouse: ${credits(paid)} rent${sold ? `. Ore was sold there for ${credits(sold)} to pay it` : ''}`;
  }

  // ---------- the gardens ----------

  get fed(): boolean {
    return isFed(this.g.memory);
  }
  basket(): Did {
    const { memory: m, market } = this.g;
    if (this.fed) return no('There is a basket aboard already');
    if (!market.pay(L.basket)) return no(`It costs ${credits(L.basket)}, and you have ${credits(market.money)}`);
    m.set('food', 1, this.g.clock());
    m.add('did.food', 1, this.g.clock());
    this.g.crewChanged();
    return { text: 'Tomatoes, beans and half a melon. Whoever goes down on the next trip carries more and breathes easier' };
  }

  // ---------- the machine deck ----------

  wanted(): Wanted | null {
    const g = this.g, clock = g.clock(), turn = Math.floor(clock / L.turn), can = [...new Set(g.worlds.filter((w) => w.stars <= g.contracts.stars).flatMap((w) => w.near))];
    if (!can.length) return null;
    const ore = can[Math.floor(hash3(turn, g.market.start, 71) * can.length)], tier = RESOURCES[ore].tier, kg = Math.round(L.wants[tier] * (1 + hash3(turn, g.market.start, 72))) * 1000;
    const item = { kind: 'ore', slot: STORE_ORES.indexOf(ore) + 1 } as const;
    return { ore, kg, cr: Math.round((g.market.quoteFlat(item, kg, turn * L.turn, STORE_ORES) * L.pays) / 5) * 5 + L.trip, have: haveKg(ore, [g.stores, g.station]), left: (turn + 1) * L.turn - clock, done: g.memory.get('deck.done') === turn + 1 };
  }
  bring(): Did {
    const g = this.g, w = this.wanted();
    if (!w || w.done) return no('Everything runs. Come back later');
    if (w.have + 1e-6 < w.kg) return no(`${Math.ceil((w.kg - w.have) / 100) / 10} t of ${goodName(w.ore).toLowerCase()} more to bring`);
    takeKg(w.ore, w.kg, [g.stores, g.station]);
    g.market.money += w.cr;
    g.memory.set('deck.done', Math.floor(g.clock() / L.turn) + 1, g.clock());
    g.memory.add('did.fixed', 1, g.clock());
    return { text: `It goes straight into the machine. ${credits(w.cr)} for you` };
  }

  // ---------- the school ----------

  /** The world to tell of next: the last you landed on of those they have not heard about. */
  private untold(): string | undefined {
    return [...this.g.memory.worlds].reverse().find((w) => !this.g.memory.get(`class.${w}`));
  }
  tell(hour: number): Did {
    if (hour < L.school[0] || hour >= L.school[1]) return no(`The class is here from ${L.school[0]} to ${L.school[1]}`);
    const m = this.g.memory, w = this.untold();
    if (!w) return no(m.worlds.length ? 'They have heard about every world you know. They want a new one' : 'They want to hear about a world. You have not been on one yet');
    m.set(`class.${w}`, 1, this.g.clock());
    m.add('did.class', 1, this.g.clock());
    return { text: `You tell them about ${theWorld(w)}. ${TOLD[w.split('-')[0]] ?? 'They write everything down.'}` };
  }
  /** How many worlds they know from you. */
  get told(): number {
    return this.g.memory.worlds.filter((w) => this.g.memory.get(`class.${w}`)).length;
  }

  // ---------- the theatre and the baths ----------

  show(hour: number): Did {
    const g = this.g;
    if (hour < L.shows[0] || hour >= L.shows[1]) return no(`The curtain goes up at ${L.shows[0]}`);
    if (!g.market.pay(L.ticket)) return no(`A seat costs ${credits(L.ticket)}`);
    const n = g.memory.get('did.show');
    this.pass(L.showFor);
    g.memory.add('did.show', 1, g.clock());
    // Something true to take home, as people tell it to each other.
    const news = newsNow({ market: g.market, clock: g.clock(), worlds: g.worlds, skies: g.memory.skies, cards: [], stars: g.contracts.stars }).filter((k) => RUMOURS[k.kind]), k = news[n % Math.max(1, Math.min(8, news.length))];
    return { text: `${SHOWS[n % SHOWS.length]}${k ? ` ${RUMOURS[k.kind].replace(/\{(\w+)\}/g, (_, w: string) => k.words[w] ?? '')}` : ''}` };
  }
  bathe(): Did {
    const g = this.g;
    if (!g.market.pay(L.bath)) return no(`It costs ${credits(L.bath)}`);
    this.pass(L.bathFor);
    const hurt = g.crew.hurt();
    for (const p of hurt) p.hurt = p.hurt <= L.bathMends + 1e-9 ? 0 : p.hurt - L.bathMends;
    g.memory.add('did.bath', 1, g.clock());
    if (hurt.length) g.crewChanged();
    return { text: hurt.length ? (g.crew.hurt().length ? 'An hour in warm water. The hurt are better for it, but not well yet' : 'An hour in warm water. Nobody is hurt any more') : 'An hour in warm water, and the stars go by. Nobody asks you for anything' };
  }

  // ---------- the pub's pictures ----------

  /** The world on the station's walls now (station walls design). */
  world(): WallWorld {
    const m = this.g.memory, paid = m.get('walls.world');
    return worldOn(stationDay(this.g.clock()), paid ? { day: m.get('walls.day'), world: WORLD_IDS[paid - 1] ?? WORLD_IDS[0] } : undefined);
  }
  /** Another world on all of them until the next dawn; from there the order goes on. */
  paint(id: WallWorld): Did {
    const { memory: m, market } = this.g, clock = this.g.clock(), price = T.stationWalls.price;
    if (this.world() === id) return no(`${WALL_WORLDS[id].name} is on the walls already`);
    if (!market.pay(price)) return no(`It costs ${credits(price)}, and you have ${credits(market.money)}`);
    m.set('walls.world', WORLD_IDS.indexOf(id) + 1, clock);
    m.set('walls.day', stationDay(clock), clock);
    return { text: `${WALL_WORLDS[id].name}, on every wall of the station until dawn` };
  }

  // ---------- the library and the homes ----------

  /** What you dug on all worlds together: the ores, and the rocks by their materials. */
  found(): { ores: CommodityId[]; rocks: number[] } {
    return this.surveys.known();
  }
  /** Whose homes are open to you. */
  friends(): Set<string> {
    return new Set(HOMES.flatMap((h) => (h.who && isFriend(this.g.memory, h.who) ? [h.who] : [])));
  }
  /** Where Edda's tree is: her story moves it. */
  tree(): 'gardens' | 'school' | null {
    const end = this.g.memory.get('edda.end');
    return end === 2 ? null : end === 3 ? 'school' : 'gardens';
  }
}

/** The basket is aboard: from when it is bought until you are back from the next world you come down on. */
export const isFed = (m: Memory): boolean => m.get('food') > 0;
/** It is opened down there, and empty when you come to the station again. */
export function eat(m: Memory, at: 'world' | 'station', clock: number): void {
  if (at === 'world' ? m.get('food') === 1 : m.get('food') === 2) m.set('food', at === 'world' ? 2 : 0, clock);
}
/** Somebody likes you once you have talked about this many things, or their story has ended. */
export const isFriend = (m: Memory, who: string): boolean => m.talked(who) >= L.friend || m.get(`${who}.end`) > 0;
