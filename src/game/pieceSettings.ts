import type { BuildKind } from '../data/modules';

/** Per-piece settings (equipment screens): the data behind each screen's controls. Pure: no Three.js. */
export type ScreenKind = 'battery' | 'solar' | 'extractor' | 'generator' | 'storage' | 'lift' | 'reactor' | 'enricher' | 'yard' | 'fuelmaker' | 'launcher';
export type Priority = 'normal' | 'high' | 'low';
export type BatteryMode = 'both' | 'charge' | 'give';
export type TakesIn = 'any' | 'ore' | 'blocks';
/** What a store does by itself (material network), as a battery: takes in and gives out, one of them, or neither. */
export type StoreMode = 'both' | 'take' | 'give' | 'off';
export type WaitsAt = 'stopped' | 'surface';
export type SettingValue = string | number | boolean;
export interface BatterySettings { kind: 'battery'; mode: BatteryMode; priority: Priority }
export interface SolarSettings { kind: 'solar'; on: boolean }
export interface ExtractorSettings { kind: 'extractor'; on: boolean; priority: Priority; stopAt: 1 | 0.9 | 0.5 }
export interface GeneratorSettings { kind: 'generator'; on: boolean; priority: Priority; keepAt: 1 | 0.8 | 0.5 }
export interface StorageSettings { kind: 'storage'; mode: StoreMode; takesIn: TakesIn; priority: Priority }
export interface LiftSettings { kind: 'lift'; waitsAt: WaitsAt }
export interface ReactorSettings { kind: 'reactor'; run: boolean; limit: 1 | 0.75 | 0.5 | 0.25 }
export interface EnricherSettings { kind: 'enricher'; on: boolean; priority: Priority }
export interface FuelMakerSettings { kind: 'fuelmaker'; on: boolean; priority: Priority }
/** A cargo launcher (cargo launcher design): its priority is for power and, as a store's, for what a fork sends it. */
export interface LauncherSettings { kind: 'launcher'; on: boolean; priority: Priority }
/** A storage yard (storage yard design): its priority is a store's (material network); its power is a lift's, first of all. */
export interface YardSettings { kind: 'yard'; mode: StoreMode; priority: Priority }
export type PieceSettings = BatterySettings | SolarSettings | ExtractorSettings | GeneratorSettings | StorageSettings | LiftSettings | ReactorSettings | EnricherSettings | YardSettings | FuelMakerSettings | LauncherSettings;
export type SettingsOf<K extends ScreenKind> = Extract<PieceSettings, { kind: K }>;
/** One control row: its key in the record, its label, its choices in order; the first is the default. */
export interface SettingRow { key: string; label: string; choices: readonly { value: SettingValue; label: string }[] }

const PRIORITY: SettingRow = {
  key: 'priority', label: 'Priority',
  choices: [{ value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }, { value: 'low', label: 'Low' }],
};
const STORE_MODE: SettingRow = {
  key: 'mode', label: 'Mode',
  choices: [{ value: 'both', label: 'Take & give' }, { value: 'take', label: 'Only take' }, { value: 'give', label: 'Only give' }, { value: 'off', label: 'Off' }],
};
const POWER: SettingRow = { key: 'on', label: 'Power', choices: [{ value: true, label: 'On' }, { value: false, label: 'Off' }] };

export const SETTING_ROWS: { readonly [K in ScreenKind]: readonly SettingRow[] } = {
  battery: [
    { key: 'mode', label: 'Mode', choices: [{ value: 'both', label: 'Charge & give' }, { value: 'charge', label: 'Only charge' }, { value: 'give', label: 'Only give' }] },
    PRIORITY,
  ],
  solar: [POWER],
  extractor: [
    POWER, PRIORITY,
    { key: 'stopAt', label: 'Stop at', choices: [{ value: 1, label: 'Full' }, { value: 0.9, label: '90%' }, { value: 0.5, label: '50%' }] },
  ],
  generator: [
    POWER, PRIORITY,
    { key: 'keepAt', label: 'Keep oxygen at', choices: [{ value: 1, label: 'Full' }, { value: 0.8, label: '80%' }, { value: 0.5, label: '50%' }] },
  ],
  storage: [
    STORE_MODE,
    { key: 'takesIn', label: 'Takes in', choices: [{ value: 'any', label: 'Anything' }, { value: 'ore', label: 'Ore only' }, { value: 'blocks', label: 'Blocks only' }] },
    PRIORITY,
  ],
  lift: [
    { key: 'waitsAt', label: 'Waits at', choices: [{ value: 'stopped', label: 'Where it stopped' }, { value: 'surface', label: 'Surface' }] },
  ],
  // Reactors (reactors design): Start and Shut down by hand (a SCRAM turns it to Shut down), and the most it offers.
  reactor: [
    { key: 'run', label: 'Run', choices: [{ value: true, label: 'Start' }, { value: false, label: 'Shut down' }] },
    { key: 'limit', label: 'Most power', choices: [{ value: 1, label: '100%' }, { value: 0.75, label: '75%' }, { value: 0.5, label: '50%' }, { value: 0.25, label: '25%' }] },
  ],
  enricher: [POWER, PRIORITY],
  yard: [STORE_MODE, PRIORITY],
  fuelmaker: [POWER, PRIORITY],
  launcher: [POWER, PRIORITY],
};

