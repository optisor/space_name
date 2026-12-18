import { ITEMS } from '../data/items';
import type { ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Cargo } from './cargo';
import type { ItemKind } from './mass';
import type { Solidity } from './player';

/** Reactors (reactors design): their state, what they offer, their heat and SCRAM, their radiators. Pure: no Three.js. */
const R = T.reactor;
const EPS = 1e-9;

export type ReactorKind = 'smr' | 'bigreactor';
export const isReactor = (k: ModuleKind): k is ReactorKind => k === 'smr' || k === 'bigreactor';

/** Fuel kg in its tank, its core's heat °C, whether it SCRAMmed, and the share of its radiator points under open sky (not saved). */
export interface ReactorState { fuel: number; heat: number; scram: boolean; open: number }
/** A new reactor: empty, cold, its radiators taken as open until first looked at. */
export const newReactor = (): ReactorState => ({ fuel: 0, heat: R.coldC, scram: false, open: 1 });

/** Kg a reactor's tank holds. */
export const tankKg = (k: ReactorKind): number => R.tank[k];

/** KW its radiators shed: its rated kW under open sky, `covered` of each covered point's share. */
export function shedKW(rated: number, open: number): number {
  const o = open < 0 ? 0 : open > 1 ? 1 : open;
  return rated * (o + (1 - o) * R.covered);
}

/** What it can give without heating past its working heat: what its radiators shed. */
export const safeKW = (rated: number, open: number): number => shedKW(rated, open);

/** What it offers its network now: rated × limit while set to run, not SCRAMmed, with fuel; else 0. */
export function offerKW(rated: number, s: ReactorState, run: boolean, limit: number): number {
  return run && !s.scram && s.fuel > EPS ? rated * limit : 0;
}

/**
 * One step: burns fuel for `givenKW` over `hours` (machine time, fuelKWhPerKg a kg), and moves the core dt seconds
 * toward its heat (ease a second): while `running`, coldC + (workC − coldC) × given / shed, else coldC. A running core
 * at scramC or over SCRAMs: true, and `scram` is set. Allocates nothing.
 */
export function stepReactor(s: ReactorState, rated: number, givenKW: number, running: boolean, dt: number, hours: number): boolean {
  if (givenKW > 0) s.fuel = Math.max(0, s.fuel - (givenKW * hours) / R.fuelKWhPerKg);
  const target = running ? R.coldC + ((R.workC - R.coldC) * givenKW) / shedKW(rated, s.open) : R.coldC;
  s.heat += (target - s.heat) * Math.min(1, dt * R.ease);
  if (running && s.heat >= R.scramC) {
    s.scram = true;
    return true;
  }
  return false;
}

/** Why Start is refused now: its core is over restartC. Null when it may start (with no fuel it then says so). */
export function startRefusal(s: ReactorState): string | null {
  return s.heat > R.restartC + EPS ? `Too hot to start: ${Math.round(s.heat)} °C; it starts at ${R.restartC} °C or under` : null;
}

/**
 * A reactor's radiator bank in its frame (a model shape: moduleModels draws the fins inside it): x0..x1 across, z0..z1
 * along, its top over the floor, and the nx × nz points looked up from.
 */
export interface Radiators { x0: number; x1: number; z0: number; z1: number; top: number; nx: number; nz: number }
export const RADIATORS: Readonly<Record<ReactorKind, Radiators>> = Object.freeze({
  smr: { x0: 0.5, x1: 1.4, z0: -1.35, z1: 1.35, top: 3, nx: 2, nz: 3 },
  bigreactor: { x0: 1.8, x1: 7.8, z0: -3.8, z1: 3.8, top: 5.5, nx: 4, nz: 3 },
});

/**
 * The share of a reactor's radiator points under open sky: nothing solid (`solid` above 0; unknown ground counts as
 * open) within `sky` m straight over the point, looked at every metre from half a metre over the fins. The points are
 * the middles of the bank's nx × nz cells. Allocates nothing.
 */
export function openShare(m: { kind: ReactorKind; x: number; y: number; z: number; yaw: number }, solid: Solidity): number {
  const r = RADIATORS[m.kind], c = Math.cos(m.yaw), s = Math.sin(m.yaw);
  let open = 0;
  for (let i = 0; i < r.nx; i++) {
    for (let j = 0; j < r.nz; j++) {
      const lx = r.x0 + ((i + 0.5) * (r.x1 - r.x0)) / r.nx, lz = r.z0 + ((j + 0.5) * (r.z1 - r.z0)) / r.nz;
      const x = m.x + lx * c + lz * s, z = m.z - lx * s + lz * c;
      let clear = true;
      for (let h = r.top + 0.5; h <= r.top + R.sky + EPS; h += 1) {
        if (solid(x, m.y + h, z) > 0) {
          clear = false;
          break;
        }
      }
      if (clear) open++;
    }
  }
  return open / (r.nx * r.nz);
}

/** A fuel canister as cargo. */
export const FUEL: ItemKind = Object.freeze({ kind: 'item', id: 'fuel' }) as ItemKind;
const isFuel = (k: ItemKind): boolean => k.kind === 'item' && k.id === 'fuel';

/** Moves whole canisters from `bag` into a reactor's tank, up to its room; how many moved. */
export function loadFuel(bag: Cargo, s: ReactorState, tank: number): number {
  const i = bag.stacks.findIndex((st) => isFuel(st.item));
  if (i < 0) return 0;
  const n = Math.min(bag.stacks[i].count, Math.floor((tank - s.fuel) / ITEMS.fuel.kg + EPS));
  if (n <= 0) return 0;
  s.fuel += bag.takeAt(i, n);
  return n;
}

/**
 * How many whole canisters of `kg` of tray fuel go into `bag`, up to `freeKg`: adds them, returns how many. A tray a
 * float hair (EPS) under a whole canister counts it; never more than that.
 */
export function takeFuel(kg: number, bag: Cargo, freeKg: number): number {
  const per = ITEMS.fuel.kg, n = Math.max(0, Math.min(Math.floor(kg / per + EPS), Math.floor(freeKg / per + EPS)));
  let k = 0;
  while (k < n && bag.add(FUEL, per)) k++;
  return k;
}

/** The tray's fuel after `n` canisters were taken from `kg`: never under 0 (a tray a float hair short gives a whole one). */
export const trayLeft = (kg: number, n: number): number => Math.max(0, kg - n * ITEMS.fuel.kg);
