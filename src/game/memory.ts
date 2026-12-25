/** A fact: its value, and the journey's clock and the visit when it was last set. */
interface Fact { v: number; at: number; visit: number }
/** Somebody of yours who died: their name, and the world it was on. */
export interface Lost { name: string; world: string | null }
/** A world's sky as you left it: its weather runs on from there. */
export interface KnownSky { seed: number; offset: number }

const bad = () => new Error('Memory is corrupt');
const num = (v: unknown): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw bad();
  return v;
};
const list = (v: unknown, name: string): string[] => {
  if (!Array.isArray(v) || !v.every((s) => typeof s === 'string')) throw new Error(`Memory is corrupt: ${name}`);
  return [...(v as string[])];
};
const NAME = /^[a-z][\w.-]*$/i, TOKEN = /^(!?)([a-z][\w.-]*)(?:(>=|<|=|~|\^)(\d+))?$/i;

/** One word of a need, taken apart; throws on what is none. */
export interface Test { not: boolean; name: string; op: '' | '>=' | '<' | '=' | '~' | '^'; n: number }
const tests = new Map<string, Test[][]>();
/** A need as groups that must all hold, each any one of its tests. */
export function readNeed(need: string): Test[][] {
  let t = tests.get(need);
  if (!t) {
    t = need.split(/\s+/).filter(Boolean).map((w) => w.split('|').map((o): Test => {
      const m = TOKEN.exec(o);
      if (!m) throw new Error(`Not a need: “${o}” in “${need}”`);
      return { not: m[1] === '!', name: m[2], op: (m[3] ?? '') as Test['op'], n: Number(m[4] ?? 0) };
    }));
    tests.set(need, t);
  }
  return t;
}
/** What a `set` does: a name and what becomes of it. */
export function readSet(set: string): { name: string; add: boolean; v: number }[] {
  return set.split(/\s+/).filter(Boolean).map((w) => {
    const m = /^([a-z][\w.-]*)(?:([=+])(\d+))?$/i.exec(w);
    if (!m) throw new Error(`Nothing to set: “${w}”`);
    return { name: m[1], add: m[2] === '+', v: m[3] === undefined ? 1 : Number(m[3]) };
  });
}

/**
 * What the station's people remember of you (station design, "Talking"): facts with names, set by what you answer and by
 * what happens to you, and which of their conversations you had. It belongs to the journey.
 */
export class Memory {
  private readonly facts = new Map<string, Fact>();
  /** Scenes and topics had, by id: the clock and the visit of the last time. */
  private readonly had = new Map<string, { at: number; visit: number }>();
  /** A conversation left in the middle, by person: it goes on there. */
  readonly left = new Map<string, string>();
  /** The visit to the station this is, from 1 when you first come; and whether you were away since. */
  visit = 0;
  private away = true;
  /** Who of yours died, in order. */
  readonly lost: Lost[] = [];
  /** The worlds you landed on, in order. */
  readonly worlds: string[] = [];
  readonly skies = new Map<string, KnownSky>();

  get(name: string): number {
    return this.facts.get(name)?.v ?? 0;
  }
  set(name: string, v: number, clock: number): void {
    this.facts.set(name, { v, at: clock, visit: this.visit });
  }
  add(name: string, v: number, clock: number): void {
    this.set(name, this.get(name) + v, clock);
  }
  /** Keeps the most there ever was. */
  most(name: string, v: number, clock: number): void {
    if (v > this.get(name)) this.set(name, v, clock);
  }
  write(set: string | undefined, clock: number): void {
    if (set) for (const s of readSet(set)) this.set(s.name, s.add ? this.get(s.name) + s.v : s.v, clock);
  }
  names(): string[] {
    return [...this.facts.keys()];
  }

