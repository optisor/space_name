import type { PlaceSource } from '../voxel/inventory';
import type { GearKind, ItemKind } from './mass';

/** Items of one kind and their total mass. For ore, `kg` is the sum of the lumps and `count` their number. */
export interface Stack {
  item: ItemKind;
  count: number;
  kg: number;
  /** Kept back when unloading into the lander. */
  keep: boolean;
}

const same = (a: ItemKind, b: ItemKind): boolean => {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'block') return a.material === (b as typeof a).material;
  if (a.kind === 'ore') return a.slot === (b as typeof a).slot;
  return a.gear === (b as typeof a).gear;
};

const bad = () => new Error('Cargo is corrupt');
const EPS = 1e-9;

/** A mass-limited list of items: the backpack, the mule's bed, the lander hold, a body's backpack. */
export class Cargo implements PlaceSource {
  readonly stacks: Stack[] = [];

  constructor(readonly limitKg: number) {}

  kg(): number {
    return this.stacks.reduce((n, s) => n + s.kg, 0);
  }

  free(): number {
    return Math.max(0, this.limitKg - this.kg());
  }

  empty(): boolean {
    return this.stacks.length === 0;
  }

  canAdd(_item: ItemKind, kg: number): boolean {
    return this.kg() + kg <= this.limitKg + EPS;
  }

  /** Adds one item of mass `kg`, merging with a stack of the same item; false when it would pass the limit. */
  add(item: ItemKind, kg: number): boolean {
    if (!this.canAdd(item, kg)) return false;
    const s = this.stacks.find((t) => same(t.item, item));
    if (s) {
      s.count++;
      s.kg += kg;
    } else this.stacks.push({ item: structuredClone(item), count: 1, kg, keep: false });
    return true;
  }

  /** Removes one item from stack i, taking its average mass; returns that mass. */
  private removeOne(i: number): number {
    const s = this.stacks[i], per = s.kg / s.count;
    if (--s.count === 0) this.stacks.splice(i, 1);
    else s.kg -= per;
    return per;
  }

  private find(item: ItemKind): number {
    return this.stacks.findIndex((t) => same(t.item, item));
  }

  /** Blocks of a material held (PlaceSource). */
  count(material: number): number {
    return this.stacks.find((s) => s.item.kind === 'block' && s.item.material === material)?.count ?? 0;
  }

  /** Takes one block of a material; false when there is none (PlaceSource). */
  take(material: number): boolean {
    const i = this.find({ kind: 'block', material });
    if (i < 0) return false;
    this.removeOne(i);
    return true;
  }

  /** Takes up to n of a gear kind; returns how many were taken. */
  takeGear(gear: GearKind, n = 1): number {
    const i = this.find({ kind: 'gear', gear });
    if (i < 0) return 0;
    const k = Math.min(n, this.stacks[i].count);
    for (let j = 0; j < k; j++) this.removeOne(this.find({ kind: 'gear', gear }));
    return k;
  }

  /** Block materials held, in stack order, each once. */
  materials(): number[] {
    const out: number[] = [];
    for (const s of this.stacks) if (s.item.kind === 'block' && !out.includes(s.item.material)) out.push(s.item.material);
    return out;
  }

  setKeep(i: number, on: boolean): void {
    const s = this.stacks[i];
    if (s) s.keep = on;
  }

  /**
   * Moves every stack not marked keep (all of them with `all`) into `dest`, one item at a time so stacks merge; ore moves
   * its average lump mass. Returns items moved and items left behind for lack of room (keep stacks are not counted).
   */
  moveInto(dest: Cargo, all = false): { moved: number; left: number } {
    let moved = 0, left = 0;
    for (let i = 0; i < this.stacks.length;) {
      const s = this.stacks[i];
      if (s.keep && !all) {
        i++;
        continue;
      }
      while (s.count > 0 && dest.canAdd(s.item, s.kg / s.count)) {
        const per = s.kg / s.count;
        dest.add(s.item, per);
        if (--s.count > 0) s.kg -= per;
        moved++;
      }
      if (s.count === 0) this.stacks.splice(i, 1);
      else {
        left += s.count;
        i++;
      }
    }
    return { moved, left };
  }

  toJSON(): { v: 1; limitKg: number | null; stacks: Stack[] } {
    return { v: 1, limitKg: Number.isFinite(this.limitKg) ? this.limitKg : null, stacks: this.stacks };
  }

  static fromJSON(j: unknown): Cargo {
    const o = j as { v?: unknown; limitKg?: unknown; stacks?: unknown } | null;
    if (!o || typeof o !== 'object' || o.v !== 1 || !Array.isArray(o.stacks)) throw bad();
    if (o.limitKg !== null && !(typeof o.limitKg === 'number' && Number.isFinite(o.limitKg) && o.limitKg >= 0)) throw bad();
    const c = new Cargo(o.limitKg === null ? Infinity : (o.limitKg as number));
    for (const t of o.stacks as Partial<Stack>[]) {
      const it = t?.item as { kind?: unknown; material?: unknown; slot?: unknown; gear?: unknown } | undefined;
      let item: ItemKind;
      if (it?.kind === 'block' && Number.isInteger(it.material)) item = { kind: 'block', material: it.material as number };
      else if (it?.kind === 'ore' && Number.isInteger(it.slot)) item = { kind: 'ore', slot: it.slot as number };
      else if (it?.kind === 'gear' && (it.gear === 'laser' || it.gear === 'pack' || it.gear === 'charge')) item = { kind: 'gear', gear: it.gear };
      else throw bad();
      if (!Number.isInteger(t.count) || (t.count as number) <= 0 || typeof t.kg !== 'number' || !Number.isFinite(t.kg) || t.kg < 0
        || typeof t.keep !== 'boolean' || c.find(item) >= 0) throw bad();
      c.stacks.push({ item, count: t.count as number, kg: t.kg, keep: t.keep });
    }
    if (c.kg() > c.limitKg + EPS) throw bad();
    return c;
  }
}
