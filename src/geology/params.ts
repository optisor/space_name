import { mulberry32 } from '../core/random';
import type { PlanetType } from '../data/planetTypes';

export type Composition = 'rocky' | 'iron' | 'icy' | 'carbon';
export type WaterHistory = 'none' | 'ancient' | 'frozen';

/** Ranges a planet type allows; each planet's seed picks a value inside each. */
export interface GeologyRanges {
  composition: Composition;
  age: [number, number];          // billion years
  tectonics: [number, number];    // 0 to 1
  volcanism: [number, number];    // 0 to 1
  water: WaterHistory[];
  impacts: [number, number];      // 0 to 1
  heatGradient: [number, number]; // °C per 100 m
  surfaceTemp: [number, number];  // °C
}

export interface GeologyParams {
  composition: Composition;
  age: number;
  tectonics: number;
  volcanism: number;
  water: WaterHistory;
  impacts: number;
  heatGradient: number;
  surfaceTemp: number;
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;

export function geologyParams(seed: number, type: PlanetType): GeologyParams {
  const g = type.geology;
  const r = mulberry32((seed ^ 0x9e3779b9) >>> 0);
  const pick = ([a, b]: [number, number]) => r3(a + (b - a) * r());
  return {
    composition: g.composition,
    age: pick(g.age),
    tectonics: pick(g.tectonics),
    volcanism: pick(g.volcanism),
    water: g.water[Math.floor(r() * g.water.length)],
    impacts: pick(g.impacts),
    heatGradient: pick(g.heatGradient),
    surfaceTemp: pick(g.surfaceTemp),
  };
}