  /** `live`: what is true of this moment, or null for a name it does not know. */
  holds(need: string | undefined, live: (name: string) => number | null): boolean {
    return !need || readNeed(need).every((any) => any.some((t) => {
      const now = live(t.name), f = this.facts.get(t.name), v = now ?? f?.v ?? 0, since = f && v ? this.visit - f.visit : -1;
      const yes = t.op === '' ? v !== 0 : t.op === '>=' ? v >= t.n : t.op === '<' ? v < t.n : t.op === '=' ? v === t.n : t.op === '~' ? since >= t.n : since >= 0 && since <= t.n;
      return yes !== t.not;
    }));
  }

  heard(id: string): boolean {
    return this.had.has(id);
  }
  /** How many different things you have talked about with somebody, their news not counted. */
  talked(who: string): number {
    let n = 0;
    for (const id of this.had.keys()) if (id.startsWith(`${who}.`) && id !== `${who}..` && !id.startsWith(`${who}.news`)) n++;
    return n;
  }
  heardAt(id: string): { at: number; visit: number } | undefined {
    return this.had.get(id);
  }
  hear(id: string, clock: number): void {
    this.had.set(id, { at: clock, visit: this.visit });
  }
  /** As if it was never had. */
  forget(id: string): void {
    this.had.delete(id);
  }
  /** Whether a fact was set since a conversation was last had, and not longer ago than your last visit. */
  newer(fact: string, id: string): boolean {
    const f = this.facts.get(fact), h = this.had.get(id);
    return !!f && f.v !== 0 && this.visit - f.visit <= 1 && (!h || f.at > h.at);
  }

  /** You left the station. */
  leave(): void {
    this.away = true;
  }
  /** You came to the station: another visit, if you were away or (`slept`) a night went by. */
  arrive(slept = false): void {
    if (!this.away && !slept) return;
    this.away = false;
    this.visit++;
  }

  toJSON(): unknown {
    return {
      visit: this.visit, away: this.away, facts: Object.fromEntries([...this.facts].map(([k, f]) => [k, [f.v, f.at, f.visit]])), had: Object.fromEntries([...this.had].map(([k, h]) => [k, [h.at, h.visit]])),
      left: Object.fromEntries(this.left), lost: this.lost, worlds: this.worlds, skies: Object.fromEntries(this.skies),
    };
  }
  /** Rebuilds it, checking every field; a journey from before anybody remembered has an empty one. */
  static fromJSON(j: unknown): Memory {
    const m = new Memory();
    if (j === undefined) return m;
    const o = j as Record<string, unknown> | null;
    if (!o || typeof o !== 'object' || typeof o.away !== 'boolean') throw bad();
    const rows = (v: unknown): [string, unknown][] => {
      if (!v || typeof v !== 'object' || Array.isArray(v)) throw bad();
      return Object.entries(v);
    };
    m.visit = num(o.visit);
    m.away = o.away;
    for (const [k, f] of rows(o.facts)) {
      if (!NAME.test(k) || !Array.isArray(f)) throw bad();
      m.facts.set(k, { v: num(f[0]), at: num(f[1]), visit: num(f[2]) });
    }
    for (const [k, h] of rows(o.had)) {
      if (!Array.isArray(h)) throw bad();
      m.had.set(k, { at: num(h[0]), visit: num(h[1]) });
    }
    for (const [k, at] of rows(o.left)) {
      if (typeof at !== 'string') throw bad();
      m.left.set(k, at);
    }
    if (!Array.isArray(o.lost)) throw bad();
    for (const l of o.lost as Partial<Lost>[]) {
      if (!l || typeof l.name !== 'string' || (l.world !== null && typeof l.world !== 'string')) throw bad();
      m.lost.push({ name: l.name, world: l.world });
    }
    m.worlds.push(...list(o.worlds, 'worlds'));
    for (const [k, s] of rows(o.skies)) m.skies.set(k, { seed: num((s as Partial<KnownSky> | null)?.seed), offset: num((s as Partial<KnownSky>).offset) });
    return m;
  }
}
