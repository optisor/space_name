import { ICE_CRUST, SALT, SAND } from '../geology/materials';
import { TUNING as T } from '../data/tuning';
import { fbm2 } from '../world/noise';
import { cells, dist, edge, hasLayer, landform, local, r2, seedFrom, smooth, spot, type CellHit } from './shape';
import type { Landform, LandformModule, PlaceContext } from './types';

const noiseSeed = (l: Landform) => l.seed % 100000;
const salty = (ctx: PlaceContext) => ctx.anchors.salt.length > 0 || hasLayer(ctx.geology.stack, SALT);

/** Spacing of the grid searched for low ground, metres. */
const LOW_STEP = 128;

/** Lee faces stand at the slip angle of dry sand. */
const SLIP = Math.tan((T.detail.slipFace * Math.PI) / 180);

/** Phase along the wind, in wavelengths. Crest lines wander at field and dune scale, mostly across the wind, so the slip face keeps its angle. */
const phaseAt = (l: Landform, u: number, v: number, s: number) => u / l.data[0] + 0.55 * fbm2(v / 350, u / 1500, s, 2) + 0.15 * fbm2(v / 90, u / 400, s + 3, 2);

/**
 * Height of a dune at (x, z): a long smooth rise facing the wind, then a straight lee face that drops the full crest
 * height at the slip angle. The lee takes whatever share of a wavelength that needs, measured along the phase gradient.
 */
function duneAt(l: Landform, x: number, z: number): number {
  const e = edge(l, x, z);
  if (e <= 0) return 0;
  const [u, v] = local(l, x, z), s = noiseSeed(l);
  const p0 = phaseAt(l, u, v, s), k = Math.floor(p0);
  // Crest defects: each crest fades out and restarts along its length. Height is 0 at both troughs, so the per-crest factor has no seam.
  const defect = 0.15 + 0.85 * smooth(Math.min(1, Math.max(0, (fbm2(v / 220 + 17.3 * k, k * 3.1, s + 11, 2) - 0.35) / 0.3))); // about a quarter of crest length fades
  const a = l.size * e * defect * (0.75 + 0.25 * fbm2(x / 400, z / 400, s + 7, 2));
  const grad = Math.hypot(phaseAt(l, u + 1, v, s) - p0, phaseAt(l, u, v + 1, s) - p0);
  const lee = Math.min(0.5, (a * grad) / SLIP);
  if (lee <= 0) return 0;
  const p = p0 - Math.floor(p0), crest = 1 - lee;
  return p < crest ? a * smooth(p / crest) : (a * (1 - p)) / lee;
}

/**
 * Dune fields in low ground on windy worlds, facing the planet type's wind. True size, so the slip face keeps its angle.
 * data: [crest spacing, metres], set so the crest height is 9 to 12% of it; angle is the direction the wind blows towards.
 */
export const dunes: LandformModule = {
  id: 'dunes', name: 'Dune field', kind: 'built', unscaled: true,
  place(ctx) {
    if (ctx.type.wind < 1) return [];
    const b = ctx.base, size = b.size, [wx, wz] = ctx.type.windDir, wind = Math.atan2(wz, wx);
    const lows: { x: number; z: number; h: number }[] = [];
    for (let z = LOW_STEP * 3; z <= size - LOW_STEP * 3; z += LOW_STEP)
      for (let x = LOW_STEP * 3; x <= size - LOW_STEP * 3; x += LOW_STEP) lows.push({ x, z, h: b.height(x, z) });
    lows.sort((a, c) => a.h - c.h);
    const count = 1 + Math.round(ctx.weight), out: Landform[] = [];
    for (const p of lows) {
      if (out.length >= count) break;
      if (out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 700)) continue;
      const r = Math.min(300 + 300 * ctx.rand(), p.x, p.z, size - p.x, size - p.z);
      const height = ctx.relief * (0.03 + 0.02 * ctx.rand()) + 4;
      out.push(landform('dunes', p.x, p.z, r, height, seedFrom(ctx.rand), wind, [r2(height / (0.09 + 0.03 * ctx.rand()))]));
    }
    return out;
  },
  height: (l, x, z, h) => h + duneAt(l, x, z),
  fill: (l, x, z) => (duneAt(l, x, z) > 0.05 ? SAND : 0),
  inside: (l, x, z) => edge(l, x, z) > 0.5,
};

