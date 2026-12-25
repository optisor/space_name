import { TUNING as T } from '../data/tuning';
import type { PlanetData } from '../planetgen/generate';
import type { Solidity } from './player';
import type { Base } from './base';
import type { Cargo } from './cargo';
import { amount, Contracts, haveKg, jobName, leastKg, timeText, workName, type Job } from './contracts';
import { builtAt, markPlaces, wreckFor, type Built } from './contractSites';
import { Follower } from './follower';
import type { Mule } from './mule';
import { STORE_ORES } from './oreNames';
import type { MoveEnv } from './player';
import type { Wreck } from './shipState';

const C = T.contracts;
interface P3 { x: number; y: number; z: number }

/** What work on the ground sees of the game. */
export interface GroundHost {
  readonly contracts: Contracts;
  readonly planet: PlanetData | null;
  readonly ores: readonly string[];
  readonly base: Base;
  readonly mule: Mule;
  /** The mule is out and stands; null: in the ship, or not on its tracks. */
  muleOut(): boolean;
  readonly player: P3;
  /** On foot and alive. */
  walking(): boolean;
  /** Where the shuttle stands, or null while it does not. */
  shuttle(): P3 | null;
  /** All that stands still, the ground with every piece, and the ground alone. */
  solid: Solidity;
  ground(x: number, z: number, y: number): number;
  level(x: number, z: number): number;
  ready(x: number, z: number): boolean;
  gravity(): number;
  /** Stores numbered as aboard her, and those on the ground. */
  aboard(): readonly Cargo[];
  here(): readonly Cargo[];
  time(): number;
  say(text: string, warn?: boolean): void;
  save(): void;
}

/** One line of work on the HUD, and where its place is. */
export interface WorkLine { text: string; late: boolean; at: P3 | null }

/** The work taken on for the world you are on (contracts design): its places, what is built there, and the miners. */
export class GroundWork {
  readonly miners = new Map<string, Follower>();
  private readonly built = new Map<string, Built>();
  private since = 0;
  private readonly env: MoveEnv = { gravity: 1, wind: { x: 0, z: 0 }, roofed: true };

  constructor(private readonly h: GroundHost) {}

  jobs(): Job[] {
    return this.h.contracts.on(this.h.planet?.meta.id ?? null);
  }

  /**
   * The world was opened: its work gets its places, and what waits there is put there, once. Wrecks of work that is
   * over are gone; returns those that stay.
   */
  arrive(near: (x: number, z: number) => number, wrecks: Wreck[]): Wreck[] {
    const p = this.h.planet!, jobs = this.jobs();
    markPlaces(this.h.contracts, p, near);
    this.miners.clear();
    this.built.clear();
    this.since = Infinity;
    const out = wrecks.filter((w) => !w.job || this.h.contracts.keeps(w.job));
    for (const j of jobs) {
      if (!j.at) continue;
      const y = p.heights.height(j.at.x, j.at.z);
      if (j.work.kind === 'load' && !j.put) out.push(wreckFor(j, y, this.h.ores));
      j.put = true;
      if (j.work.kind === 'miner' && j.miner !== 'shuttle' && j.miner !== 'aboard') {
        // Whoever walked with you when the game was left stands where they were.
        this.miners.set(j.id, new Follower(j.at.x, y, j.at.z));
      }
    }
    return out;
  }

  step(dt: number): void {
    const h = this.h, ship = h.shuttle(), pl = h.player;
    this.env.gravity = h.gravity();
    for (const [id, f] of this.miners) {
      const j = this.jobs().find((k) => k.id === id);
      if (!j) {
        this.miners.delete(id);
        continue;
      }
      if (j.miner === 'rides' && !h.muleOut()) j.miner = 'walks';
      if (j.miner === 'rides') {
        const m = h.mule;
        // In the bed, behind the middle.
        f.put(m.x + Math.sin(m.heading) * 0.35, m.y + T.gear.muleShape.body, m.z + Math.cos(m.heading) * 0.35);
        f.yaw = m.heading;
      } else if (h.ready(f.x, f.z)) {
        // With you in the shuttle already, they come on to it.
        f.step(dt, j.miner !== 'walks' ? null : h.walking() ? pl : ship, this.env, h.solid);
      }
      j.at = { x: f.x, z: f.z };
      if (j.miner !== 'waits' && ship && Math.hypot(ship.x - f.x, ship.z - f.z) <= C.minerAboard) {
        j.miner = 'shuttle';
        this.miners.delete(id);
        h.say('The miner climbs into the shuttle');
        h.save();
      }
    }
    this.since += dt;
    if (this.since < 1) return;
    this.since = 0;
    for (const j of this.jobs()) {
      if (j.done || !j.at || (j.work.kind !== 'field' && j.work.kind !== 'pad') || h.base.moving) continue;
      if (Math.hypot(j.at.x - pl.x, j.at.z - pl.z) > 70 || !h.ready(j.at.x, j.at.z)) continue;
      const b = builtAt(h.base, j.work, j.at, h.level);
      this.built.set(j.id, b);
      if (!b.done) continue;
      j.done = true;
      for (const i of b.ids) h.base.theirs.add(i);
      h.say(j.story ? `${jobName(j)}: done. Go and tell ${j.who}` : `${workName(j.work)}: done. It is the client's now. The station pays for it`);
      h.save();
    }
  }

