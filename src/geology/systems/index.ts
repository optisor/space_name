import { mulberry32 } from '../../core/random';
import type { CommodityId } from '../../data/resources';
import { ORE_SLOTS } from '../materials';
import { paletteOf, type GeologyMeta } from '../model';
import { bodySystems } from './bodies';
import { icySystems } from './icy';
import { magmaticSystems } from './magmatic';
import { metalSystems } from './metal';
import { strataSystems } from './strata';
import { veinSystems } from './veins';
import type { Deposit, DepositDraft, PlanContext, SystemKind, SystemModule } from './types';

export type { Deposit, DepositDraft, SystemKind, SystemModule, Zone } from './types';

/** Planning order: signature systems first, so they win palette slots (real-geology.md, section 6.1). */
export const PLAN_ORDER: readonly SystemKind[] = [
  'porphyry', 'nicu', 'epithermal', 'orogenic', 'skarn', 'greisen', 'kimberlite', 'meltSheet', 'metal', 'regolith',
  'kreep', 'bif', 'evaporite', 'laterite', 'redox', 'placer', 'cleanIce', 'clathrate', 'brineBands', 'cryoDikes',
];

/** Geological age order: older systems first, so younger ones overprint them. */
export const AGE_ORDER: readonly SystemKind[] = [
  'kreep', 'bif', 'evaporite', 'cleanIce', 'clathrate', 'metal', 'meltSheet', 'nicu', 'skarn', 'porphyry', 'greisen',
  'kimberlite', 'cryoDikes', 'brineBands', 'orogenic', 'epithermal', 'redox', 'laterite', 'placer', 'regolith',
];

const MODULES = new Map<SystemKind, SystemModule>();
let builtIn = false;
/**
 * The registered modules, the built-in ones added on first use rather than at load: a system module may import
 * the column code, which imports this file, so the module lists can still be unset while this file loads.
 */
function modules(): Map<SystemKind, SystemModule> {
  if (!builtIn) {
    builtIn = true;
    for (const m of [...strataSystems, ...magmaticSystems, ...veinSystems, ...bodySystems, ...icySystems, ...metalSystems]) MODULES.set(m.kind, m);
  }
  return MODULES;
}
export function registerSystem(m: SystemModule): void {
  modules().set(m.kind, m);
}

export function systemModule(kind: SystemKind): SystemModule {
  const m = modules().get(kind);
  if (!m) throw new Error(`Unknown deposit system: ${kind}`);
  return m;
}

/**
 * Plans every system, fills g.deposits (age order) and g.commodities (table order, at most ORE_SLOTS).
 * A deposit whose new commodities would push the palette past ORE_SLOTS is not placed (spec 6.1); later,
 * smaller deposits may still fit. Planning order makes the trim deterministic.
 */
export function planDeposits(g: GeologyMeta, ctx: Omit<PlanContext, 'g' | 'rand' | 'placed'>): void {
  const placed: DepositDraft[] = [];
  const palette = new Set<CommodityId>();
  PLAN_ORDER.forEach((kind, n) => {
    const m = modules().get(kind);
    if (!m) return;
    const rand = mulberry32((g.seed * 31 + 7919 * (n + 1)) >>> 0);
    for (const d of m.plan({ ...ctx, g, rand, placed })) {
      const add = new Set(d.ores.filter((id) => !palette.has(id)));
      if (palette.size + add.size > ORE_SLOTS) continue;
      for (const id of add) palette.add(id);
      m.accept?.(d, g);
      placed.push(d);
    }
  });
  g.commodities = paletteOf(palette);
  const age = (k: SystemKind) => AGE_ORDER.indexOf(k);
  g.deposits = placed
    .map((d, i) => ({ d, i }))
    .sort((a, b) => age(a.d.kind) - age(b.d.kind) || a.i - b.i)
    .map(({ d }, id): Deposit => ({ ...d, id, slots: d.ores.map((o) => g.commodities.indexOf(o) + 1) }));
}
