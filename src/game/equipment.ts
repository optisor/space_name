import { ITEMS, ITEM_IDS, isItemId, type ItemId, type SlotKind } from '../data/items';
import { TUNING as T } from '../data/tuning';
import { Cargo, fitCount, sameItem } from './cargo';
import { formatMass, itemKg, type ItemKind } from './mass';

/** Body slots (equipment design, 1). */
export type WornSlot = 'suit' | 'helmet' | 'breath' | 'jet' | 'backpack' | 'boots';
export type HandSlot = 'right' | 'left' | 'belt1' | 'belt2' | 'belt3' | 'belt4';
export type SlotId = WornSlot | HandSlot;

export const WORN_SLOTS: readonly WornSlot[] = ['suit', 'helmet', 'breath', 'jet', 'backpack', 'boots'];
export const BELT: readonly HandSlot[] = ['belt1', 'belt2', 'belt3', 'belt4'];
export const HAND_SLOTS: readonly HandSlot[] = ['right', 'left', ...BELT];
export const SLOT_IDS: readonly SlotId[] = [...WORN_SLOTS, ...HAND_SLOTS];
/** Changed only aboard; outside they are locked, on you and on a body (equipment design, 1 and 5). */
export const ABOARD_ONLY: ReadonlySet<SlotId> = new Set<SlotId>(['suit', 'helmet', 'breath', 'jet', 'boots']);

/**
 * One item on a slot. `pack`: for a battery pack its id in Gear.packs; for a laser the id of the pack loaded in it, or
 * null. `count`: the charges in a stack. `contents`: what a worn backpack holds (its own limit is applied where things
 * come in, so a backpack over it stays readable).
 */
export interface Item { id: ItemId; pack?: number | null; count?: number; contents?: Cargo }

/** What the worn items give (equipment design, 2). */
export interface Stats {
  loadN: number; lampRange: number; survey: number; airSeconds: number; jetSeconds: number; jetLift: number;
  backpackKg: number; stepUp: number; speed: number; toolTier: number;
}

/** What a figure wears and holds, by slot; and the simulator's badge on its suit, 1 to 4 (simulator levels design). */
export type Look = Readonly<Partial<Record<SlotId, ItemId>> & { badge?: number }>;

/** Where a dragged item comes from or goes to: a slot of a kit (yours or a body's), or a stack of a store. */
export type Spot =
  | { kind: 'slot'; kit: Equipment; slot: SlotId }
  | { kind: 'store'; cargo: Cargo; stack: number; handsOnly: boolean };

/**
 * `load`: another load a move must not take past its limit (unless it lowers it): the mule's, when a body in its bed is
 * one end of the move; `full` words the refusal from the load before the move.
 */
export interface MoveCtx {
  me: Equipment;
  aboard: boolean;
  suitLimitKg: number;
  load?: { kg: () => number; limitKg: number; full: (kg: number) => string };
}
export type MoveResult = { ok: true } | { ok: false; why: string };

const EPS = 1e-9;

const isHand = (s: SlotId): s is HandSlot => (HAND_SLOTS as readonly SlotId[]).includes(s);

export function slotKind(s: SlotId): SlotKind {
  return isHand(s) ? 'hand' : s;
}

export function isLaser(id: ItemId | undefined): boolean {
  return id === 'laser1' || id === 'laser2' || id === 'laser3';
}

/** Whether an item may go on a slot now: its own kind of slot, and outside only the hands, belt and backpack. */
export function fits(it: Item | null | undefined, s: SlotId, aboard: boolean): boolean {
  return !!it && ITEMS[it.id].slot === slotKind(s) && (aboard || !ABOARD_ONLY.has(s));
}

/** The cargo form of one unit of an item (a charge stack's unit is one charge). */
export function toKind(it: Item): ItemKind {
  if (isLaser(it.id) || it.id === 'pack') return { kind: 'item', id: it.id, pack: it.pack ?? null };
  return { kind: 'item', id: it.id };
}

