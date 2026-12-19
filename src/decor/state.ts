import { TUNING as T } from '../data/tuning';
import { WRECK_BASE } from './scatter';

/** The saved changes of a planet's decor (surface decor design, 11). `moved` is flat: id, x, z, qx, qy, qz, qw. */
export interface DecorJSON { v: 1; gen: number; gone: number[]; searched: number[]; moved: number[] }
/** Where a rolled piece came to rest: its middle, and its turn as a unit quaternion. */
export interface Moved { x: number; z: number; q: [number, number, number, number] }

const bad = () => new Error('Decor record is corrupt');
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

export class DecorState {
  /** Broken groups, by their first piece's id. */
  readonly gone = new Set<number>();
  readonly searched = new Set<number>();
  readonly moved = new Map<number, Moved>();
  /** Counts changes, so the owner knows when to save. */
  revision = 0;

  toJSON(): DecorJSON {
    const moved: number[] = [];
    for (const [id, m] of this.moved) moved.push(id, m.x, m.z, ...m.q);
    return { v: 1, gen: T.decor.gen, gone: [...this.gone], searched: [...this.searched], moved };
  }

  /**
   * Checks a saved record. One of another scatter version keeps only its wrecks' changes (searched, broken): wrecks are
   * placed apart from the scatter, so their ids still hold; every other piece is new again.
   */
  static fromJSON(j: unknown): DecorState {
    const o = j as Partial<DecorJSON> | null;
    if (!o || typeof o !== 'object' || o.v !== 1 || !Number.isInteger(o.gen)) throw bad();
    if (!Array.isArray(o.gone) || !Array.isArray(o.searched) || !Array.isArray(o.moved) || o.moved.length % 7 !== 0) throw bad();
    const s = new DecorState(), same = o.gen === T.decor.gen;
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
      if (!isId(v[0]) || !v.slice(1).every((n) => typeof n === 'number' && Number.isFinite(n))) throw bad();
      s.moved.set(v[0], { x: v[1], z: v[2], q: [v[3], v[4], v[5], v[6]] });
    }
    return s;
  }
}
