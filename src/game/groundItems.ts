import { ITEMS } from '../data/items';
import { TUNING as T } from '../data/tuning';
import { aimAlong, climbOut, fallSteps, hiddenByGround, isGround, CLIMB, LAND_CLIMB_STEPS, REST_PROBE, type Pickup } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import type { Cargo } from './cargo';
import { ABOARD_ONLY, BELT, backpackFullText, itemMass, peek, put, type Equipment, type HandSlot, type Item, type Spot } from './equipment';
import { ofText } from './mass';

const EPS = 1e-9;

/** A tool, a pack or a whole charge stack lying on the ground (hold design, 2). x, y, z is its lowest point. */
export interface GroundItem {
  id: number;
  item: Item;
  x: number;
  y: number;
  z: number;
  vy: number;
  resting: boolean;
  /** Restored from a save: it looks at its ground once that is loaded (it may lie in or over it). */
  unsettled: boolean;
  /** How far dust storms have buried it, 0 to 1 (day and night design, 9). */
  buried: number;
}

/** An item drop as the player record keeps it. */
export interface SavedGroundItem { item: Item; x: number; y: number; z: number; buried?: number }

/**
 * The item drops of a planet (hold design, 2): they fall under its gravity, rest on the first solid surface, lie still
 * until taken, and never vanish. Unknown ground (NaN) counts as solid, so nothing falls through unloaded rock.
 */
export class GroundItems {
  readonly items: GroundItem[] = [];
  private next = 1;
  /** The ground changed since the last step: resting items look at it again. */
  private groundDirty = false;
  private readonly aim = { dist: 0 };

  constructor(private readonly solidity: (x: number, y: number, z: number) => number, private readonly gravity: number) {}

  /** Lays an item (a copy) at a point; it falls from there. Past maxDrops lying, the oldest go, as drops do. */
  put(item: Item, at: Vec3): GroundItem {
    const g: GroundItem = { id: this.next++, item: { ...item }, x: at.x, y: at.y, z: at.z, vy: 0, resting: false, unsettled: false, buried: 0 };
    this.items.push(g);
    if (this.items.length > T.blockDig.maxDrops) this.items.splice(0, this.items.length - T.blockDig.maxDrops);
    return g;
  }

  /** Removes an item drop and returns its item; null when it is gone. */
  take(id: number): Item | null {
    const i = this.items.findIndex((g) => g.id === id);
    return i < 0 ? null : this.items.splice(i, 1)[0].item;
  }

  saved(): SavedGroundItem[] {
    return this.items.map((g) => ({ item: { ...g.item }, x: g.x, y: g.y, z: g.z, ...(g.buried > 0 ? { buried: g.buried } : {}) }));
  }

  /** Puts saved items back where they lay; each settles onto its ground once that is loaded. */
  restore(list: readonly SavedGroundItem[]): void {
    for (const s of list) this.items.push({ id: this.next++, item: { ...s.item }, x: s.x, y: s.y, z: s.z, vy: 0, resting: true, unsettled: true, buried: s.buried ?? 0 });
  }

  /** Dust falls on the items lying in the open: `share` of a burying more. */
  bury(share: number, open: (g: GroundItem) => boolean): void {
    for (const g of this.items) if (g.resting && g.buried < 1 && open(g)) g.buried = Math.min(1, g.buried + share);
  }

  /** Blocks were broken or placed: resting items check whether they still lie on something. */
  groundChanged(): void {
    this.groundDirty = true;
  }

  /**
   * The item drop nearest along the ray whose aim point (aimUp over its lowest point) lies within dropAimRadius of it,
   * in front and within reach, unless solid or unknown ground lies between; with its distance along the ray.
   */
  aimed(o: Vec3, d: Vec3, reach: number): { item: GroundItem; dist: number } | null {
    const best = aimAlong(this.items, o, d, reach, T.blockDig.dropAimRadius, T.gear.setDown.aimUp, null, this.aim);
    return best && !hiddenByGround(this.solidity, o, d, this.aim.dist) ? { item: best, dist: this.aim.dist } : null;
  }

  private readonly v = { x: 0, y: 0, z: 0 };

