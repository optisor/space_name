import { mulberry32 } from '../core/random';
import type { PlanetTypeId } from '../data/planetTypes';
import { TUNING as T } from '../data/tuning';
import { BASALT, CRYO_ICE, ICE, ICE_CRUST, SALT, SAND, SANDSTONE, SILTSTONE, STAINED_ICE, TALUS } from '../geology/materials';
import type { Deposit } from '../geology/systems/types';
import type { Landform } from '../landforms/types';
import type { RockStyle } from '../render/presets';
import { chaosStrength, moreDensityAt, rimStrength, ss, type SiteFn } from './density';
import { KIND, KINDS } from './kinds';
import { FLAT, LAYERED, atFaultFoot, cellLook, familyAt, mountainsNear, newLook, type Family } from './mountain';
import { BOX_W, GROUP, STRIDE, rockDome, sinkUnder } from './shape';
import { THEMES, rockAxesFor, shapeCode, skew, themeAt } from './themes';

const D = T.decor, TAU = Math.PI * 2;

/** What the scatter reads of a planet (surface decor design, 1). */
export interface DecorWorld {
  seed: number;
  typeId: PlanetTypeId;
  /** The planet's side, m. */
  size: number;
  style: RockStyle;
  /** The ground at a cell's middle: its material, slope and height. */
  site: SiteFn;
  /** The ground's height alone, where each piece stands. */
  height(x: number, z: number): number;
  landforms: readonly Landform[];
  deposits: readonly Deposit[];
  palette: readonly string[];
  pads: readonly { x: number; z: number; radius: number }[];
}

/** The big pass (rocks from the split, every kind but concretions) and the small pass (smaller rocks, concretions). */
export const BIG = 0, SMALL = 1;
export type Pass = typeof BIG | typeof SMALL;
/** A piece's id: its square × ID_SPAN, plus its index (small-pass indices from SMALL_BASE). Wrecks from WRECK_BASE. */
export const SMALL_BASE = 2048, ID_SPAN = 4096, WRECK_BASE = 2 ** 31;

export const perSide = (w: DecorWorld): number => Math.ceil(w.size / D.square);
export const squareOf = (w: DecorWorld, si: number, sk: number): number => si * perSide(w) + sk;
export const pieceId = (sq: number, n: number): number => sq * ID_SPAN + n;

/** A size from u in [0, 1) under the law that the count of size d or more goes as d^−a, between lo and hi. */
export function lawSize(u: number, lo: number, hi: number, a: number = D.sizeExp): number {
  const A = lo ** -a, B = hi ** -a;
  return (A - u * (A - B)) ** (-1 / a);
}

/** n for an expected count e: its whole part, and one more with the chance of its fraction (one draw always). */
function count(rand: () => number, e: number): number {
  const u = rand(), f = Math.floor(e);
  return f + (u < e - f ? 1 : 0);
}

const ICY = new Set([ICE, ICE_CRUST, CRYO_ICE, STAINED_ICE]);
const METALS = ['nickel', 'iron', 'pgm'];

/** Whether a deposit with a reach holds metal within metalNear of (x, z) (design, 2: meteorites mean metal nearby). */
function metalNear(deposits: readonly Deposit[], x: number, z: number): boolean {
  for (const d of deposits) if (d.reach > 0 && d.ores.some((o) => METALS.includes(o)) && Math.hypot(d.x - x, d.z - z) <= D.metalNear) return true;
  return false;
}

/** Whether (x, z) is on a crater's floor (within 0.7 radii), and whether that crater is fresh and 50 m across or more. */
function craterAt(near: readonly Landform[], x: number, z: number): { floor: boolean; fresh: boolean; wide: boolean } {
  const out = { floor: false, fresh: false, wide: false };
  for (const l of near) {
    if (l.id !== 'crater' && l.id !== 'glassCrater') continue;
    const r = l.data[0];
    if (!(r > 0) || Math.hypot(x - l.x, z - l.z) > 0.7 * r) continue;
    out.floor = true;
    if (l.id === 'crater' && l.data.length >= 3 && l.data[2] < 0.3) out.fresh = true;
    if (2 * r >= 50) out.wide = true;
  }
  return out;
}

