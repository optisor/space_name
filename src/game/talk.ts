import type { Nodes, PersonTalk, Reply, Says, Topic } from '../data/talk/types';
import type { Memory } from './memory';
import type { News } from './news';

/** What a conversation needs of the game. */
export interface TalkHost {
  readonly memory: Memory;
  clock(): number;
  /** A fact of this moment, or null when it is no such name. */
  live(name: string): number | null;
  /** What stands for `{name}` in a text. */
  word(name: string): string;
  /** What there is to tell now, the most telling first. */
  news(): News[];
  /** Why a deed cannot be done now, or null; and doing it. */
  refuse(deed: string): string | null;
  act(deed: string): void;
}
export interface Shown { text: string; /** Why it cannot be chosen, or null. */ why: string | null }

/** Deeds after which the conversation is over, for something else opens. */
const OPENS = new Set(['sell', 'bench']);
type Choice = { kind: 'reply'; r: Reply } | { kind: 'topic'; t: Topic } | { kind: 'news' } | { kind: 'bye' };
export const deedsOf = (r: Reply): string[] => r.do?.split(/\s+/).filter(Boolean) ?? [];
const NEWS_A_VISIT = 2;

/**
 * One conversation (station design, "Talking"): what they say now and what you can reply. They begin with what matters
 * most of what they have not said; then you may ask them things, until you go. It can be left at any moment: a scene
 * left in the middle goes on there the next time, so nothing in it is lost or done twice.
 */
export class Talk {
  text = '';
  replies: Shown[] = [];
  over = false;
  /** What opens now that it is over: the trader's list, the mechanic's benches. */
  opens: string | null = null;
  /** How many deeds were done in it. */
  deeds = 0;
  private choices: Choice[] = [];
  private nodes: Nodes = {};
  private from = '';

  constructor(readonly id: string, private readonly data: PersonTalk, private readonly h: TalkHost) {
    this.begin();
  }

  private holds(need: string | undefined): boolean {
    return this.h.memory.holds(need, (n) => this.h.live(n));
  }
  private key(id: string): string {
    return `${this.id}:${id}`;
  }

  private begin(): void {
    const m = this.h.memory, left = m.left.get(this.id), first = !m.heard(this.key('.')), here = m.heardAt(this.key('.'))?.visit === m.visit;
    m.hear(this.key('.'), this.h.clock());
    if (left) {
      const [id, node] = left.split('/'), at = [...this.data.scenes, ...this.data.topics].find((s) => s.id === id);
      if (at?.nodes[node]) {
        this.go(id, at.nodes, node, false);
        if (this.replies.some((r) => !r.why)) return;
        // What it waited for is gone, as ore that was sold: it is said again when there is some.
        m.forget(this.key(id));
      }
      m.left.delete(this.id);
    }
    const s = this.data.scenes.find((k) => (k.on ? m.newer(k.on, this.key(k.id)) : !m.heard(this.key(k.id))) && this.holds(k.if));
    if (s) {
      m.hear(this.key(s.id), this.h.clock());
      return this.go(s.id, s.nodes, 'start');
    }
    const lines = here && !first ? this.data.again.map((l, i): [string, string] => [`again${i}`, l])
      : this.data.hellos.flatMap((l, i): [string, string][] => (typeof l === 'string' ? [[`hello${i}`, l]] : this.holds(l[0]) ? [[`hello${i}`, l[1]]] : []));
    this.text = this.fill(this.longest(lines));
    this.ask();
  }
  /** The one of some lines not heard for longest; those never heard first, in order. */
  private longest(lines: readonly (readonly [string, string])[]): string {
    const m = this.h.memory, when = (k: string) => m.heardAt(this.key(k))?.at ?? -1;
    const [k, text] = lines.reduce((a, b) => (when(b[0]) < when(a[0]) ? b : a));
    m.hear(this.key(k), this.h.clock());
    return text;
  }

