/** Every equipment item (equipment design, 2): its slot kind, tier, name, mass and what it gives. */
export type SlotKind = 'suit' | 'helmet' | 'breath' | 'jet' | 'backpack' | 'boots' | 'hand';
export type ItemId =
  | 'suit1' | 'suit2' | 'suit3' | 'helmet1' | 'helmet2' | 'helmet3' | 'breath1' | 'breath2' | 'breath3'
  | 'jet1' | 'jet2' | 'jet3' | 'backpack1' | 'backpack2' | 'backpack3' | 'boots1' | 'boots2' | 'boots3'
  | 'laser1' | 'laser2' | 'laser3' | 'pack' | 'charge' | 'fuel';

export interface ItemStats {
  /** Suit: N borne beyond itself; the carry limit is loadN / gravity. */
  loadN?: number;
  /** Helmet: m the lamp reaches, 0 for none; m behind the aimed block the visor display reads, 0 for none. */
  lampRange?: number;
  survey?: number;
  /** Breathing pack: s of air when full. */
  airSeconds?: number;
  /** Jetpack: s of thrust when full, and m/s² of lift above gravity. */
  jetSeconds?: number;
  jetLift?: number;
  /** Backpack: its own mass limit, kg. */
  backpackKg?: number;
  /** Boots: m climbed without jumping, and the factor on walk and run speed. */
  stepUp?: number;
  speed?: number;
  /** Laser: the tool tier (the damage tier of tierDamage). */
  toolTier?: number;
}

export interface ItemDef {
  id: ItemId;
  slot: SlotKind;
  tier: 1 | 2 | 3;
  /** Shown only in tooltips. */
  name: string;
  /** Mass of one, kg (per charge for a stack of charges). */
  kg: number;
  stats: Readonly<ItemStats>;
}

const def = (id: ItemId, slot: SlotKind, tier: 1 | 2 | 3, name: string, kg: number, stats: ItemStats = {}): ItemDef =>
  ({ id, slot, tier, name, kg, stats });

export const ITEMS: Readonly<Record<ItemId, ItemDef>> = {
  // Suit masses only weigh a body on the mule (worn items never count against the load).
  suit1: def('suit1', 'suit', 1, 'Slim suit', 10, { loadN: 300 }),
  suit2: def('suit2', 'suit', 2, "Miner's suit", 14, { loadN: 400 }),
  suit3: def('suit3', 'suit', 3, 'Hard suit', 20, { loadN: 550 }),
  helmet1: def('helmet1', 'helmet', 1, 'Basic helmet', 3, { lampRange: 0, survey: 0 }),
  helmet2: def('helmet2', 'helmet', 2, 'Lamp helmet', 4, { lampRange: 15, survey: 0 }),
  helmet3: def('helmet3', 'helmet', 3, 'Survey helmet', 5, { lampRange: 30, survey: 3 }),
  breath1: def('breath1', 'breath', 1, 'Breathing pack, 10 min', 12, { airSeconds: 600 }),
  breath2: def('breath2', 'breath', 2, 'Breathing pack, 20 min', 16, { airSeconds: 1200 }),
  breath3: def('breath3', 'breath', 3, 'Breathing pack, 40 min', 22, { airSeconds: 2400 }),
  jet1: def('jet1', 'jet', 1, 'Jetpack, 3 s', 15, { jetSeconds: 3, jetLift: 5 }),
  jet2: def('jet2', 'jet', 2, 'Jetpack, 5 s', 20, { jetSeconds: 5, jetLift: 6 }),
  jet3: def('jet3', 'jet', 3, 'Jetpack, 8 s', 26, { jetSeconds: 8, jetLift: 8 }),
  backpack1: def('backpack1', 'backpack', 1, 'Backpack, 60 kg', 3, { backpackKg: 60 }),
  backpack2: def('backpack2', 'backpack', 2, 'Backpack, 120 kg', 4, { backpackKg: 120 }),
  backpack3: def('backpack3', 'backpack', 3, 'Backpack, 200 kg', 6, { backpackKg: 200 }),
  boots1: def('boots1', 'boots', 1, 'Boots', 3, { stepUp: 0.55, speed: 1 }),
  boots2: def('boots2', 'boots', 2, 'Strider boots', 4, { stepUp: 0.7, speed: 1.1 }),
  boots3: def('boots3', 'boots', 3, 'Climber boots', 5, { stepUp: 0.85, speed: 1.2 }),
  laser1: def('laser1', 'hand', 1, 'Laser 1', 9, { toolTier: 1 }),
  laser2: def('laser2', 'hand', 2, 'Laser 2', 9, { toolTier: 2 }),
  laser3: def('laser3', 'hand', 3, 'Laser 3', 9, { toolTier: 3 }),
  pack: def('pack', 'hand', 1, 'Battery pack', 4),
  charge: def('charge', 'hand', 1, 'Charge', 2.5),
  // Reactor fuel (reactors design): enriched uranium in a 1 kg canister, loaded into a reactor at its screen.
  fuel: def('fuel', 'hand', 1, 'Fuel canister', 1),
};

export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

export function isItemId(v: unknown): v is ItemId {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(ITEMS, v);
}
