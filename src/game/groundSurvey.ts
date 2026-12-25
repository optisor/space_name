import { SIGNS } from '../data/clues';
import { groundOf, type GroundFacts, type OreFacts } from '../data/ground';
import type { PlanetTypeId } from '../data/planetTypes';
import { COMMODITY_IDS, resource, type CommodityId } from '../data/resources';
import { SURVEY_DEPTHS, SURVEY_PRICES, type Grade } from '../data/surveyKinds';
import { material } from '../geology/materials';

/** A rock seen (`material`), or an instrument's reading. */
export interface Clue { material: number | null; words: string; /** You have dug it there. */ dug: boolean }
/** A wide area to begin looking in, m. */
export interface Area { x: number; z: number; r: number }
export interface Suspect {
  ore: CommodityId;
  /** In 100, as it was bought and with what you dug since. */
  bought: number;
  chance: number;
  /** m down; `deeper`: it goes on below what was looked at. */
  depth: readonly [number, number];
  deeper: boolean;
  clues: Clue[];
  areas: Area[];
  /** The deep and full one says so when an ore is in most of the ground. */
  everywhere: boolean;
  /** You dug some, this many m down. */
  found: number | null;
}
export interface Report {
  world: string;
  grade: Grade;
  /** Likeliest first. */
  list: Suspect[];
  /** Ore you found that the survey did not see, and how deep. */
  missed: { ore: CommodityId; depth: number }[];
}

/** In 100 of the ores there are, how many each kind misses. */
const MISSES = [30, 20, 8] as const;
/** For each ore seen, how many are suspected that are not there. */
const FALSE = [0.8, 0.6, 0.45] as const;
/** How far the chances keep from the middle: less is bolder. */
const DOUBT = [3.4, 2.8, 2] as const;
/** How far off the depths may be, as a share. */
const BLUR = [0.25, 0.18, 0.125] as const;
/** Digging a clue rock, and each `MUCH` blocks of an ore's rocks in vain (at most `LOTS` times), times the odds. */
const RIGHT_ROCK = 1.85, IN_VAIN = 0.75, MUCH = 250, LOTS = 6;
const STEPS = Array.from({ length: 19 }, (_, i) => (i + 1) * 5);

