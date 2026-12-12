import { TUNING as T } from '../data/tuning';
import { tierDamage } from '../voxel/damage';
import type { GearKind } from './mass';

export interface Pack { id: number; charge: number } // 0 to 1

const EPS = 1e-9;

/**
 * Owned equipment, the laser's battery packs and the ship's power reserve (gear design, sections 7 and 8).
 * `lasers`, `charges` and `packs` are everything owned; the carried fields say what is on you rather than in the lander.
 */
export class Gear {
  lasers = 0;
  charges = 0;
  packs: Pack[] = [];
  slots: (GearKind | null)[] = Array.from({ length: T.gear.toolSlots }, () => null);
  carriedPacks: number[] = [];
  carriedCharges = 0;
  loaded: number | null = null;
  reserveKWh: number = T.gear.reserveKWh;

  static start(): Gear {
    const g = new Gear();
    const s = T.gear.start;
    g.lasers = s.lasers;
    g.charges = s.charges;
    g.packs = Array.from({ length: s.packs }, (_, i) => ({ id: i + 1, charge: 1 }));
    g.slots[0] = 'laser';
    g.slots[1] = 'charge';
    g.loaded = g.packs[0]?.id ?? null;
    g.carriedPacks = g.packs.slice(1, 1 + s.carriedPacks).map((p) => p.id);
    g.carriedCharges = Math.min(s.carriedCharges, g.charges);
    return g;
  }

  private pack(id: number | null): Pack | undefined {
    return id === null ? undefined : this.packs.find((p) => p.id === id);
  }

  /** Mass on you: lasers in slots, the loaded pack, spare packs and carried charges. */
  carriedKg(): number {
    const t = T.gear;
    let lasers = 0;
    for (const s of this.slots) if (s === 'laser') lasers++;
    const packs = this.carriedPacks.length + (this.loaded !== null ? 1 : 0);
    return lasers * t.laserKg + packs * t.packKg + this.carriedCharges * t.chargeKg;
  }

  /** The loaded pack's charge, 0 to 1; 0 when none is loaded. */
  loadedCharge(): number {
    return this.pack(this.loaded)?.charge ?? 0;
  }

  /** Whether swap() would load a spare: a carried pack holds more charge than the loaded one. */
  canSwap(): boolean {
    const cur = this.pack(this.loaded)?.charge ?? -1;
    for (const id of this.carriedPacks) if ((this.pack(id)?.charge ?? -1) > cur) return true;
    return false;
  }

  /** Firing for dt seconds at a tool tier; false when the loaded pack is already empty (or none is loaded). */
  drain(dt: number, tier: number): boolean {
    const p = this.pack(this.loaded);
    if (!p || p.charge <= EPS) return false;
    const rate = tierDamage(tier) / tierDamage(1) / T.gear.packSeconds;
    p.charge = Math.max(0, p.charge - rate * dt);
    return true;
  }

  /** Moves the fullest spare pack into the laser; the spent one becomes a spare. Null when there is no spare. */
  swap(): number | null {
    let best = -1;
    for (let i = 0; i < this.carriedPacks.length; i++) {
      const c = this.pack(this.carriedPacks[i])?.charge ?? -1;
      if (best < 0 || c > (this.pack(this.carriedPacks[best])?.charge ?? -1)) best = i;
    }
    if (best < 0) return null;
    const cur = this.pack(this.loaded)?.charge ?? -1;
    if ((this.pack(this.carriedPacks[best])?.charge ?? -1) <= cur) return null;
    const id = this.carriedPacks[best];
    if (this.loaded !== null) this.carriedPacks[best] = this.loaded;
    else this.carriedPacks.splice(best, 1);
    this.loaded = id;
    return id;
  }

  /** Aboard: every pack below full charges at 1/chargeSeconds, drawing packKWh per full charge from the reserve. */
  charge(dt: number): void {
    for (const p of this.packs) {
      if (p.charge >= 1 || this.reserveKWh <= 0) continue;
      const d = Math.min(dt / T.gear.chargeSeconds, 1 - p.charge, this.reserveKWh / T.gear.packKWh);
      p.charge = Math.min(1, p.charge + d); // a rounding overshoot must never make a saved record unreadable
      this.reserveKWh = Math.max(0, this.reserveKWh - d * T.gear.packKWh);
    }
  }

