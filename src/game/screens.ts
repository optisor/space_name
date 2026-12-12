import { loadText, formatDistance } from './hud';
import { formatMass } from './pickup';

/** One line of a cockpit screen; `bar` (0 to 1) draws a bar under the text, `warn` shows it as a warning. */
export interface ScreenLine { text: string; bar?: number; warn?: boolean }

/** Lines a screen shows under its title. */
export const MAX_SCREEN_LINES = 9;
/** Battery packs listed on the power screen before "and N more". */
export const MAX_PACK_LINES = 4;

export interface ScreenState {
  hold: { stacks: { name: string; count: number; kg: number }[]; limitKg: number };
  mule: { near: boolean; kg: number; limitKg: number; dist: number; bearing: number };
  shipAir: { share: number; refills: number };
  suitTank: number;
  crew: { aboard: number; left: number };
  power: { reserveKWh: number; maxKWh: number; solarKW: number };
  packs: { charge: number; where: string }[];
  laserCharge: number;
  /** Tool slot names, null for an empty slot. */
  slots: (string | null)[];
  spares: { packs: number; charges: number };
  suit: { loadKg: number; limitKg: number };
  planet: { name: string; type: string; gravity: number };
  pad: { index: number; difficulty: string };
  /** Bearings are radians relative to the view, 0 straight ahead, positive to the right. */
  lander: { dist: number; bearing: number };
  bodies: { dist: number; bearing: number }[];
  surfaceSeconds: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const pct = (v: number) => `${Math.round(clamp01(v) * 100)}%`;
const num = (v: number) => String(Number(v.toFixed(1)));

const WAYS = ['ahead', 'ahead right', 'right', 'behind right', 'behind', 'behind left', 'left', 'ahead left'];
/** "ahead", "right", "behind left"...: the eight-way direction of a bearing in radians. */
function way(bearing: number): string {
  const turn = ((bearing / (2 * Math.PI)) % 1 + 1) % 1;
  return WAYS[Math.round(turn * 8) % 8];
}

const where = (t: { dist: number; bearing: number }) => `${formatDistance(t.dist)} ${way(t.bearing)}`;

function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const ss = String(s % 60).padStart(2, '0');
  const m = Math.floor(s / 60) % 60;
  const h = Math.floor(s / 3600);
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`;
}

export function holdScreen(s: ScreenState): ScreenLine[] {
  const total = s.hold.stacks.reduce((n, t) => n + t.kg, 0);
  const share = s.hold.limitKg > 0 ? total / s.hold.limitKg : 0;
  const out: ScreenLine[] = [{ text: 'HOLD' }, { text: `${formatMass(total)} / ${formatMass(s.hold.limitKg)} · ${pct(share)}`, bar: clamp01(share) }];
  const mule: ScreenLine = s.mule.near
    ? { text: `Mule ${formatMass(s.mule.kg)} / ${formatMass(s.mule.limitKg)} · ${formatDistance(s.mule.dist)}` }
    : { text: `Mule far · ${formatDistance(s.mule.dist)}` };
  const room = MAX_SCREEN_LINES - 2;
  if (s.hold.stacks.length === 0) out.push({ text: 'Empty' });
  else {
    const sorted = [...s.hold.stacks].sort((a, b) => b.kg - a.kg);
    const shown = sorted.length > room ? room - 1 : sorted.length;
    for (const t of sorted.slice(0, shown)) out.push({ text: `${t.name}${t.count > 1 ? ` × ${t.count}` : ''} · ${formatMass(t.kg)}` });
    if (sorted.length > shown) out.push({ text: `and ${sorted.length - shown} more` });
  }
  out.push(mule);
  return out;
}

export function lifeScreen(s: ScreenState): ScreenLine[] {
  const out: ScreenLine[] = [{ text: 'LIFE SUPPORT' }];
  const empty = s.shipAir.share <= 0;
  if (empty) out.push({ text: 'Ship oxygen exhausted', warn: true });
  out.push({ text: `Ship O₂ ${pct(s.shipAir.share)} · ${s.shipAir.refills} refills`, bar: clamp01(s.shipAir.share), warn: empty });
  out.push({ text: `Suit tank ${pct(s.suitTank)}`, bar: clamp01(s.suitTank) });
  out.push({ text: `Crew aboard ${s.crew.aboard} · left ${s.crew.left}` });
  out.push({ text: empty ? 'Cabin air thin' : 'Cabin air breathable' });
  return out;
}

export function powerScreen(s: ScreenState): ScreenLine[] {
  const p = s.power;
  const share = p.maxKWh > 0 ? p.reserveKWh / p.maxKWh : 0;
  const out: ScreenLine[] = [{ text: 'POWER' }];
  if (p.reserveKWh <= 0) out.push({ text: 'Power reserve empty', warn: true });
  out.push({ text: `Reserve ${num(p.reserveKWh)} / ${num(p.maxKWh)} kWh`, bar: clamp01(share), warn: p.reserveKWh <= 0 });
  out.push({ text: `Solar ${num(p.solarKW)} kW` });
  s.packs.slice(0, MAX_PACK_LINES).forEach((k, i) => out.push({ text: `Pack ${i + 1} · ${pct(k.charge)} · ${k.where}`, bar: clamp01(k.charge) }));
  if (s.packs.length > MAX_PACK_LINES) out.push({ text: `and ${s.packs.length - MAX_PACK_LINES} more` });
  out.push({ text: `Laser ${pct(s.laserCharge)}`, bar: clamp01(s.laserCharge) });
  return out;
}

export function equipScreen(s: ScreenState): ScreenLine[] {
  const out: ScreenLine[] = [{ text: 'EQUIPMENT' }];
  s.slots.slice(0, MAX_SCREEN_LINES - 2).forEach((n, i) => out.push({ text: `${i + 1} ${n ?? 'empty'}` }));
  out.push({ text: `Spares: ${s.spares.packs} packs, ${s.spares.charges} charges` });
  out.push({ text: loadText(s.suit.loadKg, s.suit.limitKg) });
  return out;
}

export function planetScreen(s: ScreenState): ScreenLine[] {
  const out: ScreenLine[] = [
    { text: 'PLANET' },
    { text: `${s.planet.name} · ${s.planet.type}` },
    { text: `Gravity ${num(s.planet.gravity)} m/s²` },
    { text: `Pad ${s.pad.index} · ${s.pad.difficulty}` },
    { text: `Lander ${where(s.lander)}` },
    { text: `Mule ${where(s.mule)}` },
  ];
  const room = MAX_SCREEN_LINES - (out.length - 1) - 1;
  s.bodies.slice(0, room).forEach((b, i) => out.push({ text: `Body ${i + 1} ${where(b)}` }));
  out.push({ text: `On surface ${clock(s.surfaceSeconds)}` });
  return out;
}
