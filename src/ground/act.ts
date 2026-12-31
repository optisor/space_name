import type { Looks } from '../data/people';
import type { Base } from '../game/base';
import type { Cargo } from '../game/cargo';
import type { Follower } from '../game/follower';
import type { Memory } from '../game/memory';
import type { MoveEnv, Solidity } from '../game/player';
import type { SpecialJob } from '../game/special';
import type { PlanetData } from '../planetgen/generate';
import type { Bar, Sheet } from '../encounter/types';

export interface P3 { x: number; y: number; z: number }

/** Something that stands, floats or flies there; `on`: lit, open or passed; `n`: a number its look shows. */
export interface Prop extends P3 { id: string; look: PropLook; yaw?: number; s?: number; on?: boolean; n?: number; hide?: boolean; colour?: number }
export type PropLook = 'beacon' | 'heart' | 'reactor' | 'valve' | 'hut' | 'sender' | 'machine' | 'stone' | 'pod' | 'child' | 'gate' | 'ghost' | 'box' | 'drop' | 'view' | 'house' | 'depot' | 'dome' | 'flag';
/** Somebody who walks there. */
export interface Walker { id: string; f: Follower; hide?: boolean }

/** The ship in the air, as an act sees it. */
export interface InAir extends P3 { vx: number; vy: number; vz: number; tilt: number }

/** What special work on the ground sees of the game. */
export interface ActHost {
  readonly planet: PlanetData | null;
  readonly player: P3;
  readonly base: Base;
  readonly memory: Memory;
  readonly ores: readonly string[];
  /** On foot and alive. */
  walking(): boolean;
  aboard(): boolean;
  /** Where the shuttle stands, or null while it does not. */
  shuttle(): P3 | null;
  flight(): InAir | null;
  /** The number of the shuttle that flies. */
  ship(): number;
  solid: Solidity;
  /** The ground a body stands on under `y`; and the untouched height of the land. */
  ground(x: number, z: number, y: number): number;
  height(x: number, z: number): number;
  ready(x: number, z: number): boolean;
  env: MoveEnv;
  time(): number;
  /** E is held, on foot. */
  held(): boolean;
  /** Stores near you on the ground. */
  here(): readonly Cargo[];
  say(text: string, warn?: boolean): void;
  save(): void;
  hurt(why: string): void;
  /** It is all over with the shuttle and whoever is there. */
  blownUp(): void;
  pay(cr: number): void;
  end(j: SpecialJob, won: boolean, share?: number): void;
}

/** What an act shows on the glass, beside its line of work. */
export interface ActHud {
  title: string;
  bars: Bar[];
  lines: { text: string; tone?: 'good' | 'bad' }[];
  sheet: Sheet | null;
  /** The face of whoever rides with you. */
  face?: { id: string; looks: Looks; mood: FaceMood; says: string } | null;
}
export type FaceMood = 'glad' | 'rest' | 'scared' | 'sick';

/** One piece of special work as it is played on a world (special contracts design). It knows no picture. */
export abstract class Act {
  /** A question or a text that is open; the world goes on behind it. */
  sheet: Sheet | null = null;
  private then: ((n: number) => void) | null = null;

  constructor(protected readonly h: ActHost, readonly j: SpecialJob) {}

  abstract props(): readonly Prop[];
  walkers(): readonly Walker[] { return []; }
  step(_dt: number): void {}
  /** What E does here, or null; and E. */
  prompt(): string | null { return null; }
  use(): void {}
  /** How far it is, in a few words, and where to go. */
  abstract line(): { text: string; at: P3 | null };
  hud(): ActHud | null { return this.sheet && { title: '', bars: [], lines: [], sheet: this.sheet }; }
  /** What stands there and stops a body. */
  solid(_x: number, _y: number, _z: number): boolean { return false; }
  /** 0 to 1: how strongly it is radiated on where you are. */
  dose(): number { return 0; }
  /** What it does to whoever flies a ship here. */
  fault(): Fault | null { return null; }
  /** The shuttle came down (`hard`: a leg was bent), broke up, or is back with the mothership. */
  landed(_hard: boolean): void {}
  crashed(): void {}
  docked(): void {}
  leave(): void {}

  choose(n: number): void {
    const s = this.sheet, t = this.then;
    if (!s || n < 0 || n >= Math.max(1, s.choices.length)) return;
    this.sheet = this.then = null;
    t?.(n);
  }
  protected ask(title: string, text: string, choices: readonly string[] = [], then: (n: number) => void = () => {}): void {
    this.sheet = { title, text, choices: [...choices] };
    this.then = then;
  }

  protected far(p: P3): number {
    const q = this.h.player;
    return Math.hypot(p.x - q.x, p.y - (q.y + 1), p.z - q.z);
  }
  protected flat(p: { x: number; z: number }): number {
    return Math.hypot(p.x - this.h.player.x, p.z - this.h.player.z);
  }
  protected get at(): { x: number; z: number } {
    return this.j.at!;
  }
  /** A point of the land by the mark. */
  protected spot(dx: number, dz: number, up = 0): P3 {
    const x = this.at.x + dx, z = this.at.z + dz;
    return { x, y: this.h.height(x, z) + up, z };
  }
  /** E held at something: true once `need` s have gone by; `share` tells how far it is. */
  protected hold(key: string, dt: number, need: number, here: boolean): boolean {
    if (!here || !this.h.held() || this.sheet) {
      if (this.holding === key) this.holding = '';
      return false;
    }
    if (this.holding !== key) [this.holding, this.heldFor] = [key, 0];
    this.heldFor += dt;
    this.share = Math.min(1, this.heldFor / need);
    if (this.heldFor < need) return false;
    this.holding = '';
    return true;
  }
  protected holding = '';
  private heldFor = 0;
  protected share = 0;
}

/** What is wrong with a ship. */
export interface Fault { coughs?: boolean; push?: number; dead?: boolean; turn?: number; swapped?: boolean; leak?: number }
