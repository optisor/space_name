import { ITEMS, type ItemId } from '../data/items';
import { TUNING as T } from '../data/tuning';
import type { Cargo } from './cargo';
import { BELT, SLOT_IDS, peek, type Equipment, type Item, type Look, type SlotId, type Spot, type Stats } from './equipment';
import { slotView, type SlotView } from './kitPlay';
import { itemColour, itemName } from './pickup';

/** What the equipment screen shows and how a drag resolves (equipment design, 5), without the page. */
export type StoreId = 'locker' | 'backpack' | 'mule' | 'body';

/** A place an item is dragged from or to, by name: the screen holds these, the session resolves them on a drop. */
export type SpotRef = { kind: 'slot'; owner: 'me' | 'body'; slot: SlotId } | { kind: 'store'; store: StoreId; stack: number };

export interface EquipContext {
  me: Equipment;
  /** A body within bodyReach (its hands, belt and backpack), or null. */
  body: Equipment | null;
  aboard: boolean;
  gravity: number;
  /** The stores open now: the locker aboard, the backpack when worn, the mule within muleReach. */
  stores: Partial<Record<'locker' | 'backpack' | 'mule', Cargo>>;
  charge: (id: number) => number;
  commodities: readonly string[];
}

/** A body's slots that can be taken from on the spot (equipment design, 7). */
export const BODY_REACH: readonly SlotId[] = ['right', 'left', ...BELT, 'backpack'];

export function storeTabs(c: EquipContext): StoreId[] {
  const out: StoreId[] = [];
  if (c.stores.locker) out.push('locker');
  if (c.stores.backpack) out.push('backpack');
  if (c.stores.mule) out.push('mule');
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

export interface LooseLine { stack: number; name: string; colour: number; count: number; kg: number; keep: boolean }

/** Blocks and ore in a store, with their keep marks (the backpack's stay with you when the lander unloads). */
export function looseLines(cargo: Cargo, commodities: readonly string[]): LooseLine[] {
  const out: LooseLine[] = [];
  cargo.stacks.forEach((s, i) => {
    if (s.item.kind === 'item') return;
    out.push({ stack: i, name: itemName(s.item, commodities), colour: itemColour(s.item, commodities), count: s.count, kg: s.kg, keep: s.keep });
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
  const cargo = (x: Cargo | null | undefined) => (x ? x.stacks.map((s) =>
    `${s.item.kind === 'item' ? s.item.id : ''}:${s.count}:${Math.round(s.kg)}:${s.keep ? 1 : 0}`).join(',') : 'none');
  return [kit(c.me), kit(c.body), c.aboard, c.gravity, cargo(c.stores.locker), cargo(c.stores.backpack), cargo(c.stores.mule),
    cargo(c.body?.backpack())].join('|');
}
