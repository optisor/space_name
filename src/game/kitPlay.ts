import { ITEMS, type ItemId } from '../data/items';
import { BELT, isLaser, type Equipment, type Item } from './equipment';
import type { Kit } from './player';

/**
 * The worn kit in play (equipment design, 2 and 4): the tool the right hand gives the scene, its tier, what the
 * walker gets from the boots and jetpack, what the HUD shows of the hands and belt, and why R or stepping out is
 * refused. Pure, so the session only wires them.
 */

/** One slot as the HUD shows it: the item, a stack's count, a pack's (or a laser's loaded pack's) charge. */
export interface SlotView { id: ItemId; count?: number; charge?: number }
export interface HandsView { right: SlotView | null; left: SlotView | null; belt: (SlotView | null)[] }

export function handTool(it: Item | null): 'laser' | 'charge' | 'fly' {
  if (!it) return 'fly';
  if (isLaser(it.id)) return 'laser';
  return it.id === 'charge' ? 'charge' : 'fly';
}

/** The debug panel's override, else the right hand's laser tier, else 1 (spec 2). */
export function toolTier(kit: Equipment, override: number | null): number {
  return override ?? (kit.stats().toolTier || 1);
}

/** The walker's numbers from the boots and the jetpack, written into `out`. */
export function moveKit(kit: Equipment, out: Kit): Kit {
  const s = kit.stats();
  out.stepUp = s.stepUp;
  out.speed = s.speed;
  out.jetSeconds = s.jetSeconds;
  out.jetLift = s.jetLift;
  return out;
}

export function slotView(it: Item | null, charge: (id: number) => number): SlotView | null {
  if (!it) return null;
  if (it.id === 'charge') return { id: it.id, count: it.count ?? 1 };
  if (it.pack != null) return { id: it.id, charge: charge(it.pack) };
  return { id: it.id };
}

export function handsView(kit: Equipment, charge: (id: number) => number): HandsView {
  return {
    right: slotView(kit.slots.right, charge),
    left: slotView(kit.slots.left, charge),
    belt: BELT.map((s) => slotView(kit.slots[s], charge)),
  };
}

/** Why R loads nothing. */
export function swapRefusal(kit: Equipment, charge: (id: number) => number): string {
  if (!isLaser(kit.slots.right?.id)) return 'No laser in hand';
  return kit.fullestPack(charge) ? 'No pack holds more charge' : 'No battery packs on you';
}

/** Why stepping out is refused (equipment design, 5: the breathing pack and helmet come off only aboard), or null. */
export function stepOutRefusal(kit: Equipment): string | null {
  const s = kit.slots;
  return s.suit && s.helmet && s.breath ? null : 'Put on a suit, a helmet and a breathing pack to step out';
}

/** A slot's tooltip: the item's name with a stack's count or a pack's charge (names show only in tooltips). */
export function itemTitle(v: SlotView): string {
  const name = ITEMS[v.id].name;
  if (v.count !== undefined) return `${name} × ${v.count}`;
  if (v.id === 'pack') return `${name} · ${Math.round((v.charge ?? 0) * 100)}%`;
  if (v.id.startsWith('laser')) return v.charge === undefined ? `${name} · no pack` : `${name} · pack ${Math.round(v.charge * 100)}%`;
  return name;
}
