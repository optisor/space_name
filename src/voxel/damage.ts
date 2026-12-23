import { TUNING as T } from '../data/tuning';
import { blockKey, type BlockPos } from './blocks';

/** Damage points per second a laser, borer or vehicle of a tier deals (block-digging design, section 4). */
export const tierDamage = (tier: number): number => T.blockDig.tierDamage[Math.max(1, Math.min(T.tools.tiers, Math.round(tier)))];

/**
 * A block's health: breakTime[hardness] × tierDamage[hardness], so a tool of its own tier breaks it in breakTime;
 * fracturedSpeedup times that on fractured rock. 0 when there is no block (hardness 0).
 */
export function health(hardness: number, fractured: boolean): number {
  if (hardness <= 0) return 0;
  const b = T.blockDig;
  return b.breakTime[hardness] * b.tierDamage[hardness] * (fractured ? b.fracturedSpeedup : 1);
}

/** What a charge blast deals to every block in its sphere: the unfractured health of its own tier's hardness. */
export const chargeDamage = (tier: number): number => health(tier, false);

/** Whether damage has reached health; a hair of slack, so time steps that add up to the health break the block. */
export const brokenBy = (damage: number, hp: number): boolean => damage >= hp * (1 - 1e-9);

/** Crack stage shown on a block: ceil(crackStages × damage / health), 0 when undamaged. */
export function crackStage(damage: number, hp: number): number {
  if (!(damage > 0) || !(hp > 0)) return 0;
  const n = T.blockDig.crackStages;
  return Math.min(n, Math.ceil((n * damage) / hp));
}

/**
 * Damage per block of one planet (block-digging design, section 4): it adds up across tools and is kept until the
 * block breaks or a block is placed there. `revision` counts changes, so the viewer knows when to save.
 */
export class BlockDamage {
  private readonly m = new Map<string, number>();
  revision = 0;

  get size(): number {
    return this.m.size;
  }

  get(p: BlockPos): number {
    return this.m.get(blockKey(p)) ?? 0;
  }

  /** Adds damage to a block, holding it at `cap` at most; returns the block's damage now. */
  add(p: BlockPos, amount: number, cap = Infinity): number {
    const k = blockKey(p), was = this.m.get(k) ?? 0, now = Math.min(cap, was + amount);
    if (now !== was) {
      this.m.set(k, now);
      this.revision++;
    }
    return now;
  }

  /** Forgets a block's damage; true when it had some. */
  clear(p: BlockPos): boolean {
    if (!this.m.delete(blockKey(p))) return false;
    this.revision++;
    return true;
  }

  /** Takes over another's damage; a block both have keeps the greater. */
  join(from: BlockDamage): void {
    for (const [k, d] of from.m) this.m.set(k, Math.max(d, this.m.get(k) ?? 0));
    this.revision++;
  }

  /** JSON in UTF-8: the generator version the damage belongs to, and [x, y, z, damage] per block. */
  encode(version: number): Uint8Array {
    // Hundredths of a point are plenty, and keep float noise out of the saved record.
    const blocks = [...this.m].map(([k, d]) => [...k.split(',').map(Number), Math.round(d * 100) / 100]);
    return new TextEncoder().encode(JSON.stringify({ v: 1, version, blocks }));
  }

  /** Reads saved damage; damage saved under another generator version is dropped (empty). Throws when corrupt. */
  static decode(bytes: Uint8Array, version: number): BlockDamage {
    const bad = () => new Error('Block damage is corrupt');
    let j: { v?: unknown; version?: unknown; blocks?: unknown };
    try {
      j = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw bad();
    }
    if (!j || j.v !== 1 || typeof j.version !== 'number' || !Array.isArray(j.blocks)) throw bad();
    const out = new BlockDamage();
    if (j.version !== version) return out;
    for (const e of j.blocks) {
      if (!Array.isArray(e) || e.length !== 4 || !e.slice(0, 3).every(Number.isInteger)) throw bad();
      if (typeof e[3] !== 'number' || !Number.isFinite(e[3]) || e[3] < 0) throw bad();
      if (e[3] > 0) out.m.set(blockKey({ x: e[0], y: e[1], z: e[2] }), e[3]);
    }
    return out;
  }
}
