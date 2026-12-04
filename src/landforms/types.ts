import type { PlanetType } from '../data/planetTypes';
import type { Band, CellInfo, ColumnContext } from '../geology/column';
import type { GeologyMeta } from '../geology/model';
import type { HeightField } from '../planetgen/heightField';
import type { Anchors } from './anchors';

export type LandformId =
  | 'crater' | 'glassCrater' | 'rings'
  | 'faultCliff' | 'ridges' | 'doubleRidge' | 'mesas' | 'plateau' | 'columns'
  | 'canyon' | 'fan' | 'dryLake' | 'trough' | 'rille'
  | 'volcano' | 'caldera' | 'lavaFlow' | 'chaos'
  | 'spires' | 'vents' | 'sinkholes' | 'saltDome'
  | 'dunes' | 'blades' | 'cracks' | 'pits';

/** Built landforms sit on top with their own material, cuts remove ground, raised ones lift the ground. */
export type LandformKind = 'built' | 'cut' | 'raised';

/** One placed landform. Plain JSON, stored in the planet metadata. */
export interface Landform {
  id: LandformId;
  /** Centre, and the radius of a circle holding everything it changes. */
  x: number;
  z: number;
  radius: number;
  /** Main vertical size in metres: height for built and raised landforms, depth for cuts. */
  size: number;
  /** Orientation in radians, where it has one. */
  angle: number;
  seed: number;
  /** Numbers only this kind of landform uses, documented in its module (path points, a material id and so on). */
  data: number[];
}

export interface PlaceContext {
  seed: number;
  type: PlanetType;
  geology: GeologyMeta;
  /** The base terrain, before any landform. */
  base: HeightField;
  anchors: Anchors;
  /** Target relief for this planet, metres from the lowest to the highest point. */
  relief: number;
  /** This module's weight for the planet type, 0 to 1. */
  weight: number;
  /** Seeded random numbers for this module only. */
  rand: () => number;
  /** Instances placed by modules that ran earlier. */
  placed: readonly Landform[];
}

export interface LandformModule {
  id: LandformId;
  /** Shown in the viewer, singular: "Canyon". */
  name: string;
  /** For counts other than one, where adding an "s" to the name is wrong. */
  plural?: string;
  kind: LandformKind;
  /**
   * True-size landforms (craters, dunes) keep measured proportions: their height changes are never scaled to fit the
   * type's relief. The fit scales the other landforms with these held fixed.
   */
  unscaled?: boolean;
  place(ctx: PlaceContext): Landform[];
  /** New surface height at (x, z), given the height so far. Only called inside the instance's bounding square. */
  height(l: Landform, x: number, z: number, h: number): number;
  /** Raised landforms that bend the layers: metres the layers are lifted at (x, z), equal to the height it adds. */
  uplift?(l: Landform, x: number, z: number): number;
  /**
   * Built landforms: their material at (x, z), or 0 for none here. It fills only the landform's own band, as thick as
   * the height it adds (times the planet's landform scale), less whatever later landforms cut away.
   */
  fill?(l: Landform, x: number, z: number): number;
  /**
   * Metres of broken rock (impact breccia) under the surface this landform leaves at (x, z), before the landform scale.
   * The lens hangs from that surface, so later cuts wear it from the top. Crater floors use it.
   */
  rubble?(l: Landform, x: number, z: number): number;
  /**
   * Edits a solid cell after the geology has decided it: throats, shafts, ore in spires. Plan 2 adds arches here.
   * `band` is this landform's own band of fill in the column, or null when it has none.
   */
  cell?(l: Landform, x: number, y: number, z: number, c: ColumnContext, out: CellInfo, band?: Band | null): void;
  /** True where no landing pad may go. */
  noPads?(l: Landform, x: number, z: number): boolean;
  /** True where a point counts as being on this landform, for labels in the viewer. */
  inside(l: Landform, x: number, z: number): boolean;
}
