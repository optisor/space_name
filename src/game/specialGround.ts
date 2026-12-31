import { SPECIAL, type SpecialKind } from '../data/special';
import { Act, type ActHost, type ActHud, type Fault, type P3, type Prop, type Walker } from '../ground/act';
import { AsteroidAct } from '../ground/asteroid';
import { BoxAct } from '../ground/box';
import { PassengerAct } from '../ground/passenger';
import { RaceAct } from '../ground/race';
import { ReactorAct } from '../ground/reactor';
import { SignalAct } from '../ground/signal';
import { TestAct } from '../ground/test';
import { TownAct, townFact } from '../ground/town';
import type { PlanetData } from '../planetgen/generate';
import { timeText } from './contracts';
import { landingBy, placeFor } from './contractSites';
import type { Memory } from './memory';
import type { SpecialJob, Specials } from './special';

const ACTS: Partial<Record<SpecialKind, new (h: ActHost, j: SpecialJob) => Act>> = { asteroid: AsteroidAct, reactor: ReactorAct, signal: SignalAct, passenger: PassengerAct, test: TestAct, race: RaceAct, box: BoxAct, town: TownAct };
/** m round what stands there that is kept clear of boulders. */
const FOOT: Partial<Record<Prop['look'], number>> = { reactor: 9, hut: 3.6, house: 3.8, dome: 3.8, depot: 3.4, flag: 2, view: 3.5, drop: 3 };
/** The kinds played on a world. */
export const onGround = (k: SpecialKind): boolean => !!ACTS[k];

/** Gives special work on this world its place, once and for all; true when one was new. `near`: m to the nearest thing of yours. */
export function markSpecials(s: Specials, p: Pick<PlanetData, 'heights' | 'meta'>, near: (x: number, z: number) => number, others: readonly { x: number; z: number }[]): boolean {
  let any = false;
  for (const j of s.jobs) {
    if (j.world !== p.meta.id || j.at || !onGround(j.kind)) continue;
    j.at = placeFor(p, { seed: j.seed, stars: 0 }, near, [...others, ...s.jobs.flatMap((o) => (o.at && o.world === j.world ? [o.at] : []))]);
    any = true;
  }
  return any;
}
/** The marked places of special work on a world for its map, and where to come down by each. */
export function specialPlaces(s: Specials, m: Memory, p: Pick<PlanetData, 'heights' | 'meta'>): { x: number; z: number; name: string; land: { x: number; z: number } }[] {
  const out = s.jobs.filter((j) => j.world === p.meta.id && j.at && !j.end && j.kind !== 'test').map((j) => ({ ...j.at!, name: SPECIAL[j.kind].name }));
  if (m.get(townFact(p.meta.id)) && !out.some((o) => o.name === SPECIAL.town.name)) out.push({ x: m.get(townFact(p.meta.id, 'x')), z: m.get(townFact(p.meta.id, 'z')), name: 'Your town' });
  return out.map((o) => ({ ...o, land: landingBy(p, o) }));
}

/** All special work on the world that is open (special contracts design). */
export class SpecialGround {
  acts: Act[] = [];
  constructor(private readonly h: ActHost & { readonly special: Specials }) {}

  /** The world was opened, its work marked. */
  arrive(): void {
    const id = this.h.planet!.meta.id, m = this.h.memory;
    this.acts = this.h.special.jobs.filter((j) => j.world === id && j.at && !j.end).map((j) => new ACTS[j.kind]!(this.h, j));
    // A town goes on after its contract is over.
    if (m.get(townFact(id)) && !this.acts.some((a) => a instanceof TownAct)) {
      this.acts.push(new TownAct(this.h, { id: 'old', kind: 'town', client: 'science', way: 'board', trust: 0, world: id, cr: 0, time: null, seed: m.get(townFact(id, 'seed')), twist: false, due: null, at: { x: m.get(townFact(id, 'x')), z: m.get(townFact(id, 'z')) }, stage: 1, facts: {}, end: null }));
    }
  }
  close(): void {
    this.acts = [];
    this.cleared.clear();
  }
  step(dt: number): void {
    for (const a of this.acts) a.step(dt);
  }
  private get first(): Act | null {
    return this.acts.find((a) => a.prompt() !== null) ?? null;
  }
  prompt(): string | null {
    return this.first?.prompt() ?? null;
  }
  /** E: false when there is nothing to do here. */
  use(): boolean {
    const a = this.first;
    a?.use();
    return !!a;
  }
  get sheet(): boolean {
    return this.acts.some((a) => a.sheet);
  }
  choose(n: number): void {
    this.acts.find((a) => a.sheet)?.choose(n);
  }
  solid(x: number, y: number, z: number): number {
    return this.acts.some((a) => a.solid(x, y, z)) ? 1 : 0;
  }
  dose(): number {
    return Math.max(0, ...this.acts.map((a) => a.dose()));
  }
  fault(): Fault | null {
    for (const a of this.acts) {
      const f = a.fault();
      if (f) return f;
    }
    return null;
  }
  each(what: 'crashed' | 'docked' | 'leave'): void {
    for (const a of this.acts) a[what]();
  }
  landed(hard: boolean): void {
    for (const a of this.acts) a.landed(hard);
  }
  private readonly cleared = new Set<string>();
  /** Takes boulders and the like from where something stands, once; `take`: false when the land there is not made yet. */
  clear(take: (x: number, z: number, r: number) => boolean): void {
    for (const { key, p } of this.props()) {
      const r = FOOT[p.look];
      if (r && !p.hide && !this.cleared.has(key) && take(p.x, p.z, r)) this.cleared.add(key);
    }
  }
  props(): { key: string; p: Prop }[] {
    return this.acts.flatMap((a) => a.props().map((p) => ({ key: `${a.j.id}/${p.id}`, p })));
  }
  walkers(): { key: string; w: Walker }[] {
    return this.acts.flatMap((a) => a.walkers().map((w) => ({ key: `${a.j.id}/${w.id}`, w })));
  }
  /** What stands on the glass: a question first, then whatever there is to see. */
  hud(): ActHud | null {
    const h = this.acts.map((a) => a.hud()).filter((x): x is ActHud => !!x);
    return h.find((x) => x.sheet) ?? h[0] ?? null;
  }
  lines(): { text: string; late: boolean; at: P3 | null }[] {
    const now = this.h.time();
    return this.acts.map((a) => {
      const l = a.line(), left = a.j.due === null || a.j.end ? null : a.j.due - now;
      return { text: `${a.j.id === 'old' ? 'Your town' : SPECIAL[a.j.kind].name} · ${l.text}${left === null ? '' : ` · ${timeText(Math.max(0, left))}`}`, late: left !== null && left < 600, at: l.at };
    });
  }
}