/** The pieces of one pass, as plain numbers while they are made. */
class Out {
  readonly a: number[] = [];
  n = 0;
  /**
   * Adds a piece and returns its index, or −1 once the pass holds SMALL_BASE pieces: ids hold no more per pass, so a
   * piece past that is never made (a hard clip, so an overflow can't alias into the other pass or the next square).
   */
  push(x: number, y: number, z: number, r: number, h: number, lift: number, yaw: number, tilt: number, shade: number,
    kind: number, shape: number, group: number, size: number, cy: number): number {
    if (this.n >= SMALL_BASE) return -1;
    this.a.push(x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy);
    return this.n++;
  }
}

/**
 * The pieces of square (si, sk) in one pass: STRIDE floats each, deterministic from the seed, square and pass. With
 * `looks` (the game's way) mountain ground gets its own decor (mountain decor design, 3); without it, the plain look.
 */
export function scatterSquare(w: DecorWorld, si: number, sk: number, pass: Pass, looks = true): Float32Array {
  const S = D.square, C = D.cell, x0 = si * S, z0 = sk * S, cxm = x0 + S / 2, czm = z0 + S / 2;
  const rand = mulberry32((w.seed ^ Math.imul(si + 7919, 73856093) ^ Math.imul(sk + 104729, 19349663) ^ Math.imul(pass + 1, 83492791)) >>> 0);
  const style = w.style, more = D.more[w.typeId], a = D.sizeExp, t = w.typeId, K = D.rate, B = D.boulders;
  // Only landforms and pads that can reach this square.
  const near = w.landforms.filter((l) => {
    if (l.id !== 'crater' && l.id !== 'glassCrater' && l.id !== 'chaos') return false;
    const reach = (l.id === 'chaos' ? l.radius : 3 * (l.data[0] || 0)) + S;
    return Math.abs(l.x - cxm) <= reach && Math.abs(l.z - czm) <= reach;
  });
  const pads = w.pads.filter((p) => Math.abs(p.x - cxm) <= p.radius + D.padClear + S && Math.abs(p.z - czm) <= p.radius + D.padClear + S);
  const bare = (x: number, z: number) => pads.some((p) => Math.hypot(x - p.x, z - p.z) <= p.radius + D.padClear);
  const out = new Out();
  // The mountains that can reach this square, found once, and a look reused cell to cell.
  const M = D.mountain, peaks = looks ? mountainsNear(w.landforms, cxm, czm, S / 2) : [], look = newLook();

  /** A rock-look piece of size d with a share f buried; u (0 to 1) picks its axes within its theme: `th`, or its area's when -1. */
  const rockPiece = (x: number, z: number, d: number, f: number, yaw: number, tilt: number, shade: number, u: number, kind: number, lift = 0, th = -1): number => {
    const theme = th >= 0 ? th : themeAt(w.seed, x, z), dome = rockDome(d, f, rockAxesFor(kind, theme, u)), y = w.height(x, z);
    return out.push(x, y, z, dome.r, dome.h, lift, yaw, tilt, shade, kind, shapeCode(0, theme), out.n, d, y + lift + dome.cy);
  };
  /**
   * A piece of a plain shape: radius r, height h; its size (for the drawing rings) is its width or height, the larger.
   * On a slope its flat base is sunk to the lowest ground under it (a negative lift) and it is that much taller, so its
   * top stays h over its middle's ground and no edge of it hangs over the ground downhill. A kind that rolls (a
   * concretion: a dome, its underside barely shows) is never sunk, so it can still be kicked down the slope.
   */
  const plain = (x: number, z: number, r: number, h: number, yaw: number, shade: number, kind: number, side = 0, group = out.n): number => {
    const y = w.height(x, z), sink = KINDS[kind].rolls ? 0 : sinkUnder(w.height, x, z, r, yaw, false);
    return out.push(x, y, z, r, h + sink, sink > 0 ? -sink : 0, yaw, 0.5, shade, kind, shapeCode(side, themeAt(w.seed, x, z)), group, Math.max(2 * r, h), y);
  };
  /** n rock-look pieces of a kind over the cell at (cx, cz), sizes by the law from lo to hi, buried f0 to f1, of a theme (-1: the area's). */
  const rockKind = (cx: number, cz: number, kind: number, e: number, lo: number, hi: number, f0: number, f1: number, exp: number = a, theme = -1) => {
    for (let i = 0, n = count(rand, e); i < n; i++) {
      const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, d = lawSize(rand(), lo, hi, exp), f = f0 + (f1 - f0) * rand();
      const yaw = rand() * TAU, tilt = rand(), shade = 0.75 + 0.5 * rand(), u = rand();
      if (!bare(x, z)) rockPiece(x, z, d, f, yaw, tilt, shade, u, kind, 0, theme);
    }
  };
  /**
   * A crag in the cell at (cx, cz) (mountain decor design, 3): one of two themes; 3 to 8 m long along the slope's
   * contour (the ground rising (gx, gz) a metre), give or take 17 degrees; standing from the lowest ground under its
   * footprint, so its uphill side is buried, 1.2 to 4.7 m out of the slope at its middle; none where that foot is more than 1.5
   * radii below the ground at its middle.
   */
  const cragAt = (cx: number, cz: number, themes: readonly [number, number], gx: number, gz: number): void => {
    const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, theme = themes[rand() < 0.5 ? 0 : 1], ct = THEMES[KIND.crag][theme];
    const r = 1.5 + 2.5 * skew(rand(), 1 / ct.slender), tall = 1.2 + 3.5 * skew(rand(), ct.slender), shade = 0.8 + 0.4 * rand(), spin = rand();
    if (bare(x, z)) return;
    const yaw = (Math.hypot(gx, gz) > 0.05 ? Math.atan2(-gx, -gz) : spin * TAU) + (spin - 0.5) * 0.6;
    const c = Math.cos(yaw), s = Math.sin(yaw), half = r * BOX_W, mid = w.height(x, z);
    let y = mid;
    for (let j = 0; j < 4; j++) {
      // Corner (lx, lz) of its box in the world (the inverse of inPiece's turn).
      const lx = j & 1 ? r : -r, lz = j & 2 ? half : -half;
      y = Math.min(y, w.height(x + lx * c + lz * s, z - lx * s + lz * c));
    }
    // Over a cliff or a rim the foot would drop to the bottom: past 1.5 radii of drop it is no crag of the slope, so none (its draws are made).
    if (mid - y > 1.5 * r) return;
    const h = mid - y + tall;
    out.push(x, y, z, r, h, 0, yaw, 0.5, shade, KIND.crag, shapeCode(0, theme), out.n, Math.max(2 * r, h), y);
  };

  const lo = pass === BIG ? D.split : D.minSize, hi = pass === BIG ? style.maxSize : D.split;
  // Rocks of this pass, and of every size, per rock of 1 m or more.
  const passShare = lo ** -a - hi ** -a, allShare = D.minSize ** -a - style.maxSize ** -a, ha = (C * C) / 10000;
  const hasPearl = w.palette.includes('stormpearl') || w.palette.includes('iron');
  for (let ci = 0; ci < S / C; ci++) for (let ck = 0; ck < S / C; ck++) {
    // m is the top of the ground (sand, talus, bare lava); u the rock under its regolith, which the kinds weather out of.
    const cx = x0 + (ci + 0.5) * C, cz = z0 + (ck + 0.5) * C, s = w.site(cx, cz), m = s.material, u = s.under ?? m;
    // Crater ejecta for impact glass on every world with craters; the rock density's rim part only where it has one.
    const ejecta = rimStrength(near, cx, cz), rim = style.rim ? ejecta : 0, chaos = style.chaos ? chaosStrength(near, cx, cz) : 0;
    const per1m = moreDensityAt(style, more, s, rim, chaos);
    // Boulders: more on rough ground (the strongest of rim, steep, talus, lava and chaos).
    const rough = Math.max(rim, ss(18, 30, s.slope), m === TALUS ? 1 : 0, m === BASALT ? 1 : 0, chaos);
    const boulders = B[t] * (m === SAND || m === SALT ? 0.03 : 1) * (1 + (B.rough - 1) * rough) * ha;
    // The ceiling (design, 3): past it every rock and boulder in the cell is kept with the same chance (both passes).
    const ceil = (D.cap * C * C) / Math.max(1e-9, per1m * allShare * ha + boulders), keep = Math.min(1, ceil);
    // Mountain ground (mountain decor design, 2): the slope's way and a crest from the ground 6 m round the middle, the
    // family from the landforms there and uphill. No random draws, so flat ground makes today's pieces.
    let fam: Family = FLAT, gx = 0, gz = 0, crest = false;
    if (looks && (peaks.length > 0 || s.slope >= M.steep || m === TALUS)) {
      const P = M.probe, hm = w.height(cx, cz), he = w.height(cx + P, cz), hw = w.height(cx - P, cz), hn = w.height(cx, cz + P), hs = w.height(cx, cz - P);
      gx = (he - hw) / (2 * P);
      gz = (hn - hs) / (2 * P);
      const g = Math.hypot(gx, gz), up = g > 1e-6 ? M.foot / g : 0;
      fam = familyAt(peaks, cx, cz, s.slope, m, gx * up, gz * up);
      crest = hm - (he + hw + hn + hs) / 4 > M.crest;
    }
    // Fallen blocks lie at the foot of a fault cliff as on talus: its look only, the material and the counts stay.
    const L = cellLook(fam, fam === LAYERED && atFaultFoot(peaks, cx, cz) ? TALUS : m, s.slope, crest, look), rocks = per1m * passShare * ha;
    // Scree thicker the steeper, never past the ceiling.
    rockKind(cx, cz, L.kind, pass === SMALL ? rocks * Math.min(keep * L.thick, ceil) : rocks * keep, lo, hi, 0.15, 0.45, a,
      pass === SMALL ? L.smallTheme : L.rockTheme);
    if (pass === BIG) {
      // Crags take boulders' places one for one, so the count stays as it was.
      const cragE = Math.min(boulders, L.crags * ha) * keep;
      rockKind(cx, cz, L.kind, boulders * keep - cragE, Math.min(L.boulderLo, style.maxSize), style.maxSize, L.bury[0], L.bury[1], B.exp, L.boulderTheme);
      if (cragE > 0) for (let i = 0, n = count(rand, cragE); i < n; i++) cragAt(cx, cz, L.cragThemes, gx, gz);
    }
    if (pass === SMALL) {
      // Iron concretions (design, 2): round balls weathered out of sandstone, where the palette has their ore.
      const e = t === 'storm' && hasPearl ? (u === SANDSTONE || u === SILTSTONE ? 60 : m === SAND ? 0 : 10) * ha : 0;
      for (let i = 0, n = count(rand, e); i < n; i++) {
        const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, r = 0.15 + 0.15 * rand(), yaw = rand() * TAU, shade = 0.8 + 0.4 * rand();
        if (!bare(x, z)) plain(x, z, r, 0.7 * r, yaw, shade, KIND.concretion);
      }
      continue;
    }
    const crater = craterAt(near, cx, cz), steep = s.slope >= 18 || m === TALUS, icy = ICY.has(m) || ICY.has(u);
    const met = (t === 'asteroid' ? K.meteoriteAsteroid : K.meteorite) * (crater.floor && crater.fresh ? 6 : 1) * (metalNear(w.deposits, cx, cz) ? 4 : 1);
    rockKind(cx, cz, KIND.meteorite, met * ha, 0.5, 2, 0.3, 0.5);
    if (t === 'ice') rockKind(cx, cz, KIND.iceBoulder, ((icy ? 1 : m === SAND ? 0 : 0.4) * K.iceBoulder + 20 * chaos) * ha, 0.4, 3, 0.15, 0.4);
    if (t === 'moon') rockKind(cx, cz, KIND.iceBoulder, (crater.floor && crater.wide ? K.iceBoulderMoon : 0) * ha, 0.4, 3, 0.15, 0.4);
    if (t === 'moon' || t === 'asteroid') rockKind(cx, cz, KIND.glass, (K.glass + K.glassRim * ejecta) * ha, 0.3, 1.2, 0.2, 0.4);
    if (t === 'ice') rockKind(cx, cz, KIND.stainedIce, ((icy ? 1 : m === SAND ? 0 : 0.4) * K.stainedIce + K.stainedChaos * chaos) * ha, 0.5, 2.5, 0.15, 0.4);
    // Crystal geodes (not the storm world): two halves split along their yaw, one group.
    for (let i = 0, n = count(rand, t === 'storm' ? 0 : (steep ? 3 : 1) * K.geode * ha); i < n; i++) {
      const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, d = 1 + 1.5 * rand(), yaw = rand() * TAU, shade = 0.8 + 0.4 * rand();
      const ux = Math.cos(yaw) * 0.2 * d, uz = -Math.sin(yaw) * 0.2 * d, first = out.n;
      if (bare(x + ux, z + uz) || bare(x - ux, z - uz)) continue;
      plain(x + ux, z + uz, 0.35 * d, 0.45 * d, yaw, shade, KIND.geode, 0, first);
      plain(x - ux, z - uz, 0.35 * d, 0.45 * d, yaw, shade, KIND.geode, 1, first);
    }
    // Wind pillars (storm): a stem and a cap 1.4 times as wide, lifted onto it.
    const pillarRock = u === SANDSTONE || u === SILTSTONE || m === TALUS;
    const pil = t !== 'storm' ? 0 : s.slope >= 12 && s.slope <= 35 && pillarRock ? K.pillarSlope : m === SAND ? 0 : K.pillar;
    for (let i = 0, n = count(rand, pil * ha); i < n; i++) {
      const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, pt = THEMES[KIND.pillar][themeAt(w.seed, x, z)];
      const tall = 3 + 5 * skew(rand(), pt.slender), r = 0.6 + 0.8 * skew(rand(), 1 / pt.slender);
      const yaw = rand() * TAU, tilt = rand(), shade = 0.8 + 0.4 * rand(), u = rand();
      if (bare(x, z)) continue;
      const stem = plain(x, z, r, 0.85 * tall, yaw, shade, KIND.pillar);
      const cap = stem < 0 ? -1 : rockPiece(x, z, 2.8 * r, 0.3, yaw, tilt, shade, u, KIND.pillarCap, 0.85 * tall - 0.2);
      if (cap >= 0) out.a[cap * STRIDE + GROUP] = stem;
    }
    // Basalt columns where the ground is basalt (fewer where regolith covers it): clusters of 3 to 9 round a middle one.
    for (let i = 0, n = count(rand, (m === BASALT ? K.basalt : u === BASALT ? K.basaltCovered : 0) * ha); i < n; i++) {
      const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C, bt = THEMES[KIND.basalt][themeAt(w.seed, x, z)];
      const r = 0.35 + 0.15 * skew(rand(), 1 / bt.slender), yaw = rand() * TAU, cols = 3 + Math.floor(7 * rand());
      for (let j = 0; j < cols; j++) {
        const h = 1 + 3 * skew(rand(), bt.slender), shade = 0.8 + 0.4 * rand();
        const ring = j === 0 ? 0 : 1.9 * r, ang = yaw + ((j - 1) * TAU) / 6;
        const px = x + Math.cos(ang) * ring, pz = z + Math.sin(ang) * ring;
        if (!bare(px, pz)) plain(px, pz, r, h, yaw, shade, KIND.basalt);
      }
    }
    // Gas vents (giant, ice) with sulfur crust round them on the giant.
    for (let i = 0, n = count(rand, t === 'giant' || t === 'ice' ? K.vent * ha : 0); i < n; i++) {
      const x = cx + (rand() - 0.5) * C, z = cz + (rand() - 0.5) * C;
      ventAt(x, z, rand);
    }
  }

  /** A vent mound at (x, z), and 3 to 8 sulfur mounds 3 to 10 m round it on the giant when the palette has sulfur. */
  function ventAt(x: number, z: number, r: () => number): void {
    const rad = 1.2 + 0.8 * r(), h = 0.4 + 0.4 * r(), yaw = r() * TAU, shade = 0.85 + 0.3 * r(), mounds = 3 + Math.floor(6 * r());
    if (bare(x, z)) return;
    plain(x, z, rad, h, yaw, shade, KIND.vent);
    if (t !== 'giant' || !w.palette.includes('sulfur')) return;
    for (let j = 0; j < mounds; j++) {
      const ang = r() * TAU, dist = 3 + 7 * r(), d = 1 + 2 * r(), f = 0.45 + 0.15 * r(), su = r();
      const px = x + Math.cos(ang) * dist, pz = z + Math.sin(ang) * dist;
      if (!bare(px, pz)) rockPiece(px, pz, d, f, ang, 0.5, 0.9, su, KIND.sulfur);
    }
  }

  if (pass === BIG && t === 'ice') {
    // Penitente fields (ice): in a share of squares, on ice flatter than 10°, 8 to 24 spikes within 7 m.
    const v = rand(), fx = x0 + 3 + 14 * rand(), fz = z0 + 3 + 14 * rand(), n = 8 + Math.floor(17 * rand());
    const s = w.site(fx, fz);
    const st = THEMES[KIND.iceSpike][themeAt(w.seed, fx, fz)];
    if (v < K.spikes && s.slope < 10 && (ICY.has(s.material) || ICY.has(s.under ?? s.material))) {
      for (let j = 0; j < n; j++) {
        const ang = rand() * TAU, dist = 7 * Math.sqrt(rand()), r = 0.25 + 0.35 * skew(rand(), 1 / st.slender), h = 1 + 2.5 * skew(rand(), st.slender), shade = 0.85 + 0.3 * rand();
        const px = fx + Math.cos(ang) * dist, pz = fz + Math.sin(ang) * dist;
        if (!bare(px, pz)) plain(px, pz, r, h, ang, shade, KIND.iceSpike);
      }
    }
  }
  if (pass === BIG && (t === 'giant' || t === 'ice')) {
    // Two vents 40 to 130 m from each landing area (design, 8), from the pad's own stream so every square agrees.
    w.pads.forEach((p, i) => {
      const r = mulberry32((w.seed ^ Math.imul(i + 1, 0x2c1b3c6d)) >>> 0);
      for (let j = 0; j < 2; j++) {
        const ang = r() * TAU, dist = 40 + 90 * r(), x = p.x + Math.cos(ang) * dist, z = p.z + Math.sin(ang) * dist;
        const own = mulberry32((w.seed ^ Math.imul(i + 1, 0x2c1b3c6d) ^ Math.imul(j + 1, 0x165667b1)) >>> 0);
        if (x >= x0 && x < x0 + S && z >= z0 && z < z0 + S) ventAt(x, z, own);
      }
    });
  }
  return Float32Array.from(out.a);
}