  /**
   * Items resting on a belt slide along it at its speed, lying on its top (up and down ramps too), and fall off its end
   * (solid things). `carryAt` gives the belt's motion under an item and its top there (`out.y`). Allocates nothing.
   */
  slide(dt: number, carryAt: (x: number, y: number, z: number, out: { x: number; y: number; z: number }) => boolean): void {
    for (const g of this.items) {
      if (!g.resting || g.unsettled || !carryAt(g.x, g.y, g.z, this.v)) continue;
      // The belt shakes the dust off.
      g.buried = 0;
      g.x += this.v.x * dt;
      g.z += this.v.z * dt;
      // Past the belt's end it looks at its ground again: it falls, or rests on the ground there.
      if (carryAt(g.x, g.y, g.z, this.v)) g.y = this.v.y;
      else g.resting = false;
    }
  }

  /** Moves every item on by dt seconds: falling ones fall and come to rest; resting ones look at changed ground. */
  step(dt: number): void {
    const recheck = this.groundDirty;
    this.groundDirty = false;
    for (const g of this.items) {
      if (g.resting) {
        let look = recheck;
        if (g.unsettled) {
          if (Number.isNaN(this.solidity(g.x, g.y - REST_PROBE, g.z)) || Number.isNaN(this.solidity(g.x, g.y, g.z))) continue;
          g.unsettled = false;
          look = true;
        }
        if (look && isGround(this.solidity, g.x, g.y, g.z)) g.y = climbOut(this.solidity, g.x, g.y, g.z, Math.ceil(1 / CLIMB) + 1, 0);
        else if (look && !isGround(this.solidity, g.x, g.y - REST_PROBE, g.z)) g.resting = false;
        if (g.resting) continue;
        // It falls out of its dust.
        g.buried = 0;
      }
      const n = fallSteps(g.vy, this.gravity, dt), h = dt / n;
      for (let k = 0; k < n && !g.resting; k++) {
        g.vy -= this.gravity * h;
        const y = g.y + g.vy * h;
        if (g.vy < 0 && isGround(this.solidity, g.x, y, g.z)) {
          g.y = climbOut(this.solidity, g.x, y, g.z, LAND_CLIMB_STEPS, 0);
          g.vy = 0;
          g.resting = true;
        } else g.y = y;
      }
    }
  }
}

/** Ground points to keep set-down things off: under a machine, a hatch, the builder or the lander. */
export type FreeGround = (x: number, z: number) => boolean;

/**
 * Where a pile of n set-down things lies (hold design, 2): a square grid `gap` apart centred on `at`. Where any of
 * those spots is not `free`, the free points of the grid round `at` nearest it instead, out to setDown.reach; null
 * when fewer than n are free.
 */
export function pileSpots(n: number, at: Vec3, gap: number): Vec3[];
export function pileSpots(n: number, at: Vec3, gap: number, free: FreeGround): Vec3[] | null;
export function pileSpots(n: number, at: Vec3, gap: number, free?: FreeGround): Vec3[] | null {
  const side = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / side), out: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const col = i % side, row = Math.floor(i / side);
    out.push({ x: at.x + (col - (side - 1) / 2) * gap, y: at.y, z: at.z + (row - (rows - 1) / 2) * gap });
  }
  if (!free || out.every((p) => free(p.x, p.z))) return out;
  const r = Math.ceil(T.gear.setDown.reach / gap), near: [number, number, number][] = [];
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) near.push([i * i + j * j, i, j]);
  near.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  const spots: Vec3[] = [];
  for (const [, i, j] of near) {
    const x = at.x + i * gap, z = at.z + j * gap;
    if (!free(x, z)) continue;
    spots.push({ x, y: at.y, z });
    if (spots.length === n) return spots;
  }
  return null;
}

/**
 * Where the next item set down at `at` lies (hold design, 2): `at` itself for the first; later ones take, from the
 * pile's spots (pileSpots), the one farthest from the item drops already lying within the pile's spread, so they do not
 * lie inside each other. With `free`, only free spots (pileSpots); null when there is none.
 */
