import { resource, type CommodityId } from '../data/resources';
import { material } from '../geology/materials';
import type { Stock } from '../voxel/stock';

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

/** Outline colour of the aimed block: red when the tool's tier cannot break it. */
export const outlineColour = (blocked: boolean): number => (blocked ? 0xff4d4d : 0xffffff);
