import { SPIRE_DEPOSIT } from '../geology/codes';
import { ALTERED, LIMESTONE, SALT, VOID, oreSlot, packOre } from '../geology/materials';
import type { AnchorPoint } from './anchors';
import { landformModule } from './registry';
import { cells, dist, hasLayer, landform, seedFrom, spot, spread, sstep, type CellHit } from './shape';
import type { Landform, LandformModule, PlaceContext } from './types';

/** Radius of an open shaft down a vent or sinkhole, metres. Wide enough to always hold a 4 m cell centre. */
const SHAFT = 3;
/** How far a vent's shaft runs past the depth its gas was found at, one cell, so it always opens into a gas cell. */
const SHAFT_REACH = 4;
/** A roof this thin or thinner, two cells, has collapsed. */
const ROOF = 8;

/** Metres, before scaling, by which earlier landforms may move the ground at an anchor before spires and vents skip it. */
const DISTURBED = 3;

/** How far the landforms already placed move the ground at (x, z), before the relief scale. */
function groundChange(ctx: PlaceContext, x: number, z: number): number {
  const h0 = ctx.base.height(x, z);
  let h = h0;
  for (const l of ctx.placed)
    if (Math.abs(x - l.x) <= l.radius && Math.abs(z - l.z) <= l.radius) h = landformModule(l.id).height(l, x, z, h);
  return h - h0;
}

/** Anchors whose ground earlier landforms left in place (within DISTURBED): a cut may have removed what is below. */
const undisturbed = (ctx: PlaceContext, list: AnchorPoint[]) => list.filter((p) => Math.abs(groundChange(ctx, p.x, p.z)) <= DISTURBED);

/** Up to `most` anchor points, at least `gap` apart; at least one when there are any. */
function pick(ctx: PlaceContext, list: AnchorPoint[], most: number, gap: number): AnchorPoint[] {
  if (!list.length) return [];
  return spread(list, Math.max(1, Math.round(ctx.weight * Math.min(most, list.length))), gap, ctx.rand);
}

/** Width of the cells spires grow from, metres; and a spire's radius in cell widths. */
const NEEDLE_CELL = 14, NEEDLE = 0.45;
/** Share of cells that grow a spire. */
const NEEDLE_SHARE = 0.35;
const hit: CellHit = { d1: 0, d2: 0, id: 0, px: 0, pz: 0 };

/** Height of the spire at (x, z), 0 between spires. */
function needle(l: Landform, x: number, z: number): number {
  if (dist(l, x, z) >= l.radius) return 0;
  cells(x / NEEDLE_CELL, z / NEEDLE_CELL, l.seed % 100000, hit);
  if (hit.id > NEEDLE_SHARE) return 0;
  // Only spires wholly inside the circle, so nothing pokes past the record's bounds.
  if (Math.hypot(hit.px * NEEDLE_CELL - l.x, hit.pz * NEEDLE_CELL - l.z) > l.radius - NEEDLE * NEEDLE_CELL) return 0;
  const t = 1 - hit.d1 / NEEDLE;
  return t > 0 ? l.size * (0.4 + (0.6 * hit.id) / NEEDLE_SHARE) * t ** 0.7 : 0;
}

/** Crystal spires over exotic ore near the surface, made of the ore's host rock and full of that exotic. Skip ground earlier landforms moved. */
export const spires: LandformModule = {
  id: 'spires', name: 'Crystal spires', plural: 'Crystal spires', kind: 'built',
  place(ctx) {
    return pick(ctx, undisturbed(ctx, ctx.anchors.rareOre), 6, 150).map((p) =>
      landform('spires', p.x, p.z, 40 + 40 * ctx.rand(), ctx.relief * (0.1 + 0.08 * ctx.rand()), seedFrom(ctx.rand), 0, [p.material, p.depth, oreSlot(p.ore ?? 0)]));
  },
  height: (l, x, z, h) => h + needle(l, x, z),
  fill: (l, x, z) => (needle(l, x, z) > 0.05 ? l.data[0] : 0),
  cell(l, _x, y, _z, _c, out, band) {
    // Only the spire itself, never the ground or other landforms under it.
    if (band && y > band.bottom && y <= band.top) {
      out.ore = packOre(l.data[2] ?? 0, 12);
      out.deposit = SPIRE_DEPOSIT;
      out.zone = 0;
    }
  },
  noPads: (l, x, z) => dist(l, x, z) < l.radius,
  inside: (l, x, z) => dist(l, x, z) < l.radius,
};

