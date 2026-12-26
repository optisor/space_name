import { TUNING as T } from '../data/tuning';
import { seeBodies } from './realSky';
import type { SkyBody, Star, StarSystem } from './system';

const S = T.sky;
const TAU = Math.PI * 2;

/** +x east, +y up, −z north. */
export type Vec3 = [number, number, number];
export interface SunNow {
  star: Star;
  dir: Vec3;
  /** Sine of the elevation: 1 overhead, below 0 under the horizon. */
  height: number;
  /** Share of its disc covered by bodies, 0 to 1. */
  covered: number;
  /** Its light on the ground: brightness × the horizon fade × what is not covered. */
  light: number;
}
export interface BodyNow {
  body: SkyBody;
  dir: Vec3;
  height: number;
  /** Share of its disc lit by the main sun, 0 (new) to 1 (full). */
  lit: number;
  /** Its angular radius now, rad, and how far it is, km (0 for a made up one). */
  radius: number;
  far: number;
}
export interface SkyNow {
  hour: number;
  suns: SunNow[];
  bodies: BodyNow[];
  /** Night light, share of full sunlight: starlight plus what the bodies reflect. */
  night: number;
  /** Solar panel share, 0 to 1 (replaces the base's fixed sun height factor). */
  solar: number;
}

/** A direction in the sky from hour angle, declination and latitude. Writes and returns `out`. */
export function skyDir(ha: number, dec: number, lat: number, out: Vec3): Vec3 {
  const cd = Math.cos(dec), sd = Math.sin(dec), cl = Math.cos(lat), sl = Math.sin(lat), ch = Math.cos(ha);
  const east = -cd * Math.sin(ha);
  const up = sl * sd + cl * cd * ch;
  const north = cl * sd - sl * cd * ch;
  out[0] = east;
  out[1] = up;
  out[2] = -north;
  return out;
}

/** Share of a disc of angular radius rs covered by a disc of radius rb whose middle is d away. */
export function discCover(rs: number, rb: number, d: number): number {
  if (d >= rs + rb) return 0;
  if (d <= rb - rs) return 1;
  if (d <= rs - rb) return (rb * rb) / (rs * rs);
  const a = Math.acos((d * d + rs * rs - rb * rb) / (2 * d * rs));
  const b = Math.acos((d * d + rb * rb - rs * rs) / (2 * d * rb));
  const area = rs * rs * (a - Math.sin(2 * a) / 2) + rb * rb * (b - Math.sin(2 * b) / 2);
  return Math.min(1, area / (Math.PI * rs * rs));
}

export function localHour(sys: StarSystem, clock: number): number {
  const h = (sys.landHour + (clock / sys.dayLength) * 24) % 24;
  return h < 0 ? h + 24 : h;
}

export function newSkyNow(sys: StarSystem): SkyNow {
  return {
    hour: 0, night: 0, solar: 0,
    suns: sys.suns.map((star) => ({ star, dir: [0, 1, 0] as Vec3, height: 0, covered: 0, light: 0 })),
    bodies: sys.bodies.map((body) => ({ body, dir: [0, 1, 0] as Vec3, height: 0, lit: 0, radius: body.radius, far: 0 })),
  };
}

const angle = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

/** The main sun's hour angle at a local hour, and its declination, which wanders. */
export const sunHour = (hour: number): number => (hour / 24) * TAU - Math.PI;
export const sunDecAt = (sys: StarSystem, clock: number): number => sys.sunDec + S.sunDrift[0] * Math.sin((clock / sys.dayLength / S.sunDrift[1]) * TAU);

/** The sky at `clock` seconds after landing (day and night design, 3-5). Fills `out` when given. */
export function skyAt(sys: StarSystem, clock: number, out: SkyNow = newSkyNow(sys)): SkyNow {
  const hour = localHour(sys, clock);
  out.hour = hour;
  const days = clock / sys.dayLength, sunHa = sunHour(hour), sunDec = sunDecAt(sys, clock);
  for (let i = 0; i < out.suns.length; i++) {
    const s = out.suns[i];
    skyDir(sunHa + s.star.offset, sunDec + s.star.dec, sys.latitude, s.dir);
    s.height = s.dir[1];
  }
  const main = out.suns[0].dir;
  let night = S.starlight;
  if (sys.place) seeBodies(sys, clock, out.bodies, sunHa, sunDec);
  for (let i = 0; i < out.bodies.length; i++) {
    const b = out.bodies[i], B = b.body;
    if (sys.place) b.height = b.dir[1];
    else if (B.fixed) skyDir(B.fixed.ha, B.fixed.dec, sys.latitude, b.dir);
    else {
      const ph = B.phase0 + (days / B.period) * TAU;
      const node = B.node0 + (days / B.nodeDays) * TAU;
      skyDir(sunHa + ph, sunDec + B.tilt * Math.sin(ph + node), sys.latitude, b.dir);
    }
    b.height = b.dir[1];
    b.lit = (1 - (main[0] * b.dir[0] + main[1] * b.dir[1] + main[2] * b.dir[2])) / 2;
    if (b.height > 0) night += b.lit * B.albedo * b.radius * b.radius * S.nightK * Math.min(1, b.height / 0.1);
  }
  out.night = Math.min(S.nightMax, night);
  let solar = 0;
  for (let i = 0; i < out.suns.length; i++) {
    const s = out.suns[i];
    let covered = 0;
    for (let j = 0; j < out.bodies.length; j++) covered += discCover(s.star.radius, out.bodies[j].radius, angle(s.dir, out.bodies[j].dir));
    s.covered = Math.min(1, covered);
    const fade = Math.max(0, Math.min(1, s.height / S.horizonFade));
    s.light = s.height > 0 ? s.star.brightness * fade * (1 - s.covered) : 0;
    if (s.height > 0) solar += s.star.brightness * s.height * (1 - s.covered);
  }
  out.solar = Math.min(1, solar);
  return out;
}

export function clockText(hour: number): string {
  const m = Math.floor(hour * 60) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

const scratch = (sys: StarSystem) => newSkyNow(sys);

/** The next time the main sun crosses the horizon, within one day: seconds from `clock`. */
export function nextSunEvent(sys: StarSystem, clock: number): { kind: 'sunrise' | 'sunset'; in: number } | null {
  const out = scratch(sys), step = sys.dayLength / 720;
  const up0 = skyAt(sys, clock, out).suns[0].height > 0;
  for (let t = step; t <= sys.dayLength; t += step) {
    if (skyAt(sys, clock + t, out).suns[0].height > 0 !== up0) return { kind: up0 ? 'sunset' : 'sunrise', in: t };
  }
  return null;
}

/** True while any sun is above the horizon (the HUD shows day, not night, even when only a second sun is up). */
export function anySunUp(now: SkyNow): boolean {
  return now.suns.some((s) => s.height > 0);
}

/** The HUD chip: "☀ 14:20 · sunset in 38 min". */
export function skyChipText(sys: StarSystem, clock: number, now: SkyNow): string {
  const icon = anySunUp(now) ? '☀' : '☾';
  const e = nextSunEvent(sys, clock);
  return `${icon} ${clockText(now.hour)}${e ? ` · ${e.kind} in ${Math.round(e.in / 60)} min` : ''}`;
}

export function dayLengthText(sys: StarSystem): string {
  const m = Math.round(sys.dayLength / 60);
  return `Day: ${Math.floor(m / 60)} h ${m % 60} min`;
}
