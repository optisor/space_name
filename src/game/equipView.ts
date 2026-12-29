import type { MuleKind } from '../data/mules';
import { ITEMS, type ItemId } from '../data/items';
import { TUNING as T } from '../data/tuning';
import { sameItem, type Cargo, type Stack } from './cargo';
import {
  BELT, SLOT_IDS, backpackFullText, isLoad, itemMass, loadFit, moveLoad, peek,
  type Equipment, type Item, type LoadEnd, type LoadFit, type LoadPlace, type Look, type MoveResult, type SlotId, type Spot, type Stats,
} from './equipment';
import { itemTitle, slotView, type SlotView } from './kitPlay';
import { formatMass, ofText, type ItemKind } from './mass';
import { itemName } from './pickup';
import { groundItemAt } from './groundItems';

/** What the equipment screen shows and how a drag resolves (equipment design, 5), without the page. */
export type StoreId = 'locker' | 'hold' | 'storage' | 'backpack' | 'mule' | 'heap' | 'body';

/** A place an item is dragged from or to, by name: the screen holds these, the session resolves them on a drop. */
export type SpotRef = { kind: 'slot'; owner: 'me' | 'body'; slot: SlotId } | { kind: 'store'; store: StoreId; stack: number };

export interface EquipContext {
  me: Equipment;
  /** A body within bodyReach (its hands, belt and backpack), or null. */
  body: Equipment | null;
  aboard: boolean;
  gravity: number;
  /**
   * The stores open now: the locker and hold aboard, the hold at the loading port, a storage unit's store at the unit,
   * the backpack when worn, the mule near (hold design, 1; logistics design, 1 and 3).
   */
  stores: Partial<Record<LoadPlace, Cargo>>;
  charge: (id: number) => number;
  commodities: readonly string[];
  /** What the worn suit bears on this planet. */
  suitLimitKg: number;
  /** The mule's jets while its tab is open (mule jets design, 7); absent or null otherwise. */
  muleJets?: MuleJetsView | null;
  /** Which mule it is and what the ship has for it, while its tab is open (mules design). */
  mules?: MulesView | null;
}

/** The mule's kind, and those to change it for: `n` in the ship (null: as many as you like), and why not now. */
export interface MulesView { kind: MuleKind; others: { kind: MuleKind; n: number | null; why: string | null }[] }

/** The mule's jets as its tab shows them: the tier, s of cooldown left, a look or jump under way. */
export interface MuleJetsView {
  tier: number;
  wait: number;
  busy: boolean;
}

/** The mule tab's Jump button (mule jets design, 7): its words and whether it may be pressed. */
export function jumpButton(v: MuleJetsView): { text: string; ok: boolean } {
  if (v.tier <= 0) return { text: 'No jets: a basic mule', ok: false };
  if (v.busy) return { text: 'Jumping…', ok: false };
  if (v.wait > 0) return { text: `Jets ${v.tier} cooling · ${Math.ceil(v.wait)} s`, ok: false };
  return { text: `Jump · Jets ${v.tier}`, ok: true };
}

/** A body's slots that can be taken from on the spot (equipment design, 7). */
export const BODY_REACH: readonly SlotId[] = ['right', 'left', ...BELT, 'backpack'];

export function storeTabs(c: EquipContext): StoreId[] {
  const out: StoreId[] = [];
  if (c.stores.locker) out.push('locker');
  if (c.stores.hold) out.push('hold');
  if (c.stores.storage) out.push('storage');
  if (c.stores.backpack) out.push('backpack');
  if (c.stores.mule) out.push('mule');
  if (c.stores.heap) out.push('heap');
  if (c.body) out.push('body');
  return out;
}

export function storeCargo(s: StoreId, c: EquipContext): Cargo | null {
  return s === 'body' ? c.body?.backpack() ?? null : c.stores[s] ?? null;
}

