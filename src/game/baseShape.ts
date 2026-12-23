import { MODULES, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import { CAP, inCapsule } from './capsule';
import type { Solidity } from './player';
import { RADIATORS } from './reactor';
import { MAST_HALF, POST, TRAY_HEIGHT } from './yardPlace';

const B = T.base, SO = B.solar, LP = T.loadingPort, AR = B.arm, TW = T.lift.tower;

/**
 * Everything with a collision shape: the machines, a hatch, the builder unit, the lander's loading port and a machine
 * arm's post, a belt metre's slab, a floor power pole's post (brackets and lamps have none).
 */
export type ShapeKind = ModuleKind | 'hatch' | 'builder' | 'port' | 'wreck' | 'post' | 'belt' | 'pole' | 'lander' | 'tower' | 'bigtower' | 'yardmast' | 'yardtray' | 'yardpost';

/** A shape's footprint half extents and height. */
interface Extent { readonly hx: number; readonly hz: number; readonly height: number }
const EXTENTS: Readonly<Record<ShapeKind, Extent>> = Object.freeze({
  solar: { hx: MODULES.solar.half.x, hz: MODULES.solar.half.z, height: MODULES.solar.height },
  extractor: { hx: MODULES.extractor.half.x, hz: MODULES.extractor.half.z, height: MODULES.extractor.height },
  generator: { hx: MODULES.generator.half.x, hz: MODULES.generator.half.z, height: MODULES.generator.height },
  storage: { hx: MODULES.storage.half.x, hz: MODULES.storage.half.z, height: MODULES.storage.height },
  battery: { hx: MODULES.battery.half.x, hz: MODULES.battery.half.z, height: MODULES.battery.height },
  smr: { hx: MODULES.smr.half.x, hz: MODULES.smr.half.z, height: MODULES.smr.height },
  bigreactor: { hx: MODULES.bigreactor.half.x, hz: MODULES.bigreactor.half.z, height: MODULES.bigreactor.height },
  enricher: { hx: MODULES.enricher.half.x, hz: MODULES.enricher.half.z, height: MODULES.enricher.height },
  venttap: { hx: MODULES.venttap.half.x, hz: MODULES.venttap.half.z, height: MODULES.venttap.height },
  fuelmaker: { hx: MODULES.fuelmaker.half.x, hz: MODULES.fuelmaker.half.z, height: MODULES.fuelmaker.height },
  yardarm: { hx: MODULES.yardarm.half.x, hz: MODULES.yardarm.half.z, height: MODULES.yardarm.height },
  // A storage yard's mast, up to its `top` now, its tray's low slab and its control post.
  yardmast: { hx: MAST_HALF, hz: MAST_HALF, height: 80 },
  yardtray: { hx: 1.5, hz: 1.5, height: TRAY_HEIGHT },
  yardpost: { hx: POST.half, hz: POST.half, height: POST.height },
  hatch: { hx: B.hatch.size[0] / 2, hz: B.hatch.size[2] / 2, height: B.hatch.size[1] },
  builder: { hx: B.builder.size[0] / 2, hz: B.builder.size[2] / 2, height: B.builder.size[1] },
  port: { hx: LP.size[0] / 2, hz: LP.size[2] / 2, height: LP.size[1] },
  post: { hx: AR.postWidth / 2, hz: AR.postWidth / 2, height: AR.shoulder },
  belt: { hx: 0.5, hz: 0.5, height: T.belts.height },
  pole: { hx: T.power.poleWidth / 2, hz: T.power.poleWidth / 2, height: T.power.poleHeight },
  lander: { hx: 2.4, hz: 2.4, height: 4.2 },
  // One that broke up (flight design), sunk a little.
  wreck: { hx: 2.4, hz: 2.4, height: 4.2 },
  tower: { hx: 0.5 + TW.legOut, hz: 0.5 + TW.legOut, height: TW.height + TW.head },
  bigtower: { hx: 1 + TW.legOut, hz: 1 + TW.legOut, height: TW.height + TW.head },
});

/** The cached extent of a shape: no allocation per call. */
export const extent = (kind: ShapeKind): Extent => EXTENTS[kind];

/** A piece as its collision shape sees it: where it stands (the middle of its floor) and its turn. */
export interface ShapeModule {
  kind: ShapeKind; x: number; y: number; z: number; yaw: number;
  /** A yard's mast: its yard's id, and how tall it stands now (`setMast`). */
  id?: number; top?: number;
}

/** A part thinner than this is solid this thick, so the body's ring of samples can't slip past it (solid things). */
const THIN = 0.2;
/** Octagons as circles through their flats. */
const OCT = Math.cos(Math.PI / 8);
/**
 * The lander's body (buildLander) as round sections, 4 floats each: bottom, top, radius at the bottom and at the top.
 * The nozzle, the descent stage, the cabin and the cone; the mast is not solid.
 */
const LANDER_BODY = new Float64Array([
  0.7, 1.2, 0.6 * OCT, 0.35 * OCT,
  1.2, 2.3, 1.5 * OCT, 1.5 * OCT,
  2.3, 3.6, 1.4 * OCT, 1.15 * OCT,
  3.6, 4.2, 1.15 * OCT, 0,
]);
/** Its four legs and their braces as capsules (THIN thick), and its foot pads' middles (x, z); a pad is PAD_R round and PAD_H tall. */
const LANDER_LEGS = new Float64Array(8 * CAP);
const LANDER_PADS = new Float64Array(8);
const PAD_R = 0.38, PAD_H = 0.1;
for (let i = 0; i < 4; i++) {
  const a = Math.PI / 4 + (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
  const tx = c * 1.3, tz = s * 1.3, fx = c * 2, fz = s * 2, k = 0.35;
  LANDER_LEGS.set([tx, 1.9, tz, fx, 0.12, fz, THIN / 2], 2 * i * CAP);
  LANDER_LEGS.set([c * 1.45, 1.25, s * 1.45, fx + (tx - fx) * k, 0.12 + (1.9 - 0.12) * k, fz + (tz - fz) * k, THIN / 2], (2 * i + 1) * CAP);
  LANDER_PADS[2 * i] = fx;
  LANDER_PADS[2 * i + 1] = fz;
}

/** Whether a point in the lander's frame (h over its pad point) is solid. Allocates nothing. */
function landerSolid(lx: number, h: number, lz: number): boolean {
  const rr = lx * lx + lz * lz;
  for (let i = 0; i < LANDER_BODY.length; i += 4) {
    const y0 = LANDER_BODY[i], y1 = LANDER_BODY[i + 1];
    if (h < y0 || h > y1) continue;
    const r = LANDER_BODY[i + 2] + ((LANDER_BODY[i + 3] - LANDER_BODY[i + 2]) * (h - y0)) / (y1 - y0);
    if (rr <= r * r) return true;
  }
  if (h <= PAD_H) {
    for (let i = 0; i < 8; i += 2) {
      const dx = lx - LANDER_PADS[i], dz = lz - LANDER_PADS[i + 1];
      if (dx * dx + dz * dz <= PAD_R * PAD_R) return true;
    }
  }
  for (let i = 0; i < LANDER_LEGS.length; i += CAP) if (inCapsule(LANDER_LEGS, i, lx, h, lz)) return true;
  return false;
}

/**
 * Whether a point in a lift tower's frame (h over the top stop's floor, from the footprint's middle) is solid: the four
 * legs (the cage's post squares, grown outward by legOut), from the lower ring up each side's band (its beams and the
 * braces between them), and the head frame over the top. Below the lower ring the sides are open.
 */
function towerSolid(size: number, lx: number, h: number, lz: number): boolean {
  const half = size / 2, p = T.lift.post, ax = Math.abs(lx), az = Math.abs(lz);
  if (ax >= half - p && az >= half - p) return h <= TW.height;
  if (ax > half || az > half) return false;
  if (h > TW.height) return az <= TW.headDepth / 2;
  return h >= TW.clear - TW.beam && (ax >= half - p || az >= half - p);
}

/**
 * The big reactor's parts in its frame (reactors design; moduleModels draws them): its containment block on -x with a
 * dome over it, its turbine hall in the middle, its radiator field on +x up to the bank's top. Numbers only.
 */
const BR = { blockX: -1.2, blockH: 4.5, domeX: -4.6, domeR: 3.5, hallX: 1.8, hallH: 3.5, hallZ: 3 } as const;
function bigReactorSolid(lx: number, h: number, lz: number): boolean {
  if (lx <= BR.blockX) {
    if (h <= BR.blockH) return true;
    const dx = lx - BR.domeX, dy = h - BR.blockH;
    return dx * dx + dy * dy + lz * lz <= BR.domeR * BR.domeR;
  }
  if (lx <= BR.hallX) return h <= BR.hallH && Math.abs(lz) <= BR.hallZ;
  return h <= RADIATORS.bigreactor.top;
}

/**
 * The SMR's parts in its frame (moduleModels draws them): its plinth, can and dome on -x of its radiator bank, solid to
 * its full height; over the bank, only up to the fins' top, so the bank looks up at open sky.
 */
function smrSolid(lx: number, h: number): boolean {
  return lx < RADIATORS.smr.x0 || h <= RADIATORS.smr.top;
}

/**
 * Whether a point in a piece's frame (h above its floor) is solid: a box from the floor up, but for the solar array,
 * a mast up to the panel and then the panel as a slab, so you walk under it.
 */
export function solidIn(kind: ShapeKind, lx: number, h: number, lz: number): boolean {
  const e = extent(kind);
  if (h < 0 || h > e.height || Math.abs(lx) > e.hx || Math.abs(lz) > e.hz) return false;
  if (kind === 'lander' || kind === 'wreck') return landerSolid(lx, h, lz);
  if (kind === 'tower' || kind === 'bigtower') return towerSolid(kind === 'tower' ? 1 : 2, lx, h, lz);
  if (kind === 'bigreactor') return bigReactorSolid(lx, h, lz);
  if (kind === 'smr') return smrSolid(lx, h);
  if (kind === 'solar') return (Math.abs(lx) <= SO.mast && Math.abs(lz) <= SO.mast) || h >= SO.panelLow;
  return true;
}

/** Whether a point in a machine's frame is in the space it takes up above its floor (ground there blocks building). */
export const hullIn = (kind: ModuleKind, lx: number, h: number, lz: number): boolean => solidIn(kind, lx, h, lz);

interface Placed { m: ShapeModule; c: number; s: number; r2: number }

/**
 * A lift's cage as its collision shape sees it (mines stage 4): its column's low corner (x, z), the run's bottom cell
 * y0 and top cell `top` (the bounds it moves within), its floor's height y, m, which `setCage` moves, and its size, 1 or 2
 * cells a side (left out means 1).
 */
export interface ShapeCage { id: number; x: number; z: number; y0: number; top: number; y: number; size?: number }

/**
 * Whether a point in a cage (lx, lz from its low corner, 0..size) h above its floor is solid: the floor, lift.floor
 * thick under its top, over the whole size × size, and the four outer corner posts up to the cage's height. The sides
 * between the posts are open.
 */
export function cageSolid(lx: number, h: number, lz: number, size = 1): boolean {
  const L = T.lift;
  if (lx < 0 || lx > size || lz < 0 || lz > size || h < -L.floor || h > L.cageHeight) return false;
  if (h <= 0) return true;
  return (lx < L.post || lx > size - L.post) && (lz < L.post || lz > size - L.post);
}

/**
 * The pieces' collision shapes together (base part 1b, 4): what the player, the mule and the shoulder camera move
 * against, with the world's blocks. Built once per change of the base; answering allocates nothing and returns at
 * once outside the base's bounding box.
 */
export class BaseShape {
  private readonly mods: Placed[];
  private readonly lo = { x: Infinity, y: Infinity, z: Infinity };
  private readonly hi = { x: -Infinity, y: -Infinity, z: -Infinity };
  private readonly cages: ShapeCage[];

  constructor(mods: readonly ShapeModule[], cages: readonly ShapeCage[] = []) {
    this.mods = mods.map((m) => {
      const e = extent(m.kind), r = Math.hypot(e.hx, e.hz);
      this.lo.x = Math.min(this.lo.x, m.x - r);
      this.hi.x = Math.max(this.hi.x, m.x + r);
      this.lo.z = Math.min(this.lo.z, m.z - r);
      this.hi.z = Math.max(this.hi.z, m.z + r);
      this.lo.y = Math.min(this.lo.y, m.y);
      this.hi.y = Math.max(this.hi.y, m.y + e.height);
      return { m, c: Math.cos(m.yaw), s: Math.sin(m.yaw), r2: r * r };
    });
    // A cage's bounds are its whole run, so moving it never needs them again.
    this.cages = cages.map((c) => {
      this.lo.x = Math.min(this.lo.x, c.x);
      const n = c.size ?? 1;
      this.hi.x = Math.max(this.hi.x, c.x + n);
      this.lo.z = Math.min(this.lo.z, c.z);
      this.hi.z = Math.max(this.hi.z, c.z + n);
      this.lo.y = Math.min(this.lo.y, c.y0 - T.lift.floor);
      this.hi.y = Math.max(this.hi.y, c.top + 1);
      return { ...c, size: n };
    });
  }

  /** Moves a lift's cage floor to height y, m, in place (no rebuild, no allocation); false for no such cage. */
  setCage(id: number, y: number): boolean {
    for (const c of this.cages) {
      if (c.id !== id) continue;
      c.y = y;
      return true;
    }
    return false;
  }

  /** Sets how tall a yard's mast stands, in place (no rebuild, no allocation). */
  setMast(id: number, top: number): void {
    for (const p of this.mods) if (p.m.kind === 'yardmast' && p.m.id === id) p.m.top = top;
  }

  get count(): number {
    return this.mods.length;
  }

  /** The number of lift cages. */
  get cageCount(): number {
    return this.cages.length;
  }

  /** Whether any piece is solid at a world point; pieces of the `ignore` kind are not counted (drops pass belt slabs). */
  solid(x: number, y: number, z: number, ignore?: ShapeKind): boolean {
    if (x < this.lo.x || x > this.hi.x || y < this.lo.y || y > this.hi.y || z < this.lo.z || z > this.hi.z) return false;
    for (const p of this.mods) {
      if (p.m.kind === ignore) continue;
      const dx = x - p.m.x, dz = z - p.m.z;
      if (dx * dx + dz * dz > p.r2 || (p.m.top !== undefined && y - p.m.y > p.m.top)) continue;
      if (solidIn(p.m.kind, dx * p.c - dz * p.s, y - p.m.y, dx * p.s + dz * p.c)) return true;
    }
    for (const c of this.cages) if (cageSolid(x - c.x, y - c.y, z - c.z, c.size)) return true;
    return false;
  }

  /**
   * Whether ground point (x, z) lies under a piece, at any height (under the solar panel too), its footprint grown by
   * `margin`. Allocates nothing. The lift towers don't cover ground, so the mule can still plan into a big lift.
   */
  covers(x: number, z: number, margin: number): boolean {
    if (x < this.lo.x - margin || x > this.hi.x + margin || z < this.lo.z - margin || z > this.hi.z + margin) return false;
    for (const p of this.mods) {
      if (p.m.kind === 'tower' || p.m.kind === 'bigtower') continue;
      const e = extent(p.m.kind), dx = x - p.m.x, dz = z - p.m.z;
      if (Math.abs(dx * p.c - dz * p.s) <= e.hx + margin && Math.abs(dx * p.s + dz * p.c) <= e.hz + margin) return true;
    }
    return false;
  }

  /** The world's solidity with the pieces added: 1 where a piece is solid, else the world's own value. */
  over(world: Solidity): Solidity {
    return (x, y, z) => (this.solid(x, y, z) ? 1 : world(x, y, z));
  }
}

/** No pieces. */
export const NO_SHAPE = new BaseShape([]);
