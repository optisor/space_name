import { hash3, mulberry32 } from '../core/random';
import type { PlanetTypeId } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import type { Place } from './realSky';

const S = T.sky;

export type SpectralClass = 'F' | 'G' | 'K' | 'M';
/** A sun (day and night design, 1). Angles in radians. */
export interface Star {
  cls: SpectralClass;
  colour: number;
  /** Light relative to the main sun (the main sun is 1). */
  brightness: number;
  /** Angular radius. */
  radius: number;
  /** Hour angle behind the main sun (0 for the main sun). */
  offset: number;
  /** Declination added to the main sun's. */
  dec: number;
}
export type BodyKind = 'banded' | 'ringed' | 'rocky' | 'moon';
/** A planet or moon in the sky. Angles in radians. */
export interface SkyBody {
  kind: BodyKind;
  radius: number;
  albedo: number;
  /** Three colours: base, band, highlight (display hex). */
  colours: [number, number, number];
  rings: boolean;
  /** The parent planet seen from its tidally locked moon: a fixed hour angle and declination. Null for moving bodies. */
  fixed: { ha: number; dec: number } | null;
  /** Moving bodies: days of this world between new phases, starting phase angle, path tilt, node start and period. */
  period: number;
  phase0: number;
  tilt: number;
  node0: number;
  nodeDays: number;
}
export interface StarSystem {
  /** Set for a world of the real system: its bodies are its neighbours, and stand where those are. */
  place?: Place;
  suns: Star[];
  bodies: SkyBody[];
  /** Whether this world is a moon (it has a fixed parent planet in its sky). */
  isMoon: boolean;
  /** Whether this world drifts in an asteroid belt: its rocks are faint points along the sky. */
  belt: boolean;
  /** Real seconds in one day. */
  dayLength: number;
  /** Local hour (0-24) when the clock is 0. */
  landHour: number;
  latitude: number;
  /** The main sun's declination. */
  sunDec: number;
}

const CLASS: Record<SpectralClass, { colour: number; light: number }> = {
  F: { colour: 0xf4f6ff, light: 1.3 },
  G: { colour: 0xfff4e0, light: 1 },
  K: { colour: 0xffd8a8, light: 0.6 },
  M: { colour: 0xffa060, light: 0.2 },
};
const PALETTES: Record<BodyKind, [number, number, number][]> = {
  banded: [[0xc9a27a, 0xa77a55, 0xe0c49c], [0xd8c0a0, 0xb09070, 0xf0e0c8], [0xb8a088, 0x8a6a50, 0xd8c8b0]],
  ringed: [[0x7fa8d8, 0x5a86c0, 0xa8c8ec], [0x9fc8d0, 0x78a8b4, 0xc8e4ea], [0xd8d0b0, 0xb8a880, 0xf0ead0]],
  rocky: [[0x8a7a6a, 0x6a5a4a, 0xaa9a8a], [0xa08060, 0x7a6048, 0xc0a080]],
  moon: [[0xb9b4ab, 0x8a857c, 0xd9d4cb], [0x9a948a, 0x6e6a62, 0xbab4aa], [0xc8bca8, 0x9a8c78, 0xe0d8c8]],
};

const lerp = (r: readonly [number, number], k: number) => r[0] + (r[1] - r[0]) * k;
const pick = <X>(xs: readonly X[], k: number): X => xs[Math.min(xs.length - 1, Math.floor(k * xs.length))];

function spectral(k: number): SpectralClass {
  return k < 0.15 ? 'F' : k < 0.5 ? 'G' : k < 0.85 ? 'K' : 'M';
}

function moon(r: () => number): SkyBody {
  return {
    kind: 'moon', radius: lerp(S.moonRadius, r() * r()), albedo: 0.1 + r() * 0.3, colours: pick(PALETTES.moon, r()), rings: false,
    fixed: null, period: lerp(S.moonPeriod, r()), phase0: r() * Math.PI * 2, tilt: (r() * 2 - 1) * S.moonTilt,
    node0: r() * Math.PI * 2, nodeDays: lerp(S.nodeDays, r()),
  };
}

/** The star system over a world (day and night design, 1): the same for the same seed, type and landing pad. */
export function makeSystem(seed: number, typeId: PlanetTypeId, pad = 0): StarSystem {
  const r = mulberry32(Math.floor(hash3(seed, 31, 977) * 0x7fffffff) + 1);
  const n = r() < S.suns[0] ? 1 : r() < (S.suns[1] - S.suns[0]) / (1 - S.suns[0]) ? 2 : 3;
  const mainCls = spectral(r());
  const suns: Star[] = [{ cls: mainCls, colour: CLASS[mainCls].colour, brightness: 1, radius: lerp(S.sunRadius, r()), offset: 0, dec: 0 }];
  for (let i = 1; i < n; i++) {
    const cls = spectral(r());
    const near = 0.3 + r() * 0.7; // how close the companion is: dimmer and smaller when far
    suns.push({
      cls, colour: CLASS[cls].colour, brightness: Math.min(0.95, (CLASS[cls].light / CLASS[mainCls].light) * near),
      radius: suns[0].radius * (0.4 + 0.6 * near), offset: (r() < 0.5 ? -1 : 1) * lerp(S.companion, r()), dec: (r() * 2 - 1) * 0.15,
    });
  }
  suns.sort((a, b) => b.brightness - a.brightness);
  const isMoon = typeId === 'moon' || typeId === 'ice';
  const bodies: SkyBody[] = [];
  if (isMoon) {
    const kind: BodyKind = typeId === 'ice' ? (r() < 0.6 ? 'ringed' : 'banded') : pick(['banded', 'banded', 'rocky', 'ringed'] as const, r());
    // Where the parent hangs depends on where on the moon you are: the landing pad moves it.
    const p = (k: number) => hash3(seed, pad, 4001 + k);
    bodies.push({
      kind, radius: lerp(S.parentRadius, r()), albedo: 0.35 + r() * 0.25, colours: pick(PALETTES[kind], r()), rings: kind === 'ringed',
      fixed: { ha: (p(0) - 0.5) * 1.6, dec: (p(1) - 0.5) * 0.9 }, period: 0, phase0: 0, tilt: 0, node0: 0, nodeDays: 1,
    });
    const sisters = Math.floor(r() * 4);
    for (let i = 0; i < sisters; i++) bodies.push(moon(r));
  } else if (typeId !== 'asteroid') {
    const count = Math.floor(r() * 5);
    for (let i = 0; i < count; i++) bodies.push(moon(r));
  }
  return {
    suns, bodies, isMoon, belt: typeId === 'asteroid', dayLength: lerp(S.day, r()), landHour: lerp(S.landHour, r()),
    latitude: (hash3(seed, pad, 4003) * 2 - 1) * S.latitude, sunDec: (r() * 2 - 1) * S.sunDec,
  };
}
