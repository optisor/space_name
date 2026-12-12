import type { Pickup } from './drops';

/** Where placing takes blocks from: the viewer's stock, or the game's backpack. */
export interface PlaceSource {
  count(material: number): number;
  take(material: number): boolean;
}

/** One slot: blocks of one material (key "b:<material>") or ore lumps of one commodity (key "o:<slot>"). */
export interface Slot {
  key: string;
  count: number;
  /** Tonnes of ore held (ore slots); 0 for blocks. */
  tonnes: number;
  /** Kept back when unloading into the lander (on-foot design, 4.5). */
  keep: boolean;
}

const keyOf = (p: Pickup): string => (p.kind === 'block' ? `b:${p.material}` : `o:${p.slot}`);

/** Slots that each stack one kind of item up to `stack` (on-foot design, 4.5): the backpack, the lander hold, a body's pack. */
export class Inventory implements PlaceSource {
  readonly slots: (Slot | null)[];

  constructor(readonly size: number, readonly stack: number) {
    this.slots = Array.from({ length: size }, () => null);
  }

  /** The slot a pickup would go into: a slot of the same kind with room, else the first empty one; −1 for none. */
  private slotFor(key: string): number {
    const same = this.slots.findIndex((s) => s !== null && s.key === key && s.count < this.stack);
    return same >= 0 ? same : this.slots.indexOf(null);
  }

  canTake(p: Pickup): boolean {
    return this.slotFor(keyOf(p)) >= 0;
  }

  /** Adds one pickup; false when no slot can take it. */
  add(p: Pickup): boolean {
    const key = keyOf(p), i = this.slotFor(key);
    if (i < 0) return false;
    const s = (this.slots[i] ??= { key, count: 0, tonnes: 0, keep: false });
    s.count++;
    if (p.kind === 'ore') s.tonnes += p.tonnes;
    return true;
  }

  count(material: number): number {
    const key = `b:${material}`;
    return this.slots.reduce((n, s) => n + (s?.key === key ? s.count : 0), 0);
  }

  /** Takes one block of a material, from its last slot first; false when there is none. */
  take(material: number): boolean {
    const key = `b:${material}`;
    for (let i = this.slots.length - 1; i >= 0; i--) {
      const s = this.slots[i];
      if (s?.key !== key) continue;
      if (--s.count === 0) this.slots[i] = null;
      return true;
    }
    return false;
  }

  /** Block materials held, in slot order, each once: number keys 3 to 9 choose the first seven for placing. */
  materials(): number[] {
    const out: number[] = [];
    for (const s of this.slots) {
      if (!s || !s.key.startsWith('b:')) continue;
      const m = Number(s.key.slice(2));
      if (!out.includes(m)) out.push(m);
    }
    return out;
  }

  setKeep(i: number, on: boolean): void {
    const s = this.slots[i];
    if (s) s.keep = on;
  }

  empty(): boolean {
    return this.slots.every((s) => s === null);
  }

  /** Items held (blocks and ore lumps). */
  total(): number {
    return this.slots.reduce((n, s) => n + (s?.count ?? 0), 0);
  }

  /**
   * Moves every slot not marked keep into `dest`, one item at a time, so stacks merge; ore tonnes go in proportion to
   * the lumps. Returns items moved and items left behind for lack of room (keep slots are not counted as left).
   */
  moveInto(dest: Inventory, all = false): { moved: number; left: number } {
    let moved = 0, left = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s || (s.keep && !all)) continue;
      const per = s.count ? s.tonnes / s.count : 0;
      const item: Pickup = s.key.startsWith('b:')
        ? { kind: 'block', material: Number(s.key.slice(2)), slot: 0, tonnes: 0 }
        : { kind: 'ore', material: 0, slot: Number(s.key.slice(2)), tonnes: per };
      while (s.count > 0 && dest.add(item)) {
        s.count--;
        s.tonnes = Math.max(0, s.tonnes - per);
        moved++;
      }
      left += s.count;
      if (s.count === 0) this.slots[i] = null;
    }
    return { moved, left };
  }

  /** JSON in UTF-8. */
  encode(): Uint8Array {
    return new TextEncoder().encode(JSON.stringify({ v: 1, size: this.size, stack: this.stack, slots: this.slots }));
  }

  toJSON(): { v: 1; size: number; stack: number; slots: (Slot | null)[] } {
    return { v: 1, size: this.size, stack: this.stack, slots: this.slots };
  }

  static fromJSON(j: unknown): Inventory {
    const bad = () => new Error('Inventory is corrupt');
    const o = j as { v?: unknown; size?: unknown; stack?: unknown; slots?: unknown };
    if (!o || o.v !== 1 || !Number.isInteger(o.size) || !Number.isInteger(o.stack) || !Array.isArray(o.slots)) throw bad();
    const inv = new Inventory(o.size as number, o.stack as number);
    if (o.slots.length !== inv.size) throw bad();
    o.slots.forEach((s, i) => {
      if (s === null) return;
      const t = s as Partial<Slot>;
      const ok = typeof t.key === 'string' && /^[bo]:\d+$/.test(t.key) && Number.isInteger(t.count) && (t.count as number) > 0
        && (t.count as number) <= inv.stack && typeof t.tonnes === 'number' && Number.isFinite(t.tonnes) && t.tonnes >= 0 && typeof t.keep === 'boolean';
      if (!ok) throw bad();
      inv.slots[i] = { key: t.key!, count: t.count!, tonnes: t.tonnes!, keep: t.keep! };
    });
    return inv;
  }

  static decode(bytes: Uint8Array): Inventory {
    let j: unknown;
    try {
      j = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw new Error('Inventory is corrupt');
    }
    return Inventory.fromJSON(j);
  }
}
