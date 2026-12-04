import { mulberry32 } from '../core/random';
import { fbm2 } from '../world/noise';
import {
  BASALT, BRECCIA, CARBONACEOUS, GRANITE, ICE_CRUST, ICY_ROCK, IRON_NICKEL, LIMESTONE, METHANE_ICE, SALT, SANDSTONE, SHALE, SILTSTONE,
} from './materials';
import type { GeologyParams } from './params';

export interface Layer {
  material: number;
  /** Nominal thickness in metres; the real thickness varies from place to place. */
  thickness: number;
  seed: number;
}

export function basementFor(p: GeologyParams): number {
  switch (p.composition) {
    case 'iron': return IRON_NICKEL;
    case 'icy': return ICY_ROCK;
    case 'carbon': return CARBONACEOUS;
    default: return GRANITE;
  }
}

/**
 * Deposition: layers from the youngest (top) to the oldest (bottom), resting on the basement.
 * With water, repeated cycles of salt, siltstone, shale, sandstone and limestone, with basalt flows on volcanic worlds.
 * Without water, impact ejecta (breccia) interleaved with basalt flows.
 */
export function buildStack(p: GeologyParams, seed: number): Layer[] {
  const r = mulberry32((seed ^ 0x51ed270b) >>> 0);
  const layers: Layer[] = [];
  const add = (material: number, thickness: number) => layers.push({ material, thickness, seed: seed + 1000 + layers.length * 17 });
  if (p.composition === 'icy') {
    // Thick sheets of ice crust, with porous methane ice between some of them.
    const sheets = 3 + Math.round(p.age);
    for (let i = 0; i < sheets; i++) {
      add(ICE_CRUST, 15 + r() * 30);
      if (r() < 0.7) add(METHANE_ICE, 6 + r() * 12);
    }
    return layers;
  }
  if (p.water !== 'none') {
    const cycles = 2 + Math.round(p.age);
    for (let c = 0; c < cycles; c++) {
      if (r() < 0.35) add(SALT, 6 + r() * 10);
      add(SILTSTONE, 8 + r() * 14);
      add(SHALE, 10 + r() * 20);
      add(SANDSTONE, 12 + r() * 25);
      add(LIMESTONE, 15 + r() * 30);
      if (r() < p.volcanism) add(BASALT, 8 + r() * 20);
    }
  } else {
    const flows = Math.round(p.volcanism * 6);
    const ejecta = 1 + Math.round(p.impacts * 3);
    for (let i = 0; i < Math.max(flows, ejecta); i++) {
      if (i < ejecta) add(BRECCIA, 6 + r() * 18);
      if (i < flows) add(BASALT, 10 + r() * 25);
    }
  }
  return layers;
}

/** Real thickness at (x, z): nominal thickness varied smoothly, down to 0 where the layer was eroded away. */
export function thicknessAt(l: Layer, x: number, z: number): number {
  const f = 1 + (fbm2(x / 700, z / 700, l.seed, 3) - 0.5) * 3.2;
  return l.thickness * Math.max(0, Math.min(1.8, f));
}

/** out[i] = restored height of the bottom of layer i, stacking down from the datum. */
export function columnBoundaries(stack: Layer[], datum: number, x: number, z: number, out: Float64Array): void {
  let y = datum;
  for (let i = 0; i < stack.length; i++) {
    y -= thicknessAt(stack[i], x, z);
    out[i] = y;
  }
}

/** Index of the layer holding restored height yr, or −1 for the basement below every layer. */
export function layerAt(bounds: ArrayLike<number>, count: number, yr: number): number {
  for (let i = 0; i < count; i++) if (yr > bounds[i]) return i;
  return -1;
}
