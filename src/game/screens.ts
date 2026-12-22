import type { ItemId } from '../data/items';
import { formatDistance } from './hud';
import { formatMass } from './pickup';

/** One line of a cockpit screen; `bar` (0 to 1) draws a bar under the text, `warn` shows it as a warning, `pics` a row of item pictures (null: an empty slot). */
export interface ScreenLine { text: string; bar?: number; warn?: boolean; pics?: (ItemId | null)[] }

/** Lines a screen shows under its title. */
export const MAX_SCREEN_LINES = 9;
/** Battery packs listed on the power screen before "and N more". */
export const MAX_PACK_LINES = 4;

export interface ScreenState {
  hold: { stacks: { name: string; count: number; kg: number }[]; limitKg: number };
  /** Null when the mule is not there. */
  mule: { near: boolean; kg: number; limitKg: number; dist: number; bearing: number } | null;
  /** `warnShare`: the share at or below which the ship's oxygen is called low. */
  shipAir: { share: number; refills: number; warnShare: number };
  suitTank: number;
  crew: { aboard: number; left: number };
  power: { reserveKWh: number; maxKWh: number; solarKW: number };
  packs: { charge: number; where: string }[];
  laserCharge: number;
  /** What is on each slot, in SLOT_IDS order: six worn, then the hands and the belt. */
  worn: (ItemId | null)[];
  spares: { packs: number; charges: number };
  suit: { loadKg: number; limitKg: number };
  planet: { name: string; type: string; gravity: number };
  pad: { index: number; difficulty: string };
  /** Bearings are radians relative to the view, 0 straight ahead, positive to the right. */
  lander: { dist: number; bearing: number };
  bodies: { dist: number; bearing: number }[];
  surfaceSeconds: number;
  /** The forecast's lines (day and night design, 8); left out: none. */
  forecast?: readonly ScreenLine[];
  /** The base's stores, once a module is built (base design, 4); absent before. */
  base?: { waterKg: number; waterMaxKg: number; oxygenKg: number; oxygenMaxKg: number };
  /**
   * The storage units (capsule ordering, 9): how many, what they hold in all, kg, and each open order line (`waiting`:
   * what it waits for while it has items to send that can't go, `lineWait`'s "waiting: hold full" or "waiting: no belt
   * to the port"; null otherwise). The session always sets it (no units: 0); when it is left out the screen shows no units.
   */
  stores?: { units: number; kg: number; lines: { name: string; n: number; aboard: number; waiting: string | null }[] };
}

/** The value, or `fallback` when it is NaN or infinite. */
const finite = (v: number, fallback = 0): number => (Number.isFinite(v) ? v : fallback);
const clamp01 = (v: number) => Math.max(0, Math.min(1, finite(v)));
const pct = (v: number) => `${Math.round(clamp01(v) * 100)}%`;
const num = (v: number) => String(Number(finite(v).toFixed(1)));
const dash = '\u2014';
const mass = (kg: number) => (Number.isFinite(kg) ? formatMass(kg) : dash);
/** A store's mass: tenths of a kg under 10 kg ("0.4 kg"), then as formatMass. */
const store = (kg: number) => (Number.isFinite(kg) ? (kg < 10 ? `${Math.max(0, kg).toFixed(1)} kg` : formatMass(kg)) : dash);
const share = (v: number, max: number) => clamp01(max > 0 ? v / max : 0);
const dist = (m: number) => (Number.isFinite(m) ? formatDistance(m) : dash);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Eight-way direction names, clockwise from straight ahead. */
export const WAYS = ['ahead', 'ahead right', 'right', 'behind right', 'behind', 'behind left', 'left', 'ahead left'];
/** "ahead", "right", "behind left"...: the eight-way direction of a bearing in radians; a dash when it is not a number. */
export function way(bearing: number): string {
  if (!Number.isFinite(bearing)) return dash;
  const turn = ((bearing / (2 * Math.PI)) % 1 + 1) % 1;
  return WAYS[Math.round(turn * 8) % 8];
}

const where = (t: { dist: number; bearing: number }) => `${dist(t.dist)} ${way(t.bearing)}`;

