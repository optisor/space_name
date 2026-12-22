import { hash3 } from '../core/random';
import { TUNING as T } from '../data/tuning';
import { clockText, localHour, newSkyNow, nextSunEvent, skyAt } from '../sky/sky';
import type { StarSystem } from '../sky/system';
import { SPACE_NAMES, spaceAt, spaceCall, type SpaceKind } from './space';
import { WEATHER_NAMES, isBad, type Spell, type Weather, type WeatherId } from './weather';

const F = T.weather.forecast;

/** What a forecast says of one spell: null when it says nothing of it. */
export interface Call { id: WeatherId; in: number }

/** Bad weather called as another strength of the same kind. */
const WRONG: Partial<Record<WeatherId, WeatherId>> = {
  devils: 'duststorm', duststorm: 'devils', fog: 'rain', rain: 'rainstorm', rainstorm: 'rain',
};
/** What a storm that never comes is called, by the world's fair weather. */
const PHANTOM: Partial<Record<WeatherId, WeatherId>> = { clear: 'duststorm', breezy: 'duststorm', hazy: 'rainstorm' };

/**
 * What the forecast calls a spell (day and night design, 8): mostly what it will be; for `strength` of the bad ones the
 * wrong strength; for `wild` of all, very wrong (bad weather not seen coming, or a storm called where fair weather
 * comes). From the seed, so loading a save changes nothing.
 */
export function calledAs(w: Weather, s: Spell): WeatherId | null {
  if (hash3(w.seed, s.n, 2203) < F.wild) return isBad(s.id) ? null : PHANTOM[s.id] ?? s.id;
  if (isBad(s.id) && hash3(w.seed, s.n, 2207) < F.strength) return WRONG[s.id] ?? s.id;
  return s.id;
}

/** How long until a coming spell starts, as forecast: off by up to `timing` of the way there, always the same way. */
export function calledIn(w: Weather, s: Spell, clock: number): number {
  const ahead = s.start - clock;
  return ahead * (1 + (hash3(w.seed, s.n, 2213) * 2 - 1) * F.timing);
}

/** The bad weather called within `within` s, soonest first; `null` weather has none. */
export function callsAhead(w: Weather | null, clock: number, within: number): Call[] {
  const out: Call[] = [];
  if (!w) return out;
  const most = within / (1 - F.timing);
  for (let n = w.current(clock).n + 1; ; n++) {
    const s = w.spell(n);
    if (s.start - clock > most) break;
    const id = calledAs(w, s), at = calledIn(w, s, clock);
    if (id && isBad(id) && at <= within) out.push({ id, in: at });
  }
  return out.sort((a, b) => a.in - b.in);
}

/** The next eclipse of the main sun within `within` s (exact): when it starts, the most it covers and how long it lasts; null for none. */
export function eclipseAhead(sys: StarSystem, clock: number, within: number, step = 30): { in: number; most: number; lasts: number } | null {
  if (!sys.bodies.length) return null;
  const now = newSkyNow(sys);
  let at = -1, most = 0, end = 0;
  for (let t = 0; t <= within || at >= 0; t += step) {
    const s = skyAt(sys, clock + t, now).suns[0], on = s.height > 0 && s.covered > 0.02;
    if (on && at < 0) at = t;
    if (!on && at >= 0) break;
    if (on) {
      most = Math.max(most, s.covered);
      end = t;
    }
  }
  return at < 0 ? null : { in: at, most, lasts: end - at };
}

const mins = (s: number): string => {
  const m = Math.max(1, Math.round(s / 60));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
};

/** The space weather of a world: its seed, and a kind held on by a browser check. */
export interface Space { seed: number; force?: SpaceKind | null }
/** How strong a kind of space weather is now, 0 to 1. */
export const spaceNow = (s: Space, kind: SpaceKind, clock: number): number => (s.force === kind ? 1 : spaceAt(s.seed, kind, clock));

/**
 * The HUD's forecast chip: a solar storm now or soon before anything else (it kills), then the weather and eclipses,
 * then a meteor shower; null when there is nothing.
 */
