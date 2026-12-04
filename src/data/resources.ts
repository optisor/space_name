export type Tier = 0 | 1 | 2;

export type CommodityId =
  | 'iron' | 'aluminium' | 'potash' | 'sulfur' | 'water' | 'salts'
  | 'copper' | 'molybdenum' | 'nickel' | 'chromium' | 'tin' | 'tungsten' | 'lithium' | 'uranium' | 'ree' | 'titanium'
  | 'silver' | 'methane' | 'ammonia'
  | 'gold' | 'pgm' | 'helium3'
  | 'moonglass' | 'stormpearl' | 'ionsalt' | 'voidcrystal' | 'corediamond' | 'frostopal';

export interface ResourceDef {
  id: CommodityId;
  name: string;
  /** Short label for tables: "Cu", "PGE". */
  symbol: string;
  /** Value class: 0 common, 1 uncommon, 2 rare. */
  tier: Tier;
  color: number;
  value: number;
  /** Game-flavour resource with a real geological home (real-geology.md, section 7.2). */
  exotic: boolean;
  /** What grade 1 and grade 15 mean in real units, and the unit; grades between are on a log scale. */
  grade: [number, number, string];
}

const VALUE = [4, 12, 60] as const;
const def = (id: CommodityId, name: string, symbol: string, tier: Tier, color: number, grade: [number, number, string], exotic = false): ResourceDef =>
  ({ id, name, symbol, tier, color, value: VALUE[tier], exotic, grade });

/** Every commodity in table order. A planet's palette keeps this order (real-geology.md, section 8). */
export const COMMODITY_LIST: readonly ResourceDef[] = [
  def('iron', 'Iron', 'Fe', 0, 0xc0704a, [20, 65, '% Fe']),
  def('aluminium', 'Aluminium (bauxite)', 'Al', 0, 0xe6b9a0, [25, 60, '% Al₂O₃']),
  def('potash', 'Potash', 'K', 0, 0xf08a5a, [8, 35, '% K₂O']),
  def('sulfur', 'Sulfur', 'S', 0, 0xffe04a, [5, 60, '% S']),
  def('water', 'Water', 'H₂O', 0, 0x9fe8ff, [2, 100, '% H₂O']),
  def('salts', 'Sea salts', 'NaCl', 0, 0xf4efe6, [10, 80, '% salts']),
  def('copper', 'Copper', 'Cu', 1, 0xe08a4a, [0.1, 5, '% Cu']),
  def('molybdenum', 'Molybdenum', 'Mo', 1, 0x8fa3b8, [0.005, 0.5, '% Mo']),
  def('nickel', 'Nickel', 'Ni', 1, 0xb8c0b0, [0.3, 5, '% Ni']),
  def('chromium', 'Chromium', 'Cr', 1, 0x6b8f6b, [10, 50, '% Cr₂O₃']),
  def('tin', 'Tin', 'Sn', 1, 0xd8d8e0, [0.1, 2, '% Sn']),
  def('tungsten', 'Tungsten', 'W', 1, 0x9a9070, [0.1, 2, '% WO₃']),
  def('lithium', 'Lithium', 'Li', 1, 0xf0a0d0, [0.5, 3, '% Li₂O']),
  def('uranium', 'Uranium', 'U', 1, 0xb8ff60, [0.02, 1, '% U₃O₈']),
  def('ree', 'Rare earths', 'REE', 1, 0xd070ff, [0.5, 10, '% REO']),
  def('titanium', 'Titanium', 'Ti', 1, 0x7f8fa8, [2, 15, '% TiO₂']),
  def('silver', 'Silver', 'Ag', 1, 0xe8eef2, [30, 1000, 'g/t Ag']),
  def('methane', 'Methane', 'CH₄', 1, 0x7fd0c8, [1, 15, '% CH₄']),
  def('ammonia', 'Ammonia', 'NH₃', 1, 0x9ec8ff, [1, 30, '% NH₃']),
  def('gold', 'Gold', 'Au', 2, 0xffd24a, [0.3, 30, 'g/t Au']),
  def('pgm', 'Platinum metals', 'PGE', 2, 0xe0e4ff, [0.5, 20, 'g/t PGE']),
  def('helium3', 'Helium-3', 'He-3', 2, 0xffb0ff, [1, 20, 'ppb He-3']),
  def('moonglass', 'Moon glass', 'glass', 2, 0xf4f8ff, [5, 60, '% glass'], true),
  def('stormpearl', 'Storm pearl', 'pearl', 2, 0xd6c0ff, [1, 20, '% concretions'], true),
  def('ionsalt', 'Ion salt', 'ClO₄', 1, 0xff8af0, [0.5, 10, '% perchlorate'], true),
  def('voidcrystal', 'Void crystal', 'crystal', 2, 0x9a6cff, [1, 25, '% crystals'], true),
  def('corediamond', 'Core diamond', 'C', 2, 0xffffff, [0.05, 2, 'ct/t'], true),
  def('frostopal', 'Frost opal', 'opal', 2, 0xb8f4ff, [2, 40, '% opal'], true),
];

export const RESOURCES: Record<string, ResourceDef> = Object.fromEntries(COMMODITY_LIST.map((d) => [d.id, d]));
export const COMMODITY_IDS: readonly CommodityId[] = COMMODITY_LIST.map((d) => d.id);

export function resource(id: string): ResourceDef {
  const d = RESOURCES[id];
  if (!d) throw new Error(`Unknown resource: ${id}`);
  return d;
}

/** Approximate real grade for game grade g (1 to 15): lo · (hi / lo)^((g − 1) / 14), since real grades are lognormal. */
export function realGrade(d: ResourceDef, g: number): string {
  const [lo, hi, unit] = d.grade;
  const v = lo * (hi / lo) ** ((Math.max(1, Math.min(15, Math.round(g))) - 1) / 14);
  const s = v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v >= 0.1 ? v.toFixed(2) : v.toFixed(3);
  return unit.startsWith('%') ? `${s}${unit}` : `${s} ${unit}`;
}
