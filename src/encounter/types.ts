import type * as THREE from 'three';

/** How a scene in space ended (special contracts design). `left`: you went away, and may come back. */
export interface SceneEnd {
  end: 'won' | 'lost' | 'left' | 'dead';
  /** Share of the pay that was earned, 1 for all of it. */
  share: number;
  /** What is to be kept with the job. */
  facts: Record<string, number>;
  /** What is said of it. */
  say: string;
}
/** A sheet over the scene: something read, or something to be decided. */
export interface Sheet { title: string; text: string; /** One to be chosen; none: any key goes on. */ choices: readonly string[] }
/** What stands on the glass while a scene is played. */
export interface SceneHud {
  title: string;
  lines: readonly { text: string; tone?: 'good' | 'bad' }[];
  bars: readonly { name: string; share: number; tone: 'good' | 'bad' | 'plain'; text?: string }[];
  /** What a key does here and now. */
  prompt: string | null;
  sheet: Sheet | null;
  /** The keys, in a line at the foot. */
  keys: string;
  /** What is said now. */
  say: string | null;
  /** A ring to hold the middle of something in, or a dot; null: nothing. */
  cross: 'ring' | 'dot' | null;
  /** 0 to 1 of black over the picture. */
  black: number;
}

/** One scene in space: it knows its picture and its rules, and nothing of the journey. */
export interface SpaceScene {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  /** You look about with the mouse. */
  readonly mouse: boolean;
  /** One picture's time, the keys held (by code), and how far the mouse went, rad. */
  step(dt: number, held: ReadonlySet<string>, look: { x: number; y: number }): void;
  key(code: string): void;
  choose(n: number): void;
  hud(): SceneHud;
  /** How it ended, or null while it goes on. */
  ended(): SceneEnd | null;
  dispose(): void;
}
/** A bar on the glass. */
export type Bar = SceneHud['bars'][number];