export function resolveSpot(r: SpotRef, c: EquipContext): Spot | null {
  if (r.kind === 'slot') {
    const kit = r.owner === 'me' ? c.me : c.body;
    return kit ? { kind: 'slot', kit, slot: r.slot } : null;
  }
  const cargo = storeCargo(r.store, c);
  return cargo ? { kind: 'store', cargo, stack: r.stack, handsOnly: r.store !== 'locker' } : null;
}

export function itemAt(r: SpotRef, c: EquipContext): Item | null {
  const s = resolveSpot(r, c);
  if (!s) return null;
  return s.kind === 'slot' ? s.kit.slots[s.slot] : peek(s.cargo, s.stack);
}

/** Where a stored item shows when hovered: its own kind's slot; a hand item in the right hand. */
export function previewSlot(it: Item): SlotId {
  const k = ITEMS[it.id].slot;
  return k === 'hand' ? 'right' : k;
}

export function previewLook(look: Look, slot: SlotId, id: ItemId): Look {
  return { ...look, [slot]: id };
}

export interface StatRow { icon: string; label: string; before: string | null; after: string; change: 'up' | 'down' | '' }

const ROWS: { icon: string; label: string; value: (s: Stats, g: number) => number; text: (v: number) => string }[] = [
  { icon: '🏋', label: 'Carry limit here', value: (s, g) => (g > 0 ? s.loadN / g : Infinity), text: (v) => (Number.isFinite(v) ? `${Math.round(v)} kg` : 'no limit') },
  { icon: '💨', label: 'Air', value: (s) => s.airSeconds / 60, text: (v) => `${Math.round(v)} min` },
  { icon: '🔥', label: 'Jet fuel', value: (s) => s.jetSeconds, text: (v) => (v > 0 ? `${v} s` : 'none') },
  { icon: '🎒', label: 'Backpack', value: (s) => s.backpackKg, text: (v) => (v > 0 ? `${v} kg` : 'none') },
  { icon: '🏃', label: 'Walk speed', value: (s) => T.onFoot.walk * s.speed, text: (v) => `${v.toFixed(1)} m/s` },
  { icon: '💡', label: 'Lamp', value: (s) => s.lampRange, text: (v) => (v > 0 ? `${v} m` : 'none') },
  { icon: '🥾', label: 'Step-up', value: (s) => s.stepUp, text: (v) => `${v} m` },
];

/** The stats panel (spec 5): the carry limit here, air, jet fuel, backpack, walk speed, lamp and step-up. */
export function statRows(before: Stats, after: Stats, gravity: number): StatRow[] {
  return ROWS.map((r) => {
    const a = r.value(before, gravity), b = r.value(after, gravity);
    const same = a === b || Math.abs(a - b) < 1e-9;
    return { icon: r.icon, label: r.label, before: same ? null : r.text(a), after: r.text(b), change: same ? '' : b > a ? 'up' : 'down' };
  });
}

export interface Tile { ref: SpotRef; view: SlotView; tier: number }

/** The pictures of a storage tab: a body's reachable slots first, then the items of the store (blocks and ore apart). */
export function storeTiles(s: StoreId, c: EquipContext): Tile[] {
  const out: Tile[] = [];
  if (s === 'body' && c.body) {
    for (const slot of BODY_REACH) {
      const it = c.body.slots[slot];
      if (it) out.push({ ref: { kind: 'slot', owner: 'body', slot }, view: slotView(it, c.charge)!, tier: ITEMS[it.id].tier });
    }
  }
  const cargo = storeCargo(s, c);
  cargo?.stacks.forEach((st, i) => {
    const it = peek(cargo, i);
    if (!it) return;
    const view = slotView(it, c.charge)!;
    if (it.id !== 'charge' && st.count > 1) view.count = st.count;
    out.push({ ref: { kind: 'store', store: s, stack: i }, view, tier: ITEMS[it.id].tier });
  });
  return out;
}

