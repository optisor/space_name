import type { LandformId, LandformModule } from './types';

/** The order landforms are applied in: large forms, structure, cuts, deposits, then small forms (spec section 4.3). */
export const ORDER: readonly LandformId[] = [
  'ridges', 'volcano', 'caldera', 'rings', 'saltDome', 'plateau',
  'faultCliff', 'mesas', 'columns',
  'canyon', 'trough', 'cracks', 'crater', 'glassCrater', 'sinkholes', 'pits', 'rille',
  'lavaFlow', 'fan', 'dunes', 'dryLake',
  'vents', 'spires', 'blades', 'doubleRidge', 'chaos',
];

const modules = new Map<string, LandformModule>();

export function registerLandform(m: LandformModule): void {
  modules.set(m.id, m);
}

export function unregisterLandform(id: string): void {
  modules.delete(id);
}

export function landformModule(id: string): LandformModule {
  const m = modules.get(id);
  if (!m) throw new Error(`Unknown landform: ${id}`);
  return m;
}

/** Every registered module in application order. Modules missing from ORDER (test modules) come last, by id. */
export function orderedModules(): LandformModule[] {
  const rank = (id: string) => {
    const i = ORDER.indexOf(id as LandformId);
    return i < 0 ? ORDER.length : i;
  };
  return [...modules.values()].sort((a, b) => rank(a.id) - rank(b.id) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