/** An item's mass: its own, a laser's loaded pack, every charge of a stack, a backpack's contents. Allocates nothing. */
export function itemMass(it: Item): number {
  const per = ITEMS[it.id].kg + (isLaser(it.id) && it.pack != null ? ITEMS.pack.kg : 0);
  return it.id === 'charge' ? per * (it.count ?? 1) : per + (it.contents?.kg() ?? 0);
}

export function backpackFullText(kg: number, limitKg: number): string {
  return `Backpack full (${Math.round(kg)} of ${Math.round(limitKg)} kg)`;
}

/** Blocks and ore: what the hold carries (hold design, 1). */
export const isLoad = (k: ItemKind): boolean => k.kind !== 'item';

/** The stores blocks and ore move between on the equipment screen (hold design, 1; logistics design, 3). */
export type LoadPlace = 'locker' | 'hold' | 'storage' | 'backpack' | 'mule' | 'heap';

/**
 * One end of a load move (hold design, 1): its cargo; the most one item may weigh to go in at all (`capKg`: for the
 * backpack the smaller of its own limit and the suit's); the room left now under every limit on it; and the words
 * when that room is too little ("Mule full (9.8 of 10 t)").
 */
export interface LoadEnd {
  place: LoadPlace; cargo: Cargo; capKg: number; freeKg: number; full: string;
  /** The words when one item outweighs `capKg`, if the store has its own (the suit's limit); else "Too heavy for the backpack". */
  heavy?: string;
}

/** How many of a stack fit (`n`, at least 1, of `count`, at `per` kg each), or why none does. */
export type LoadFit = { ok: true; n: number; count: number; per: number } | { ok: false; why: string };

/**
 * How many of a cargo's block or ore stack fit in a store (hold design, 1 and 3): blocks and ore never go in the
 * locker, nor tools in the hold; one too heavy for the store at all names its mass; none fitting now gives the store's
 * fullness.
 */
export function loadFit(from: Cargo, stack: number, to: LoadEnd): LoadFit {
  const s = from.stacks[stack];
  if (!s) return { ok: false, why: 'Nothing to move' };
  if (s.item.kind === 'item') {
    return { ok: false, why: to.place === 'hold' ? 'Only blocks and ore go in the hold' : to.place === 'storage' ? 'Only blocks and ore go in the storage unit' : 'Nothing to move' };
  }
  if (to.place === 'locker') return { ok: false, why: 'Blocks and ore go in the hold' };
  if (to.cargo === from) return { ok: false, why: 'Already there' };
  const per = s.kg / s.count;
  if (per > to.capKg + EPS) return { ok: false, why: to.heavy ?? `Too heavy for the ${to.place === 'storage' ? 'storage unit' : to.place}: one ${s.item.kind === 'block' ? 'block' : 'lump'} is ${formatMass(per)}` };
  const n = fitCount(per, to.freeKg, s.count);
  return n > 0 ? { ok: true, n, count: s.count, per } : { ok: false, why: to.full };
}

/** Moves n of a cargo's block or ore stack into a store (hold design, 1); refused, changing nothing, past what fits. */
export function moveLoad(from: Cargo, stack: number, to: LoadEnd, n: number): MoveResult {
  const f = loadFit(from, stack, to);
  if (!f.ok) return f;
  if (!Number.isInteger(n) || n < 1) return { ok: false, why: 'Nothing to move' };
  if (n > f.n) return { ok: false, why: to.full };
  // Fewer moved than asked (the destination took less than the fit said): say so rather than report a whole move.
  return from.moveSome(stack, n, to.cargo) < n ? { ok: false, why: to.full } : { ok: true };
}

/** The item a store's stack gives when taken: one unit, or the whole stack of charges; null for blocks and ore. */
export function peek(c: Cargo, i: number): Item | null {
  const s = c.stacks[i];
  if (!s || s.item.kind !== 'item') return null;
  const k = s.item;
  if (k.id === 'charge') return { id: 'charge', count: s.count };
  return k.pack === undefined ? { id: k.id } : { id: k.id, pack: k.pack };
}

