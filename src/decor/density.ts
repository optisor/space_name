import { BASALT, SALT, SAND, TALUS } from '../geology/materials';
import type { Landform } from '../landforms/types';
import type { RockStyle } from '../render/presets';

/** The ground at a point: its top material, slope in degrees, height, and the rock under its regolith or talus (the
 * material itself where there is none; left out by callers that only need the top). */
export interface RockSite { material: number; slope: number; height: number; under?: number }
export type SiteFn = (x: number, z: number) => RockSite;

export const ss = (a: number, b: number, t: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

/**
 * How strongly crater boulder fields cover (x, z), 0 to 1. Craters with an age carry blocks thrown out from bedrock:
 * some on the floor, most at the rim, thinning as (r / R)⁻³ over the ejecta to 2 radii, fading as (1 − age)³, and only
 * for craters big enough to reach bedrock (20 to 80 m across). Glassed craters and older records without an age keep
 * the first rule: a ring at the rim, full on glassed craters and 0.6 on others.
 */
export function rimStrength(landforms: readonly Landform[], x: number, z: number): number {
  let best = 0;
  for (const l of landforms) {
    if (l.id !== 'crater' && l.id !== 'glassCrater') continue;
    const r = l.data[0];
    if (!(r > 0)) continue;
    const d = Math.hypot(x - l.x, z - l.z) / r;
    if (d > 3) continue;
    let v: number;
    if (l.id === 'crater' && l.data.length >= 3) {
      const shape = d < 1 ? 0.3 + 0.7 * ss(0.7, 1, d) : d < 2 ? d ** -3 * (1 - ss(1.7, 2, d)) : 0;
      v = (1 - l.data[2]) ** 3 * ss(20, 80, 2 * r) * shape;
    } else v = (l.id === 'glassCrater' ? 1 : 0.6) * Math.exp(-(((d - 1.05) / 0.35) ** 2));
    if (v > best) best = v;
  }
  return best;
}

export function chaosStrength(landforms: readonly Landform[], x: number, z: number): number {
  let best = 0;
  for (const l of landforms) if (l.id === 'chaos') best = Math.max(best, 1 - ss(0.85 * l.radius, l.radius, Math.hypot(x - l.x, z - l.z)));
  return best;
}

/** Rocks of 1 m or more per hectare at a site. */
export function densityAt(style: RockStyle, s: RockSite, rim: number, chaos: number): number {
  return moreDensityAt(style, ONES, s, rim, chaos);
}

/** Multipliers on the rock density's parts (surface decor design, 3). */
export interface More { plain: number; rim: number; talus: number; scree: number; lava: number; chaos: number }
/** No multipliers: the old density. */
export const ONES: More = { plain: 1, rim: 1, talus: 1, scree: 1, lava: 1, chaos: 1 };

/** Rocks of 1 m or more per hectare at a site with each part of the density multiplied by its number in `more`. */
export function moreDensityAt(style: RockStyle, more: More, s: RockSite, rim: number, chaos: number): number {
  const soft = s.material === SAND || s.material === SALT ? 0.03 : 1;
  const steep = ss(18, 30, s.slope) * (1 - ss(44, 55, s.slope));
  return style.plain * more.plain * soft
    + style.rim * more.rim * rim
    + (s.material === TALUS ? style.scree * more.scree : style.talus * more.talus * steep)
    + (s.material === BASALT ? style.lava * more.lava : 0)
    + style.chaos * more.chaos * chaos;
}
