import type { CommodityId } from '../../data/resources';
import type { HeightField } from '../../planetgen/heightField';
import type { CellInfo, ColumnContext } from '../column';
import type { GeologyMeta } from '../model';

export type SystemKind =
  | 'porphyry' | 'skarn' | 'greisen' | 'nicu' | 'orogenic' | 'epithermal'
  | 'bif' | 'evaporite' | 'laterite' | 'placer' | 'redox' | 'kreep' | 'regolith'
  | 'meltSheet' | 'kimberlite' | 'metal' | 'cleanIce' | 'clathrate' | 'brineBands' | 'cryoDikes';

/** A zone of a system: its name, and what finding it tells a prospector. */
export interface Zone {
  name: string;
  meaning: string;
}

/** One placed deposit. Plain JSON, stored in the metadata. */
export interface Deposit {
  kind: SystemKind;
  /** Index in GeologyMeta.deposits. */
  id: number;
  /** Map centre, and the radius of a circle holding its halo; reach 0 means the whole planet. */
  x: number;
  z: number;
  reach: number;
  /** The intrusion, fault segment or layer it hangs on; −1 for none. */
  host: number;
  /** Reference height, m: core centre, boiling level, sheet top, pipe top. */
  y: number;
  /** Main size, m: stock radius, vein width, sheet thickness. */
  size: number;
  seed: number;
  /** Its commodities, in the order its zones use them, and their palette slots. */
  ores: CommodityId[];
  slots: number[];
  data: number[];
}

export type DepositDraft = Omit<Deposit, 'id' | 'slots'>;

export interface PlanContext {
  /** The geology so far: params, stack, datum, water table, faults, intrusions, craters, grid. */
  g: GeologyMeta;
  /** The base terrain. */
  base: HeightField;
  size: number;
  surfaceMin: number;
  surfaceMax: number;
  /** Seeded random numbers for this module only. */
  rand: () => number;
  /** Deposits accepted from modules planned earlier. */
  placed: readonly DepositDraft[];
}

export interface SystemModule {
  kind: SystemKind;
  /** Shown in the viewer: "Porphyry copper". */
  name: string;
  /** What the system is, in one sentence. */
  signs: string;
  /** Elements a geochemist would look for. */
  pathfinders: string;
  /** Zone codes are index + 1. */
  zones: readonly Zone[];
  /** Deposits for this planet; none where its rules fail. */
  plan(ctx: PlanContext): DepositDraft[];
  /** Changes the geology once the deposit is accepted (banded iron formation turns a layer to BIF). */
  accept?(d: DepositDraft, g: GeologyMeta): void;
  /**
   * Once per column that the deposit reaches, before any cell: fills `s` (SCRATCH numbers). May thin `c.regolith`.
   * The cheap per-column rejection for systems that cover the whole planet (reach 0) but touch little of it:
   * return false where the deposit writes nothing in this column (its `cell` is never called here), or a depth in
   * metres below the surface at and below which it writes nothing (its `cell` is skipped there). Nothing: no limit.
   * Column steps run in AGE_ORDER, and some rewrite `c.regolith` (porphyry gossan thins it; laterite caps it at 1 m,
   * and laterite is late in AGE_ORDER). A module earlier in AGE_ORDER sees the value before those later changes,
   * so it must not rely on `c.regolith` being final; its `cell` should read `out.cover` instead.
   */
  column?(d: Deposit, g: GeologyMeta, c: ColumnContext, s: Float64Array): number | false | void;
  /** Halo and ore for one cell. Runs after the host rock is decided, before caves and fluids. */
  cell(d: Deposit, g: GeologyMeta, c: ColumnContext, y: number, out: CellInfo, s: Float64Array): void;
  /** Where the ore core is, seen from a point, for hints; null where a direction means nothing (layers). */
  core?(d: Deposit, g: GeologyMeta, x: number, y: number, z: number): [number, number, number] | null;
}
