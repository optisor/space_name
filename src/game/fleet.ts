import { isShipId, NO_PARTS, PART_IDS, partCost, PARTS, rebuildCost, SHIPS, shipSpec, type PartId, type Parts, type ShipId, type ShipSpec } from '../data/ships';
import type { Market } from './market';

/** A shuttle you own. `wrecked`: it lies broken somewhere, and can be had back for a third. */
export interface Shuttle { n: number; id: ShipId; parts: Parts; wrecked: boolean }

const bad = () => new Error('Fleet is corrupt');

/** Your shuttles (ships and money design): as many as the mothership has places for, one of them flying. */
export class Fleet {
  readonly list: Shuttle[] = [];
  /** The number of the one that flies. */
  active = 0;
  private next = 1;

  /** One basic lander, as every journey begins with. */
  static start(): Fleet {
    const f = new Fleet();
    f.active = f.add('basic').n;
    return f;
  }

  private add(id: ShipId): Shuttle {
    const s = { n: this.next++, id, parts: NO_PARTS(), wrecked: false };
    this.list.push(s);
    return s;
  }

  get(n: number): Shuttle | undefined {
    return this.list.find((s) => s.n === n);
  }
  /** The one that flies; there is always one, wrecked or not. */
  get flying(): Shuttle {
    return this.get(this.active) ?? this.list[0];
  }
  get spec(): ShipSpec {
    return shipSpec(this.flying.id, this.flying.parts);
  }
  /** Those that can fly. */
  get whole(): Shuttle[] {
    return this.list.filter((s) => !s.wrecked);
  }

  /** Why one more cannot be bought, or null; wrecked ones take no place. */
  buyRefusal(id: ShipId, places: number, market: Market): string | null {
    if (this.whole.length >= places) return 'No place left in her bay';
    return market.money + 1e-6 < SHIPS[id].price ? 'Not enough money' : null;
  }
  buy(id: ShipId, places: number, market: Market): Shuttle | null {
    if (this.buyRefusal(id, places, market) || !market.pay(SHIPS[id].price)) return null;
    const s = this.add(id);
    if (this.flying.wrecked) this.active = s.n;
    return s;
  }
  /** One more without paying, rented (flight office design); null when her bay has no place. */
  take(id: ShipId, places: number): Shuttle | null {
    if (this.whole.length >= places) return null;
    const s = this.add(id);
    if (this.flying.wrecked) this.active = s.n;
    return s;
  }
  /** One goes back to the flight office; never the last there is. */
  remove(n: number): boolean {
    const i = this.list.findIndex((s) => s.n === n);
    if (i < 0 || this.list.length <= 1) return false;
    this.list.splice(i, 1);
    if (this.active === n) this.active = (this.whole[0] ?? this.list[0]).n;
    return true;
  }
  /** Fits the next step of a part; false when there is none or not the money. */
  improve(n: number, part: PartId, market: Market): boolean {
    const s = this.get(n), cost = s && !s.wrecked ? partCost(s.id, part, s.parts[part]) : null;
    if (!s || cost === null || !market.pay(cost)) return false;
    s.parts[part]++;
    return true;
  }
  /** Brings a wrecked one back for a third of what it cost. */
  rebuild(n: number, places: number, market: Market): boolean {
    const s = this.get(n);
    if (!s?.wrecked || this.whole.length >= places || !market.pay(rebuildCost(s.id, s.parts))) return false;
    s.wrecked = false;
    if (this.flying.wrecked) this.active = n;
    return true;
  }
  /** The one that flies is lost. */
  wreck(): void {
    this.flying.wrecked = true;
  }
  /** The least it takes to fly again when none is whole; `own`: whether a wreck may be brought back, not so for a rented one. */
  cheapest(own: (s: Shuttle) => boolean = () => true): number {
    return this.whole.length ? 0 : Math.min(SHIPS.basic.price, ...this.list.filter(own).map((s) => rebuildCost(s.id, s.parts)));
  }
  /**
   * A ship for the next way down: another whole one, else the cheapest to be had is paid for. Returns it and what it
   * cost, or null when there is not the money.
   */
  replace(places: number, market: Market, own: (s: Shuttle) => boolean = () => true): { ship: Shuttle; cost: number } | null {
    const whole = this.whole[0];
    if (whole) {
      this.active = whole.n;
      return { ship: whole, cost: 0 };
    }
    const cost = this.cheapest(own), back = this.list.filter(own).find((s) => rebuildCost(s.id, s.parts) === cost);
    if (back ? !this.rebuild(back.n, Math.max(1, places), market) : !this.buy('basic', Math.max(1, places), market)) return null;
    this.active = back ? back.n : this.list[this.list.length - 1].n;
    return { ship: this.flying, cost };
  }

  toJSON(): unknown {
    return { active: this.active, next: this.next, list: this.list };
  }
  static fromJSON(j: unknown): Fleet {
    const o = j as { active?: unknown; next?: unknown; list?: unknown } | null;
    if (!o || typeof o !== 'object' || !Array.isArray(o.list) || !o.list.length || !Number.isInteger(o.next)) throw bad();
    const f = new Fleet();
    for (const s of o.list as Partial<Shuttle>[]) {
      if (!s || typeof s !== 'object' || !Number.isInteger(s.n) || (s.n as number) >= (o.next as number) || f.get(s.n as number) || !isShipId(s.id) || typeof s.wrecked !== 'boolean' || !s.parts || typeof s.parts !== 'object') throw bad();
      const parts = NO_PARTS();
      for (const p of PART_IDS) {
        const l = (s.parts as Partial<Parts>)[p] ?? 0;
        if (!Number.isInteger(l) || l < 0 || l > PARTS[p].cost.length) throw bad();
        parts[p] = l;
      }
      f.list.push({ n: s.n as number, id: s.id, parts, wrecked: s.wrecked });
    }
    f.next = o.next as number;
    if (!f.get(o.active as number)) throw bad();
    f.active = o.active as number;
    return f;
  }
}
