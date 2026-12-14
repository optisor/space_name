import { CRYO_ICE, ICE, ICE_CRUST, ICY_ROCK, METHANE_ICE, STAINED_ICE } from '../geology/materials';
import type { CommodityId } from './resources';

/** The base's modules (base design, 2), in the build strip's order: keys 1 to 6 choose them. */
export type ModuleKind = 'habitat' | 'airlock' | 'corridor' | 'solar' | 'extractor' | 'generator';
export const MODULE_KINDS: readonly ModuleKind[] = ['habitat', 'airlock', 'corridor', 'solar', 'extractor', 'generator'];
export const isModuleKind = (v: unknown): v is ModuleKind => typeof v === 'string' && (MODULE_KINDS as readonly string[]).includes(v);

/** A port in the module's frame, at its floor: where another pressurised module joins; n points out. */
export interface Port { x: number; z: number; nx: number; nz: number }
/** Kg of each building material from the lander's hold. */
export interface Cost { metal: number; copper: number; rock: number }

export interface ModuleDef {
  kind: ModuleKind;
  name: string;
  /** Footprint half extents in the module's frame, m (x across, z along). */
  half: { x: number; z: number };
  /** M from the floor to the top. */
  height: number;
  ports: readonly Port[];
  pressurised: boolean;
  cost: Readonly<Cost>;
  /** The solar array's rated output, the generator's and the extractor's most drawn, kW; 0 for the rest. */
  kw: number;
  /** Where the four legs stand, as a share of the half extents. */
  legs: number;
}

const def = (d: ModuleDef): ModuleDef => d;

/** Every module's size, ports, costs and power (base design, 2). The frame's +z is the module's "along". */
export const MODULES: Readonly<Record<ModuleKind, ModuleDef>> = {
  habitat: def({
    kind: 'habitat', name: 'Habitat', half: { x: 3.5, z: 3.5 }, height: 3.6,
    ports: [{ x: 0, z: -3.5, nx: 0, nz: -1 }, { x: 0, z: 3.5, nx: 0, nz: 1 }],
    pressurised: true, cost: { metal: 600, copper: 40, rock: 1500 }, kw: 0, legs: 0.7,
  }),
  airlock: def({
    kind: 'airlock', name: 'Airlock', half: { x: 1.2, z: 1.3 }, height: 2.4,
    ports: [{ x: 0, z: -1.3, nx: 0, nz: -1 }],
    pressurised: true, cost: { metal: 250, copper: 20, rock: 0 }, kw: 0, legs: 0.85,
  }),
  corridor: def({
    kind: 'corridor', name: 'Corridor', half: { x: 1.1, z: 2 }, height: 2.2,
    ports: [{ x: 0, z: -2, nx: 0, nz: -1 }, { x: 0, z: 2, nx: 0, nz: 1 }],
    pressurised: true, cost: { metal: 150, copper: 0, rock: 400 }, kw: 0, legs: 0.85,
  }),
  solar: def({
    kind: 'solar', name: 'Solar array', half: { x: 2, z: 1.25 }, height: 3.2, ports: [],
    pressurised: false, cost: { metal: 60, copper: 30, rock: 120 }, kw: 2, legs: 0.85,
  }),
  extractor: def({
    kind: 'extractor', name: 'Water extractor', half: { x: 1.25, z: 1.25 }, height: 2.5, ports: [],
    pressurised: false, cost: { metal: 200, copper: 40, rock: 0 }, kw: 2, legs: 0.85,
  }),
  generator: def({
    kind: 'generator', name: 'Oxygen generator', half: { x: 1, z: 1 }, height: 2, ports: [],
    pressurised: false, cost: { metal: 180, copper: 60, rock: 0 }, kw: 3, legs: 0.85,
  }),
};

/** Metal is paid from these ores, in this order (base design, 2). */
export const METAL_ORES: readonly CommodityId[] = ['iron', 'nickel', 'aluminium', 'titanium'];
/** Water ore is all water. */
export const WATER_ORE: CommodityId = 'water';

/** Share of a block's mass that is water (base design, 3). */
export const WATER_SHARE: Readonly<Record<number, number>> = {
  [ICE]: 1, [ICE_CRUST]: 0.9, [STAINED_ICE]: 0.9, [CRYO_ICE]: 0.85, [METHANE_ICE]: 0.5, [ICY_ROCK]: 0.4,
};

/** A block material's water share; 0 for one holding none. */
export const waterShare = (material: number): number => WATER_SHARE[material] ?? 0;

/** The machines (base part 1b, 1): bought items, placed and taken back in build mode. */
export type MachineKind = 'solar' | 'extractor' | 'generator';
export const isMachineKind = (v: unknown): v is MachineKind => v === 'solar' || v === 'extractor' || v === 'generator';
/** What build mode places, in the strip's order: keys 1 to 4 choose them. */
export type BuildKind = MachineKind | 'hatch';
export const BUILD_KINDS: readonly BuildKind[] = ['solar', 'extractor', 'generator', 'hatch'];
export const isBuildKind = (v: unknown): v is BuildKind => typeof v === 'string' && (BUILD_KINDS as readonly string[]).includes(v);
export const BUILD_NAMES: Readonly<Record<BuildKind, string>> = {
  solar: 'Solar array', extractor: 'Water extractor', generator: 'Oxygen generator', hatch: 'Airlock hatch',
};
/** The lander's starter kit on each planet (base part 1b, 1). */
export const STARTER_KIT: Readonly<Record<BuildKind, number>> = { solar: 1, extractor: 1, generator: 1, hatch: 2 };
/** Base part 1's modules, removed from old saves with their cost given back (base part 1b, 6). */
export const LEGACY_KINDS: readonly string[] = ['habitat', 'corridor', 'airlock'];