export type Px = readonly [number, number];
/** Where the two figures' pictures sit in the screen (layout C as approved). */
export const FIG = { frontX: 70, backX: 400, top: 20 } as const;

/** The slots' top-left corners: beside the front and back figures' projected anchors, the belt as a row under the hands. */
export function slotPositions(front: Readonly<Record<SlotId, Px>>, back: Readonly<Record<SlotId, Px>>): Record<SlotId, Px> {
  const f = (s: SlotId, dx: number, dy: number): Px => [front[s][0] + FIG.frontX + dx, front[s][1] + FIG.top + dy];
  const b = (s: SlotId, dx: number, dy: number): Px => [back[s][0] + FIG.backX + dx, back[s][1] + FIG.top + dy];
  const cx = (front.belt1[0] + front.belt4[0]) / 2 + FIG.frontX, y = Math.max(front.belt1[1], front.belt4[1]) + FIG.top + 85;
  return {
    helmet: f('helmet', -36, -70), suit: f('suit', -36, -36), right: f('right', -90, -36), left: f('left', 20, -36),
    boots: f('boots', -36, -30), belt1: [cx - 162, y], belt2: [cx - 80, y], belt3: [cx + 2, y], belt4: [cx + 84, y],
    breath: b('breath', -36, -60), jet: b('jet', 20, -36), backpack: b('backpack', -36, -10),
  };
}

/**
 * A string that changes whenever what the screen lays out changes (checked at the HUD's rate while it is open). Pack
 * charge is left out: packs charge aboard all the time, and the screen updates it in place rather than rebuilding
 * under a hover or a drag.
 */
export function contextKey(c: EquipContext): string {
  const kit = (k: Equipment | null) => (k ? SLOT_IDS.map((s) => {
    const it = k.slots[s];
    return it ? `${it.id}:${it.count ?? ''}:${it.pack != null ? 'p' : ''}` : '-';
  }).join(',') : 'none');
  const cargo = (x: Cargo | null | undefined) => (x ? x.stacks.map((s) => {
    const k = s.item.kind === 'item' ? s.item.id : s.item.kind === 'block' ? `b${s.item.material}` : `o${s.item.slot}`;
    return `${k}:${s.count}:${Math.round(s.kg)}:${s.keep ? 1 : 0}`;
  }).join(',') : 'none');
  return [kit(c.me), kit(c.body), c.aboard, c.gravity, Math.round(c.suitLimitKg), cargo(c.stores.locker), cargo(c.stores.hold),
    cargo(c.stores.storage), cargo(c.stores.backpack), cargo(c.stores.mule), cargo(c.body?.backpack()),
    c.muleJets ? `${c.muleJets.tier}:${Math.ceil(c.muleJets.wait)}:${c.muleJets.busy ? 1 : 0}` : 'none',
    c.mules ? JSON.stringify(c.mules) : 'none'].join('|');
}

/** Said of a load dragged onto the Body tab: a body's own load stays with it. */
export const BODY_LOAD = "A body's load comes home with the body";

/** Each store's name in the screen's words. */
export const STORE_NAME: Readonly<Record<StoreId, string>> = {
  locker: 'Locker', hold: 'Hold', storage: 'Storage unit', backpack: 'Backpack', mule: 'Mule', heap: 'Heap', body: 'Body',
};

/** Why a tool, pack or charge may not go in a store that takes only blocks and ore (the hold, a storage unit), or null. */
export function loadsOnly(s: StoreId): string | null {
  return s === 'hold' ? 'Only blocks and ore go in the hold' : s === 'storage' ? 'Only blocks and ore go in the storage unit' : s === 'heap' ? 'Only blocks and ore go on the heap' : null;
}

/**
 * A store as the end of a load move (hold design, 1): the hold, a storage unit and the mule to their limits; the backpack to its own
 * limit and the suit's, worded by whichever binds; the locker (which refuses loads); none for a body.
 */
