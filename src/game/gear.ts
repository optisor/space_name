import { TUNING as T } from '../data/tuning';
import { tierDamage } from '../voxel/damage';

export interface Pack { id: number; charge: number } // 0 to 1

const EPS = 1e-9;

/**
 * The laser's battery packs, wherever they are (an item refers to its pack by id), and the ship's power reserve (gear
 * design, 8). Where tools are carried is the Equipment's business (equipment design, 9).
 */
export class Gear {
  packs: Pack[] = [];
  reserveKWh: number = T.gear.reserveKWh;

  /** A new pack, full unless told; its id. */
  newPack(charge = 1): number {
    const id = this.packs.reduce((m, p) => Math.max(m, p.id), 0) + 1;
    this.packs.push({ id, charge });
    return id;
  }

  private pack(id: number | null | undefined): Pack | undefined {
    return id == null ? undefined : this.packs.find((p) => p.id === id);
  }

  /** A pack's charge, 0 to 1; 0 for no pack. */
  chargeOf(id: number | null | undefined): number {
    return this.pack(id)?.charge ?? 0;
  }

  /** Firing for dt seconds at a tool tier from pack `id`; false when it is empty (or missing). */
  drain(id: number | null | undefined, dt: number, tier: number): boolean {
    const p = this.pack(id);
    if (!p || p.charge <= EPS) return false;
    const rate = tierDamage(tier) / tierDamage(1) / T.gear.packSeconds;
    p.charge = Math.max(0, p.charge - rate * dt);
    return true;
  }

  /** Aboard: the packs aboard (on the crew member and in the locker) below full charge from the reserve. */
  charge(dt: number, aboard: ReadonlySet<number>): void {
    for (const p of this.packs) {
      if (!aboard.has(p.id) || p.charge >= 1 || this.reserveKWh <= 0) continue;
      const d = Math.min(dt / T.gear.chargeSeconds, 1 - p.charge, this.reserveKWh / T.gear.packKWh);
      p.charge = Math.min(1, p.charge + d); // a rounding overshoot must never make a saved record unreadable
      this.reserveKWh = Math.max(0, this.reserveKWh - d * T.gear.packKWh);
    }
  }

  /** Solar panels refill the reserve while landed. */
  solar(dt: number): void {
    this.reserveKWh = Math.min(T.gear.reserveKWh, this.reserveKWh + (T.gear.solarKW * dt) / 3600);
  }

  toJSON(): { packs: Pack[]; reserveKWh: number } {
    return { packs: this.packs.map((p) => ({ ...p })), reserveKWh: this.reserveKWh };
  }

  /** Strict: throws 'Gear is corrupt' on anything a save of this class could not have written. */
  static fromJSON(j: unknown): Gear {
    const bad = (): never => {
      throw new Error('Gear is corrupt');
    };
    const o = j as { packs?: unknown; reserveKWh?: unknown } | null;
    if (!o || typeof o !== 'object' || !Array.isArray(o.packs)) return bad();
    const g = new Gear();
    const ids = new Set<number>();
    g.packs = (o.packs as unknown[]).map((p) => {
      const q = p as { id?: unknown; charge?: unknown } | null;
      if (!q || !Number.isInteger(q.id) || (q.id as number) < 0 || ids.has(q.id as number)) return bad();
      if (typeof q.charge !== 'number' || !(q.charge >= 0 && q.charge <= 1)) return bad();
      ids.add(q.id as number);
      return { id: q.id as number, charge: q.charge };
    });
    if (typeof o.reserveKWh !== 'number' || !(o.reserveKWh >= 0 && o.reserveKWh <= T.gear.reserveKWh)) bad();
    g.reserveKWh = o.reserveKWh as number;
    return g;
  }
}
