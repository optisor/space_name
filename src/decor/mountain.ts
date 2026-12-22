import { TUNING as T } from '../data/tuning';
import { TALUS } from '../geology/materials';
import { landformModule } from '../landforms';
import { faultFoot } from '../landforms/tectonic';
import type { Landform, LandformId } from '../landforms/types';
import { ss } from './density';
import { KIND } from './kinds';
import { ANGULAR, BLOCK, CINDER, FIN, LEDGE, RIB, ROUNDED, SLABS } from './themes';

const M = T.decor.mountain, B = T.decor.boulders;

/** What mountain ground a cell is (mountain decor design, 2): none, any steep ground, and the three kinds of mountain. */
export const FLAT = 0, STEEP = 1, CRAGGY = 2, VOLCANIC = 3, LAYERED = 4;
export type Family = typeof FLAT | typeof STEEP | typeof CRAGGY | typeof VOLCANIC | typeof LAYERED;

/** The landforms that are mountains, by the look they get. */
export const FAMILY_OF: Readonly<Partial<Record<LandformId, Family>>> = {
  ridges: CRAGGY, doubleRidge: CRAGGY, blades: CRAGGY, spires: CRAGGY,
  volcano: VOLCANIC, caldera: VOLCANIC,
  mesas: LAYERED, plateau: LAYERED, faultCliff: LAYERED,
};

/** Whether (x, z) counts as on a landform. */
export type Inside = (l: Landform, x: number, z: number) => boolean;
/** The landform's own test, the one the viewer labels with. */
export const insideByRegistry: Inside = (l, x, z) => landformModule(l.id).inside(l, x, z);

/** The mountain landforms whose circle, with a foot's reach, can reach the square of half side `half` round (cx, cz). */
export function mountainsNear(all: readonly Landform[], cx: number, cz: number, half: number): Landform[] {
  return all.filter((l) => {
    if (FAMILY_OF[l.id] === undefined) return false;
    const reach = l.radius + half + M.foot;
    return Math.abs(l.x - cx) <= reach && Math.abs(l.z - cz) <= reach;
  });
}

/** Whether (x, z) lies on the dropped side of a fault cliff in `near`, within cliffFoot of its face: where its blocks fall. */
export function atFaultFoot(near: readonly Landform[], x: number, z: number): boolean {
  for (const l of near) {
    if (l.id !== 'faultCliff') continue;
    const f = faultFoot(l, x, z);
    if (f >= 0 && f <= M.cliffFoot) return true;
  }
  return false;
}

/**
 * The family of the cell at (x, z) (design, 2): the last of `near` (placement order) it is inside; a steep (`slope`
 * of steep or more) or talus cell also takes one it is inside at (x + ux, z + uz), its uphill point. Otherwise steep
 * or talus ground is STEEP and the rest FLAT. Draws no randoms.
 */
export function familyAt(near: readonly Landform[], x: number, z: number, slope: number, material: number, ux: number, uz: number,
  inside: Inside = insideByRegistry): Family {
  const reach = slope >= M.steep || material === TALUS;
  let fam: Family = FLAT;
  for (const l of near) {
    const f = FAMILY_OF[l.id];
    if (f === undefined) continue;
    if (inside(l, x, z) || (reach && inside(l, x + ux, z + uz))) fam = f;
  }
  return fam === FLAT && reach ? STEEP : fam;
}

/**
 * What a cell's draws become (design, 3): the kind its rocks and boulders are; the theme of its big-pass rocks, its
 * small pass and its boulders (−1: the area's); the small pass's multiplier; its boulders' buried share and smallest
 * size; crags per hectare and the two themes they are drawn from.
 */
export interface CellLook {
  kind: number;
  rockTheme: number;
  smallTheme: number;
  thick: number;
  boulderTheme: number;
  bury: readonly [number, number];
  boulderLo: number;
  crags: number;
  cragThemes: readonly [number, number];
}

const FIN_RIB = [FIN, RIB] as const, LEDGE_BLOCK = [LEDGE, BLOCK] as const, BLOCKS = [BLOCK, BLOCK] as const;

export const newLook = (): CellLook => ({
  kind: KIND.rock, rockTheme: -1, smallTheme: -1, thick: 1, boulderTheme: -1, bury: B.bury, boulderLo: 1, crags: 0, cragThemes: FIN_RIB,
});

/** The look of a cell of family `fam`, its top `material`, its `slope` in degrees, on a crest or not, into `out`. */
export function cellLook(fam: Family, material: number, slope: number, crest: boolean, out: CellLook): CellLook {
  out.kind = fam === VOLCANIC ? KIND.bomb : KIND.rock;
  out.rockTheme = out.smallTheme = out.boulderTheme = -1;
  out.thick = 1;
  out.bury = B.bury;
  out.boulderLo = 1;
  out.crags = 0;
  out.cragThemes = FIN_RIB;
  if (fam === FLAT) return out;
  // Volcanoes: lava bombs for every rock, cinder for the small pass, nothing else.
  if (fam === VOLCANIC) {
    out.smallTheme = CINDER;
    return out;
  }
  const layered = fam === LAYERED;
  out.rockTheme = out.smallTheme = out.boulderTheme = layered ? SLABS : ANGULAR;
  // Scree thicker the steeper.
  // (Mountain ground flatter than that keeps today's count.)
  out.thick = slope < M.steep ? 1 : M.thick[0] + M.thick[1] * ss(M.steep, M.steepest, slope);
  if (material === TALUS) {
    // Talus at the foot: big angular blocks; under a layered mountain, fallen blocks of it too.
    out.boulderTheme = ANGULAR;
    out.bury = M.talusBury;
    if (layered) {
      out.crags = M.fallen;
      out.cragThemes = BLOCKS;
    }
  } else if (crest) {
    // Perched boulders on crests; cap blocks on layered ones.
    out.boulderTheme = layered ? SLABS : ROUNDED;
    out.bury = M.perchBury;
    out.boulderLo = M.perch;
    if (layered) {
      out.crags = M.crag;
      out.cragThemes = BLOCKS;
    }
  } else if (slope >= M.steep) {
    out.crags = M.crag * (fam === CRAGGY ? M.craggy : 1);
    out.cragThemes = layered ? LEDGE_BLOCK : FIN_RIB;
  }
  return out;
}