export function loadEnd(s: StoreId, c: EquipContext): LoadEnd | null {
  if (s === 'body') return null;
  const cargo = c.stores[s];
  if (!cargo) return null;
  if (s === 'backpack') {
    const own = c.me.stats().backpackKg, carried = c.me.carriedKg(), bagFree = own - cargo.kg(), suitFree = c.suitLimitKg - carried;
    const suitText = `Suit at its limit (${ofText(carried, c.suitLimitKg)})`;
    return {
      place: s, cargo, capKg: Math.min(own, c.suitLimitKg), freeKg: Math.max(0, Math.min(bagFree, suitFree)),
      full: bagFree <= suitFree ? backpackFullText(cargo.kg(), own) : suitText,
      ...(c.suitLimitKg < own ? { heavy: suitText } : {}),
    };
  }
  return { place: s, cargo, capKg: cargo.limitKg, freeKg: cargo.free(), full: `${STORE_NAME[s]} full (${ofText(cargo.kg(), cargo.limitKg)})` };
}

/** The blocks or ore of a store's stack, or null (an item, a slot, or no such stack). */
export function loadAt(r: SpotRef, c: EquipContext): Stack | null {
  if (r.kind !== 'store') return null;
  const s = storeCargo(r.store, c)?.stacks[r.stack];
  return s && isLoad(s.item) ? s : null;
}

/** How many of a dragged block or ore stack fit in a store, or why none (hold design, 1 and 3). */
export function fitLoad(from: SpotRef, to: StoreId, c: EquipContext): LoadFit {
  if (to === 'body') return { ok: false, why: BODY_LOAD };
  const cargo = from.kind === 'store' && from.store !== 'body' ? storeCargo(from.store, c) : null, end = loadEnd(to, c);
  return cargo && end && from.kind === 'store' ? loadFit(cargo, from.stack, end) : { ok: false, why: 'Out of reach' };
}

/** The status line under a drag over a tab: "Mule: 1.8 of 10 t, 5 fit", or why not. */
export function fitText(f: LoadFit, to: StoreId, c: EquipContext): string {
  if (!f.ok) return f.why;
  if (to === 'heap') return 'Onto the heap';
  const cargo = storeCargo(to, c)!, lim = to === 'backpack' ? c.me.stats().backpackKg : cargo.limitKg;
  return `${STORE_NAME[to]}: ${ofText(cargo.kg(), lim)}, ${f.n} ${f.n === 1 ? 'fits' : 'fit'}`;
}

/** What a drag over a store's tab would do: green with how many fit, red with why not, or nothing over its own tab. */
export function tabVerdict(r: SpotRef, to: StoreId, c: EquipContext): { ok: boolean; text: string } | null {
  if (r.kind === 'store' && r.store === to) return null;
  if (loadAt(r, c)) {
    const f = fitLoad(r, to, c);
    return { ok: f.ok, text: fitText(f, to, c) };
  }
  const only = loadsOnly(to);
  return only ? { ok: false, text: only } : { ok: true, text: '' };
}

/**
 * What a drag over the Set down strip would do (hold design, 1): green for blocks, ore and the tools, packs and charges
 * of your own, red with the reason for worn kit and for anything of a body's.
 */
export function groundVerdict(r: SpotRef, c: EquipContext): { ok: boolean; text: string } {
  if ((r.kind === 'slot' && r.owner === 'body') || (r.kind === 'store' && r.store === 'body')) return { ok: false, text: 'Take it from the body first' };
  if (loadAt(r, c)) return { ok: true, text: '' };
  const spot = resolveSpot(r, c);
  if (!spot) return { ok: false, text: 'Out of reach' };
  const g = groundItemAt(spot, c.aboard);
  return g.ok ? { ok: true, text: '' } : { ok: false, text: g.why };
}

