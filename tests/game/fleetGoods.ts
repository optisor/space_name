import { Cargo } from '../../src/game/cargo';
import { STORE_ORES } from '../../src/game/oreNames';

export const IRON_ORE_SLOT = STORE_ORES.indexOf('iron') + 1;
/** Lumps of 2 t of an ore. */
export function oreCargo(slot: number, lumps: number): Cargo {
  const c = new Cargo(Infinity);
  for (let i = 0; i < lumps; i++) c.add({ kind: 'ore', slot }, 2000);
  return c;
}