  /** The miner to speak to, or null. */
  private near(): Job | null {
    const pl = this.h.player;
    for (const [id, f] of this.miners) if (Math.hypot(f.x - pl.x, f.z - pl.z) <= C.minerNear && Math.abs(f.y - pl.y) < 3) return this.jobs().find((j) => j.id === id) ?? null;
    return null;
  }
  private muleBy(f: P3): boolean {
    const m = this.h.mule;
    return this.h.muleOut() && Math.hypot(m.x - f.x, m.z - f.z) <= T.gear.muleReach && ![...this.miners.keys()].some((id) => this.jobs().find((j) => j.id === id)?.miner === 'rides');
  }

  /** What E does at the miner beside you, or null. */
  prompt(): string | null {
    const j = this.near();
    if (!j) return null;
    if (j.miner === 'waits') return 'E: take the miner with you';
    if (j.miner === 'rides') return 'E: let the miner down';
    return this.muleBy(this.miners.get(j.id)!) ? 'E: the miner rides on the mule' : 'E: the miner waits here';
  }

  /** E beside a miner; false when there is none. */
  use(): boolean {
    const j = this.near();
    if (!j) return false;
    const f = this.miners.get(j.id)!;
    if (j.miner === 'waits') {
      j.miner = 'walks';
      this.h.say('The miner walks after you: lead them to the shuttle');
    } else if (j.miner === 'rides') {
      j.miner = 'walks';
      const m = this.h.mule, x = m.x + Math.cos(m.heading) * 1.6, z = m.z - Math.sin(m.heading) * 1.6;
      f.put(x, this.h.ground(x, z, m.y + 2), z);
      this.h.say('The miner walks after you');
    } else if (this.muleBy(f)) {
      j.miner = 'rides';
      this.h.say('The miner rides on the mule');
    } else {
      j.miner = 'waits';
      this.h.say('The miner waits here');
    }
    this.h.save();
    return true;
  }

  /** Nobody leads the miners any more: they wait where they are. */
  leave(): void {
    for (const [id, f] of this.miners) {
      const j = this.jobs().find((k) => k.id === id);
      if (!j || j.miner === 'waits') continue;
      if (j.miner === 'rides') f.put(f.x, this.h.ground(f.x, f.z, f.y + 2), f.z);
      j.miner = 'waits';
      j.at = { x: f.x, z: f.z };
    }
  }

  /** The shuttle broke at a place: whoever was in it waits there. */
  thrownOut(x: number, z: number): void {
    let k = 0;
    for (const j of this.jobs()) {
      if (j.miner !== 'shuttle') continue;
      const a = 2.4 * k++, px = x + Math.cos(a) * 7, pz = z + Math.sin(a) * 7;
      j.miner = 'waits';
      j.at = { x: px, z: pz };
      this.miners.set(j.id, new Follower(px, this.h.ground(px, pz, 1e4), pz));
      this.h.say('The miner lives, and waits by the wreck');
    }
    this.leave();
  }

  /** The shuttle docked with her. */
  docked(): void {
    for (const j of this.jobs()) if (j.miner === 'shuttle') j.miner = 'aboard';
  }

  /** The wreck a load is fetched from was reached. */
  found(job: string | undefined): void {
    const j = job && this.jobs().find((k) => k.id === job);
    if (j) j.done = true;
  }

  /** Something may have changed at a building. */
  look(): void {
    this.since = Infinity;
  }

  lines(): WorkLine[] {
    const now = this.h.time(), p = this.h.planet;
    return this.jobs().map((j) => {
      const left = j.due - now, f = this.miners.get(j.id);
      const seek = !!j.at && (j.work.kind === 'miner' ? j.miner !== 'shuttle' && j.miner !== 'aboard' : !j.done);
      return {
        text: `${jobName(j)} · ${this.progress(j)}${j.story ? '' : ` · ${left < 0 ? 'late' : timeText(left)}`}`, late: left < 0,
        at: seek ? { x: j.at!.x, y: f?.y ?? p!.heights.height(j.at!.x, j.at!.z), z: j.at!.z } : null,
      };
    });
  }

  private progress(j: Job): string {
    const w = j.work, h = this.h;
    switch (w.kind) {
      case 'load':
        if (!j.done) return 'find the wreck';
      // falls through
      case 'goods': {
        const kg = haveKg(w.good, h.aboard(), STORE_ORES) + haveKg(w.good, h.here(), h.ores);
        return kg + 1e-6 >= leastKg(w) ? (j.story ? `enough: take it to ${j.who}` : 'enough: bring it to the station') : `${amount(kg)} of ${amount(w.kg)}`;
      }
      case 'field': case 'pad': return j.done ? (j.story ? `done: tell ${j.who}` : 'done: the station pays') : this.built.get(j.id)?.text ?? 'go to the mark';
      case 'miner': return { waits: 'find them', walks: this.miners.get(j.id)?.lost ? 'cannot get to you' : 'lead them to the shuttle', rides: 'on the mule: to the shuttle', shuttle: 'in the shuttle', aboard: 'aboard: to the station' }[j.miner];
    }
  }
}
