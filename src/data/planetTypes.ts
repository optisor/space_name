import type { GeologyRanges } from '../geology/params';
import type { LandformId } from '../landforms/types';

export type PlanetTypeId = 'moon' | 'storm' | 'asteroid' | 'giant' | 'ice';

/** A planet type's crater population (surface-detail.md, section 4.1). */
export interface CraterPopulation {
  /** Equilibrium density as a fraction of geometric saturation, at an impact rate of 1 (lunar maria about 0.02, heavily cratered ground 0.05). */
  f: number;
  /** Diameter in metres where equilibrium gives way to production (slope -3): at the youngest and the oldest age of the type's range. */
  ds: [number, number];
  /** Smallest and largest crater diameter placed, metres. */
  d: [number, number];
  /** Least wear any crater shows, 0 to 1: wind infill on the storm world, frost on the ice moon. */
  wear: number;
}

export interface PlanetType {
  id: PlanetTypeId;
  name: string;
  gravity: number;       // m/s²
  wind: number;          // max gust acceleration, m/s²
  amp: number;           // terrain height amplitude, m
  freq: number;          // terrain noise frequency, 1/m
  macroAmp: number;      // height amplitude of large landforms across the 4 km area, m
  macroFreq: number;     // frequency of those landforms, 1/m
  padRadius: [number, number];        // flattened pad radius for the hardest and easiest landing areas, m
  landingAreas: [number, number];     // min and max landing areas per planet
  orePerKm2: number;                  // ore lumps per square kilometre
  surface: [number, number, number, number]; // low to high
  rock: [number, number];                    // alternating strata below the surface
  resources: [string, string, string];       // common, uncommon, rare
  geology: GeologyRanges;
  /** Lowest-to-highest range of the final surface once landforms are added; null keeps the base terrain. */
  relief: [number, number] | null;
  /** Chance and amount of each landform on this type, 0 to 1. */
  landforms: Partial<Record<LandformId, number>>;
  /** Direction the wind blows towards, (x, z), unit length. Dunes face it and sand ripples cross it. */
  windDir: [number, number];
  /** Surface craters; null where there are none (young lava, or the unchanged asteroid). */
  craters: CraterPopulation | null;
}

export const PLANET_TYPES: Record<PlanetTypeId, PlanetType> = {
  moon: {
    id: 'moon', name: 'Calm moon', gravity: 1.6, wind: 0, amp: 11, freq: 1 / 70, macroAmp: 40, macroFreq: 1 / 700, padRadius: [5, 9], landingAreas: [4, 6], orePerKm2: 260,
    surface: [0x4f5460, 0x6f7480, 0x8f94a0, 0xb8bcc6], rock: [0x3b3f4a, 0x2c2f38],
    resources: ['iron', 'silicon', 'moonglass'],
    geology: { composition: 'rocky', age: [3.5, 4.5], tectonics: [0, 0.1], volcanism: [0, 0.2], water: ['none'], impacts: [0.7, 1], heatGradient: [1, 2], surfaceTemp: [-40, -10] },
    relief: [150, 200],
    landforms: { crater: 1, glassCrater: 0.5, rings: 0.6, spires: 0.7, faultCliff: 0.2, rille: 0.4 },
    windDir: [1, 0], craters: { f: 0.035, ds: [100, 250], d: [24, 500], wear: 0 },
  },
  storm: {
    id: 'storm', name: 'Storm world', gravity: 3.8, wind: 2.6, amp: 16, freq: 1 / 60, macroAmp: 55, macroFreq: 1 / 600, padRadius: [4.5, 8], landingAreas: [3, 5], orePerKm2: 300,
    surface: [0x3a2546, 0x5c3b6e, 0x7a5390, 0xa77fb8], rock: [0x2c1a36, 0x3d2549],
    resources: ['copper', 'ionsalt', 'stormpearl'],
    geology: { composition: 'rocky', age: [2, 4], tectonics: [0.3, 0.6], volcanism: [0.1, 0.4], water: ['ancient'], impacts: [0.1, 0.3], heatGradient: [2.5, 4], surfaceTemp: [10, 30] },
    relief: [250, 350],
    landforms: { canyon: 1, mesas: 0.7, faultCliff: 0.8, dunes: 0.8, sinkholes: 0.6, vents: 0.7, cracks: 0.5, blades: 0.4, crater: 0.2, saltDome: 0.5, fan: 0.6, dryLake: 0.5 },
    windDir: [0.6, -0.8], craters: { f: 0.02, ds: [40, 40], d: [40, 400], wear: 0.5 },
  },
  asteroid: {
    id: 'asteroid', name: 'Asteroid', gravity: 0.6, wind: 0, amp: 26, freq: 1 / 38, macroAmp: 90, macroFreq: 1 / 450, padRadius: [3.5, 6], landingAreas: [3, 4], orePerKm2: 380,
    surface: [0x3e352c, 0x5a4d40, 0x7a6a58, 0x9a8a76], rock: [0x2e261f, 0x3d3229],
    resources: ['nickel', 'waterice', 'voidcrystal'],
    geology: { composition: 'iron', age: [4, 4.6], tectonics: [0, 0], volcanism: [0, 0], water: ['none'], impacts: [0.8, 1], heatGradient: [0.5, 1], surfaceTemp: [-80, -50] },
    relief: null, landforms: {},
    windDir: [1, 0], craters: null,
  },
  giant: {
    id: 'giant', name: 'Heavy giant', gravity: 7, wind: 0.8, amp: 30, freq: 1 / 55, macroAmp: 70, macroFreq: 1 / 650, padRadius: [4, 7.5], landingAreas: [5, 8], orePerKm2: 320,
    surface: [0x3a1a0a, 0x6a3015, 0x8a4a22, 0xc07a40], rock: [0x2a1206, 0x3d1c0c],
    resources: ['carbon', 'sulfur', 'corediamond'],
    geology: { composition: 'rocky', age: [1, 3], tectonics: [0.6, 1], volcanism: [0.5, 1], water: ['none', 'ancient'], impacts: [0.1, 0.3], heatGradient: [4, 7], surfaceTemp: [30, 60] },
    relief: [400, 500],
    landforms: { volcano: 1, caldera: 0.5, ridges: 1, faultCliff: 0.8, columns: 0.5, spires: 0.6, lavaFlow: 0.8, plateau: 0.5, canyon: 0.6 },
    windDir: [1, 0], craters: null,
  },
  ice: {
    id: 'ice', name: 'Ice moon', gravity: 1.2, wind: 0.3, amp: 9, freq: 1 / 70, macroAmp: 35, macroFreq: 1 / 700, padRadius: [4.5, 8], landingAreas: [3, 6], orePerKm2: 280,
    surface: [0x9fb4c8, 0xbcd0e0, 0xd8e6f0, 0xf2f8ff], rock: [0x7d93a8, 0x5f7488],
    resources: ['glacierice', 'methaneice', 'frostopal'],
    geology: { composition: 'icy', age: [1, 4], tectonics: [0.2, 0.5], volcanism: [0, 0.2], water: ['frozen'], impacts: [0.3, 0.6], heatGradient: [0.5, 1.5], surfaceTemp: [-180, -140] },
    relief: [200, 300],
    landforms: { pits: 0.8, cracks: 0.8, blades: 0.6, trough: 1, vents: 0.6, doubleRidge: 1, chaos: 0.5, crater: 0.4 },
    windDir: [1, 0], craters: { f: 0.003, ds: [24, 24], d: [24, 400], wear: 0.3 },
  },
};

export const PLANET_TYPE_IDS = Object.keys(PLANET_TYPES) as PlanetTypeId[];