function clock(sec: number): string {
  const s = Math.max(0, Math.floor(finite(sec)));
  const ss = String(s % 60).padStart(2, '0');
  const m = Math.floor(s / 60) % 60;
  const h = Math.floor(s / 3600);
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`;
}

export function holdScreen(s: ScreenState): ScreenLine[] {
  const total = s.hold.stacks.reduce((n, t) => n + finite(t.kg), 0);
  const share = s.hold.limitKg > 0 ? finite(total / s.hold.limitKg) : 0;
  const out: ScreenLine[] = [{ text: 'HOLD' }, { text: `${mass(total)} / ${mass(s.hold.limitKg)} · ${pct(share)}`, bar: clamp01(share) }];
  const m = s.mule;
  const mule: ScreenLine = !m ? { text: 'No mule' }
    : m.near ? { text: `Mule ${mass(m.kg)} / ${mass(m.limitKg)} · ${dist(m.dist)}` }
    : { text: `Mule far · ${dist(m.dist)}` };
  const room = MAX_SCREEN_LINES - 2;
  if (s.hold.stacks.length === 0) out.push({ text: 'Empty' });
  else {
    const sorted = [...s.hold.stacks].sort((a, b) => finite(b.kg) - finite(a.kg));
    const shown = sorted.length > room ? room - 1 : sorted.length;
    for (const t of sorted.slice(0, shown)) out.push({ text: `${t.name}${t.count > 1 ? ` × ${t.count}` : ''} · ${mass(t.kg)}` });
    if (sorted.length > shown) out.push({ text: `and ${sorted.length - shown} more` });
  }
  out.push(mule);
  return out;
}

export function lifeScreen(s: ScreenState): ScreenLine[] {
  const out: ScreenLine[] = [{ text: 'LIFE SUPPORT' }];
  const air = clamp01(s.shipAir.share);
  const empty = air <= 0;
  const low = !empty && air <= finite(s.shipAir.warnShare);
  if (empty) out.push({ text: "Ship's oxygen empty: suit only", warn: true });
  else if (low) out.push({ text: "Ship's oxygen low", warn: true });
  out.push({ text: `Ship O₂ ${pct(air)} · ${plural(Math.max(0, Math.floor(finite(s.shipAir.refills))), 'refill')}`, bar: air, warn: empty || low });
  out.push({ text: `Suit tank ${pct(s.suitTank)}`, bar: clamp01(s.suitTank) });
  if (s.base) {
    const b = s.base;
    out.push({ text: `Base water ${store(b.waterKg)} / ${store(b.waterMaxKg)}`, bar: share(b.waterKg, b.waterMaxKg) });
    out.push({ text: `Base O₂ ${store(b.oxygenKg)} / ${store(b.oxygenMaxKg)}`, bar: share(b.oxygenKg, b.oxygenMaxKg) });
  }
  out.push({ text: `Crew aboard ${s.crew.aboard} · left ${s.crew.left}` });
  out.push({ text: empty ? 'Cabin air thin' : 'Cabin air breathable' });
  return out;
}

export function powerScreen(s: ScreenState): ScreenLine[] {
  const p = s.power;
  const share = p.maxKWh > 0 ? finite(p.reserveKWh / p.maxKWh) : 0;
  const out: ScreenLine[] = [{ text: 'POWER' }];
  if (!(p.reserveKWh > 0)) out.push({ text: 'Power reserve empty', warn: true });
  out.push({ text: `Reserve ${num(p.reserveKWh)} / ${num(p.maxKWh)} kWh`, bar: clamp01(share), warn: !(p.reserveKWh > 0) });
  out.push({ text: `Solar ${num(p.solarKW)} kW` });
  if (s.packs.length === 0) out.push({ text: 'No packs' });
  s.packs.slice(0, MAX_PACK_LINES).forEach((k, i) => out.push({ text: `Pack ${i + 1} · ${pct(k.charge)} · ${k.where}`, bar: clamp01(k.charge) }));
  if (s.packs.length > MAX_PACK_LINES) out.push({ text: `and ${s.packs.length - MAX_PACK_LINES} more` });
  out.push({ text: `Laser ${pct(s.laserCharge)}`, bar: clamp01(s.laserCharge) });
  return out;
}

export function equipScreen(s: ScreenState): ScreenLine[] {
  return [
    { text: 'EQUIPMENT' },
    { text: 'Worn', pics: s.worn.slice(0, 6) },
    { text: 'Hands and belt', pics: s.worn.slice(6, 12) },
    { text: `Spares: ${plural(s.spares.packs, 'pack')}, ${plural(s.spares.charges, 'charge')}` },
    { text: Number.isFinite(s.suit.limitKg) ? `Load ${Math.round(finite(s.suit.loadKg))} / ${Math.round(s.suit.limitKg)} kg` : `Load ${Math.round(finite(s.suit.loadKg))} kg` },
  ];
}

export function planetScreen(s: ScreenState): ScreenLine[] {
  const out: ScreenLine[] = [
    { text: 'PLANET' },
    { text: `${s.planet.name} · ${s.planet.type}` },
    { text: `Gravity ${num(s.planet.gravity)} m/s²` },
    { text: `Suit limit ${Number.isFinite(s.suit.limitKg) ? mass(s.suit.limitKg) : 'none'}` },
    { text: `Pad ${s.pad.index} · ${s.pad.difficulty}` },
    { text: `Lander ${where(s.lander)}` },
    { text: s.mule ? `Mule ${where(s.mule)}` : 'No mule' },
  ];
  const room = MAX_SCREEN_LINES - (out.length - 1) - 1;
  const shown = s.bodies.length > room ? room - 1 : s.bodies.length;
  s.bodies.slice(0, shown).forEach((b, i) => out.push({ text: `Body ${i + 1} ${where(b)}` }));
  if (s.bodies.length > shown) out.push({ text: `and ${s.bodies.length - shown} more` });
  out.push({ text: `On surface ${clock(s.surfaceSeconds)}` });
  return out;
}

/** The forecast page (day and night design, 8), in the cockpit and on the hatch screens. */
export function forecastScreen(s: Pick<ScreenState, 'forecast'>): ScreenLine[] {
  return [{ text: 'FORECAST' }, ...(s.forecast ?? []).slice(0, MAX_SCREEN_LINES)];
}

/**
 * The Base stores screen (capsule ordering, 9): the units and their mass in all, then one line per open order: how many
 * are aboard, or, as a warning, what it waits for.
 */
export function storesScreen(s: ScreenState): ScreenLine[] {
  const st = s.stores ?? { units: 0, kg: 0, lines: [] };
  const out: ScreenLine[] = [{ text: 'BASE STORES' }, { text: `${plural(st.units, 'unit')} · ${mass(st.kg)}` }];
  if (st.lines.length === 0) out.push({ text: 'No orders' });
  const room = MAX_SCREEN_LINES - 1;
  const shown = st.lines.length > room ? room - 1 : st.lines.length;
  for (let i = 0; i < shown; i++) {
    const l = st.lines[i];
    out.push(l.waiting ? { text: `${l.name} ×${l.n} · ${l.waiting}`, warn: true } : { text: `${l.name} ×${l.n} · ${l.aboard} aboard` });
  }
  if (st.lines.length > shown) out.push({ text: `and ${st.lines.length - shown} more` });
  return out;
}

/** What a hatch's wall screen shows (base design, 4). */
export interface BaseScreenState {
  solarKW: number;
  usedKW: number;
  /** The sun's height factor, 0 to 1. */
  sun: number;
  waterKg: number;
  waterMaxKg: number;
  oxygenKg: number;
  oxygenMaxKg: number;
  machines: { name: string; text: string }[];
  /**
   * Each power network (mines stage 2); none when left out. `off` counts its lamps off, `machinesOff` its other users
   * off (a lift); `source` is false for a network with no solar array or battery at all (left out: it has one).
   */
  networks?: { id: number; inKW: number; usedKW: number; batteryKWh: number; batteryMaxKWh: number; off: number; machinesOff?: number; source?: boolean }[];
  /** Lamps and machines near no pole or access point. */
  unjoined?: { lamps: number; machines: number };
}

export function baseScreen(s: BaseScreenState): ScreenLine[] {
  const out: ScreenLine[] = [
    { text: 'BASE' },
    { text: `Power ${num(s.solarKW)} kW in · ${num(s.usedKW)} kW used` },
    { text: `Sun ${pct(s.sun)}` },
    { text: `Water ${store(s.waterKg)} / ${store(s.waterMaxKg)}`, bar: share(s.waterKg, s.waterMaxKg) },
    { text: `Oxygen ${store(s.oxygenKg)} / ${store(s.oxygenMaxKg)}`, bar: share(s.oxygenKg, s.oxygenMaxKg), warn: !(s.oxygenKg > 0) },
  ];
  if (s.machines.length === 0) out.push({ text: 'No machines' });
  // The machines, then each network and its lamps off, then what is near no pole: all under the one room limit.
  const items: ScreenLine[] = s.machines.map((m) => ({ text: `${m.name}: ${m.text}` }));
  for (const n of s.networks ?? []) {
    const battery = n.batteryMaxKWh > 0 ? ` · battery ${num(n.batteryKWh)}/${num(n.batteryMaxKWh)} kWh` : '';
    items.push({ text: `Network ${n.id}: ${finite(n.inKW).toFixed(1)} kW in · ${finite(n.usedKW).toFixed(1)} kW used${battery}` });
    const why = n.source === false ? 'no power source' : 'not enough power';
    if (n.off > 0) items.push({ text: `${plural(n.off, 'lamp')} off: ${why}`, warn: true });
    if ((n.machinesOff ?? 0) > 0) items.push({ text: `${plural(n.machinesOff ?? 0, 'machine')} off: ${why}`, warn: true });
  }
  const u = s.unjoined ?? { lamps: 0, machines: 0 };
  const loose = [u.lamps > 0 ? plural(u.lamps, 'lamp') : '', u.machines > 0 ? plural(u.machines, 'machine') : ''].filter((t) => t);
  if (loose.length) items.push({ text: `Not joined: ${loose.join(', ')}`, warn: true });
  const room = MAX_SCREEN_LINES - (out.length - 1);
  if (items.length <= room) {
    out.push(...items);
    return out;
  }
  // Too many: the warnings are never cut; the other lines fill what room is left, in order.
  let left = room - 1 - Math.min(room - 1, items.filter((l) => l.warn).length), warns = room - 1 - left;
  const shown = items.filter((l) => (l.warn ? warns-- > 0 : left-- > 0));
  out.push(...shown, { text: `and ${items.length - shown.length} more` });
  return out;
}
