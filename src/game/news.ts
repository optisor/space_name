import { hash3 } from '../core/random';
import type { NewsKind } from '../data/talk/types';
import { COMMODITY_IDS, RESOURCES, type CommodityId } from '../data/resources';
import type { PlanetTypeId } from '../data/planetTypes';
import type { WorldFacts } from '../data/worlds';
import { callsAhead } from '../weather/forecast';
import { spaceCall } from '../weather/space';
import { Weather, WEATHER_NAMES } from '../weather/weather';
import { goodName, thingName, workName, type Offer } from './contracts';
import { lawName, type Laws } from './laws';
import { realFactor, type Market } from './market';
import type { KnownSky } from './memory';
import { STORE_ORES } from './oreNames';
import { credits } from './trade';
import { theWorld } from './workCards';

/** Something true to tell; `key` is the same for the same news. */
export interface News { kind: NewsKind; key: string; words: Readonly<Record<string, string>> }
export interface NewsFrom { market: Market; clock: number; worlds: readonly WorldFacts[]; skies: ReadonlyMap<string, KnownSky>; cards: readonly (Offer | null)[]; stars: number; laws?: Laws }

/** Trading days a trader looks ahead, and how often, as a share, that goes wrong. */
export const LOOKS_AHEAD = 12;
const WRONG = 0.12;
/** s ahead anybody speaks of a storm. */
const SOON = 5400;

const near = (s: number): string => {
  const m = Math.max(5, Math.round(s / 300) * 5);
  return m < 60 ? `in about ${m} minutes` : m < 80 ? 'in about an hour' : 'in an hour and a half';
};
/** Where the price of an ore goes, as those who trade see it: 1 up, −1 down, 0 neither. Now and then they are wrong. */
export function trendOf(id: CommodityId, day: number): number {
  const now = realFactor(id, day), then = realFactor(id, day + LOOKS_AHEAD), t = then / now - 1, way = t >= 0.03 ? 1 : t <= -0.03 ? -1 : 0;
  return hash3(COMMODITY_IDS.indexOf(id), Math.floor(day / LOOKS_AHEAD), 4409) < WRONG ? -way : way;
}

/** Everything there is to tell now: the prices of what the worlds hold, where it lies, the weather you left there, and the board. */
export function newsNow(f: NewsFrom): News[] {
  const out: (News & { weight: number })[] = [], day = f.market.day(f.clock), ores = new Set(f.worlds.flatMap((w) => [...w.near, ...w.far]));
  const add = (kind: NewsKind, about: string, words: Record<string, string>, weight: number) => out.push({ kind, key: `${kind}.${about}`, words, weight: weight + hash3(day >> 2, out.length, 4421) * 0.35 });
  for (const id of ores) {
    const item = { kind: 'ore', slot: STORE_ORES.indexOf(id) + 1 } as const, ore = goodName(id).toLowerCase(), k = realFactor(id, day) - 1, p = f.market.price(item, f.clock, STORE_ORES), price = `${p < 100 ? Math.round(p * 10) / 10 : Math.round(p).toLocaleString('en-US')} cr`, stands = f.market.standing(item, f.clock, STORE_ORES);
    const pct = String(Math.round(Math.abs(k) * 100)), t = trendOf(id, day);
    if (stands < 0.85) add('glut', id, { ore, pct: String(Math.round((1 - stands) * 100)) }, 1.5);
    else if (k >= 0.12) add('high', id, { ore, price, pct }, 0.6 + Math.min(0.5, k));
    else if (k <= -0.12) add('low', id, { ore, price, pct }, 0.35 + Math.min(0.5, -k));
    if (t) add(t > 0 ? 'rise' : 'fall', id, { ore, price }, 0.5);
  }
  for (const w of f.worlds) {
    const world = theWorld(w.id), sky = f.skies.get(w.id), say = (list: readonly CommodityId[], kind: 'near' | 'far') => list.forEach((id) => add(kind, `${w.id}.${id}`, { world, ore: goodName(id).toLowerCase() }, (kind === 'near' ? 0.35 : 0.45) + RESOURCES[id].tier * 0.12 - (w.stars > f.stars + 1 ? 0.3 : 0)));
    say(w.near, 'near');
    say(w.far, 'far');
    if (!sky) continue;
    // Where you were, the weather goes on.
    const at = Math.max(0, f.clock + sky.offset), air = Weather.of(sky.seed, w.id.split('-')[0] as PlanetTypeId), bad = callsAhead(air, at, SOON)[0], sun = spaceCall(sky.seed, 'solar', at, SOON);
    if (bad) add('storm', w.id, { world, weather: WEATHER_NAMES[bad.id].toLowerCase(), when: near(bad.in) }, 1.1);
    if (sun !== null) add('solar', w.id, { world, when: near(sun) }, 1.2);
    if (!bad && sun === null) add('fair', w.id, { world }, 0.6);
  }
  const bill = f.laws?.bill(f.clock), turn = f.laws?.turn(f.clock) ?? 0;
  if (bill && f.laws) add('bill', `${turn}`, { law: lawName(bill.law), when: near(f.laws.left(f.clock)) }, 1.15);
  for (const l of f.laws?.inForce(f.clock) ?? []) if (turn - l.from < 3) add('law', `${l.kind}.${l.ore}.${l.from}`, { law: lawName(l) }, 0.8);
  for (const c of f.cards) if (c && c.stars <= f.stars) add('card', c.id, { work: workName(c.work).replace(/^A /, 'a ').replace(/^(Solar|Lit)/, (s) => `a ${s.toLowerCase()}`), world: theWorld(c.world), pay: c.thing ? thingName(c.thing).toLowerCase() : credits(c.cr) }, 0.5 + c.stars * 0.1);
  return out.sort((a, b) => b.weight - a.weight).map(({ kind, key, words }) => ({ kind, key, words }));
}
