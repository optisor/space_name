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
    if (g.packs[1]) g.carriedPacks = [g.packs[1].id];
    g.carriedCharges = Math.min(5, g.charges);
    return g;
  }

  private pack(id: number | null): Pack | undefined {
    return id === null ? undefined : this.packs.find((p) => p.id === id);
  }

  /** Mass on you: lasers in slots, the loaded pack, spare packs and carried charges. */
  carriedKg(): number {
    const t = T.gear;
    const lasers = this.slots.filter((s) => s === 'laser').length;
    const packs = this.carriedPacks.length + (this.loaded !== null ? 1 : 0);
    return lasers * t.laserKg + packs * t.packKg + this.carriedCharges * t.chargeKg;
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
      p.charge += d;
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

  static fromJSON(j: unknown): Gear {
    const g = Gear.start();
    if (!j || typeof j !== 'object') return g;
    const o = j as Record<string, unknown>;
    const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
    g.lasers = num(o.lasers, g.lasers);
    g.charges = num(o.charges, g.charges);
    if (Array.isArray(o.packs)) {
      g.packs = o.packs
        .filter((p): p is Pack => !!p && typeof p.id === 'number')
        .map((p) => ({ id: p.id, charge: Math.max(0, Math.min(1, num(p.charge, 1))) }));
    }
    const ids = new Set(g.packs.map((p) => p.id));
    if (Array.isArray(o.slots)) {
      g.slots = Array.from({ length: T.gear.toolSlots }, (_, i) => {
        const s = (o.slots as unknown[])[i];
        return s === 'laser' || s === 'charge' ? s : null;
      });
    }
    g.loaded = typeof o.loaded === 'number' && ids.has(o.loaded) ? o.loaded : null;
    g.carriedPacks = Array.isArray(o.carriedPacks)
      ? (o.carriedPacks as unknown[]).filter((id): id is number => typeof id === 'number' && ids.has(id) && id !== g.loaded)
      : [];
    g.carriedCharges = Math.max(0, Math.min(g.charges, num(o.carriedCharges, 0)));
    g.reserveKWh = Math.max(0, Math.min(T.gear.reserveKWh, num(o.reserveKWh, T.gear.reserveKWh)));
    return g;
  }
}
