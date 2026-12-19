import type { PlanetTypeId } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import { MATERIALS } from '../geology/materials';
import { health } from '../voxel/damage';
import { chargeKeeps, type ToolId } from '../voxel/tools';
import type { Pickup } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { KIND, NONE, WORLD_ROCK, materialOf, oreOf } from './kinds';
import { KIND_AT, STRIDE, X, Y, Z, reachOf, topOf, volumeOf } from './shape';

const D = T.decor;
/** Blocks of probe alloy a broken wreck gives, whatever its volume (design, 5). */
const WRECK_BLOCKS = 2;
export const CRUMBLED = 'Too small to keep: it crumbled';
export const VENT_BROKEN = 'The vent is broken: its gas stops until it crusts over again, in about a day';

/** What a broken group gives (surface decor design, 5). */
export interface Yield { blocks: { material: number; n: number }[]; ore: { slot: number; tonnes: number } | null }

/** Per member its volume rounded in blocks of its material, maxBlocks in all (one at least for the group); one ore lump of the group's volume. */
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
  // A broken group always leaves a block, of its first member's material (when it has one).
  if (total === 0) {
    for (let o = 0; o < members.length; o += STRIDE) {
      const m = materialOf(members[o + KIND_AT], typeId);
      if (m !== NONE) { blocks.push({ material: m, n: 1 }); break; }
    }
  }
  const ore = members.length ? oreOf(members[KIND_AT], palette) : null, tonnes = ore ? vol * ore.perM3 : 0;
  return { blocks, ore: ore && tonnes >= D.smallOre ? { slot: ore.slot, tonnes } : null };
}

/** Its blocks (at least one, bar a group of no material) times the health of a block of its hardest material. */
export function groupHealth(members: Float32Array, typeId: PlanetTypeId): number {
  let hard = 1;
  for (let o = 0; o < members.length; o += STRIDE) {
    const m = materialOf(members[o + KIND_AT], typeId);
    if (m !== NONE) hard = Math.max(hard, MATERIALS[m].hardness);
  }
  const n = groupYield(members, typeId, []).blocks.reduce((s, b) => s + b.n, 0);
  return (n > 0 ? n : 0.5) * health(hard, false);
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

/**
 * n spots spread over 60% of the group's lead footprint, at half the group's height: its lumps pop out of where it
 * stood, as a dug block's drops do (procedural decor design, 5).
 */
export function lumpSpots(members: Float32Array, n: number): Vec3[] {
  let top = members[Y];
  for (let o = 0; o < members.length; o += STRIDE) top = Math.max(top, topOf(members, o));
  const r = 0.6 * reachOf(members, 0), y = members[Y] + (top - members[Y]) / 2, out: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, d = r * Math.sqrt((i + 0.5) / Math.max(1, n));
    out.push({ x: members[X] + Math.cos(a) * d, y, z: members[Z] + Math.sin(a) * d });
  }
  return out;
}

/**
 * What a group broken by a tool drops (procedural decor design, 5), as the tool's blocks do: every lump for the laser,
 * the borer and the vehicle; a charge keeps each lump by the blast's own hash (chargeDropShare of them are lost).
 */
export function decorPickups(tool: ToolId, members: Float32Array, typeId: PlanetTypeId, palette: readonly string[]): Pickup[] {
  const all = yieldPickups(groupYield(members, typeId, palette), members, typeId);
  if (tool !== 'charge' || !members.length) return all;
  const x = Math.floor(members[X]), y = Math.floor(members[Y]), z = Math.floor(members[Z]);
  return all.filter((_, i) => chargeKeeps(x, y + i, z));
}