function mound(l: Landform, x: number, z: number): number {
  const q = dist(l, x, z) / l.radius;
  return q < 1 ? l.size * (1 - q * q) ** 2 : 0;
}

/** Gas vents and ice geysers: a mound of altered rock over a gas pocket, with an open throat down to it. Skip ground earlier landforms moved. */
export const vents: LandformModule = {
  id: 'vents', name: 'Vent', kind: 'built',
  place(ctx) {
    return pick(ctx, undisturbed(ctx, ctx.anchors.gas), 8, 120).map((p) =>
      landform('vents', p.x, p.z, 25 + 20 * ctx.rand(), ctx.relief * (0.02 + 0.02 * ctx.rand()) + 3, seedFrom(ctx.rand), 0, [p.depth]));
  },
  height: (l, x, z, h) => (dist(l, x, z) < SHAFT ? h - 2 : h + mound(l, x, z)),
  fill: (l, x, z) => (dist(l, x, z) >= SHAFT && mound(l, x, z) > 0.05 ? ALTERED : 0),
  cell(l, x, y, z, c, out) {
    if (dist(l, x, z) < SHAFT && y > c.base - l.data[0] - SHAFT_REACH) out.material = VOID;
  },
  noPads: (l, x, z) => dist(l, x, z) < l.radius,
  inside: (l, x, z) => dist(l, x, z) < l.radius,
};

/** Sinkholes over limestone caves; a sinkhole whose floor reaches its cave (roof ROOF thick or less) opens into it with a shaft. */
export const sinkholes: LandformModule = {
  id: 'sinkholes', name: 'Sinkhole', kind: 'cut',
  place(ctx) {
    const karst = ctx.anchors.caves.filter((p) => p.material === LIMESTONE);
    return pick(ctx, karst, 8, 100).map((p) =>
      landform('sinkholes', p.x, p.z, 15 + 20 * ctx.rand(), Math.min(p.depth, ctx.relief * 0.08), seedFrom(ctx.rand), 0, [p.depth]));
  },
  height(l, x, z, h) {
    const q = dist(l, x, z) / l.radius;
    return q < 1 ? h - l.size * (1 - sstep(0.5, 1, q)) : h;
  },
  cell(l, x, y, z, c, out) {
    if (dist(l, x, z) < SHAFT && c.surface - (c.base - l.data[0]) <= ROOF && y > c.base - l.data[0] - 1) out.material = VOID;
  },
  noPads: (l, x, z) => dist(l, x, z) < l.radius,
  inside: (l, x, z) => dist(l, x, z) < l.radius,
};

function domeLift(l: Landform, x: number, z: number): number {
  const q = dist(l, x, z) / l.radius;
  if (q >= 1) return 0;
  // A slight sag at the crest, where the salt dissolved.
  return l.size * (1 - q * q) ** 2 * (1 - 0.15 * Math.exp(-((q / 0.2) ** 2)));
}

/** Salt pushing up through the layers and bending them into a dome. */
export const saltDome: LandformModule = {
  id: 'saltDome', name: 'Salt dome', kind: 'raised',
  place(ctx) {
    const size = ctx.base.size, salt = ctx.anchors.salt;
    if (!salt.length && !hasLayer(ctx.geology.stack, SALT)) return [];
    const count = 1 + Math.round(ctx.weight);
    const where = salt.length ? spread(salt, count, 800, ctx.rand) : [{ x: spot(ctx.rand, size, 500), z: spot(ctx.rand, size, 500) }];
    return where.map((p) => {
      const r = 300 + 200 * ctx.rand();
      return landform('saltDome', Math.max(r, Math.min(size - r, p.x)), Math.max(r, Math.min(size - r, p.z)), r, ctx.relief * (0.1 + 0.08 * ctx.rand()), seedFrom(ctx.rand));
    });
  },
  height: (l, x, z, h) => h + domeLift(l, x, z),
  uplift: domeLift,
  inside: (l, x, z) => dist(l, x, z) < l.radius * 0.8,
};

export const anchoredLandforms: LandformModule[] = [spires, vents, sinkholes, saltDome];