/** Puts an item into a store (a charge stack as one unit per charge); false, changing nothing, when it does not fit. */
export function put(c: Cargo, it: Item): boolean {
  const kind = toKind(it), n = it.id === 'charge' ? it.count ?? 1 : 1, per = itemKg(kind);
  if (!c.canAdd(kind, per * n)) return false;
  for (let k = 0; k < n; k++) c.add(kind, per);
  return true;
}

/** Ids of the battery packs in a store, loose or loaded in a laser; an id shows once per item (twice is corrupt). */
export function packIdsIn(c: Cargo): number[] {
  const out: number[] = [];
  for (const s of c.stacks) {
    if (s.item.kind !== 'item' || s.item.pack == null) continue;
    for (let k = 0; k < s.count; k++) out.push(s.item.pack);
  }
  return out;
}

/** One of every item but packs and charges (equipment design, 1: every tier in the locker until buying exists). */
export function everyTier(c: Cargo): Cargo {
  for (const id of ITEM_IDS) {
    if (id === 'pack' || id === 'charge' || id === 'fuel') continue;
    put(c, isLaser(id) ? { id, pack: null } : { id });
  }
  return c;
}

/** The locker of a new journey (ships and money design): a spare pack and some charges; all else is bought. */
export function smallLocker(newPack: () => number): Cargo {
  const c = new Cargo(Infinity);
  put(c, { id: 'pack', pack: newPack() });
  put(c, { id: 'charge', count: T.equip.start.lockerCharges });
  return c;
}

/** The lander locker at the start of a run: every tier of everything, spare packs and charges. */
export function startLocker(newPack: () => number): Cargo {
  const c = everyTier(new Cargo(Infinity)), S = T.equip.start;
  for (let i = 0; i < S.lockerPacks; i++) put(c, { id: 'pack', pack: newPack() });
  put(c, { id: 'charge', count: S.lockerCharges });
  // Reactors (reactors design): the first fuel, enough to start the SMR and run an enricher from it.
  for (let i = 0; i < T.reactor.startFuel; i++) put(c, { id: 'fuel' });
  return c;
}

/**
 * Moves the item at `from` to `to` (equipment design, 5). Onto a slot it must fit, and outside the suit, helmet,
 * breathing pack, jetpack and boots are locked; what was on the slot goes back where the new item came from. Into a
 * store it goes whole (a backpack only when empty; the backpack and the mule take hand items only). A backpack taken
 * from a store takes over the contents of the one it replaces and must hold them; backpacks traded between kits keep
 * their own. A move is refused, changing nothing, when it would take the wearer's load past the suit's limit (unless it
 * lowers the load), put more in the wearer's backpack than its own limit, or take `ctx.load` past its limit.
 */
