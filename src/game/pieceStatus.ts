import { BUILD_NAMES, MODULES } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import { liftKW, NO_GAS, type Base, type Lift, type MachineState } from './base';
import type { ArmDoing } from './arms';
import { nearestStop } from './lift';
import { stopName } from './liftPanel';
import { formatMass, ofText, type ItemKind } from './mass';
import { safeKW, tankKg } from './reactor';
import { SETTING_ROWS, type ScreenKind } from './pieceSettings';
import type { ScreenLine } from './screens';
import { yardRoom } from './yard';
import { yardLine } from './yardWork';
import { launcherLine } from './launcher';

/** Each piece's status text for its screens (equipment screens). Pure: no Three.js. */
export interface StatusWorld {
  /** The sun's height factor (Base.step's `sun`). */
  sun: number;
  /** Water-bearing items waiting for the extractors: base.iceIn plus the hold's (iceCount). */
  holdIce: number;
  /** Uranium lumps waiting for the enrichers: base.uraniumIn plus the hold's (uraniumCount) (reactors design). */
  holdUranium?: number;
  /** The ship a fuel maker's hose is on: its tank's share, or null with none in reach. */
  hosed?(id: number): number | null;
  /** kg in pods that wait in orbit of this world. */
  inOrbit?(): number;
  nameOf(item: ItemKind): string;
  armDoing(unit: number): ArmDoing;
  /** A lift's cage and stops as the session has them. */
  lift(l: Lift): { y: number; target: number | null; stops: readonly number[] };
}
export interface PieceStatus {
  kind: ScreenKind;
  /** "Battery 1", "Big lift 1": numbered within its kind in base order, as Base.tick numbers machines. */
  name: string;
  /** The world screen: the title line, then at most 3 status lines. */
  world: ScreenLine[];
  /** The full screen's status lines (no title). */
  full: ScreenLine[];
}

const EPS = 1e-6;
const B = T.base;
const kw1 = (v: number): string => `${v.toFixed(1)} kW`;

