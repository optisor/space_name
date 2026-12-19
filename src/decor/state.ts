import { TUNING as T } from '../data/tuning';
import { WRECK_BASE } from './scatter';

/**
 * The saved changes of a planet's decor (surface decor design, 11; procedural decor design, 7). `moved` is flat: id, x,
 * z, qx, qy, qz, qw. `regrow` is flat: id, the clock when it broke, x, z (broken vents growing back). `clock` is the
 * seconds spent on the planet. A record without `regrow` or `clock` has none growing back and the clock at 0.
 */
export interface DecorJSON { v: 1; gen: number; gone: number[]; searched: number[]; moved: number[]; regrow?: number[]; clock?: number }
/** Where a rolled piece came to rest: its middle, and its turn as a unit quaternion. */
export interface Moved { x: number; z: number; q: [number, number, number, number] }
/** A broken vent growing back: the decor clock when it broke, and its middle. */
export interface Regrow { at: number; x: number; z: number }

/** A map of broken vents that keeps a flat list of their spots, so a tap asks without making an iterator. */
class RegrowMap extends Map<number, Regrow> {
  version = 0;
  override set(k: number, v: Regrow): this { this.version++; return super.set(k, v); }
  override delete(k: number): boolean { this.version++; return super.delete(k); }
  override clear(): void { this.version++; super.clear(); }
}

const bad = () => new Error('Decor record is corrupt');
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

export class DecorState {
  /** Broken groups, by their first piece's id. */
  readonly gone = new Set<number>();
  readonly searched = new Set<number>();
  readonly moved = new Map<number, Moved>();
  /** Broken vents growing back, by id (procedural decor design, 6). */
  readonly regrow = new RegrowMap();
  private spots: number[] = [];
  private spotsAt = -1;
  /** Seconds spent on the planet. */
  clock = 0;
  /** Counts changes, so the owner knows when to save. */
  revision = 0;

  toJSON(): DecorJSON {
    const moved: number[] = [], regrow: number[] = [];
    for (const [id, m] of this.moved) moved.push(id, m.x, m.z, ...m.q);
    for (const [id, r] of this.regrow) regrow.push(id, r.at, r.x, r.z);
    return { v: 1, gen: T.decor.gen, gone: [...this.gone], searched: [...this.searched], moved, regrow, clock: this.clock };
  }

  /** Whether a broken vent, not yet grown back, had its middle within r of (x, z): a vent tap there has no gas. */
  ventStopped(x: number, z: number, r: number): boolean {
    if (!this.regrow.size) return false;
    if (this.spotsAt !== this.regrow.version) {
      this.spots = [];
      for (const v of this.regrow.values()) this.spots.push(v.x, v.z);
      this.spotsAt = this.regrow.version;
    }
    const a = this.spots;
    for (let i = 0; i < a.length; i += 2) if (Math.hypot(a[i] - x, a[i + 1] - z) <= r) return true;
    return false;
  }

  /**
   * Checks a saved record. One of another scatter version keeps only its wrecks' changes (searched, broken) and the
   * clock: wrecks are placed apart from the scatter, so their ids still hold; every other piece is new again.
   */
  static fromJSON(j: unknown): DecorState {
    const o = j as Partial<DecorJSON> | null;
    if (!o || typeof o !== 'object' || o.v !== 1 || !Number.isInteger(o.gen)) throw bad();
    if (!Array.isArray(o.gone) || !Array.isArray(o.searched) || !Array.isArray(o.moved) || o.moved.length % 7 !== 0) throw bad();
    if (o.regrow !== undefined && (!Array.isArray(o.regrow) || o.regrow.length % 4 !== 0)) throw bad();
    if (o.clock !== undefined && (!finite(o.clock) || o.clock < 0)) throw bad();
    const s = new DecorState(), same = o.gen === T.decor.gen;
    s.clock = o.clock ?? 0;
    for (const id of o.gone) {
      if (!isId(id)) throw bad();
      if (same || id >= WRECK_BASE) s.gone.add(id);
    }
    for (const id of o.searched) {
      if (!isId(id)) throw bad();
      if (same || id >= WRECK_BASE) s.searched.add(id);
    }
    if (!same) return s;
    for (let i = 0; i < o.moved.length; i += 7) {
      const v = o.moved.slice(i, i + 7);
      if (!isId(v[0]) || !v.slice(1).every(finite)) throw bad();
      s.moved.set(v[0], { x: v[1], z: v[2], q: [v[3], v[4], v[5], v[6]] });
    }
    const rg = o.regrow ?? [];
    for (let i = 0; i < rg.length; i += 4) {
      const v = rg.slice(i, i + 4);
      if (!isId(v[0]) || !v.slice(1).every(finite)) throw bad();
      // A break time past the clock (a corrupt record) is clamped, so a tap cannot stay stopped for ever.
      s.regrow.set(v[0], { at: Math.min(v[1], s.clock), x: v[2], z: v[3] });
    }
    return s;
  }
}
