import { hash3, mulberry32 } from '../core/random';
import { PLANET_TYPES, type PlanetTypeId } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';

const W = T.weather, D = W.devils;
const TAU = Math.PI * 2;

export type WeatherId = keyof typeof W.states;
export const WEATHER_NAMES: Record<WeatherId, string> = {
  clear: 'Clear', breezy: 'Breezy', devils: 'Dust devils', duststorm: 'Dust storm',
  hazy: 'Hazy', fog: 'Fog', rain: 'Rain', rainstorm: 'Rainstorm',
};
/** The states of each world with air; a world left out has no weather. */
const WORLD_STATES: Partial<Record<PlanetTypeId, readonly WeatherId[]>> = {
  storm: ['clear', 'breezy', 'devils', 'duststorm'],
  giant: ['hazy', 'fog', 'rain', 'rainstorm'],
};
/** The weather worth a warning. */
export const isBad = (id: WeatherId): boolean => id !== 'clear' && id !== 'breezy' && id !== 'hazy';

/** One state of the chain: from `start` to `end`, s of the sky clock; `n` counts from 0. */
export interface Spell { n: number; id: WeatherId; start: number; end: number }

/** The weather at a moment, blended between two states (day and night design, 6 and 7). */
export interface WeatherNow {
  id: WeatherId;
  /** Share of the world's strongest gust that blows. */
  wind: number;
  /** Fog density of the weather, 1/m (0: only the world's own haze). */
  fog: number;
  /** Share of the sun's light lost. */
  loss: number;
  /** How much of the sky is hidden, 0 to 1. */
  murk: number;
  dust: number;
  rain: number;
  /** Dust settling on panels, 1 as in a full dust storm. */
  settle: number;
  /** How much of a dust devil state this is, 0 to 1. */
  devils: number;
}
export const newWeatherNow = (): WeatherNow => ({ id: 'clear', wind: 0, fog: 0, loss: 0, murk: 0, dust: 0, rain: 0, settle: 0, devils: 0 });

/** A dust devil: where it stands and how strong it is, 0 to 1 (it grows and dies away). */
export interface Devil { x: number; z: number; strength: number; /** m from the point it was looked for from. */ dist: number }

/**
 * A world's weather: a chain of states worked out from the seed alone, so it is the same whenever you look and can be
 * forecast (day and night design, 6). The first spell is always fair, so a first visit starts in calm weather.
 */
export class Weather {
  private readonly states: readonly WeatherId[];
  private readonly rand: () => number;
  private readonly spells: Spell[] = [];
  private at0 = 0;
  /** Browser checks: this state now, whatever the chain says; null for the chain's. */
  force: WeatherId | null = null;

  private constructor(readonly seed: number, states: readonly WeatherId[]) {
    this.states = states;
    this.rand = mulberry32(Math.floor(hash3(seed, 57, 1301) * 0x7fffffff) + 1);
  }

  /** The weather of a world, or null for one without air. */
  static of(seed: number, type: PlanetTypeId): Weather | null {
    const s = WORLD_STATES[type];
    return s ? new Weather(seed, s) : null;
  }

  /** The n-th spell, the chain made as far as it is asked for. */
  spell(n: number): Spell {
    while (this.spells.length <= n) {
      const last = this.spells[this.spells.length - 1], start = last ? last.end : 0;
      let id = this.states[0];
      if (last) {
        // Any state but the one it is.
        let sum = 0;
        for (const s of this.states) if (s !== last.id) sum += W.states[s].weight;
        let k = this.rand() * sum;
        for (const s of this.states) {
          if (s === last.id) continue;
          id = s;
          k -= W.states[s].weight;
          if (k <= 0) break;
        }
      }
      const [a, b] = W.states[id].mins;
      this.spells.push({ n: this.spells.length, id, start, end: start + (a + (b - a) * this.rand()) * 60 });
    }
    return this.spells[n];
  }

