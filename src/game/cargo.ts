import type { PlaceSource } from '../voxel/inventory';
import { isItemId } from '../data/items';
import type { ItemKind } from './mass';

/** Items of one kind and their total mass. For ore, `kg` is the sum of the lumps and `count` their number. */
export interface Stack {
  item: ItemKind;
  count: number;
  kg: number;
  /** Kept back when unloading into the lander. */
  keep: boolean;
}

/** Whether two items stack together: equal kinds; packs and lasers only with the same pack. */
export const sameItem = (a: ItemKind, b: ItemKind): boolean => {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'block') return a.material === (b as typeof a).material;
  if (a.kind === 'ore') return a.slot === (b as typeof a).slot;
  return a.id === (b as typeof a).id && (a.pack ?? null) === ((b as typeof a).pack ?? null);
};

const bad = () => new Error('Cargo is corrupt');
const EPS = 1e-9;

/** How many items of `perKg` each fit in `freeKg`, at most `count` (with the tolerance a saved hold is checked with). */
export function fitCount(perKg: number, freeKg: number, count: number): number {
  if (perKg <= 0) return count;
  return Math.max(0, Math.min(count, Math.floor((freeKg + EPS) / perKg)));
}

/** A mass-limited list of items: the backpack, the mule's bed, the lander hold, a body's backpack. */
export class Cargo implements PlaceSource {
  readonly stacks: Stack[] = [];

  constructor(readonly limitKg: number) {}

  /** Mass held that is not a stack: bodies lying in the mule's bed. Counted in kg(); never saved (the crew saves them). */
  extraKg = 0;

  kg(): number {
    return this.stacks.reduce((n, s) => n + s.kg, this.extraKg);
  }

  free(): number {
    return Math.max(0, this.limitKg - this.kg());
  }

  empty(): boolean {
    return this.stacks.length === 0;
  }

  /** Whether `kg` more fits under the limit (with the tolerance a saved hold is checked with). */
  fits(kg: number): boolean {
    return this.kg() + kg <= this.limitKg + EPS;
  }

  canAdd(_item: ItemKind, kg: number): boolean {
    return this.fits(kg);
  }

  /** Adds one item of mass `kg`, merging with a stack of the same item; false when it would pass the limit. */
  add(item: ItemKind, kg: number): boolean {
    if (!this.canAdd(item, kg)) return false;
    const s = this.stacks.find((t) => sameItem(t.item, item));
    if (s) {
      s.count++;
      s.kg += kg;
    } else this.stacks.push({ item: structuredClone(item), count: 1, kg, keep: false });
    return true;
  }

  /** Removes up to n items from stack i (at their average mass); returns the mass removed, 0 for no such stack. */
  takeAt(i: number, n = 1): number {
    const s = this.stacks[i];
    if (!s || n <= 0) return 0;
    const k = Math.min(n, s.count), kg = (s.kg / s.count) * k;
    s.count -= k;
    if (s.count === 0) this.stacks.splice(i, 1);
    else s.kg -= kg;
    return kg;
  }

  /**
   * Moves up to n items of stack i into `dest` one at a time at their average mass (stacks merge; the keep mark stays
   * behind), stopping at `dest`'s limit. Returns how many moved (hold design, 1).
   */
  moveSome(i: number, n: number, dest: Cargo): number {
    const s = this.stacks[i];
    if (!s || dest === this) return 0;
    let moved = 0;
    while (moved < n && s.count > 0) {
      const per = s.kg / s.count;
      if (!dest.add(s.item, per)) break;
      if (--s.count > 0) s.kg -= per;
      moved++;
    }
    if (s.count === 0) this.stacks.splice(i, 1);
    return moved;
  }

  /** Removes one item from stack i, taking its average mass; returns that mass. */
  private removeOne(i: number): number {
    const s = this.stacks[i], per = s.kg / s.count;
    if (--s.count === 0) this.stacks.splice(i, 1);
    else s.kg -= per;
    return per;
  }

  private find(item: ItemKind): number {
    return this.stacks.findIndex((t) => sameItem(t.item, item));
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
   * its average lump mass; with `only`, just the stacks whose item it accepts. Returns items moved and items left behind
   * for lack of room (keep stacks and stacks not accepted are not counted).
   */
  moveInto(dest: Cargo, all = false, only?: (item: ItemKind) => boolean): { moved: number; left: number } {
    let moved = 0, left = 0;
    for (let i = 0; i < this.stacks.length;) {
      const s = this.stacks[i];
      if ((s.keep && !all) || (only && !only(s.item))) {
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
      const it = t?.item as { kind?: unknown; material?: unknown; slot?: unknown; id?: unknown; pack?: unknown } | undefined;
      let item: ItemKind;
      if (it?.kind === 'block' && Number.isInteger(it.material)) item = { kind: 'block', material: it.material as number };
      else if (it?.kind === 'ore' && Number.isInteger(it.slot)) item = { kind: 'ore', slot: it.slot as number };
      else if (it?.kind === 'item' && isItemId(it.id)) {
        const withPack = it.id === 'pack' || it.id.startsWith('laser');
        const p = it.pack;
        if (withPack ? !(p === null || (Number.isInteger(p) && (p as number) >= 0)) : p !== undefined) throw bad();
        item = withPack ? { kind: 'item', id: it.id, pack: p as number | null } : { kind: 'item', id: it.id };
      }
      else throw bad();
      if (!Number.isInteger(t.count) || (t.count as number) <= 0 || typeof t.kg !== 'number' || !Number.isFinite(t.kg) || t.kg < 0
        || typeof t.keep !== 'boolean' || c.find(item) >= 0) throw bad();
      c.stacks.push({ item, count: t.count as number, kg: t.kg, keep: t.keep });
    }
    if (c.kg() > c.limitKg + EPS) throw bad();
    return c;
  }
}

/** A storage unit's store (storage units design): blocks and ore only; tools, packs and charges are refused. */
export class BlockCargo extends Cargo {
  /**
   * Mass that counts toward its limit but is not in its stacks: what its arm carries in and what it has lent out (set
   * by the `ArmInput` over it). So a move on the equipment screen leaves room for a block on its way in.
   */
  outsideKg: () => number = () => 0;

  override free(): number {
    return Math.max(0, this.limitKg - this.kg() - this.outsideKg());
  }

  override fits(kg: number): boolean {
    return super.fits(kg + this.outsideKg());
  }

  override canAdd(item: ItemKind, kg: number): boolean {
    return item.kind !== 'item' && super.canAdd(item, kg);
  }

  /**
   * Rebuilds a saved store held to `limitKg` (today's tuning, not the saved limit); throws 'Cargo is corrupt' for an
   * item that is not a block or ore, or contents over the limit.
   */
  static load(j: unknown, limitKg: number): BlockCargo {
    const src = Cargo.fromJSON(j), c = new BlockCargo(limitKg);
    if (src.stacks.some((s) => s.item.kind === 'item') || src.kg() > limitKg + EPS) throw bad();
    c.stacks.push(...src.stacks);
    return c;
  }
}
