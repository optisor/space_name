import { resource, type CommodityId } from '../data/resources';
import { material } from '../geology/materials';
import type { BlockGrids } from '../voxel/blocks';
import type { BlockDamage } from '../voxel/damage';
import type { NaturalField } from '../voxel/blockInfo';
import type { Vec3 } from '../voxel/solidity';
import type { Stock } from '../voxel/stock';
import type { PlaceSource } from '../voxel/inventory';
import { placeBlock, type BlockPos, type PlaceResult } from '../voxel/tools';

export interface StockRow {
  text: string;
  /** Swatch colour (0xrrggbb): the material's colour for blocks, the commodity's for ore. */
  colour: number;
  /** The number key (1 to 9) that chooses this material for placing; absent for ore and past the ninth material. */
  key?: number;
}

/** The stock panel's rows: blocks per material, in the order keys 1 to 9 choose them, then ore tonnes per commodity. */
export function stockRows(stock: Stock, commodities: readonly CommodityId[]): StockRow[] {
  const rows: StockRow[] = stock.materials().map((m, i) => ({
    text: `${material(m).name} × ${stock.count(m)}`, colour: material(m).color, ...(i < 9 ? { key: i + 1 } : {}),
  }));
  stock.ore.forEach((t, i) => {
    if (t >= 0.005 && commodities[i]) rows.push({ text: `${resource(commodities[i]).name} ore ${t < 100 ? t.toFixed(2) : t.toFixed(0)} t`, colour: resource(commodities[i]).color });
  });
  return rows;
}

/** The material number key n (1 to 9) chooses for placing, or 0 when the stock has none there. */
export function materialForKey(stock: Stock, n: number): number {
  return stock.materials()[n - 1] ?? 0;
}

/**
 * Places one block of `material` from `source` at `at`, clearing any damage recorded there; the source gives one up
 * only when the block went in.
 */
export function placeFromStock(
  field: NaturalField, blocks: BlockGrids, at: BlockPos, material: number, eye: Vec3, source: PlaceSource, damage: BlockDamage,
): PlaceResult {
  const r = placeBlock(field, blocks, at, material, eye, source.count(material) > 0, damage);
  if (r.ok) source.take(material);
  return r;
}
