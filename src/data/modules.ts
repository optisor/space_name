import { CRYO_ICE, ICE, ICE_CRUST, ICY_ROCK, METHANE_ICE, STAINED_ICE } from '../geology/materials';
import type { CommodityId } from './resources';
import { TUNING as T } from './tuning';

/** The machines (base part 1b, 1): bought items, standing on legs, placed and taken back in build mode. */
export type MachineKind = 'solar' | 'extractor' | 'generator' | 'storage' | 'battery' | 'smr' | 'bigreactor' | 'enricher' | 'venttap' | 'yardarm' | 'fuelmaker' | 'railcrane' | 'launcher';
export type ModuleKind = MachineKind;
export const MODULE_KINDS: readonly ModuleKind[] = ['solar', 'extractor', 'generator', 'storage', 'battery', 'smr', 'bigreactor', 'enricher', 'venttap', 'yardarm', 'fuelmaker', 'railcrane', 'launcher'];
export const isMachineKind = (v: unknown): v is MachineKind => typeof v === 'string' && (MODULE_KINDS as readonly string[]).includes(v);

export interface ModuleDef {
  kind: ModuleKind;
  name: string;
  /** Footprint half extents in the machine's frame, m (x across, z along). */
  half: { x: number; z: number };
  /** M from the floor to the top. */
  height: number;
  /** The solar array's rated output, the generator's and the extractor's most drawn, kW. */
  kw: number;
  /** Where the four legs stand, as a share of the half extents. */
  legs: number;
}

/** Every machine's size and power (base design, 2). */
export const MODULES: Readonly<Record<ModuleKind, ModuleDef>> = {
  solar: { kind: 'solar', name: 'Solar array', half: { x: 2, z: 1.25 }, height: 3.2, kw: 2, legs: 0.85 },
  extractor: { kind: 'extractor', name: 'Water extractor', half: { x: 1.25, z: 1.25 }, height: 2.5, kw: 2, legs: 0.85 },
  generator: { kind: 'generator', name: 'Oxygen generator', half: { x: 1, z: 1 }, height: 2, kw: 3, legs: 0.85 },
  storage: { kind: 'storage', name: 'Storage unit', half: { x: 0.9, z: 0.9 }, height: 2.6, kw: 0, legs: 0.85 },
  /** A power source (mines stage 2): holds power.batteryKWh, wired at its access point. */
  battery: { kind: 'battery', name: 'Battery', half: { x: 0.6, z: 0.6 }, height: 1.3, kw: 0, legs: 0.85 },
  /** Reactors (reactors design): power sources wired at their access point, giving `kw` at full power. */
  smr: { kind: 'smr', name: 'Small reactor', half: { x: 1.5, z: 1.5 }, height: 3.5, kw: 100, legs: 0.85 },
  bigreactor: { kind: 'bigreactor', name: 'Reactor', half: { x: 8, z: 4 }, height: 8, kw: 1000, legs: 0.9 },
  /** Makes reactor fuel from uranium ore (reactors design), drawing at most `kw`. */
  enricher: { kind: 'enricher', name: 'Enricher', half: { x: 1, z: 1 }, height: 2.6, kw: 5, legs: 0.85 },
  /** Over a gas vent (surface decor design, 8): fills the base's water store, drawing at most `kw`. */
  venttap: { kind: 'venttap', name: 'Vent tap', half: { x: 0.9, z: 0.9 }, height: 2.2, kw: 1, legs: 0.85 },
  /** A storage yard's tower arm (storage yard design): this is its mast's foot; the pad round it is in yardPlace. */
  yardarm: { kind: 'yardarm', name: 'Storage yard', half: { x: 1.5, z: 1.5 }, height: 2.4, kw: 5, legs: 0 },
  /** Makes ship's fuel from water (flight design, part 4), drawing at most `kw`. */
  fuelmaker: { kind: 'fuelmaker', name: 'Fuel maker', half: { x: 1.2, z: 0.9 }, height: 2.3, kw: 5, legs: 0.85 },
  /** A storage yard's rail crane (storage yard design): this is its tray; its rails and pad are in yardPlace. */
  railcrane: { kind: 'railcrane', name: 'Rail crane', half: { x: 1.5, z: 1.5 }, height: 0.2, kw: 5, legs: 0 },
  /** Shoots what belts bring it into orbit (cargo launcher design), drawing at most `kw`. */
  launcher: { kind: 'launcher', name: 'Cargo launcher', half: { x: 2.5, z: 2.5 }, height: 18.5, kw: 20, legs: 0.85 },
};