export function forecastChip(w: Weather | null, sys: StarSystem, clock: number, space?: Space): { text: string; warn: boolean } | null {
  if (space) {
    if (spaceNow(space, 'solar', clock) > 0) return { text: 'Solar storm: get under cover', warn: true };
    const solar = spaceCall(space.seed, 'solar', clock, F.soon);
    if (solar !== null) return { text: `Solar storm in ${mins(solar)}`, warn: true };
  }
  const chip = weatherChip(w, sys, clock);
  if (chip || !space) return chip;
  if (spaceNow(space, 'meteors', clock) > 0) return { text: SPACE_NAMES.meteors, warn: true };
  const meteors = spaceCall(space.seed, 'meteors', clock, F.soon);
  return meteors === null ? null : { text: `${SPACE_NAMES.meteors} in ${mins(meteors)}`, warn: true };
}

/** The chip for the weather and eclipses. */
function weatherChip(w: Weather | null, sys: StarSystem, clock: number): { text: string; warn: boolean } | null {
  if (w) {
    if (w.force) return isBad(w.force) ? { text: WEATHER_NAMES[w.force], warn: true } : null;
    const s = w.current(clock);
    if (isBad(s.id)) {
      const next = w.spell(s.n + 1), after = callsAhead(w, clock, F.soon)[0], dark = eclipseAhead(sys, clock, F.soon);
      // What comes after it, when that is worth a warning too.
      const then = dark && (!after || dark.in <= after.in) ? `eclipse${dark.in > 0 ? ` in ${mins(dark.in)}` : ''}`
        : after ? `${WEATHER_NAMES[after.id].toLowerCase()} in ${mins(after.in)}` : null;
      if (then) return { text: `${WEATHER_NAMES[s.id]} · ${then}`, warn: true };
      return { text: `${WEATHER_NAMES[s.id]} · changing in ${mins(calledIn(w, next, clock))}`, warn: true };
    }
  }
  const c = callsAhead(w, clock, F.soon)[0], e = eclipseAhead(sys, clock, F.soon);
  if (e && (!c || e.in <= c.in)) return { text: e.in <= 0 ? 'Eclipse' : `Eclipse in ${mins(e.in)}`, warn: false };
  return c ? { text: `${WEATHER_NAMES[c.id]} in ${mins(c.in)}`, warn: true } : null;
}

/** The forecast screen's lines, soonest first, at most `max`: the weather called, the sun, and eclipses. */
export function forecastLines(w: Weather | null, sys: StarSystem, clock: number, max: number, space?: Space): { text: string; warn?: boolean }[] {
  const on = space ? (['solar', 'meteors'] as const).filter((k) => spaceNow(space, k, clock) > 0).map((k) => SPACE_NAMES[k].toLowerCase()) : [];
  const air = w ? WEATHER_NAMES[w.force ?? w.current(clock).id] : 'No air, no weather';
  const items: { at: number; text: string; warn?: boolean }[] = [];
  const when = (t: number) => clockText(localHour(sys, clock + t));
  for (let t = 0; ;) {
    const sun = nextSunEvent(sys, clock + t);
    if (!sun || t + sun.in > F.page) break;
    t += sun.in;
    items.push({ at: t, text: `${when(t)} ${sun.kind} · in ${mins(t)}` });
  }
  for (let t = 0; t < F.page;) {
    const found = eclipseAhead(sys, clock + t, F.page - t, 60);
    if (!found) break;
    const e = { in: t + found.in, most: found.most };
    t = e.in + found.lasts + 60;
    items.push({ at: e.in, text: e.in <= 0 ? `Eclipse now · ${Math.round(e.most * 100)}%` : `${when(e.in)} eclipse ${Math.round(e.most * 100)}% · in ${mins(e.in)}` });
  }
  for (const c of callsAhead(w, clock, F.page)) items.push({ at: c.in, text: `${when(c.in)} ${WEATHER_NAMES[c.id].toLowerCase()} · in ${mins(c.in)}`, warn: true });
  if (space) {
    for (const k of ['solar', 'meteors'] as const) {
      const t = spaceCall(space.seed, k, clock, F.page);
      if (t !== null) items.push({ at: t, text: `${when(t)} ${SPACE_NAMES[k].toLowerCase()} · in ${mins(t)}`, warn: true });
    }
  }
  items.sort((a, b) => a.at - b.at);
  return [{ text: `Now: ${[air, ...on].join(', ')}`, ...(on.length ? { warn: true } : {}) }, ...items.slice(0, max - 1).map(({ text, warn }) => (warn ? { text, warn } : { text }))];
}
