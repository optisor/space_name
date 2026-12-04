/** Material codes stored in the first byte of every cell. */
export const AIR = 0, VOID = 1, WATER = 2, BRINE = 3, GAS = 4, ICE = 5;
export const REGOLITH = 16, SALT = 17, SILTSTONE = 18, SANDSTONE = 19, SHALE = 20, LIMESTONE = 21, BRECCIA = 22;
export const BASALT = 23, ALTERED = 24, GRANITE = 25, INTRUSION = 26, IRON_NICKEL = 27, ICY_ROCK = 28, CARBONACEOUS = 29;
export const ICE_CRUST = 30, METHANE_ICE = 31, SAND = 32, TALUS = 33;

export interface MaterialDef {
  id: number;
  key: string;
  name: string;
  color: number;
  /** Tool tier needed to cut it; 0 for air, voids and fluids. */
  hardness: 0 | 1 | 2 | 3 | 4 | 5;
  solid: boolean;
  fluid: boolean;
  /** Holds gas and water in its pores. */
  porous: boolean;
  /** Dissolves into karst caves. */
  soluble: boolean;
  /** Gas and water cannot pass through it. */
  cap: boolean;
}

type Props = Partial<Pick<MaterialDef, 'solid' | 'fluid' | 'porous' | 'soluble' | 'cap'>>;
const def = (id: number, key: string, name: string, color: number, hardness: MaterialDef['hardness'], p: Props = {}): MaterialDef => ({
  id, key, name, color, hardness, solid: p.solid ?? hardness > 0, fluid: p.fluid ?? false,
  porous: p.porous ?? false, soluble: p.soluble ?? false, cap: p.cap ?? false,
});

export const MATERIALS: Record<number, MaterialDef> = Object.fromEntries(
  [
    def(AIR, 'air', 'Air', 0x000000, 0),
    def(VOID, 'void', 'Open cave', 0x05070d, 0),
    def(WATER, 'water', 'Water', 0x3d7be0, 0, { fluid: true }),
    def(BRINE, 'brine', 'Brine', 0x2f9a8a, 0, { fluid: true }),
    def(GAS, 'gas', 'Gas pocket', 0x8fdcff, 0, { fluid: true }),
    def(ICE, 'ice', 'Ice', 0xd8f0ff, 1),
    def(REGOLITH, 'regolith', 'Regolith', 0x9a948a, 1),
    def(SALT, 'salt', 'Salt', 0xe8e2e0, 1, { soluble: true, cap: true }),
    def(SILTSTONE, 'siltstone', 'Siltstone', 0xb89b72, 1),
    def(SANDSTONE, 'sandstone', 'Sandstone', 0xd2a65e, 2, { porous: true }),
    def(SHALE, 'shale', 'Shale', 0x5d6270, 2, { cap: true }),
    def(LIMESTONE, 'limestone', 'Limestone', 0xc9c3ae, 2, { soluble: true }),
    def(BRECCIA, 'breccia', 'Impact breccia', 0x7d7468, 2),
    def(BASALT, 'basalt', 'Basalt', 0x3d4350, 3),
    def(ALTERED, 'altered', 'Altered rock', 0x8a6f8f, 3),
    def(GRANITE, 'granite', 'Granite', 0x9c7b72, 4),
    def(INTRUSION, 'intrusion', 'Intrusion rock', 0xb2475d, 4),
    def(IRON_NICKEL, 'ironnickel', 'Iron-nickel', 0x8c8f94, 5),
    def(ICY_ROCK, 'icyrock', 'Icy rock', 0x9fb8c8, 2),
    def(CARBONACEOUS, 'carbonaceous', 'Carbon-rich rock', 0x2f2a28, 2),
    def(ICE_CRUST, 'icecrust', 'Ice crust', 0xcfe3f0, 1, { cap: true }),
    def(METHANE_ICE, 'methaneice', 'Methane ice', 0x8ec5d6, 1, { porous: true }),
    def(SAND, 'sand', 'Sand', 0xd9b77a, 1, { porous: true }),
    def(TALUS, 'talus', 'Talus', 0x8f8a84, 1, { porous: true }),
  ].map((m) => [m.id, m]),
);

export function material(id: number): MaterialDef {
  const m = MATERIALS[id];
  if (!m) throw new Error(`Unknown material: ${id}`);
  return m;
}

/** Bits of the third cell byte. */
export const FLAG_FRACTURED = 1, FLAG_PRESSURE = 2, FLAG_ALTERED = 4, FLAG_WEATHERED = 8;

/** Commodity slots a planet's palette can hold: what 4 bits allow. */
export const ORE_SLOTS = 15;

/** Ore byte: top 4 bits the planet's commodity slot (1 to 15, 0 none), low 4 bits the grade, 1 to 15. */
export function packOre(slot: number, grade: number): number {
  if (slot <= 0) return 0;
  return (Math.min(ORE_SLOTS, slot) << 4) | Math.max(1, Math.min(15, Math.round(grade)));
}
export const oreSlot = (b: number) => b >> 4;
export const oreGrade = (b: number) => b & 15;
