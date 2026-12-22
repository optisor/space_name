import { hash3 } from '../core/random';
import { TUNING as T } from '../data/tuning';

const S = T.space;

/** The kinds of space weather that come in spells (day and night design, 9). */
export type SpaceKind = 'solar' | 'meteors';
export const SPACE_NAMES: Record<SpaceKind, string> = { solar: 'Solar storm', meteors: 'Meteor shower' };
/** One spell, s of the sky clock. */
export interface SpaceSpell { kind: SpaceKind; n: number; start: number; end: number }

const SALT: Record<SpaceKind, number> = { solar: 3301, meteors: 3407 };

/**
 * The spell in the n-th stretch of `every` s, or null when that one has none. Each lies wholly inside its stretch, so
 * looking one up reads one stretch; the first stretch has none, so a first visit starts in peace.
 */
export function spaceSpell(seed: number, kind: SpaceKind, n: number): SpaceSpell | null {
  const K = S[kind], salt = SALT[kind];
  if (n < 1 || hash3(seed, n, salt) >= K.chance) return null;
  const length = (K.mins[0] + (K.mins[1] - K.mins[0]) * hash3(seed, n, salt + 1)) * 60;
  const start = (n + hash3(seed, n, salt + 2) * (1 - length / K.every)) * K.every;
  return { kind, n, start, end: start + length };
}

/** How strong a kind is at `clock`, 0 to 1: it rises and falls over `ramp` s at the ends of its spell. */
export function spaceAt(seed: number, kind: SpaceKind, clock: number): number {
  const s = spaceSpell(seed, kind, Math.floor(clock / S[kind].every));
  if (!s || clock <= s.start || clock >= s.end) return 0;
  return Math.min(1, (clock - s.start) / S[kind].ramp, (s.end - clock) / S[kind].ramp);
}

/**
 * When the forecast says the kind comes next, within `within` s: s from now, or null. Off by up to the weather
 * forecast's timing share; once in a while (forecast.wild) it misses one, or calls one that never comes.
 */
export function spaceCall(seed: number, kind: SpaceKind, clock: number, within: number): number | null {
  const F = T.weather.forecast, K = S[kind], salt = SALT[kind];
  const last = Math.floor((clock + within / (1 - F.timing)) / K.every);
  for (let n = Math.floor(clock / K.every); n <= last; n++) {
    const s = spaceSpell(seed, kind, n), wild = n >= 1 && hash3(seed, n, salt + 3) < F.wild;
    // A missed one is not called; a stretch with none is called at a time of its own.
    const start = s ? (wild ? null : s.start) : wild ? (n + hash3(seed, n, salt + 4) * 0.9) * K.every : null;
    if (start === null || start <= clock) continue;
    const ahead = (start - clock) * (1 + (hash3(seed, n, salt + 5) * 2 - 1) * F.timing);
    if (ahead <= within) return ahead;
  }
  return null;
}

/** How hard the geyser at (x, z) blows at `clock`, 0 (quiet) to 1: each has a rhythm of its own. */
export function geyserAt(seed: number, x: number, z: number, clock: number): number {
  const G = S.geyser, i = Math.round(x), j = Math.round(z);
  const every = G.every[0] + (G.every[1] - G.every[0]) * hash3(i, j, seed + 41);
  const t = ((clock / every + hash3(i, j, seed + 43)) % 1) * every;
  return t >= G.blow ? 0 : Math.min(1, t / G.ramp, (G.blow - t) / G.ramp);
}

/** How white the frost round the geyser at (x, z) is at `clock`, 0 to 1: it settles while the geyser blows, then fades over `melt` s. */
export function frostOf(seed: number, x: number, z: number, clock: number): number {
  const G = S.geyser, i = Math.round(x), j = Math.round(z);
  const every = G.every[0] + (G.every[1] - G.every[0]) * hash3(i, j, seed + 41);
  const t = ((clock / every + hash3(i, j, seed + 43)) % 1) * every;
  // What is left of the last eruption's lies there until the new frost is thicker.
  return Math.max(0, t < G.blow ? Math.max(t / G.blow, 1 - (t + every - G.blow) / G.melt) : 1 - (t - G.blow) / G.melt);
}

/** Which eruption of the geyser at (x, z) this is, counted from the clock's start: what it drops is worked out from it. */
export function eruptionOf(seed: number, x: number, z: number, clock: number): number {
  const G = S.geyser, i = Math.round(x), j = Math.round(z);
  const every = G.every[0] + (G.every[1] - G.every[0]) * hash3(i, j, seed + 41);
  return Math.floor(clock / every + hash3(i, j, seed + 43));
}