function bladeAt(l: Landform, x: number, z: number): number {
  const e = edge(l, x, z, 0.7);
  if (e <= 0) return 0;
  const [u, v] = local(l, x, z);
  return l.size * Math.abs(Math.sin((Math.PI * v) / l.data[1])) ** 6 * e * (0.7 + 0.3 * fbm2(u / 40, v / 40, noiseSeed(l), 2));
}

/** Fields of thin parallel blades: ice on icy worlds, salt where there is salt. data: [material, spacing]. */
export const blades: LandformModule = {
  id: 'blades', name: 'Blade field', kind: 'built',
  place(ctx) {
    const material = ctx.geology.params.composition === 'icy' ? ICE_CRUST : salty(ctx) ? SALT : 0;
    if (!material) return [];
    const size = ctx.base.size, angle = ctx.rand() * Math.PI, count = 1 + Math.round(ctx.weight), out = [];
    for (let i = 0; i < count; i++) {
      const r = 150 + 150 * ctx.rand();
      out.push(landform('blades', spot(ctx.rand, size, r), spot(ctx.rand, size, r), r, 3 + 3 * ctx.rand(), seedFrom(ctx.rand), angle, [material, 10 + 4 * ctx.rand()]));
    }
    return out;
  },
  height: (l, x, z, h) => h + bladeAt(l, x, z),
  fill: (l, x, z) => (bladeAt(l, x, z) > 0.05 ? l.data[0] : 0),
  noPads: (l, x, z) => dist(l, x, z) < l.radius,
  inside: (l, x, z) => edge(l, x, z, 0.7) > 0.5,
};

/** Width of one plate, metres; and how far from a crack its walls reach the plate top. */
const PLATE = 90, CRACK = 4;
const hit: CellHit = { d1: 0, d2: 0, id: 0, px: 0, pz: 0 };

function crackCut(l: Landform, x: number, z: number): number {
  const e = edge(l, x, z, 0.7);
  if (e <= 0) return 0;
  cells(x / PLATE, z / PLATE, noiseSeed(l), hit);
  const border = ((hit.d2 - hit.d1) * PLATE) / 2;
  return l.size * (1 - Math.min(1, border / CRACK)) * e;
}

/** Plates of salt or ice crust split by narrow cracks. */
export const cracks: LandformModule = {
  id: 'cracks', name: 'Cracked plates', plural: 'Cracked plates', kind: 'cut',
  place(ctx) {
    const icy = ctx.geology.params.composition === 'icy';
    if (icy ? !hasLayer(ctx.geology.stack, ICE_CRUST) : !salty(ctx)) return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight), out = [];
    for (let i = 0; i < count; i++) {
      const r = 300 + 300 * ctx.rand();
      out.push(landform('cracks', spot(ctx.rand, size, r), spot(ctx.rand, size, r), r, ctx.relief * (0.01 + 0.01 * ctx.rand()) + 2, seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h - crackCut(l, x, z),
  noPads: (l, x, z) => dist(l, x, z) < l.radius,
  inside: (l, x, z) => edge(l, x, z, 0.7) > 0.5,
};

function pitCut(l: Landform, x: number, z: number): number {
  const e = edge(l, x, z, 0.7);
  if (e <= 0) return 0;
  const n = fbm2(x / 40, z / 40, noiseSeed(l), 3);
  return l.size * Math.min(1, Math.max(0, (n - 0.62) / 0.1)) * e;
}

/** Plains pocked with pits where frozen ground turned straight to gas. */
export const pits: LandformModule = {
  id: 'pits', name: 'Pitted plain', kind: 'cut',
  place(ctx) {
    const p = ctx.geology.params;
    if (p.water !== 'frozen' && p.composition !== 'icy') return [];
    const size = ctx.base.size, count = 1 + Math.round(ctx.weight), out = [];
    for (let i = 0; i < count; i++) {
      const r = 400 + 400 * ctx.rand();
      out.push(landform('pits', spot(ctx.rand, size, r), spot(ctx.rand, size, r), r, ctx.relief * (0.02 + 0.02 * ctx.rand()) + 3, seedFrom(ctx.rand)));
    }
    return out;
  },
  height: (l, x, z, h) => h - pitCut(l, x, z),
  inside: (l, x, z) => edge(l, x, z, 0.7) > 0.5,
};

export const surfaceLandforms: LandformModule[] = [dunes, blades, cracks, pits];
