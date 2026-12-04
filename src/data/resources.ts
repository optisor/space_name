export type Tier = 0 | 1 | 2;

export interface ResourceDef {
  id: string;
  name: string;
  tier: Tier;
  color: number;
  value: number;
}

const VALUE = [4, 12, 60] as const;
const def = (id: string, name: string, tier: Tier, color: number): ResourceDef => ({ id, name, tier, color, value: VALUE[tier] });

export const RESOURCES: Record<string, ResourceDef> = Object.fromEntries(
  [
    def('iron', 'Iron', 0, 0xc0704a),
    def('silicon', 'Silicon', 1, 0x6fd6ff),
    def('moonglass', 'Moon glass', 2, 0xf4f8ff),
    def('copper', 'Copper', 0, 0xe08a4a),
    def('ionsalt', 'Ion salt', 1, 0xff8af0),
    def('stormpearl', 'Storm pearl', 2, 0xd6c0ff),
    def('nickel', 'Nickel', 0, 0xb8c0b0),
    def('waterice', 'Water ice', 1, 0x9fe8ff),
    def('voidcrystal', 'Void crystal', 2, 0x9a6cff),
    def('carbon', 'Carbon', 0, 0x3a3a3a),
    def('sulfur', 'Sulfur', 1, 0xffe04a),
    def('corediamond', 'Core diamond', 2, 0xffffff),
    def('glacierice', 'Glacier ice', 0, 0xcfeeff),
    def('methaneice', 'Methane ice', 1, 0x7fd0c8),
    def('frostopal', 'Frost opal', 2, 0xb8f4ff),
  ].map((d) => [d.id, d]),
);

export function resource(id: string): ResourceDef {
  const d = RESOURCES[id];
  if (!d) throw new Error(`Unknown resource: ${id}`);
  return d;
}
