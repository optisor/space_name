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

/**
 * The first version's slot backpack (on-foot design, 4.5), kept only to read old saves: slots that each stacked one kind
 * of item up to `stack`. The game now carries a Cargo.
 */
export class Inventory {
  readonly slots: (Slot | null)[];

  constructor(readonly size: number, readonly stack: number) {
    this.slots = Array.from({ length: size }, () => null);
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
}