export function move(from: Spot, to: Spot, ctx: MoveCtx): MoveResult {
  const no = (why: string): MoveResult => ({ ok: false, why });
  const locked = (sp: Spot) => sp.kind === 'slot' && !ctx.aboard && ABOARD_ONLY.has(sp.slot);
  if (locked(from) || locked(to)) return no('That changes only aboard');
  const it = from.kind === 'slot' ? from.kit.slots[from.slot] : peek(from.cargo, from.stack);
  if (!it) return no('Nothing to move');
  if (from.kind === 'slot' && to.kind === 'slot' && from.kit === to.kit && from.slot === to.slot) return { ok: true };
  const name = ITEMS[it.id].name;
  let back: Item | null = null;
  if (to.kind === 'slot') {
    if (!fits(it, to.slot, ctx.aboard)) return no(`${name} doesn't go there`);
    back = to.kit.slots[to.slot];
    if (back && from.kind === 'slot' && !fits(back, from.slot, ctx.aboard)) return no(`${ITEMS[back.id].name} can't go back there`);
  } else {
    if (to.handsOnly && ITEMS[it.id].slot !== 'hand') return no(`${name.split(',')[0]} goes only in the locker`);
    if (it.contents && !it.contents.empty()) return no('Empty the backpack first');
  }
  const handover = from.kind === 'store' && to.kind === 'slot' && to.slot === 'backpack';
  if (handover && back?.contents) {
    const lim = ITEMS[it.id].stats.backpackKg ?? 0, kg = back.contents.kg();
    if (kg > lim + EPS) return no(backpackFullText(kg, lim));
  }
  const bag = ctx.me.backpack(), bagKg = bag?.kg() ?? 0, before = ctx.me.carriedKg(), loadBefore = ctx.load?.kg() ?? 0;
  const ops: (() => void)[] = [];
  const undo = (why: string): MoveResult => {
    for (let i = ops.length - 1; i >= 0; i--) ops[i]();
    return no(why);
  };
  const setSlot = (kit: Equipment, s: SlotId, v: Item | null) => {
    const old = kit.slots[s];
    kit.slots[s] = v;
    ops.push(() => { kit.slots[s] = old; });
  };
  const into = (c: Cargo, v: Item): boolean => {
    if (!put(c, v)) return false;
    ops.push(() => {
      const i = c.stacks.findIndex((st) => sameItem(st.item, toKind(v)));
      if (i >= 0) c.takeAt(i, v.id === 'charge' ? v.count ?? 1 : 1);
    });
    return true;
  };
  // Off where it was.
  if (from.kind === 'slot') setSlot(from.kit, from.slot, null);
  else {
    from.cargo.takeAt(from.stack, it.id === 'charge' ? it.count ?? 1 : 1);
    ops.push(() => { put(from.cargo, it); });
  }
  if (handover) {
    const a = it.contents, b = back?.contents;
    it.contents = b ?? new Cargo(Infinity);
    if (back) back.contents = undefined;
    ops.push(() => {
      it.contents = a;
      if (back) back.contents = b;
    });
  }
  // On where it goes, and what was there back where it came from.
  if (to.kind === 'slot') setSlot(to.kit, to.slot, it);
  else if (!into(to.cargo, it)) return undo('No room there');
  if (back) {
    if (from.kind === 'slot') setSlot(from.kit, from.slot, back);
    else if (!into(from.cargo, back)) return undo('No room there');
  }
  const after = ctx.me.carriedKg();
  if (after > ctx.suitLimitKg + EPS && after > before + EPS) return undo('Suit at its limit');
  const now = ctx.me.backpack(), lim = ctx.me.stats().backpackKg;
  if (now && now === bag && now.kg() > lim + EPS && now.kg() > bagKg + EPS) return undo(backpackFullText(bagKg, lim));
  const load = ctx.load, loadKg = load?.kg() ?? 0;
  if (load && loadKg > load.limitKg + EPS && loadKg > loadBefore + EPS) {
    return undo(load.full(loadBefore));
  }
  return { ok: true };
}

/** What a look's worn items give (equipment design, 2): the screen previews a look this way before it is worn. */
export function statsOf(look: Look): Stats {
  const s = (k: WornSlot) => {
    const id = look[k];
    return id ? ITEMS[id].stats : null;
  };
  const suit = s('suit'), helmet = s('helmet'), breath = s('breath'), jet = s('jet'), pack = s('backpack'), boots = s('boots');
  const r = look.right;
  return {
    loadN: suit?.loadN ?? 0,
    lampRange: helmet?.lampRange ?? 0,
    survey: helmet?.survey ?? 0,
    airSeconds: breath?.airSeconds ?? 0,
    jetSeconds: jet?.jetSeconds ?? 0,
    jetLift: jet?.jetLift ?? 0,
    backpackKg: pack?.backpackKg ?? 0,
    stepUp: boots?.stepUp ?? T.equip.bare.stepUp,
    speed: boots?.speed ?? T.equip.bare.speed,
    toolTier: (r && ITEMS[r].stats.toolTier) || 0,
  };
}

/** An item as a save keeps it (equipment design, 8; hold design, 2). */
export function itemToJSON(it: Item): Record<string, unknown> {
  return {
    id: it.id,
    ...(it.pack !== undefined ? { pack: it.pack } : {}),
    ...(it.count !== undefined ? { count: it.count } : {}),
    ...(it.contents ? { contents: it.contents.toJSON() } : {}),
  };
}

