import { MAPS, ROOMS, STREET, type Side } from '../data/station';
import { HALL } from './bayPlan';
import { ROUND, wrap } from './stationPlan';

/** The street is drawn by stretches of so many metres, about. */
export const CHUNK = 24;
export const STRETCHES = Math.round(ROUND / CHUNK), STRETCH = ROUND / STRETCHES;
export const WINDOW = { w: 3.4, y0: 1.05, y1: 2.85 } as const;
/** How high the middle of a hanging sign is. */
export const BOARDS = { way: 3.12 } as const;

/** Where the street has windows: wherever nothing is behind its walls. */
export function streetWindows(): { s: number; side: Side }[] {
  const out: { s: number; side: Side }[] = [], n = 48;
  for (const side of ['near', 'far'] as const) for (let i = 0; i < n; i++) {
    const s = wrap(((i + 0.5) * ROUND) / n), clear = (x: number, half: number) => Math.abs(wrap(s - x)) > half + WINDOW.w / 2 + 0.3;
    if (side === 'near' && !clear(0, HALL.x + 0.8)) continue;
    if (!ROOMS.every((r) => r.side !== side || clear(r.s, r.w / 2 + 0.3))) continue;
    if (!MAPS.every((m) => m.side !== side || clear(m.s, 1.8)) || !STREET.every((t) => t.kind !== 'stall' || t.side !== side || clear(t.u, t.w / 2))) continue;
    out.push({ s, side });
  }
  return out;
}