  /** The spell under way at `clock`. */
  current(clock: number): Spell {
    let n = this.at0;
    if (this.spell(n).start > clock) n = 0;
    while (this.spell(n).end <= clock) n++;
    this.at0 = n;
    return this.spells[n];
  }

  /** The weather at `clock`, written into `out`. */
  at(clock: number, out: WeatherNow): WeatherNow {
    if (this.force) return blend(this.force, this.force, 1, out);
    const s = this.current(clock), prev = s.n > 0 ? this.spells[s.n - 1] : s;
    const over = Math.min(W.blend, (s.end - s.start) / 2, (prev.end - prev.start) / 2);
    const k = s === prev ? 1 : Math.min(1, (clock - s.start) / over);
    return blend(prev.id, s.id, k * k * (3 - 2 * k), out);
  }
}

/** State a turned k of the way (0 to 1) into state b. */
function blend(a: WeatherId, b: WeatherId, k: number, out: WeatherNow): WeatherNow {
  const p = W.states[a], q = W.states[b], mix = (x: number, y: number) => x + (y - x) * k;
  out.id = k < 0.5 ? a : b;
  out.wind = mix(p.wind, q.wind);
  out.fog = mix(p.see > 0 ? W.seeAt / p.see : 0, q.see > 0 ? W.seeAt / q.see : 0);
  out.loss = mix(p.loss, q.loss);
  out.murk = mix(p.murk, q.murk);
  out.dust = mix(p.dust, q.dust);
  out.rain = mix(p.rain, q.rain);
  out.settle = mix(p.settle, q.settle);
  out.devils = mix(a === 'devils' ? 1 : 0, b === 'devils' ? 1 : 0);
  return out;
}

/** How hard the wind blows within its state now, 0 to 1: two slow waves (onFoot.gust), as on every world. */
export const gustAt = (clock: number): number => 0.5 + 0.5 * Math.sin(clock * T.onFoot.gust[0]) * Math.sin(clock * T.onFoot.gust[1]);

/**
 * The dust devils within `range` of (x, z) at `clock`, nearest first, into `out` (its objects are kept and reused); how
 * many. `share` is how much of a dust devil state it is: fewer and weaker ones as it blends in and out. Each square of ground has at most one at a time, blown along the wind and swinging as it goes, from
 * the seed and the clock alone.
 */
export function devilsNear(seed: number, type: PlanetTypeId, clock: number, share: number, x: number, z: number, range: number, out: Devil[]): number {
  if (share <= 0) return 0;
  const [wx, wz] = PLANET_TYPES[type].windDir, reach = range + D.speed * D.every, C = D.cell;
  let n = 0;
  for (let i = Math.floor((x - reach) / C); i <= Math.floor((x + reach) / C); i++) {
    for (let j = Math.floor((z - reach) / C); j <= Math.floor((z + reach) / C); j++) {
      // Each square's devils start at their own time, so they do not all come and go together.
      const t = clock / D.every + hash3(i, j, seed + 11), life = Math.floor(t), k = t - life, s = seed + life * 7919;
      const over = share - hash3(i, j, s + 1) / D.chance;
      if (over <= 0) continue;
      const run = (k - 0.5) * D.speed * D.every, sway = Math.sin(k * TAU * 2 + hash3(i, j, s + 2) * TAU) * D.wander;
      const dx = (i + hash3(i, j, s + 3)) * C + wx * run - wz * sway, dz = (j + hash3(i, j, s + 4)) * C + wz * run + wx * sway;
      const dist = Math.hypot(dx - x, dz - z);
      if (dist > range) continue;
      const d = out[n] ?? (out[n] = { x: 0, z: 0, strength: 0, dist: 0 });
      d.x = dx;
      d.z = dz;
      d.dist = dist;
      // It grows and dies away over its life, and with the state itself, so none snaps in or out.
      d.strength = Math.min(1, Math.min(k, 1 - k) * 6) * Math.min(1, over * 8);
      for (let m = n; m > 0 && out[m - 1].dist > dist; m--) {
        out[m] = out[m - 1];
        out[m - 1] = d;
      }
      n++;
    }
  }
  return n;
}