/** Strict: an item as itemToJSON writes it; throws 'Item is corrupt' on anything else. */
export function itemFromJSON(v: unknown): Item {
  return readItem(v, () => {
    throw new Error('Item is corrupt');
  });
}

/** One crew member's slots (equipment design, 1 to 4). */
export class Equipment {
  readonly slots = Object.fromEntries(SLOT_IDS.map((s) => [s, null])) as Record<SlotId, Item | null>;

  /** Tier 1 of every worn slot (the backpack empty), nothing in the hands or on the belt. */
  static dressed(): Equipment {
    const e = new Equipment();
    e.slots.suit = { id: 'suit1' };
    e.slots.helmet = { id: 'helmet1' };
    e.slots.breath = { id: 'breath1' };
    e.slots.jet = { id: 'jet1' };
    e.slots.backpack = { id: 'backpack1', contents: new Cargo(Infinity) };
    e.slots.boots = { id: 'boots1' };
    return e;
  }

  /** The starting kit: dressed, laser 1 with a full pack in the right hand, charges on belt 1, a spare pack on belt 2. */
  static start(newPack: () => number): Equipment {
    const e = Equipment.dressed();
    e.slots.right = { id: 'laser1', pack: newPack() };
    e.slots.belt1 = { id: 'charge', count: T.equip.start.charges };
    e.slots.belt2 = { id: 'pack', pack: newPack() };
    return e;
  }

  /** What the worn backpack holds; null with no backpack (nothing can be picked up into it). */
  backpack(): Cargo | null {
    return this.slots.backpack?.contents ?? null;
  }

  stats(): Stats {
    return statsOf(this.look());
  }

  look(): Look {
    const out: Partial<Record<SlotId, ItemId>> & { badge?: number } = {};
    for (const s of SLOT_IDS) {
      const it = this.slots[s];
      if (it) out[s] = it.id;
    }
    if (this.badge) out.badge = this.badge;
    return out;
  }
  /** The badge its wearer has now, 0 for none: the journey's, told by the session and not kept here. */
  badge = 0;

  /** The suit's load (equipment design, 3): the hands, the belt and the backpack's contents; worn items do not count. */
  carriedKg(): number {
    let kg = 0;
    for (const s of HAND_SLOTS) {
      const it = this.slots[s];
      if (it) kg += itemMass(it);
    }
    return kg + (this.backpack()?.kg() ?? 0);
  }

  /** Everything on this kit, worn or carried. */
  kitKg(): number {
    let kg = 0;
    for (const s of SLOT_IDS) {
      const it = this.slots[s];
      if (it) kg += itemMass(it);
    }
    return kg;
  }

  /** Room left in the backpack under its own limit; 0 with none. */
  backpackFree(): number {
    const b = this.backpack();
    return b ? Math.max(0, this.stats().backpackKg - b.kg()) : 0;
  }

  /** Q: the two hands trade. */
  swapHands(): void {
    const r = this.slots.right;
    this.slots.right = this.slots.left;
    this.slots.left = r;
  }

  /** Keys 1 to 4: belt slot i and the right hand trade (an empty belt slot empties the hand). */
  beltKey(i: number): void {
    const b = BELT[i];
    if (!b) return;
    const r = this.slots.right;
    this.slots.right = this.slots[b];
    this.slots[b] = r;
  }

  /** Every battery pack on this kit: loose, loaded in a laser, in a slot or in the backpack. */
  packIds(): number[] {
    const out: number[] = [];
    for (const s of SLOT_IDS) {
      const p = this.slots[s]?.pack;
      if (p != null) out.push(p);
    }
    const b = this.backpack();
    if (b) out.push(...packIdsIn(b));
    return out;
  }

