import type { PlanetTypeId } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import { MATERIALS } from '../geology/materials';
import { health } from '../voxel/damage';
import type { Pickup } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { KIND, KINDS, NONE, WORLD_ROCK, materialOf, oreOf } from './kinds';
import { KIND_AT, STRIDE, X, Y, Z, reachOf, volumeOf } from './shape';

const D = T.decor;
/** Blocks of probe alloy a broken wreck gives, whatever its volume (design, 5). */
const WRECK_BLOCKS = 2;
export const CRUMBLED = 'Too small to keep: it crumbled';

/** What a broken group gives (surface decor design, 5). */
export interface Yield { blocks: { material: number; n: number }[]; ore: { slot: number; tonnes: number } | null }

/** Per member its volume rounded in blocks of its material, maxBlocks in all; one ore lump of the group's volume. */
export function groupYield(members: Float32Array, typeId: PlanetTypeId, palette: readonly string[]): Yield {
  const blocks: Yield['blocks'] = [];
  let total = 0, vol = 0;
  for (let o = 0; o < members.length; o += STRIDE) {
    const v = volumeOf(members, o), m = materialOf(members[o + KIND_AT], typeId);
    vol += v;
    const n = m === NONE ? 0 : Math.min(members[o + KIND_AT] === KIND.wreck ? WRECK_BLOCKS : Math.round(v), D.maxBlocks - total);
    if (n <= 0) continue;
    total += n;
    const b = blocks.find((x) => x.material === m);
    if (b) b.n += n;
    else blocks.push({ material: m, n });
  }
  const ore = members.length ? oreOf(members[KIND_AT], palette) : null, tonnes = ore ? vol * ore.perM3 : 0;
  return { blocks, ore: ore && tonnes >= D.smallOre ? { slot: ore.slot, tonnes } : null };
}

/** Its blocks (at least half of one) times the health of a block of its hardest material. */
export function groupHealth(members: Float32Array, typeId: PlanetTypeId): number {
  let hard = 1;
  for (let o = 0; o < members.length; o += STRIDE) {
    const m = materialOf(members[o + KIND_AT], typeId);
    if (m !== NONE) hard = Math.max(hard, MATERIALS[m].hardness);
  }
  const n = groupYield(members, typeId, []).blocks.reduce((s, b) => s + b.n, 0);
  return (n > 0 ? n : 0.5) * health(hard, false);
}

/** Why a laser of `tier` can't break a kind, or null. */
export function tierRefusal(kind: number, tier: number): string | null {
  const k = KINDS[kind];
  if (!k.breaks) return 'A gas vent: tap it with a vent tap';
  return tier < k.minTier ? `Too hard for Laser ${tier}: it takes Laser ${k.minTier} or better` : null;
}

/** The drops of a yield: its blocks, then its ore lump (coloured as the group's rock). */
export function yieldPickups(y: Yield, members: Float32Array, typeId: PlanetTypeId): Pickup[] {
  const out: Pickup[] = [];
  for (const b of y.blocks) for (let i = 0; i < b.n; i++) out.push({ kind: 'block', material: b.material, slot: 0, tonnes: 0 });
  if (y.ore) {
    const m = materialOf(members[KIND_AT], typeId);
    out.push({ kind: 'ore', material: m === NONE ? WORLD_ROCK[typeId] : m, slot: y.ore.slot, tonnes: y.ore.tonnes });
  }
  return out;
}

/** n spots in a ring just outside the group's lead footprint, half a metre over its ground. */
export function lumpSpots(members: Float32Array, n: number): Vec3[] {
  const r = reachOf(members, 0) + 0.4, out: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI * 2) / Math.max(1, n);
    out.push({ x: members[X] + Math.cos(a) * r, y: members[Y] + 0.5, z: members[Z] + Math.sin(a) * r });
  }
  return out;
}