const makeDefault = (kind: ScreenKind): PieceSettings => {
  const o: Record<string, SettingValue> = { kind };
  for (const r of SETTING_ROWS[kind]) o[r.key] = r.choices[0].value;
  return Object.freeze(o) as unknown as PieceSettings;
};

/** The defaults, frozen (the first choice of each row). */
export const DEFAULTS: { readonly [K in ScreenKind]: Readonly<SettingsOf<K>> } = {
  battery: makeDefault('battery') as BatterySettings,
  solar: makeDefault('solar') as SolarSettings,
  extractor: makeDefault('extractor') as ExtractorSettings,
  generator: makeDefault('generator') as GeneratorSettings,
  storage: makeDefault('storage') as StorageSettings,
  lift: makeDefault('lift') as LiftSettings,
  reactor: makeDefault('reactor') as ReactorSettings,
  enricher: makeDefault('enricher') as EnricherSettings,
  yard: makeDefault('yard') as YardSettings,
  fuelmaker: makeDefault('fuelmaker') as FuelMakerSettings,
  launcher: makeDefault('launcher') as LauncherSettings,
};

/** 0 for high, 1 for normal, 2 for low. */
export const RANK: Readonly<Record<Priority, 0 | 1 | 2>> = Object.freeze({ high: 0, normal: 1, low: 2 });

/** Whether a store in mode `m` takes in by itself. */
export const takesIn = (m: StoreMode): boolean => m === 'both' || m === 'take';
/** Whether a store in mode `m` feeds the builder. */
export const givesOut = (m: StoreMode): boolean => m === 'both' || m === 'give';
/** Whether a storage unit set to take in `t` takes an item of `kind` (by arm or belt): any both, ore ore, blocks blocks. */
export function takesItem(t: TakesIn, kind: 'block' | 'ore'): boolean {
  return t === 'any' || (t === 'ore' ? kind === 'ore' : t === 'blocks' && kind === 'block');
}

/** An older save's switches in today's words (material network): a resting arm or a switched-off yard is Off, a unit taking in nothing Only gives. */
function today(kind: ScreenKind, j: object): Record<string, unknown> {
  const o = { ...j } as Record<string, unknown>;
  if (kind === 'yard' && typeof o.on === 'boolean') {
    if (!o.on) o.mode = 'off';
    delete o.on;
  }
  if (kind !== 'storage') return o;
  if (o.takesIn === 'none') {
    o.mode = 'give';
    delete o.takesIn;
  }
  if (o.arm === 'resting') o.mode = 'off';
  if (o.arm === 'resting' || o.arm === 'working') delete o.arm;
  return o;
}

/**
 * The screen kind of a build kind: biglift is 'lift', smr and bigreactor 'reactor'; hatch, belt, upbelt, fork, pole, lamp
 * and polelamp are null.
 */
export function screenKind(kind: BuildKind): ScreenKind | null {
  switch (kind) {
    case 'battery': case 'solar': case 'extractor': case 'generator': case 'storage': case 'lift': case 'enricher': case 'fuelmaker': case 'launcher': return kind;
    case 'venttap': return 'extractor';
    case 'biglift': return 'lift';
    case 'yardarm': case 'railcrane': return 'yard';
    case 'smr': case 'bigreactor': return 'reactor';
    default: return null;
  }
}

export function validSetting(kind: ScreenKind, key: string, value: unknown): boolean {
  const row = SETTING_ROWS[kind].find((r) => r.key === key);
  return !!row && row.choices.some((c) => c.value === value);
}

/** A copy with one setting changed. */
export function withSetting<S extends PieceSettings>(s: S, key: string, value: SettingValue): S {
  return { ...s, [key]: value };
}

/** The settings not at their default, or null when all are. */
export function settingsJSON(s: PieceSettings): Record<string, SettingValue> | null {
  const d = DEFAULTS[s.kind] as unknown as Record<string, SettingValue>, r = s as unknown as Record<string, SettingValue>;
  let out: Record<string, SettingValue> | null = null;
  for (const row of SETTING_ROWS[s.kind]) {
    if (r[row.key] !== d[row.key]) (out ??= {})[row.key] = r[row.key];
  }
  return out;
}

/** Settings from a save: missing keys default. Throws `new Error('Bad settings')` on an unknown key or a bad value. */
export function settingsFromJSON(kind: ScreenKind, j: unknown): PieceSettings {
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('Bad settings');
  const out: Record<string, unknown> = { ...DEFAULTS[kind] };
  for (const [k, v] of Object.entries(today(kind, j))) {
    if (!validSetting(kind, k, v)) throw new Error('Bad settings');
    out[k] = v;
  }
  return out as unknown as PieceSettings;
}