  private pickSays(s: Says): string {
    if (typeof s === 'string') return s;
    const one = s.find((l) => typeof l === 'string' || this.holds(l[0]));
    return typeof one === 'string' ? one : one?.[1] ?? '';
  }
  private fill(text: string, words?: Readonly<Record<string, string>>): string {
    // Only what is filled in may need a capital; the rest is written as it should be.
    return text.replace(/\{([\w.]+)\}/g, (_, n: string, at: number) => {
      const w = words?.[n] ?? this.h.word(n);
      return /(^|[^.][.!?]\s+|["“])$/.test(text.slice(0, at)) ? w.charAt(0).toUpperCase() + w.slice(1) : w;
    });
  }

  /** `fresh`: it is said for the first time, and sets what it sets. */
  private go(from: string, nodes: Nodes, name: string, fresh = true): void {
    const m = this.h.memory, n = nodes[name];
    if (!n) throw new Error(`${this.id}/${from}: no “${name}”`);
    this.from = from;
    this.nodes = nodes;
    if (fresh) m.write(n.set, this.h.clock());
    this.text = this.fill(this.pickSays(n.says));
    const open = n.replies?.filter((r) => this.holds(r.if)) ?? [];
    if (!open.length) {
      m.left.delete(this.id);
      return this.ask();
    }
    m.left.set(this.id, `${from}/${name}`);
    this.offer(open.map((r) => ({ kind: 'reply', r })));
  }

  /** All you can ask now: at most three things, and to go. */
  private ask(): void {
    const m = this.h.memory, out: Choice[] = [];
    for (const t of this.data.topics) {
      if (out.length >= 3) break;
      const had = m.heardAt(this.key(t.id));
      if ((had && t.again !== 'always' && !(t.again === 'visit' && had.visit < m.visit)) || !this.holds(t.if)) continue;
      out.push({ kind: 'topic', t });
      // News comes before the smaller things.
      if (this.data.news && !out.some((c) => c.kind === 'news') && out.length === 2 && this.tell(false)) out.push({ kind: 'news' });
    }
    if (out.length < 3 && this.data.news && !out.some((c) => c.kind === 'news') && this.tell(false)) out.push({ kind: 'news' });
    this.offer([...out, { kind: 'bye' }]);
  }
  /** The next piece of news they have not told you this visit; `say`: it is told now. */
  private tell(say: boolean): boolean {
    const m = this.h.memory, N = this.data.news!, told = (i: number) => m.heardAt(this.key(`news${i}`))?.visit === m.visit;
    const i = [...Array(NEWS_A_VISIT).keys()].find((k) => !told(k));
    if (i === undefined) return false;
    const all = this.h.news().filter((n) => N.says[n.kind]), next = all.find((n) => m.heardAt(this.key(`news.${n.key}`))?.visit !== m.visit);
    if (!say) return !!next || i === 0;
    m.hear(this.key(`news${i}`), this.h.clock());
    if (next) {
      m.hear(this.key(`news.${next.key}`), this.h.clock());
      this.text = this.fill(N.says[next.kind]!, next.words);
    } else {
      for (let k = i; k < NEWS_A_VISIT; k++) m.hear(this.key(`news${k}`), this.h.clock());
      this.text = this.fill(N.none);
    }
    return true;
  }

  private offer(c: Choice[]): void {
    this.choices = c;
    this.replies = c.map((k): Shown => {
      if (k.kind === 'reply') return { text: this.fill(k.r.say), why: deedsOf(k.r).map((d) => this.h.refuse(d)).find((w) => w !== null) ?? null };
      return { text: k.kind === 'topic' ? this.fill(k.t.ask) : k.kind === 'news' ? this.data.news!.ask : 'I have to go.', why: null };
    });
  }

  /** Chooses a reply; false when it cannot be chosen now. */
  pick(i: number): boolean {
    const c = this.choices[i], m = this.h.memory;
    if (!c || this.over || this.replies[i].why) return false;
    if (c.kind === 'bye') {
      this.text = this.fill(this.longest(this.data.bye.map((l, k) => [`bye${k}`, l])));
      this.over = true;
    } else if (c.kind === 'news') {
      this.tell(true);
      this.ask();
    } else if (c.kind === 'topic') {
      m.hear(this.key(c.t.id), this.h.clock());
      this.go(c.t.id, c.t.nodes, 'start');
    } else {
      const { r } = c, deeds = deedsOf(r);
      for (const d of deeds) this.h.act(d);
      this.deeds += deeds.filter((d) => !OPENS.has(d)).length;
      m.write(r.set, this.h.clock());
      this.opens = deeds.find((d) => OPENS.has(d)) ?? null;
      if (this.opens || r.to === 'end') {
        m.left.delete(this.id);
        this.text = '';
        this.over = true;
      } else if (r.to) this.go(this.from, this.nodes, r.to);
      else {
        m.left.delete(this.id);
        this.ask();
      }
    }
    return true;
  }
}