  /** The fullest loose pack in the left hand, on the belt or in the backpack (slot null, its stack); null for none. */
  fullestPack(charge: (id: number) => number): { slot: HandSlot | null; stack: number; id: number } | null {
    let best: { slot: HandSlot | null; stack: number; id: number } | null = null;
    let bestC = -1;
    for (const s of ['left', ...BELT] as HandSlot[]) {
      const it = this.slots[s];
      if (it?.id === 'pack' && it.pack != null && charge(it.pack) > bestC) {
        best = { slot: s, stack: -1, id: it.pack };
        bestC = charge(it.pack);
      }
    }
    this.backpack()?.stacks.forEach((st, i) => {
      const k = st.item;
      if (k.kind === 'item' && k.id === 'pack' && k.pack != null && charge(k.pack) > bestC) {
        best = { slot: null, stack: i, id: k.pack };
        bestC = charge(k.pack);
      }
    });
    return best;
  }

  /** Whether R would load a pack: a laser is in the right hand and a loose pack holds more than its own. */
  canSwapPack(charge: (id: number) => number): boolean {
    const r = this.slots.right;
    if (!r || !isLaser(r.id)) return false;
    const best = this.fullestPack(charge);
    return !!best && charge(best.id) > (r.pack != null ? charge(r.pack) : -1);
  }

  /** R: the fullest loose pack goes into the right hand's laser and the spent one takes its place; its id, or null. */
  swapPack(charge: (id: number) => number): number | null {
    if (!this.canSwapPack(charge)) return null;
    const r = this.slots.right!, best = this.fullestPack(charge)!, old = r.pack ?? null;
    r.pack = best.id;
    const spent: Item | null = old != null ? { id: 'pack', pack: old } : null;
    if (best.slot) this.slots[best.slot] = spent;
    else {
      const bag = this.backpack()!;
      bag.takeAt(best.stack, 1);
      if (spent) put(bag, spent);
    }
    return best.id;
  }

  /** Spends one charge of the right hand's stack; the hand empties with the last. */
  useCharge(): boolean {
    const r = this.slots.right;
    if (r?.id !== 'charge' || !r.count) return false;
    r.count--;
    if (r.count <= 0) this.slots.right = null;
    return true;
  }

  toJSON(): { v: 1; slots: Partial<Record<SlotId, unknown>> } {
    const slots: Partial<Record<SlotId, unknown>> = {};
    for (const s of SLOT_IDS) {
      const it = this.slots[s];
      if (!it) continue;
      slots[s] = itemToJSON(it);
    }
    return { v: 1, slots };
  }

  /** Strict: throws 'Equipment is corrupt' on anything a save of this class could not have written. */
  static fromJSON(j: unknown): Equipment {
    const bad = (): never => {
      throw new Error('Equipment is corrupt');
    };
    const o = j as { v?: unknown; slots?: unknown } | null;
    if (!o || typeof o !== 'object' || o.v !== 1 || !o.slots || typeof o.slots !== 'object') return bad();
    const e = new Equipment();
    for (const [k, v] of Object.entries(o.slots as Record<string, unknown>)) {
      if (!(SLOT_IDS as readonly string[]).includes(k)) bad();
      const s = k as SlotId;
      const it = readItem(v, bad);
      if (!fits(it, s, true)) bad();
      e.slots[s] = it;
    }
    return e;
  }
}

function readItem(v: unknown, bad: () => never): Item {
  const o = v as Record<string, unknown> | null;
  if (!o || typeof o !== 'object' || !isItemId(o.id)) return bad();
  const id = o.id;
  const nat = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;
  if (isLaser(id)) return o.pack === null || nat(o.pack) ? { id, pack: o.pack as number | null } : bad();
  if (id === 'pack') return nat(o.pack) ? { id, pack: o.pack } : bad();
  if (id === 'charge') return Number.isInteger(o.count) && (o.count as number) >= 1 ? { id, count: o.count as number } : bad();
  if (ITEMS[id].slot === 'backpack') {
    try {
      return { id, contents: o.contents === undefined ? new Cargo(Infinity) : Cargo.fromJSON(o.contents) };
    } catch {
      return bad();
    }
  }
  return { id };
}
