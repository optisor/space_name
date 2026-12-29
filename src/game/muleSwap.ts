import { MULES, SOLD_MULES, type MuleKind, type MuleStock } from '../data/mules';
import { formatMass } from './mass';
import { Mule } from './mule';

/** The best mule that waits in the ship, or the machine: what comes out at a new place (mules design). */
export const bestMule = (stock: Readonly<MuleStock>): MuleKind => [...SOLD_MULES].reverse().find((k) => stock[k] > 0) ?? 'machine';

/** Why the ship cannot give a mule of `kind` for this one now, `kg` being all that lies on it; null when it can. */
export function swapWhy(stock: Readonly<MuleStock>, mule: Mule, kind: MuleKind, kg: number): string | null {
  if (kind === mule.kind) return 'It is that one';
  if (kind !== 'machine' && stock[kind] < 1) return 'None in the ship';
  if (mule.tipped !== 0) return 'Right the mule first';
  if (mule.jets.flight || mule.jets.looking || mule.climbing || mule.parkedOn !== null) return 'Wait until it stands still';
  return kg > MULES[kind].kg + 1e-6 ? `Its load is ${formatMass(kg)}: the ${MULES[kind].name} takes ${formatMass(MULES[kind].kg)}` : null;
}

/** A mule of `kind` from the ship in this one's place, with its load and jets; this one goes into the ship. */
export function swapMule(stock: MuleStock, was: Mule, kind: MuleKind): Mule {
  const m = new Mule(was.x, was.y, was.z, kind);
  m.heading = was.heading;
  m.mode = was.mode;
  m.jets.tier = was.jets.tier;
  m.jets.wait = was.jets.wait;
  m.cargo.stacks.push(...was.cargo.stacks);
  m.cargo.extraKg = was.cargo.extraKg;
  if (was.kind !== 'machine') stock[was.kind]++;
  if (kind !== 'machine') stock[kind]--;
  return m;
}
