import { hash3, mulberry32 } from '../core/random';
import type { PlanetType } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import { HEIGHT_STEPS_PER_METRE, type HeightField } from './heightField';

export type Difficulty = 0 | 1 | 2 | 3;

export interface LandingArea {
  id: string;
  name: string;
  x: number;
  z: number;
  y: number;
  radius: number;
  difficulty: Difficulty;
}

export const DIFFICULTY_LABELS = ['Easy', 'Medium', 'Hard', 'Very hard'] as const;

const NAMES = [
  'Basin', 'Ridge', 'Crater rim', 'Spire shelf', 'Dune flat', 'Mesa', 'Gully', 'Plateau',
  'Saddle', 'Terrace', 'Hollow', 'Bluff', 'Scarp', 'Knoll', 'Rift edge', 'Cinder field',
];
const CANDIDATES = 220;
const P = T.planet;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** How hard it is to land around (x, z): average slope near the pad plus a penalty for rough surroundings. */
function roughness(field: HeightField, x: number, z: number): number {
  let sum = field.slopeDeg(x, z) * 2, n = 2;
  for (const r of [12, 30]) {
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      sum += field.slopeDeg(x + Math.cos(ang) * r, z + Math.sin(ang) * r);
      n++;
    }
  }
  return sum / n;
}

export function chooseLandingAreas(field: HeightField, seed: number, type: PlanetType, excluded?: (x: number, z: number) => boolean): LandingArea[] {
  const rand = mulberry32(Math.floor(hash3(seed, 17, 3) * 4294967296));
  const [lo, hi] = type.landingAreas;
  const count = lo + Math.floor(rand() * (hi - lo + 1));
  const { min, max } = field.minMax();
  const span = Math.max(1e-6, max - min);
  const usable = field.size - 2 * P.edgeMargin;

  const candidates = Array.from({ length: CANDIDATES }, () => {
    const x = P.edgeMargin + rand() * usable, z = P.edgeMargin + rand() * usable;
    const elevation = (field.height(x, z) - min) / span;
    // Windy worlds are harder to land on high ground.
    const score = roughness(field, x, z) + elevation * type.wind * 4;
    return { x, z, score, bad: excluded ? excluded(x, z) : false };
  });

  // Allowed ground first; forbidden ground only if there is not enough allowed ground.
  const good = candidates.filter((c) => !c.bad);
  const pool = [...good, ...candidates.filter((c) => c.bad)];
  const flattest = (good.length ? good : pool).reduce((a, b) => (b.score < a.score ? b : a));
  const chosen = [flattest];
  for (const c of pool) {
    if (chosen.length >= count) break;
    if (chosen.every((o) => Math.hypot(o.x - c.x, o.z - c.z) >= P.padSpacing)) chosen.push(c);
  }

  const names = [...NAMES];
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [names[i], names[j]] = [names[j], names[i]];
  }

  const byScore = [...chosen].sort((a, b) => a.score - b.score);
  return chosen.map((c, idx) => {
    const rank = byScore.indexOf(c);
    const difficulty = (chosen.length === 1 ? 0 : Math.round((rank / (chosen.length - 1)) * 3)) as Difficulty;
    const radius = type.padRadius[1] + (type.padRadius[0] - type.padRadius[1]) * (difficulty / 3);
    return {
      id: `la-${idx}`,
      name: names[idx % names.length],
      x: Math.round(c.x * 10) / 10,
      z: Math.round(c.z * 10) / 10,
      y: Math.round(field.height(c.x, c.z) * HEIGHT_STEPS_PER_METRE) / HEIGHT_STEPS_PER_METRE,
      radius: Math.round(radius * 10) / 10,
      difficulty,
    };
  });
}

/** Flattens each pad to its height and blends it smoothly into the terrain around it. */
export function flattenPads(field: HeightField, areas: LandingArea[]): void {
  for (const a of areas) {
    const reach = a.radius + P.padBlend;
    const i0 = Math.max(0, Math.floor((a.x - reach) / field.spacing)), i1 = Math.min(field.n - 1, Math.ceil((a.x + reach) / field.spacing));
    const k0 = Math.max(0, Math.floor((a.z - reach) / field.spacing)), k1 = Math.min(field.n - 1, Math.ceil((a.z + reach) / field.spacing));
    for (let k = k0; k <= k1; k++)
      for (let i = i0; i <= i1; i++) {
        const d = Math.hypot(i * field.spacing - a.x, k * field.spacing - a.z);
        if (d > reach) continue;
        const t = d <= a.radius ? 0 : smooth((d - a.radius) / P.padBlend);
        field.setHeight(i, k, a.y + (field.get(i, k) - a.y) * t);
      }
  }
}