/** Real seconds as "m:ss" or "h:mm:ss", as the cockpit's clock. */
export function clockText(seconds: number): string {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const ss = String(r).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** The piece's name numbered within its kind in base order; null for an id with no screen kind. */
export function pieceName(base: Base, id: number): string | null {
  const m = base.get(id);
  if (m) {
    if (base.screenKindOf(id) === null) return null;
    let n = 0;
    for (const o of base.modules) {
      if (o.kind === m.kind) n++;
      if (o === m) break;
    }
    return `${MODULES[m.kind].name} ${n}`;
  }
  const l = base.getLift(id);
  if (!l) return null;
  const big = l.size === 2;
  let n = 0;
  for (const o of base.lifts) {
    if ((o.size === 2) === big) n++;
    if (o === l) break;
  }
  return `${big ? BUILD_NAMES.biglift : BUILD_NAMES.lift} ${n}`;
}

function titleOf(base: Base, id: number, kind: ScreenKind, name: string): ScreenLine {
  const s = base.settingsOf(id) as unknown as Record<string, unknown>;
  let text = name.toUpperCase();
  for (const row of SETTING_ROWS[kind]) {
    const c = row.choices[0];
    if (s[row.key] === c.value) continue;
    const pick = row.choices.find((x) => x.value === s[row.key]);
    if (!pick) continue;
    if (row.key === 'stopAt' || row.key === 'keepAt' || row.key === 'limit') text += ` · ${row.label} ${pick.label}`;
    else if (row.key === 'waitsAt') text += ` · ${row.label} ${pick.label.toLowerCase()}`;
    else text += ` · ${pick.label}`;
  }
  return { text };
}

const netLine = (base: Base, id: number): string => {
  const n = base.power.netOf.get(id);
  return n === undefined ? 'Not joined' : `Network ${n}`;
};
const users = (base: Base, id: number): number => {
  const n = base.power.netOf.get(id);
  return n === undefined ? 0 : base.power.networks.find((x) => x.id === n)?.users ?? 0;
};
const usersText = (n: number): string => `${n} ${n === 1 ? 'user' : 'users'}`;

function battery(base: Base, id: number, title: ScreenLine): PieceStatus {
  const kwh = base.charge.get(id) ?? 0, kw = base.power.battery.get(id) ?? 0, ts = B.timeScale;
  const share = Math.min(1, Math.max(0, kwh / T.power.batteryKWh));
  const charge: ScreenLine = { text: `Charge ${Math.round(share * 100)}% · ${kwh.toFixed(1)} kWh`, bar: share };
  const net = netLine(base, id);
  let head: string, time: string | null = null;
  if (kw > EPS) { head = `Giving ${kw1(kw)}`; time = `${clockText((kwh / kw) * 3600 / ts)}`; }
  else if (kw < -EPS) { head = `Charging ${kw1(-kw)}`; time = clockText(((T.power.batteryKWh - kwh) / -kw) * 3600 / ts); }
  else head = 'Idle';
  const word = kw > EPS ? 'empty' : 'full';
  const world = [title, charge, { text: time ? `${head} · ${word} in ${time}` : head }, { text: net }];
  const full: ScreenLine[] = [charge, { text: head }];
  if (time) full.push({ text: `${word[0].toUpperCase()}${word.slice(1)} in ${time}` });
  full.push({ text: net });
  return { kind: 'battery', name: '', world, full };
}

function solar(base: Base, id: number, w: StatusWorld, title: ScreenLine): PieceStatus {
  const sun = Number.isFinite(w.sun) ? Math.round(Math.min(1, Math.max(0, w.sun)) * 100) : 0;
  const sunLine: ScreenLine = { text: `Sun ${sun}%`, bar: sun / 100 };
  // Dust on the row (day and night design, 7): beside the sun on the small screen, a line of its own on the full one.
  const dust = base.rowDust(id), dustText = `Dust ${Math.round(dust * 100)}%`, warn = dust >= T.weather.dustWarn;
  const sunDust: ScreenLine = dust >= 0.005 ? { ...sunLine, text: `${sunLine.text} · ${dustText.toLowerCase()}`, ...(warn ? { warn } : {}) } : sunLine;
  // An array's screen is its first panel's and shows every panel of its row (solar rows).
  const row = base.rows().rows.get(id) ?? [id], n = row.length;
  let kw = 0;
  for (const p of row) kw += base.power.solar.get(p) ?? 0;
  const on = base.setting(id, 'solar').on, most = MODULES.solar.kw * n;
  const head: ScreenLine = n > 1 ? { text: `${title.text} · ${n} PANELS` } : title;
  const net = netLine(base, id), u = usersText(users(base, id));
  const world = [head, sunDust, on ? { text: `Giving ${kw.toFixed(1)} of ${most.toFixed(1)} kW` } : { text: 'Switched off', warn: true }, { text: `${net} · ${u}` }];
  const full: ScreenLine[] = [sunLine, on ? { text: `Giving ${kw1(kw)}` } : { text: 'Switched off', warn: true }, { text: `Most ${kw1(most)}` }, { text: net }, { text: u }];
  if (dust >= 0.005) full.splice(1, 0, { text: `${dustText} · takes ${Math.round(dust * T.weather.dustLoss * 100)}% of its power`, bar: dust, ...(warn ? { warn } : {}) });
  if (n > 1) full.unshift({ text: `${n} panels` });
  return { kind: 'solar', name: '', world, full };
}

/** A machine's state line; `withKW` adds " · 1.5 kW" to a running one. Warns for no power. */
function stateLine(base: Base, id: number, st: MachineState, kind: 'extractor' | 'generator', kw: number, withKW: boolean): ScreenLine {
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  switch (st) {
    case 'running': {
      const t = kind === 'extractor' ? 'Melting ice' : 'Splitting water';
      return { text: withKW ? `${t} · ${kw1(kw)}` : t };
    }
    case 'off': return { text: 'Switched off' };
    case 'noIce': return { text: 'No ice in the hold' };
    case 'noWater': return { text: 'No water' };
    case 'waterFull': { const s = base.setting(id, 'extractor').stopAt; return { text: s === 1 ? 'Water store full' : `Water store at ${pct(s)}` }; }
    case 'oxygenFull': { const s = base.setting(id, 'generator').keepAt; return { text: s === 1 ? 'Oxygen store full' : `Oxygen store at ${pct(s)}` }; }
    case 'noGas': return { text: NO_GAS, warn: true };
    default: return { text: 'No power', warn: true };
  }
}

function extractor(base: Base, id: number, w: StatusWorld, title: ScreenLine): PieceStatus {
  const kw = base.power.granted.get(id) ?? 0, st = base.machineState(id);
  const water: ScreenLine = { text: `Water ${ofText(base.water, B.waterMaxKg, ' / ')}`, bar: base.water / B.waterMaxKg };
  const ice: ScreenLine = { text: `Ice in the hold: ${w.holdIce}` };
  const full = [stateLine(base, id, st, 'extractor', kw, false), { text: `Using ${kw1(kw)}` }, water, ice];
  return { kind: 'extractor', name: '', world: [title, stateLine(base, id, st, 'extractor', kw, true), water, ice], full };
}

function generator(base: Base, id: number, title: ScreenLine): PieceStatus {
  const kw = base.power.granted.get(id) ?? 0, st = base.machineState(id);
  const o2: ScreenLine = { text: `Oxygen ${ofText(base.oxygen, B.oxygenMaxKg, ' / ')}`, bar: base.oxygen / B.oxygenMaxKg };
  const used: ScreenLine = { text: `Water used ${(((kw / B.splitKWhPerKg) * B.timeScale) / 60).toFixed(1)} kg/min` };
  const full = [stateLine(base, id, st, 'generator', kw, false), { text: `Using ${kw1(kw)}` }, o2, used];
  return { kind: 'generator', name: '', world: [title, stateLine(base, id, st, 'generator', kw, true), o2, used], full };
}

const ARM_TEXT: Record<ArmDoing, string> = {
  idle: 'Arm idle', resting: 'Switched off', collecting: 'Arm collecting', feeding: 'Arm feeding the builder', sending: 'Arm sending to the port',
};

function storage(base: Base, id: number, w: StatusWorld, title: ScreenLine): PieceStatus {
  const limit = B.storage.kg, stacks = [...(base.stores.get(id)?.put.stacks ?? [])].sort((a, b) => b.kg - a.kg);
  const kg = stacks.reduce((a, s) => a + s.kg, 0);
  const kgLine: ScreenLine = { text: ofText(kg, limit, ' / '), bar: Math.min(1, kg / limit) };
  const arm: ScreenLine = { text: ARM_TEXT[w.armDoing(id)] };
  let top = stacks.slice(0, 2).map((s) => `${w.nameOf(s.item)} ×${s.count}`).join(', ');
  if (stacks.length > 2) top += ` +${stacks.length - 2} more`;
  const full: ScreenLine[] = [kgLine];
  for (const s of stacks.slice(0, 6)) full.push({ text: `${w.nameOf(s.item)} × ${s.count} · ${formatMass(s.kg)}` });
  if (stacks.length > 6) full.push({ text: `and ${stacks.length - 6} more` });
  full.push(arm);
  return { kind: 'storage', name: '', world: [title, kgLine, { text: top || 'Empty' }, arm], full };
}

function lift(base: Base, l: Lift, w: StatusWorld, title: ScreenLine): PieceStatus {
  const v = w.lift(l), top = v.stops.length ? v.stops[v.stops.length - 1] : 0;
  const cage: ScreenLine = {
    text: v.target !== null ? `Going to ${stopName(v.target, top)}` : `At ${stopName(nearestStop(v.stops, v.y), top)}`,
  };
  const wired = base.wires.some((x) => x.a === l.id || x.b === l.id), why = base.liftNoPower(l.id);
  const kw = liftKW(l);
  const power: ScreenLine = !wired ? { text: 'Not wired', warn: true } : why ? { text: why, warn: true } : { text: `Power ${kw1(kw)}` };
  const world = [title, cage, power, { text: `${v.stops.length} ${v.stops.length === 1 ? 'stop' : 'stops'}` }];
  const full: ScreenLine[] = [
    cage,
    wired ? { text: `Wired · ${kw1(kw)} while moving` } : { text: 'Not wired', warn: true },
    why ? { text: why, warn: true } : { text: 'Has power' },
    { text: `Stops: ${[...v.stops].reverse().map((y) => stopName(y, top)).join(', ')}` },
  ];
  return { kind: 'lift', name: '', world, full };
}

function reactor(base: Base, id: number, title: ScreenLine): PieceStatus {
  const m = base.get(id)!, kind = m.kind as 'smr' | 'bigreactor', s = base.reactors.get(id)!, R = T.reactor;
  const rated = MODULES[kind].kw, tank = tankKg(kind), kw = base.power.solar.get(id) ?? 0, run = base.setting(id, 'reactor').run;
  const state: ScreenLine = s.scram ? { text: 'SCRAM: too hot', warn: true } : !run ? { text: 'Shut down' }
    : s.fuel <= EPS ? { text: 'No fuel', warn: true } : kw > EPS ? { text: `Giving ${kw1(kw)}` } : { text: 'Idle: nothing to power' };
  const fuel: ScreenLine = { text: `Fuel ${s.fuel.toFixed(1)} / ${tank} kg`, bar: Math.min(1, s.fuel / tank) };
  const core: ScreenLine = s.heat > R.workC + 30 ? { text: `Core ${Math.round(s.heat)} °C`, warn: true } : { text: `Core ${Math.round(s.heat)} °C` };
  const open = Math.round(s.open * 100);
  const full: ScreenLine[] = [state, { text: `Giving ${kw.toFixed(1)} of ${rated.toFixed(1)} kW` }, fuel];
  if (kw > EPS) full.push({ text: `Lasts ${clockText(((s.fuel * R.fuelKWhPerKg) / kw) * 3600 / B.timeScale)}` });
  full.push(core, open < 100 ? { text: `Radiators ${open}% under open sky`, warn: true } : { text: `Radiators ${open}% under open sky` });
  if (open < 100) full.push({ text: `Safe up to ${kw1(safeKW(rated, s.open))}` });
  full.push({ text: netLine(base, id) });
  return { kind: 'reactor', name: '', world: [title, state, fuel, core], full };
}

function enricher(base: Base, id: number, w: StatusWorld, title: ScreenLine): PieceStatus {
  const E = T.enricher, kw = base.power.granted.get(id) ?? 0, st = base.machineState(id);
  const state: ScreenLine = st === 'running' ? { text: `Enriching · ${kw1(kw)}` } : st === 'off' ? { text: 'Switched off' }
    : st === 'trayFull' ? { text: 'Fuel tray full' } : st === 'noOre' ? { text: 'No uranium ore' } : { text: 'No power', warn: true };
  const tray: ScreenLine = { text: `Fuel ready ${base.fuelReady.toFixed(1)} / ${E.trayKg} kg`, bar: Math.min(1, base.fuelReady / E.trayKg) };
  const ore: ScreenLine = { text: `Uranium waiting: ${w.holdUranium ?? 0}` };
  const full: ScreenLine[] = [state, { text: `Using ${kw1(kw)}` }, tray, ore, { text: `Made ${base.fuelMade.toFixed(1)} kg in all` }];
  if (base.fuelMade < E.arrivesAt) full.push({ text: `The big reactor arrives at ${E.arrivesAt} kg` });
  return { kind: 'enricher', name: '', world: [title, state, tray, ore], full };
}

/** A fuel maker (flight design, part 4): what it does, the fuel ready, and the ship on its hose. */
function fuelMaker(base: Base, id: number, w: StatusWorld, title: ScreenLine): PieceStatus {
  const F = T.fuelMaker, kw = base.power.granted.get(id) ?? 0, st = base.setting(id, 'fuelmaker').on ? base.machineState(id) : 'off';
  const state: ScreenLine = st === 'running' ? { text: `Making fuel · ${kw1(kw)}` } : st === 'off' ? { text: 'Switched off' }
    : st === 'fuelFull' ? { text: 'Its tank is full' } : st === 'noWater' ? { text: 'No water', warn: true } : { text: 'No power', warn: true };
  const fuel: ScreenLine = { text: `Fuel ${ofText(base.shipFuel, F.tankKg, ' / ')}`, bar: base.shipFuel / F.tankKg };
  const share = w.hosed?.(id) ?? null;
  const ship: ScreenLine = share === null ? { text: `No ship within ${F.reach} m` } : { text: `Ship's tank ${Math.round(share * 100)}%`, bar: share };
  const water: ScreenLine = { text: `Water ${ofText(base.water, B.waterMaxKg, ' / ')}`, bar: base.water / B.waterMaxKg };
  return { kind: 'fuelmaker', name: '', world: [title, state, fuel, ship], full: [state, fuel, ship, water] };
}

/** A cargo launcher (cargo launcher design): what it does, its pod, and the pods that wait in orbit. */
function launcher(base: Base, id: number, w: StatusWorld, title: ScreenLine): PieceStatus {
  const l = base.launchers.get(id)!, kg = l.pod.kg(), need = l.need(), kw = base.power.granted.get(id) ?? 0, state: ScreenLine = launcherLine(base, id);
  const pod: ScreenLine = { text: `Pod ${formatMass(kg)}`, bar: Math.min(1, kg / T.launcher.podKg) };
  const coils: ScreenLine = { text: need > 0 ? `Charge ${Math.round(Math.min(1, l.charge / need) * 100)}%` : 'Charge: nothing to shoot', bar: need > 0 ? Math.min(1, l.charge / need) : 0 };
  const waits = w.inOrbit?.() ?? 0, orbit: ScreenLine = waits > 0 ? { text: `${formatMass(waits)} wait in orbit: her hold is full`, warn: true } : { text: 'The mothership takes the pods in' };
  const full: ScreenLine[] = [state, { text: `Using ${kw1(kw)}` }, pod, coils];
  for (const s of l.pod.stacks.slice(0, 4)) full.push({ text: `${w.nameOf(s.item)} × ${s.count}` });
  full.push(orbit, { text: netLine(base, id) });
  return { kind: 'launcher', name: '', world: [title, state, pod, coils], full };
}

/** A vent tap: the extractor's screen with no ice, its running line the water it makes. */
function ventTap(base: Base, id: number, title: ScreenLine): PieceStatus {
  // Switched off shows as off, whatever the last power step found.
  const kw = base.power.granted.get(id) ?? 0, st = base.setting(id, 'extractor').on ? base.machineState(id) : 'off';
  const water: ScreenLine = { text: `Water ${ofText(base.water, B.waterMaxKg, ' / ')}`, bar: base.water / B.waterMaxKg };
  const line = (withKW: boolean): ScreenLine => st === 'running' ? { text: withKW ? `Tapping · ${T.decor.vent.kgPerH} kg/h` : 'Tapping' } : stateLine(base, id, st, 'extractor', kw, false);
  return { kind: 'extractor', name: '', world: [title, line(true), water], full: [line(false), { text: `Using ${kw1(kw)}` }, { text: `Makes ${T.decor.vent.kgPerH} kg/h` }, water] };
}

/** A storage yard (storage yard design): what it is doing, the blocks in its towers and the ore in its bin. */
function yard(base: Base, id: number, w: StatusWorld, title: ScreenLine): PieceStatus {
  const y = base.yards.get(id)!, room = yardRoom(y.spec), l = yardLine(base, id, (i) => w.nameOf(i));
  const state: ScreenLine = l.warn ? { text: l.text, warn: true } : { text: l.text };
  const blocks: ScreenLine = { text: `Blocks ${y.blocks} / ${room}`, bar: Math.min(1, y.blocks / room) };
  const world = [title, state, blocks], full = [state, blocks];
  if (y.binBay >= 0) {
    const kg = y.bin.kg(), ore: ScreenLine = { text: `Ore ${ofText(kg, T.yard.binKg, ' / ')}`, bar: Math.min(1, kg / T.yard.binKg) };
    world.push(ore);
    full.push(ore);
  }
  full.push({ text: `${netLine(base, id)} · ${kw1(MODULES[base.get(id)!.kind].kw)} while moving` });
  return { kind: 'yard', name: '', world, full };
}

export function pieceStatus(base: Base, id: number, w: StatusWorld): PieceStatus | null {
  if (!base.screenShown(id)) return null;
  const kind = base.screenKindOf(id), name = pieceName(base, id);
  if (!kind || !name) return null;
  const title = titleOf(base, id, kind, name);
  let s: PieceStatus;
  switch (kind) {
    case 'battery': s = battery(base, id, title); break;
    case 'solar': s = solar(base, id, w, title); break;
    case 'extractor': s = base.get(id)?.kind === 'venttap' ? ventTap(base, id, title) : extractor(base, id, w, title); break;
    case 'generator': s = generator(base, id, title); break;
    case 'storage': s = storage(base, id, w, title); break;
    case 'reactor': s = reactor(base, id, title); break;
    case 'enricher': s = enricher(base, id, w, title); break;
    case 'fuelmaker': s = fuelMaker(base, id, w, title); break;
    case 'launcher': s = launcher(base, id, w, title); break;
    case 'yard': s = yard(base, id, w, title); break;
    default: s = lift(base, base.getLift(id)!, w, title);
  }
  s.name = name;
  return s;
}
