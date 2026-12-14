import { BRICK, CUT_STONE, GLASS, GRAVEL, MADE_BLOCKS, MATERIALS, REGOLITH, SAND, SANDSTONE, SILTSTONE, TALUS } from '../geology/materials';
import { waterShare } from './modules';

/** The builder unit's recipes (base part 1b, 3), in the order its cards show them. */
export type RecipeId = 'brick' | 'glass' | 'cutStone';
export const RECIPE_IDS: readonly RecipeId[] = ['brick', 'glass', 'cutStone'];
export const isRecipeId = (v: unknown): v is RecipeId => typeof v === 'string' && (RECIPE_IDS as readonly string[]).includes(v);

export interface Recipe {
  id: RecipeId;
  /** The block made. */
  output: number;
  /** Blocks taken per block made, any mix of `takes`. */
  count: number;
  /** Block materials it takes. */
  takes: readonly number[];
  /** Real seconds per block. */
  seconds: number;
}

/**
 * Light stone (base part 1b, 3): a solid block of hardness 2, not porous, holding no water and not made by the
 * builder; siltstone, of hardness 1, by name. Ore lumps are never taken.
 */
export function lightStone(id: number): boolean {
  if (id === SILTSTONE) return true;
  const m = MATERIALS[id];
  return !!m && m.solid && m.hardness === 2 && !m.porous && waterShare(id) === 0 && !MADE_BLOCKS.has(id);
}

export const LIGHT_STONE: readonly number[] = Object.values(MATERIALS).filter((m) => lightStone(m.id)).map((m) => m.id);

export const RECIPES: Readonly<Record<RecipeId, Recipe>> = {
  brick: { id: 'brick', output: BRICK, count: 2, takes: [REGOLITH, SAND, TALUS, GRAVEL], seconds: 8 },
  glass: { id: 'glass', output: GLASS, count: 2, takes: [SAND, REGOLITH, SANDSTONE], seconds: 12 },
  cutStone: { id: 'cutStone', output: CUT_STONE, count: 1, takes: LIGHT_STONE, seconds: 5 },
};

export const accepts = (r: RecipeId, material: number): boolean => RECIPES[r].takes.includes(material);