  /** Solar panels refill the reserve while landed. */
  solar(dt: number): void {
    this.reserveKWh = Math.min(T.gear.reserveKWh, this.reserveKWh + (T.gear.solarKW * dt) / 3600);
  }

  /** Aboard only. A laser or charges go in a slot only while owned laser or charge slots stay within what is owned. */
  setSlot(i: number, g: GearKind | null): void {
    if (i < 0 || i >= this.slots.length) return;
    if (g === 'pack') return;
    if (g === 'laser') {
      const others = this.slots.filter((s, j) => j !== i && s === 'laser').length;
      if (others >= this.lasers) return;
    }
    if (g === 'charge' && this.charges <= 0) return;
    this.slots[i] = g;
  }

  /** Aboard only: how many spare packs and charges to take, clamped to what is owned. */
  setSpares(packs: number, charges: number): void {
    const free = this.packs.filter((p) => p.id !== this.loaded);
    const n = Math.max(0, Math.min(free.length, Math.floor(packs)));
    const keep = this.carriedPacks.filter((id) => free.some((p) => p.id === id)).slice(0, n);
    for (const p of free) {
      if (keep.length >= n) break;
      if (!keep.includes(p.id)) keep.push(p.id);
    }
    this.carriedPacks = keep;
    this.carriedCharges = Math.max(0, Math.min(this.charges, Math.floor(charges)));
  }

  /** Spends one carried charge. */
  useCharge(): boolean {
    if (this.carriedCharges <= 0) return false;
    this.carriedCharges--;
    this.charges = Math.max(0, this.charges - 1);
    return true;
  }

  toJSON(): unknown {
    return {
      lasers: this.lasers,
      charges: this.charges,
      packs: this.packs.map((p) => ({ ...p })),
      slots: [...this.slots],
      carriedPacks: [...this.carriedPacks],
      carriedCharges: this.carriedCharges,
      loaded: this.loaded,
      reserveKWh: this.reserveKWh,
    };
  }

  /** Strict: throws on anything a save of this class could not have written. */
  static fromJSON(j: unknown): Gear {
    const bad = (): never => {
      throw new Error('Gear is corrupt');
    };
    if (!j || typeof j !== 'object') return bad();
    const o = j as Record<string, unknown>;
    const count = (v: unknown): number => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : bad());
    const g = new Gear();
    g.lasers = count(o.lasers);
    g.charges = count(o.charges);
    if (!Array.isArray(o.packs)) bad();
    const ids = new Set<number>();
    g.packs = (o.packs as unknown[]).map((p) => {
      const q = p as Pack | null;
      if (!q || typeof q !== 'object') return bad();
      const id = count(q.id);
      if (ids.has(id)) bad();
      ids.add(id);
      if (typeof q.charge !== 'number' || !(q.charge >= 0 && q.charge <= 1)) bad();
      return { id, charge: q.charge };
    });
    if (!Array.isArray(o.slots) || o.slots.length !== T.gear.toolSlots) bad();
    g.slots = (o.slots as unknown[]).map((s) => (s === null || s === 'laser' || s === 'charge' ? s : bad())) as (GearKind | null)[];
    if (g.slots.filter((s) => s === 'laser').length > g.lasers) bad();
    if (g.slots.includes('charge') && g.charges <= 0) bad();
    if (o.loaded === null) g.loaded = null;
    else g.loaded = ids.has(count(o.loaded)) ? (o.loaded as number) : bad();
    if (!Array.isArray(o.carriedPacks)) bad();
    const seen = new Set<number>();
    g.carriedPacks = (o.carriedPacks as unknown[]).map((v) => {
      const id = count(v);
      if (!ids.has(id) || id === g.loaded || seen.has(id)) bad();
      seen.add(id);
      return id;
    });
    g.carriedCharges = count(o.carriedCharges);
    if (g.carriedCharges > g.charges) bad();
    if (typeof o.reserveKWh !== 'number' || !(o.reserveKWh >= 0 && o.reserveKWh <= T.gear.reserveKWh)) bad();
    g.reserveKWh = o.reserveKWh as number;
    return g;
  }
}
