import type { Pickup } from './drops';

/** The player's stock (block-digging design, section 6): blocks per material and ore tonnes per commodity. */
export class Stock {
  private readonly blocks = new Map<number, number>();
  /** Tonnes per commodity, by ore slot − 1. */
  readonly ore: number[] = [];

  add(p: Pickup): void {
    if (p.kind === 'block') this.addBlocks(p.material, 1);
    else if (p.slot > 0) this.ore[p.slot - 1] = (this.ore[p.slot - 1] ?? 0) + p.tonnes;
  }

  addBlocks(material: number, n: number): void {
    this.blocks.set(material, (this.blocks.get(material) ?? 0) + n);
  }

  count(material: number): number {
    return this.blocks.get(material) ?? 0;
  }

  /** Takes one block of a material; false when there is none. */
  take(material: number): boolean {
    const n = this.count(material);
    if (n <= 0) return false;
    if (n === 1) this.blocks.delete(material);
    else this.blocks.set(material, n - 1);
    return true;
  }

  /** Materials in stock, by material id: keys 1 to 9 choose the first nine. Ore lumps cannot be placed. */
  materials(): number[] {
    return [...this.blocks.keys()].sort((a, b) => a - b);
  }

  /** JSON in UTF-8: blocks as [material, count] pairs and ore tonnes by slot. */
  encode(): Uint8Array {
    const ore = Array.from({ length: this.ore.length }, (_, i) => this.ore[i] ?? 0);
    return new TextEncoder().encode(JSON.stringify({ v: 1, blocks: this.materials().map((m) => [m, this.count(m)]), ore }));
  }

  static decode(bytes: Uint8Array): Stock {
    const bad = () => new Error('Stock is corrupt');
    let j: { v?: unknown; blocks?: unknown; ore?: unknown };
    try {
      j = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw bad();
    }
    if (!j || j.v !== 1 || !Array.isArray(j.blocks) || !Array.isArray(j.ore)) throw bad();
    const s = new Stock();
    for (const e of j.blocks) {
      if (!Array.isArray(e) || e.length !== 2 || !Number.isInteger(e[0]) || !Number.isInteger(e[1]) || e[1] < 0) throw bad();
      if (e[1] > 0) s.addBlocks(e[0], e[1]);
    }
    for (const t of j.ore) if (typeof t !== 'number' || !Number.isFinite(t) || t < 0) throw bad();
    (j.ore as number[]).forEach((t, i) => (s.ore[i] = t));
    return s;
  }
}