/** 0 to 1, always the same for the same words. */
function chanceOf(seed: number, ...words: (string | number)[]): number {
  let h = 0x811c9dc5 ^ Math.imul(seed | 0, 0x9e3779b1);
  for (const c of words.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

const typeOf = (world: string) => world.split('-')[0] as PlanetTypeId;
const shareOf = (g: GroundFacts, ore: CommodityId, d: Grade): number => g.ores.find((o) => o.id === ore)?.share[d] ?? 0;
const hasRock = (g: GroundFacts, m: number, d: Grade): boolean => (g.rocks.find((r) => r[0] === m)?.[d + 1] ?? 0) >= 0.001;
/** The rocks that speak for an ore and really are in this ground, within a depth. */
const rocksFor = (g: GroundFacts, ore: CommodityId, d: Grade) => SIGNS[ore].rocks.filter(([m]) => hasRock(g, m, d));

/**
 * The chance written beside an ore. Those of ore that is there and of ore that is not come from two curves whose heights
 * at p are as p to 1 − p, with as many of each as there are on the list: so p of those marked p are there.
 */
function drawChance(there: boolean, real: number, fake: number, doubt: number, u: number): number {
  const all = real + fake + 1, a = ((real + 0.5) / all) * doubt, b = ((fake + 0.5) / all) * doubt;
  const w = STEPS.map((s) => (s / 100) ** (there ? a : a - 1) * (1 - s / 100) ** (there ? b - 1 : b)), sum = w.reduce((x, y) => x + y, 0);
  let left = u * sum;
  for (let i = 0; i < w.length; i++) if ((left -= w[i]) <= 0) return STEPS[i];
  return STEPS[STEPS.length - 1];
}

const round = (m: number): number => (m < 10 ? Math.max(0, Math.round(m)) : m < 60 ? Math.round(m / 5) * 5 : Math.round(m / 10) * 10);

/** What a survey of a world says before you dug anything there; null for a world nobody measured. */
export function surveyed(world: string, d: Grade, seed: number, g = groundOf(world)): Omit<Report, 'missed'> | null {
  if (!g) return null;
  const u = (ore: string, what: string) => chanceOf(seed, world, ore, what), limit = SURVEY_DEPTHS[d];
  const seen = g.ores.filter((o) => {
    const s = o.share[d], much = s > 0.2 ? 0.35 : s < 0.01 ? 1.6 : 1;
    // The same draw for all three kinds: a deeper one still sees what a cheaper one saw.
    return s > 0 && u(o.id, 'seen') >= (MISSES[d] / 100) * much;
  });
  const could = COMMODITY_IDS.filter((ore) => !g.ores.some((o) => o.id === ore && o.share[d] > 0) && SIGNS[ore].worlds.includes(typeOf(world)) && SIGNS[ore].depth[0] < limit * 0.8 && rocksFor(g, ore, d).length > 0);
  const fakes = could.sort((a, b) => u(a, 'false') - u(b, 'false')).slice(0, Math.max(1, Math.round(seen.length * FALSE[d] + chanceOf(seed, world, 'many') * 1.4 - 0.2)));
  const suspect = (ore: CommodityId, o: OreFacts | null): Suspect => {
    const chance = drawChance(!!o, seen.length, fakes.length, DOUBT[d], u(ore, 'chance')), signs = SIGNS[ore], b = BLUR[d];
    const [lo, hi] = o ? o.depth[d] : signs.depth, shift = (what: string) => 1 + (u(ore, what) * 2 - 1) * b * (o ? 1 : 2);
    // Real ore that is cut off by the end of the look goes on below it.
    const below = o ? d < 2 && o.depth[2][1] > limit * 1.1 && hi > limit * 0.9 : hi > limit;
    const from = Math.min(round(lo * shift('from')), round(limit * 0.8)), to = Math.min(limit, Math.max(from + Math.max(4, round(from * 0.2)), round(hi * shift('to'))));
    const rocks = rocksFor(g, ore, d).slice(0, d === 2 ? 3 : 2), strength = chance >= 60 ? 'Strong' : chance >= 35 ? 'Clear' : 'Faint';
    const clues: Clue[] = rocks.map(([m, words]) => ({ material: m, words, dug: false }));
    if (d > 0 || !clues.length) clues.push({ material: null, words: `${strength} ${signs.reading}`, dug: false });
    const everywhere = d === 2 && (o ? !o.spots.length : !!signs.wide), areas: Area[] = [];
    if (d === 2 && !everywhere) {
      const at = o?.spots ?? Array.from({ length: u(ore, 'two') < 0.5 ? 1 : 2 }, (_, i) => [500 + u(ore, `x${i}`) * 3000, 500 + u(ore, `z${i}`) * 3000] as const);
      at.forEach(([x, z], i) => {
        const a = u(ore, `turn${i}`) * Math.PI * 2, off = Math.sqrt(u(ore, `off${i}`)) * 200;
        areas.push({ x: Math.round((x + Math.cos(a) * off) / 10) * 10, z: Math.round((z + Math.sin(a) * off) / 10) * 10, r: Math.round(35 + u(ore, `r${i}`) * 15) * 10 });
      });
    }
    return { ore, bought: chance, chance, depth: [from, to], deeper: below, clues, areas, everywhere, found: null };
  };
  const list = [...seen.map((o) => suspect(o.id, o)), ...fakes.map((f) => suspect(f, null))];
  return { world, grade: d, list: list.sort((a, b) => b.chance - a.chance || COMMODITY_IDS.indexOf(a.ore) - COMMODITY_IDS.indexOf(b.ore)) };
}

/** A natural block that was dug, and the ore in it. */
export interface Dug { material: number; ore: CommodityId | null; depth: number }
/** m between which dug blocks are counted together. */
const BANDS = [0, 10, 25, 50, 100, 150, 250, 350, 500] as const;
const bandOf = (depth: number): number => {
  let i = BANDS.length - 1;
  while (i > 0 && depth < BANDS[i]) i--;
  return i;
};

/** What was bought of a world, and what was dug there. */
interface World { grade: Grade | null; found: Map<CommodityId, number>; dug: Map<number, number[]> }

const bad = () => new Error('Surveys are corrupt');
const whole = (v: unknown, most = Number.MAX_SAFE_INTEGER): number => {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > most) throw bad();
  return v;
};

/** The ground surveys of a journey (survey design): what was bought, and what you dug, which makes them sharper. */
export class Surveys {
  private readonly worlds = new Map<string, World>();
  /** Reports as they were bought, made once. */
  private readonly made = new Map<string, Omit<Report, 'missed'> | null>();

  constructor(readonly seed: number) {}

  private of(world: string): World {
    let w = this.worlds.get(world);
    if (!w) this.worlds.set(world, (w = { grade: null, found: new Map(), dug: new Map() }));
    return w;
  }

  /** The best kind you have of a world, or null. */
  grade(world: string): Grade | null {
    return this.worlds.get(world)?.grade ?? null;
  }

  /** cr for a kind of survey of a world, less what was paid for a cheaper one; null when you have it, or nobody sells it. */
  price(world: string, d: Grade): number | null {
    const have = this.grade(world);
    if (!groundOf(world) || (have !== null && have >= d)) return null;
    return SURVEY_PRICES[d] - (have === null ? 0 : SURVEY_PRICES[have]);
  }

  /** It is paid for: you have it now. */
  take(world: string, d: Grade): void {
    this.of(world).grade = d;
  }

  report(world: string): Report | null {
    const w = this.worlds.get(world);
    if (!w || w.grade === null) return null;
    const key = `${world} ${w.grade}`;
    if (!this.made.has(key)) this.made.set(key, surveyed(world, w.grade, this.seed));
    const r = this.made.get(key), limit = SURVEY_DEPTHS[w.grade];
    if (!r) return null;
    const list = r.list.map((s): Suspect => {
      const clues = s.clues.map((c) => ({ ...c, dug: c.material !== null && w.dug.has(c.material) })), found = w.found.get(s.ore) ?? null;
      const right = clues.filter((c) => c.dug).length, vain = Math.min(LOTS, Math.floor(this.inVain(w, s) / MUCH));
      const odds = (s.bought / (100 - s.bought)) * RIGHT_ROCK ** right * IN_VAIN ** vain, now = Math.round((100 * odds) / (1 + odds) / 5) * 5;
      return { ...s, clues, found, chance: found === null ? (right || vain ? Math.max(5, Math.min(95, now)) : s.bought) : 100 };
    });
    list.sort((a, b) => Number(b.found !== null) - Number(a.found !== null) || b.chance - a.chance || COMMODITY_IDS.indexOf(a.ore) - COMMODITY_IDS.indexOf(b.ore));
    const missed = [...w.found].filter(([ore, depth]) => depth <= limit && !r.list.some((s) => s.ore === ore)).map(([ore, depth]) => ({ ore, depth }));
    return { ...r, list, missed };
  }

  /** Blocks of an ore's rocks dug where it was suspected. */
  private inVain(w: World, s: Suspect): number {
    let n = 0;
    const [lo, hi] = s.depth;
    for (const [m] of SIGNS[s.ore].rocks) w.dug.get(m)?.forEach((k, i) => (n += BANDS[i] <= hi && (BANDS[i + 1] ?? Infinity) > lo ? k : 0));
    return n;
  }

  /** Natural blocks were dug on a world; returns what that changes in its report, in words, the greatest change first. */
  dig(world: string, blocks: readonly Dug[]): string[] {
    if (!blocks.length) return [];
    const w = this.of(world);
    // Most digging changes nothing that a report shows: only a new rock, a new ore or one more lot in vain does.
    let news = false;
    const said = new Map<CommodityId, number>();
    const before = w.grade === null ? null : this.report(world);
    for (const b of blocks) {
      let n = w.dug.get(b.material);
      if (!n) {
        w.dug.set(b.material, (n = BANDS.map(() => 0)));
        news = true;
      }
      if (++n[bandOf(b.depth)] % 10 === 0) news = true;
      if (b.ore && !w.found.has(b.ore)) {
        w.found.set(b.ore, Math.max(0, Math.round(b.depth)));
        said.set(b.ore, b.depth);
        news = true;
      }
    }
    if (!news || !before) return [];
    const out: { by: number; text: string }[] = [], after = this.report(world)!;
    for (const [ore] of said) {
      const s = before.list.find((x) => x.ore === ore), name = resource(ore).name;
      if (s) out.push({ by: 1000, text: `${name} found: the survey gave it ${s.chance}%` });
      else if (after.missed.some((m) => m.ore === ore)) out.push({ by: 900, text: `${name} found: the survey had not seen it` });
    }
    for (const s of after.list) {
      const old = before.list.find((x) => x.ore === s.ore)!;
      if (s.found !== null || s.chance === old.chance) continue;
      const rock = s.clues.find((c, i) => c.dug && !old.clues[i].dug);
      out.push({ by: Math.abs(s.chance - old.chance), text: `Survey: ${resource(s.ore).name.toLowerCase()} ${old.chance}% → ${s.chance}%${rock ? `, you dug ${material(rock.material!).name.toLowerCase()}` : ', much dug and none found'}` });
    }
    return out.sort((a, b) => b.by - a.by).map((o) => o.text);
  }

  /** Every ore and rock you dug, on all worlds together, in the order of their lists. */
  known(): { ores: CommodityId[]; rocks: number[] } {
    const all = [...this.worlds.values()], ores = new Set(all.flatMap((w) => [...w.found.keys()])), rocks = new Set(all.flatMap((w) => [...w.dug.keys()]));
    return { ores: COMMODITY_IDS.filter((o) => ores.has(o)), rocks: [...rocks].sort((a, b) => a - b) };
  }

  toJSON(): unknown {
    return { seed: this.seed, worlds: [...this.worlds].map(([id, w]) => ({ id, grade: w.grade, found: [...w.found], dug: [...w.dug] })) };
  }

  /** Those of a saved journey; one from before there were surveys has none, and `seed` for those to come. */
  static fromJSON(j: unknown, seed = 1): Surveys {
    if (j === undefined) return new Surveys(seed);
    const o = j as { seed?: unknown; worlds?: unknown } | null;
    if (!o || typeof o !== 'object' || !Array.isArray(o.worlds)) throw bad();
    const s = new Surveys(whole(o.seed));
    for (const v of o.worlds as { id?: unknown; grade?: unknown; found?: unknown; dug?: unknown }[]) {
      if (!v || typeof v.id !== 'string' || !Array.isArray(v.found) || !Array.isArray(v.dug)) throw bad();
      const w = s.of(v.id);
      w.grade = v.grade === null ? null : (whole(v.grade, 2) as Grade);
      for (const [ore, depth] of v.found as [unknown, unknown][]) {
        if (!COMMODITY_IDS.includes(ore as CommodityId)) throw bad();
        w.found.set(ore as CommodityId, whole(depth));
      }
      for (const [m, n] of v.dug as [unknown, unknown][]) {
        if (!Array.isArray(n) || n.length !== BANDS.length) throw bad();
        w.dug.set(material(whole(m)).id, n.map((k) => whole(k)));
      }
    }
    return s;
  }
}