/** Moves n of a store's block or ore stack into another store, by name (hold design, 1). */
export function moveLoadAt(from: SpotRef, to: StoreId, n: number, c: EquipContext): MoveResult {
  if (to === 'body') return { ok: false, why: BODY_LOAD };
  const cargo = from.kind === 'store' && from.store !== 'body' ? storeCargo(from.store, c) : null, end = loadEnd(to, c);
  return cargo && end && from.kind === 'store' ? moveLoad(cargo, from.stack, end, n) : { ok: false, why: 'Out of reach' };
}

/** The same blocks or ore found again in their store (it may have changed meanwhile): their stack now, or null. */
export function refindLoad(r: SpotRef, item: ItemKind, c: EquipContext): SpotRef | null {
  if (r.kind !== 'store') return null;
  const i = storeCargo(r.store, c)?.stacks.findIndex((s) => sameItem(s.item, item)) ?? -1;
  return i >= 0 ? { kind: 'store', store: r.store, stack: i } : null;
}

/** A block or ore stack as a picture tile (hold design, 1): the picture comes from the block's material or the ore's commodity. */
export interface LoadTile {
  ref: SpotRef;
  item: ItemKind;
  count: number;
  kg: number;
  keep: boolean;
  /** The ore's commodity id, or null for a block. */
  commodity: string | null;
  /** The tooltip: name, count and mass, and in the backpack what a click does. */
  title: string;
}

export function loadTiles(s: StoreId, c: EquipContext): LoadTile[] {
  const out: LoadTile[] = [];
  storeCargo(s, c)?.stacks.forEach((st, i) => {
    if (st.item.kind === 'item') return;
    const name = itemName(st.item, c.commodities);
    const keep = s !== 'backpack' ? '' : st.keep ? ' · kept when the lander unloads (click to unmark)' : ' · click to keep it when the lander unloads';
    out.push({
      ref: { kind: 'store', store: s, stack: i }, item: st.item, count: st.count, kg: st.kg, keep: st.keep,
      commodity: st.item.kind === 'ore' ? c.commodities[st.item.slot - 1] ?? null : null,
      title: `${name}${st.count > 1 ? ` × ${st.count}` : ''} · ${formatMass(st.kg)}${keep}${s === 'heap' || s === 'body' ? '' : ' · right-click: throw it out'}`,
    });
  });
  return out;
}

/** A store's fill bar under the tabs (hold design, 1): its text, how full (0 to 1), and red while over a limit. */
export interface FillBar { text: string; share: number; over: boolean }

export function fillBar(s: StoreId, c: EquipContext): FillBar | null {
  const cargo = storeCargo(s, c);
  if (!cargo) return null;
  if (s === 'backpack') {
    const carried = c.me.carriedKg(), own = c.me.stats().backpackKg;
    if (carried > c.suitLimitKg + 1e-9) return { text: `Load ${ofText(carried, c.suitLimitKg, ' / ')}: over the suit's limit`, share: 1, over: true };
    return own > 0 ? { text: `Backpack ${ofText(cargo.kg(), own, ' / ')}`, share: Math.min(1, cargo.kg() / own), over: false } : null;
  }
  if (s === 'heap') return { text: `Heap ${formatMass(cargo.kg())}`, share: 0, over: false };
  if (s !== 'hold' && s !== 'mule' && s !== 'storage') return null;
  return { text: `${STORE_NAME[s]} ${ofText(cargo.kg(), cargo.limitKg, ' / ')}`, share: Math.min(1, cargo.kg() / cargo.limitKg), over: false };
}

/** What is dragged, in words for the Set down strip: "Sand block × 3 · 4.8 t", "Charge × 30 · 75 kg"; '' for nothing. */
export function dragTitle(r: SpotRef, c: EquipContext): string {
  const s = loadAt(r, c);
  if (s) return `${itemName(s.item, c.commodities)}${s.count > 1 ? ` × ${s.count}` : ''} · ${formatMass(s.kg)}`;
  const it = itemAt(r, c);
  return it ? `${itemTitle(slotView(it, c.charge)!)} · ${formatMass(itemMass(it))}` : '';
}