export function itemSpot(items: readonly { x: number; z: number }[], at: Vec3, gap: number): Vec3;
export function itemSpot(items: readonly { x: number; z: number }[], at: Vec3, gap: number, free: FreeGround): Vec3 | null;
export function itemSpot(items: readonly { x: number; z: number }[], at: Vec3, gap: number, free?: FreeGround): Vec3 | null {
  // A pile kept clear of something may spread out to setDown.reach, so every item that far can lie in its way.
  const spread = gap * 2, range = free ? T.gear.setDown.reach + spread : spread;
  const near = items.filter((g) => Math.hypot(g.x - at.x, g.z - at.z) <= range);
  const spots = free ? pileSpots(near.length + 1, at, gap, free) : pileSpots(near.length + 1, at, gap);
  if (!spots) return null;
  let best = spots[0], bestD = -1;
  for (const s of spots) {
    let d = Infinity;
    for (const g of near) d = Math.min(d, Math.hypot(g.x - s.x, g.z - s.z));
    if (d > bestD + EPS) {
      best = s;
      bestD = d;
    }
  }
  return { ...best };
}

/** What picking an item up says (hold design, 1): the item and where it went. */
export function stowText(it: Item, where: HandSlot | 'backpack'): string {
  const name = it.id === 'charge' ? `Charges ×${it.count ?? 1}` : ITEMS[it.id].name;
  if (where === 'backpack') return `${name} into the backpack`;
  if (where === 'right' || where === 'left') return `${name} into the ${where} hand`;
  return `${name} onto belt ${where.slice(4)}`;
}

/**
 * The drops n of a cargo's block or ore stack make when set down (hold design, 2): one per block, one per lump at the
 * stack's average mass. Changes nothing; [] for an item stack or no stack.
 */
export function loadPickups(c: Cargo, stack: number, n: number): Pickup[] {
  const s = c.stacks[stack];
  if (!s || s.item.kind === 'item' || n < 1) return [];
  const it = s.item, k = Math.min(n, s.count), per = s.kg / s.count;
  return Array.from({ length: k }, (): Pickup => (it.kind === 'block'
    ? { kind: 'block', material: it.material, slot: 0, tonnes: 0 }
    : { kind: 'ore', material: 0, slot: it.slot, tonnes: per / 1000 }));
}

export type SetDownCheck = { ok: true; item: Item } | { ok: false; why: string };

/**
 * What a spot gives to set down (hold design, 1): a tool, a pack or a charge stack, whole and copied. Worn kit is never
 * set down, and outside the suit, helmet, breathing pack, jetpack and boots stay locked.
 */
export function groundItemAt(from: Spot, aboard: boolean): SetDownCheck {
  if (from.kind === 'slot' && !aboard && ABOARD_ONLY.has(from.slot)) return { ok: false, why: 'That changes only aboard' };
  const it = from.kind === 'slot' ? from.kit.slots[from.slot] : peek(from.cargo, from.stack);
  if (!it) return { ok: false, why: 'Nothing to set down' };
  if (ITEMS[it.id].slot !== 'hand') return { ok: false, why: 'Only tools, packs and charges can be set down' };
  return { ok: true, item: { ...it } };
}

/** Takes what groundItemAt gave off its spot: the slot empties, or the store gives one item (a charge stack whole). */
export function takeOff(from: Spot): void {
  if (from.kind === 'slot') {
    from.kit.slots[from.slot] = null;
    return;
  }
  const it = peek(from.cargo, from.stack);
  if (it) from.cargo.takeAt(from.stack, it.id === 'charge' ? it.count ?? 1 : 1);
}

export type Stow = { ok: true; where: HandSlot | 'backpack' } | { ok: false; why: string };

/**
 * F on an item drop (hold design, 1): into a free hand (right, then left), else a free belt slot, else the backpack,
 * within the suit's limit and the backpack's own; or why not, changing nothing.
 */
export function stowItem(kit: Equipment, it: Item, suitLimitKg: number): Stow {
  const kg = itemMass(it), carried = kit.carriedKg();
  if (carried + kg > suitLimitKg + EPS) return { ok: false, why: `Suit at its limit (${ofText(carried, suitLimitKg)})` };
  for (const s of ['right', 'left', ...BELT] as HandSlot[]) {
    if (kit.slots[s]) continue;
    kit.slots[s] = { ...it };
    return { ok: true, where: s };
  }
  const bag = kit.backpack();
  if (!bag) return { ok: false, why: 'Hands and belt are full, and there is no backpack' };
  const lim = kit.stats().backpackKg;
  if (bag.kg() + kg > lim + EPS) return { ok: false, why: backpackFullText(bag.kg(), lim) };
  put(bag, { ...it });
  return { ok: true, where: 'backpack' };
}