/** Water ore is all water. */
export const WATER_ORE: CommodityId = 'water';

/** The ore the enricher takes (reactors design). */
export const URANIUM_ORE: CommodityId = 'uranium';

/** Share of a block's mass that is water (base design, 3). */
export const WATER_SHARE: Readonly<Record<number, number>> = {
  [ICE]: 1, [ICE_CRUST]: 0.9, [STAINED_ICE]: 0.9, [CRYO_ICE]: 0.85, [METHANE_ICE]: 0.5, [ICY_ROCK]: 0.4,
};

/** A block material's water share; 0 for one holding none. */
export const waterShare = (material: number): number => WATER_SHARE[material] ?? 0;

/** What build mode places, in the bar's order. */
export type BuildKind = MachineKind | 'hatch' | 'belt' | 'pole' | 'lamp' | 'polelamp' | 'upbelt' | 'fork' | 'lift' | 'biglift' | 'rail';
export const BUILD_KINDS: readonly BuildKind[] = ['solar', 'extractor', 'generator', 'hatch', 'storage', 'belt', 'pole', 'battery', 'lamp', 'polelamp', 'upbelt', 'lift', 'biglift', 'smr', 'bigreactor', 'enricher', 'venttap', 'yardarm', 'fork', 'fuelmaker', 'railcrane', 'rail', 'launcher'];
/** The build bar's groups, in order; every build kind is in exactly one. */
export interface BuildGroup { readonly name: string; readonly kinds: readonly BuildKind[] }
export const BUILD_GROUPS: readonly BuildGroup[] = [
  { name: 'Power & light', kinds: ['solar', 'battery', 'pole', 'lamp', 'polelamp', 'smr', 'bigreactor'] },
  { name: 'Machines', kinds: ['extractor', 'generator', 'storage', 'enricher', 'venttap', 'fuelmaker'] },
  { name: 'Moving things', kinds: ['belt', 'upbelt', 'fork', 'lift', 'biglift', 'yardarm', 'railcrane', 'rail', 'launcher'] },
  { name: 'Rooms', kinds: ['hatch'] },
];
export const isBuildKind = (v: unknown): v is BuildKind => typeof v === 'string' && (BUILD_KINDS as readonly string[]).includes(v);
export const BUILD_NAMES: Readonly<Record<BuildKind, string>> = {
  solar: 'Solar array', extractor: 'Water extractor', generator: 'Oxygen generator', hatch: 'Airlock hatch', storage: 'Storage unit', belt: 'Belt',
  pole: 'Power pole', battery: 'Battery', lamp: 'Wall lamp', polelamp: 'Pole lamp', upbelt: 'Upright belt', fork: 'Belt fork', lift: 'Lift', biglift: 'Big lift',
  smr: 'Small reactor', bigreactor: 'Reactor', enricher: 'Enricher', venttap: 'Vent tap', yardarm: 'Storage yard', fuelmaker: 'Fuel maker', railcrane: 'Rail crane', rail: 'Crane rail', launcher: 'Cargo launcher',
};
/** The lander's starter kit on each planet (base part 1b, 1); belts and upright belts count metres. */
export const STARTER_KIT: Readonly<Record<BuildKind, number>> = {
  solar: 1, extractor: 1, generator: 1, hatch: 2, storage: 2, belt: 100, pole: 20, battery: 2, lamp: 20, polelamp: 10, upbelt: T.belts.upKit, fork: T.belts.forkKit, lift: 1, biglift: 1,
  // The big reactor starts at 0 and arrives later (reactors design).
  smr: 1, bigreactor: 0, enricher: 1, venttap: 1, yardarm: 1, fuelmaker: 1, railcrane: 1, rail: 6, launcher: 0,
};
/** Base part 1's modules, removed from old saves with their cost given back (base part 1b, 6). */
export const LEGACY_KINDS: readonly string[] = ['habitat', 'corridor', 'airlock'];
