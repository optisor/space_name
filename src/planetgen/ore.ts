import { hash3, mulberry32 } from '../core/random';
import type { PlanetType } from '../data/planetTypes';
import type { Tier } from '../data/resources';
import { TUNING as T } from '../data/tuning';
import type { HeightField } from './heightField';
import type { LandingArea } from './landing';

/** One buried ore lump. `resource` indexes the planet type's resource list. */
export interface OreRecord {
  x: number;
  y: number;
  z: number;
  resource: number;
  tier: Tier;
  units: number;
}

const O = T.ore;
const P = T.planet;
const cm = (v: number) => Math.round(v * 100) / 100;

export function placeOre(field: HeightField, areas: LandingArea[], seed: number, type: PlanetType): OreRecord[] {
  const rand = mulberry32(Math.floor(hash3(seed, 29, 5) * 4294967296));
  const between = (a: number, b: number) => a + rand() * (b - a);
  const count = Math.round(type.orePerKm2 * (field.size / 1000) ** 2);
  const easy = areas.find((a) => a.difficulty === 0) ?? areas[0];
  const { min, max } = field.minMax();
  const span = Math.max(1e-6, max - min);
  const clear = (x: number, z: number) => areas.every((a) => Math.hypot(x - a.x, z - a.z) >= a.radius + P.padOreClearance);

  const spots: { x: number; z: number; score: number }[] = [];
  while (spots.length < count) {
    const x = rand() * field.size, z = rand() * field.size;
    if (!clear(x, z)) continue;
    const dist = easy ? Math.min(1, Math.hypot(x - easy.x, z - easy.z) / (field.size * 0.5)) : 0;
    const high = (field.height(x, z) - min) / span;
    spots.push({ x, z, score: dist * 0.55 + high * 0.3 + rand() * 0.25 });
  }
  const rare = Math.round(count * O.rareShare), uncommon = Math.round(count * O.uncommonShare);
  const order = spots.map((_, i) => i).sort((a, b) => spots[b].score - spots[a].score);
  const tiers = new Array<Tier>(count).fill(0);
  order.forEach((idx, rank) => (tiers[idx] = rank < rare ? 2 : rank < rare + uncommon ? 1 : 0));

  return spots.map((s, i) => {
    const tier = tiers[i];
    const [d0, d1] = O.depth[tier];
    const [u0, u1] = O.units[tier];
    return {
      x: cm(s.x),
      y: cm(field.height(s.x, s.z) - between(d0, d1)),
      z: cm(s.z),
      resource: tier,
      tier,
      units: u0 + Math.floor(rand() * (u1 - u0 + 1)),
    };
  });
}

/** Surface pebbles hinting at a lump, recreated from its index so they never need storing. */
export function pebblesFor(index: number, o: OreRecord, field: HeightField, seed: number): { x: number; y: number; z: number }[] {
  const rand = mulberry32(Math.floor(hash3(index, seed, 77) * 4294967296));
  return Array.from({ length: O.pebbles[o.tier] }, () => {
    const a = rand() * Math.PI * 2, r = 0.6 + rand() * 1.9;
    const x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r;
    return { x, y: field.height(x, z), z };
  });
}
